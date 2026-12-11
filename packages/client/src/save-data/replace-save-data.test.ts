import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { IdbDeckStorage } from "../engine/idb-deck-storage.js";
import type { InstalledPack } from "../packs/pack-store.js";
import { SettingsStore } from "../settings-store.js";
import { saveSyncCode } from "../sync/sync-credentials.js";
import type { SyncEngineApi } from "../sync/sync-engine.js";
import { FakeServer } from "../sync/sync-fakes.js";
import type { Timers } from "../sync/sync-scheduler.js";
import { IdbLocalSaveData } from "../sync/sync-local.js";
import {
  IMPORT_WAIT_MS,
  SyncLockRefused,
  SyncService,
  type LinkLocks,
  type SyncServiceApi,
} from "../sync/sync-service.js";
import { IdbSyncStateStore } from "../sync/sync-state.js";
import { hasPendingMods, leavePendingMods, PENDING_MODS_KEY, pendingMods, clearPendingMods } from "./pending-mods.js";
import { replaceSaveData, type ReplaceSaveDataDeps } from "./replace-save-data.js";
import { exportSaveData, importSaveData, type KeyValueStorage } from "./save-data.js";
import type { SaveFile } from "./save-file.js";
import { savedPackOf } from "./saved-packs.js";
import { sealSaveDataStorage } from "./storage-seal.js";

const CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23";

class MapStorage implements KeyValueStorage {
  readonly map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
}

const deck = (id: string) => ({ id, name: `Deck ${id}`, updatedAt: "2026-12-01T00:00:00.000Z", cards: [] }) as never;
const missing = savedPackOf({
  id: "fan-hero",
  version: "1.0.0",
  manifest: { name: "Fan Hero", kind: "hero" },
} as unknown as InstalledPack);

const settle = async (): Promise<void> => {
  for (let i = 0; i < 40; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

/** Grants one request at a time, as the browser does for every tab of the app, and says whether one is held. */
function tabLocks(): LinkLocks & { held: () => boolean } {
  let tail: Promise<unknown> = Promise.resolve();
  let holders = 0;
  return {
    held: () => holders > 0,
    request: (_name, options, callback) => {
      if (options.ifAvailable && holders > 0) return callback(false);
      const run = async () => {
        holders++;
        try {
          return await callback(true);
        } finally {
          holders--;
        }
      };
      const result = tail.then(run, run);
      tail = result.catch(() => undefined);
      return result;
    },
  };
}

/** A device linked for sync, over the real stores; `gate` holds each run at its pull until the test lets it go. */
async function linkedDevice(
  server: FakeServer,
  locks: LinkLocks | null = tabLocks(),
  code: string | null = CODE,
  timers?: Timers,
) {
  const indexedDB = new IDBFactory();
  const storage = new MapStorage();
  const session = new MapStorage();
  if (code) saveSyncCode(storage, code);
  let gate: Promise<void> | null = null;
  const engineApi: SyncEngineApi = {
    ...server.api,
    changes: async (creds, since) => {
      await gate;
      return server.api.changes(creds, since);
    },
  };
  const service = new SyncService({
    locks,
    storage,
    local: new IdbLocalSaveData({ indexedDB, localStorage: storage, openGameId: () => null }),
    state: new IdbSyncStateStore(indexedDB),
    api: {} as SyncServiceApi,
    engineApi,
    onSaveDataChanged: () => () => undefined,
    ...(timers ? { timers } : {}),
  });
  const decks = new IdbDeckStorage(indexedDB);
  return {
    indexedDB,
    storage,
    /** This tab's `sessionStorage`. */
    session,
    service,
    decks,
    hold: () => {
      let open!: () => void;
      gate = new Promise((resolve) => (open = resolve));
      return () => {
        gate = null;
        open();
      };
    },
  };
}

/** A file from another device: one deck, its settings, and a mod. */
async function fileWith(deckId: string): Promise<SaveFile> {
  const indexedDB = new IDBFactory();
  const storage = new MapStorage();
  await new IdbDeckStorage(indexedDB).put(deck(deckId));
  storage.setItem("mc-settings", '{"version":1,"sound":false}');
  return { ...(await exportSaveData({ indexedDB, localStorage: storage, platform: "web" })), packs: [missing] };
}

const alone: ReplaceSaveDataDeps["otherTabs"] = {
  begin: () => true,
  failed: () => undefined,
  announce: () => undefined,
};

const replaceOn = (
  d: Awaited<ReturnType<typeof linkedDevice>>,
  file: SaveFile,
  reload: () => void,
  importData: typeof importSaveData = importSaveData,
  otherTabs: ReplaceSaveDataDeps["otherTabs"] = alone,
) =>
  replaceSaveData(file, {
    whileSyncPaused: (work) => d.service.whileSaveDataReplaced(work),
    seal: () => sealSaveDataStorage(d.storage),
    importData: (data, storage) => importData(data, { indexedDB: d.indexedDB, localStorage: storage, platform: "web" }),
    otherTabs,
    leaveMods: (packs) => leavePendingMods(packs, d.session),
    reload,
  });

/** Timers the test fires by hand; `due(ms)` runs the ones set for exactly that long and still standing. */
function handTimers(): Timers & { due: (ms: number) => void; standing: (ms: number) => number } {
  const set = new Map<number, { fn: () => void; ms: number }>();
  let next = 0;
  return {
    set: (fn, ms) => {
      set.set(++next, { fn, ms });
      return next;
    },
    clear: (handle) => void set.delete(handle as number),
    standing: (ms) => [...set.values()].filter((timer) => timer.ms === ms).length,
    due: (ms) => {
      for (const [id, timer] of [...set]) {
        if (timer.ms !== ms) continue;
        set.delete(id);
        timer.fn();
      }
    },
  };
}

describe("replaceSaveData (PR #1447 review)", () => {
  test("a linked device: an import waits out the run in flight, and the old session never syncs or writes again", async () => {
    const server = new FakeServer();
    server.exists = true;
    const locks = tabLocks();
    const d = await linkedDevice(server, locks);
    await d.decks.put(deck("synced"));
    d.storage.setItem("mc-unlocks", '{"points":3}');
    await d.service.start();
    await settle();
    const live = () => [...server.records.values()].filter((record) => !record.deleted).length;
    const before = live();
    expect(before).toBeGreaterThan(0);
    const settings = new SettingsStore(d.storage);

    // A run that read the old entries is at its pull when the player presses Replace.
    const open = d.hold();
    void d.service.syncNow();
    await settle();
    let reloads = 0;
    let settled = false;
    const file = await fileWith("restored");
    void replaceOn(d, file, () => reloads++).finally(() => (settled = true));
    await settle();
    expect((await d.decks.list()).map((one) => one.id as string)).toEqual(["synced"]);
    open();
    await settle();
    expect(reloads).toBe(1);
    expect(settled).toBe(false);

    // The page is still going down: whatever the old session asks for or writes now reaches nothing.
    const calls = { ...server.calls };
    const records = new Map(server.records);
    void d.service.syncNow();
    void d.service.syncBeforeResume("g");
    settings.set({ ...settings.current, sound: true, musicVolume: 0.1 });
    d.storage.setItem("mc-unlocks", '{"points":99}');
    d.storage.removeItem("mc-settings");
    d.storage.clear();
    await settle();
    expect(server.calls).toEqual(calls);
    expect(server.records).toEqual(records);
    expect(locks.held()).toBe(true);
    expect(live()).toBe(before);
    expect((await d.decks.list()).map((one) => one.id as string)).toEqual(["restored"]);
    expect(JSON.parse(d.storage.getItem("mc-settings")!)).toEqual({ version: 1, sound: false });
    expect(d.storage.getItem("mc-unlocks")).toBeNull();
    // The recovery code is not save data: the device is still linked after the reload.
    expect(d.storage.getItem("mcsync.code")).toBe(CODE);
  });

  test("the reloaded app's first sync deletes nothing in the cloud and brings back what the file lacked", async () => {
    const server = new FakeServer();
    server.exists = true;
    const d = await linkedDevice(server);
    await d.decks.put(deck("synced"));
    await d.service.start();
    await settle();
    void replaceOn(d, await fileWith("restored"), () => undefined);
    await settle();
    const fresh = new SyncService({
      locks: tabLocks(),
      storage: d.storage,
      local: new IdbLocalSaveData({ indexedDB: d.indexedDB, localStorage: d.storage, openGameId: () => null }),
      state: new IdbSyncStateStore(d.indexedDB),
      api: {} as SyncServiceApi,
      engineApi: server.api,
      onSaveDataChanged: () => () => undefined,
    });
    await fresh.start();
    await settle();
    expect([...server.records.values()].some((record) => record.deleted)).toBe(false);
    expect((await d.decks.list()).map((one) => one.id as string).sort()).toEqual(["restored", "synced"]);
  });

  test("a failed import lets sync and the session's writes go on, and does not reload", async () => {
    const server = new FakeServer();
    server.exists = true;
    const d = await linkedDevice(server);
    await d.service.start();
    await settle();
    let reloads = 0;
    const failing = async (): Promise<never> => {
      throw new Error("quota");
    };
    await expect(replaceOn(d, await fileWith("x"), () => reloads++, failing)).rejects.toThrow("quota");
    expect(reloads).toBe(0);
    d.storage.setItem("mc-unlocks", '{"points":4}');
    expect(d.storage.getItem("mc-unlocks")).toBe('{"points":4}');
    const calls = server.calls.changes;
    await d.service.syncNow();
    expect(server.calls.changes).toBeGreaterThan(calls);
    expect(hasPendingMods(d.session)).toBe(false);
  });

  test("a browser without Web Locks, linked or not: no run can start, so the import goes ahead", async () => {
    for (const code of [CODE, null]) {
      const server = new FakeServer();
      server.exists = true;
      const d = await linkedDevice(server, null, code);
      await d.decks.put(deck("mine"));
      await d.service.start();
      await d.service.syncNow();
      expect(server.calls.changes).toBe(0);
      let reloads = 0;
      void replaceOn(d, await fileWith("x"), () => reloads++);
      await settle();
      expect(reloads).toBe(1);
      expect((await d.decks.list()).map((one) => one.id as string)).toEqual(["x"]);
    }
  });

  test("a lock request that only failed this time: nothing is replaced while linked, with sync off it goes ahead", async () => {
    const failing: LinkLocks = { request: () => Promise.reject(new Error("no")) };
    const linked = await linkedDevice(new FakeServer(), failing);
    await linked.decks.put(deck("mine"));
    await expect(replaceOn(linked, await fileWith("x"), () => undefined)).rejects.toMatchObject({ waited: false });
    expect((await linked.decks.list()).map((one) => one.id as string)).toEqual(["mine"]);
    const off = await linkedDevice(new FakeServer(), failing, null);
    let reloads = 0;
    void replaceOn(off, await fileWith("x"), () => reloads++);
    await settle();
    expect(reloads).toBe(1);
  });

  test("another tab holds the lock: the wait ends, and a lock granted after that does not run the import", async () => {
    const locks = tabLocks();
    const timers = handTimers();
    const d = await linkedDevice(new FakeServer(), locks, CODE, timers);
    await d.decks.put(deck("mine"));
    let free!: () => void;
    void locks.request("mc-sync-link", {}, () => new Promise<void>((resolve) => (free = resolve)));
    await settle();
    let reloads = 0;
    const replaced = replaceOn(d, await fileWith("x"), () => reloads++);
    const refused = expect(replaced).rejects.toMatchObject({ waited: true });
    await settle();
    expect(timers.standing(IMPORT_WAIT_MS)).toBe(1);
    timers.due(IMPORT_WAIT_MS);
    await refused;
    await expect(replaced).rejects.toBeInstanceOf(SyncLockRefused);
    // `tabLocks` ignores the abort, as a grant already on its way would.
    free();
    await settle();
    expect(reloads).toBe(0);
    expect(locks.held()).toBe(false);
    expect((await d.decks.list()).map((one) => one.id as string)).toEqual(["mine"]);
    d.storage.setItem("mc-unlocks", "{}");
    expect(d.storage.getItem("mc-unlocks")).toBe("{}");
    // Try again, now that the other tab is done.
    void replaceOn(d, await fileWith("x"), () => reloads++);
    await settle();
    expect(reloads).toBe(1);
  });

  test("the wait's limit never reaches an import that has started", async () => {
    const timers = handTimers();
    const d = await linkedDevice(new FakeServer(), tabLocks(), CODE, timers);
    let go!: () => void;
    const slow = new Promise<void>((resolve) => (go = resolve));
    let reloads = 0;
    let failed = false;
    replaceOn(
      d,
      await fileWith("x"),
      () => reloads++,
      async (...args) => {
        await slow;
        return importSaveData(...args);
      },
    ).catch(() => (failed = true));
    await settle();
    expect(timers.standing(IMPORT_WAIT_MS)).toBe(0);
    timers.due(IMPORT_WAIT_MS);
    go();
    await settle();
    expect(failed).toBe(false);
    expect(reloads).toBe(1);
  });

  test("the other tabs are told once the data is in, before the reload; a failed import tells them nothing", async () => {
    const said: string[] = [];
    const tabs: ReplaceSaveDataDeps["otherTabs"] = {
      begin: () => said.push("begin") > 0,
      failed: () => void said.push("failed"),
      announce: () => void said.push("announce"),
    };
    const d = await linkedDevice(new FakeServer());
    const failing = (): Promise<never> => Promise.reject(new Error("quota"));
    await expect(replaceOn(d, await fileWith("x"), () => undefined, failing, tabs)).rejects.toThrow("quota");
    expect(said).toEqual(["begin", "failed"]);
    said.length = 0;
    void replaceOn(d, await fileWith("x"), () => said.push("reload"), importSaveData, tabs);
    await settle();
    expect(said).toEqual(["begin", "announce", "reload"]);
  });

  test("a page already reloading for another tab's import writes nothing", async () => {
    const d = await linkedDevice(new FakeServer());
    await d.decks.put(deck("theirs"));
    let reloads = 0;
    void replaceOn(d, await fileWith("x"), () => reloads++, importSaveData, { ...alone, begin: () => false });
    await settle();
    expect(reloads).toBe(0);
    expect((await d.decks.list()).map((one) => one.id as string)).toEqual(["theirs"]);
  });

  test("a reload that throws gives the session's writes back", async () => {
    const d = await linkedDevice(new FakeServer());
    const blocked = (): never => {
      throw new Error("blocked");
    };
    await expect(replaceOn(d, await fileWith("x"), blocked)).rejects.toThrow("blocked");
    d.storage.setItem("mc-unlocks", "{}");
    expect(d.storage.getItem("mc-unlocks")).toBe("{}");
  });

  test("the seal lets through what is about this machine, not the save data", () => {
    const storage = new MapStorage();
    storage.setItem("mc-worker-crash:text", "starting");
    storage.setItem("mc-settings", "{}");
    const sealed = sealSaveDataStorage(storage);
    storage.removeItem("mc-worker-crash:text");
    storage.removeItem("mc-settings");
    storage.setItem("mcsync.code", CODE);
    sealed.release();
    expect([...storage.map.keys()]).toEqual(["mc-settings", "mcsync.code"]);
  });

  test("the missing mods are left for the reloaded app until they are shown, and never exported", async () => {
    const d = await linkedDevice(new FakeServer(), tabLocks(), null);
    void replaceOn(d, await fileWith("x"), () => undefined);
    await settle();
    expect(hasPendingMods(d.session)).toBe(true);
    expect(d.storage.getItem(PENDING_MODS_KEY)).toBeNull();
    const exported = await exportSaveData({ indexedDB: d.indexedDB, localStorage: d.storage });
    expect(Object.keys(exported.localStorage)).not.toContain(PENDING_MODS_KEY);
    const synced = await new IdbLocalSaveData({
      indexedDB: d.indexedDB,
      localStorage: d.storage,
      openGameId: () => null,
    }).snapshot();
    expect(synced.some((record) => record.key.includes("mcrestore"))).toBe(false);
    // Reading keeps it (a reload before the step shows loses nothing); showing clears it.
    expect(pendingMods(d.session)).toEqual([missing]);
    expect(pendingMods(d.session)).toEqual([missing]);
    clearPendingMods(d.session);
    expect(hasPendingMods(d.session)).toBe(false);
    expect(pendingMods(d.session)).toBeNull();
  });

  test("an import with nothing missing clears a list an earlier one left", () => {
    const storage = new MapStorage();
    leavePendingMods([missing], storage);
    leavePendingMods([], storage);
    expect(hasPendingMods(storage)).toBe(false);
    storage.setItem(PENDING_MODS_KEY, "{not json");
    // Not null: it is there, so the overlay opens, finds nothing in it and clears it.
    expect(pendingMods(storage)).toEqual([]);
  });
});
