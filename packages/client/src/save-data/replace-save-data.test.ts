import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { IdbDeckStorage } from "../engine/idb-deck-storage.js";
import type { InstalledPack } from "../packs/pack-store.js";
import { SettingsStore } from "../settings-store.js";
import { saveSyncCode } from "../sync/sync-credentials.js";
import type { SyncEngineApi } from "../sync/sync-engine.js";
import { FakeServer } from "../sync/sync-fakes.js";
import { IdbLocalSaveData } from "../sync/sync-local.js";
import { SyncLockRefused, SyncService, type LinkLocks, type SyncServiceApi } from "../sync/sync-service.js";
import { IdbSyncStateStore } from "../sync/sync-state.js";
import { hasPendingMods, leavePendingMods, PENDING_MODS_KEY, takePendingMods } from "./pending-mods.js";
import { replaceSaveData } from "./replace-save-data.js";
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
async function linkedDevice(server: FakeServer, locks: LinkLocks | null = tabLocks(), code: string | null = CODE) {
  const indexedDB = new IDBFactory();
  const storage = new MapStorage();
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
  });
  const decks = new IdbDeckStorage(indexedDB);
  return {
    indexedDB,
    storage,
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

const replaceOn = (
  d: Awaited<ReturnType<typeof linkedDevice>>,
  file: SaveFile,
  reload: () => void,
  importData: typeof importSaveData = importSaveData,
) =>
  replaceSaveData(file, {
    whileSyncPaused: (work) => d.service.whileSaveDataReplaced(work),
    seal: () => sealSaveDataStorage(d.storage),
    importData: (data, storage) => importData(data, { indexedDB: d.indexedDB, localStorage: storage, platform: "web" }),
    reload,
  });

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
    expect(hasPendingMods(d.storage)).toBe(false);
  });

  test("without the tabs' lock: nothing is replaced while linked; with sync off the import goes ahead", async () => {
    const linked = await linkedDevice(new FakeServer(), null);
    await linked.decks.put(deck("mine"));
    await expect(replaceOn(linked, await fileWith("x"), () => undefined)).rejects.toBeInstanceOf(SyncLockRefused);
    expect((await linked.decks.list()).map((one) => one.id as string)).toEqual(["mine"]);

    const off = await linkedDevice(new FakeServer(), null, null);
    let reloads = 0;
    void replaceOn(off, await fileWith("x"), () => reloads++);
    await settle();
    expect(reloads).toBe(1);
    expect((await off.decks.list()).map((one) => one.id as string)).toEqual(["x"]);
  });

  test("the missing mods are left for the reloaded app, taken once, and never exported", async () => {
    const d = await linkedDevice(new FakeServer(), tabLocks(), null);
    void replaceOn(d, await fileWith("x"), () => undefined);
    await settle();
    expect(hasPendingMods(d.storage)).toBe(true);
    const exported = await exportSaveData({ indexedDB: d.indexedDB, localStorage: d.storage });
    expect(Object.keys(exported.localStorage)).not.toContain(PENDING_MODS_KEY);
    const synced = await new IdbLocalSaveData({
      indexedDB: d.indexedDB,
      localStorage: d.storage,
      openGameId: () => null,
    }).snapshot();
    expect(synced.some((record) => record.key.includes("mcrestore"))).toBe(false);
    expect(takePendingMods(d.storage)).toEqual([missing]);
    expect(hasPendingMods(d.storage)).toBe(false);
    expect(takePendingMods(d.storage)).toBeNull();
  });

  test("an import with nothing missing clears a list an earlier one left", () => {
    const storage = new MapStorage();
    leavePendingMods([missing], storage);
    leavePendingMods([], storage);
    expect(hasPendingMods(storage)).toBe(false);
    storage.setItem(PENDING_MODS_KEY, "{not json");
    expect(takePendingMods(storage)).toBeNull();
    expect(hasPendingMods(storage)).toBe(false);
  });
});
