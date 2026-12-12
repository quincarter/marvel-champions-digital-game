import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { IdbDeckStorage } from "../engine/idb-deck-storage.js";
import type { InstalledPack } from "../packs/pack-store.js";
import { saveSyncCode } from "../sync/sync-credentials.js";
import { FakeServer } from "../sync/sync-fakes.js";
import { IdbLocalSaveData } from "../sync/sync-local.js";
import { IdbReplaceStaging } from "../sync/sync-replace-staging.js";
import { SyncService, type LinkLocks, type SyncServiceApi } from "../sync/sync-service.js";
import { IdbSyncStateStore } from "../sync/sync-state.js";
import {
  clearPendingMods,
  hasImportNews,
  leavePendingMods,
  leaveRestoreFailure,
  PENDING_MODS_KEY,
  pendingMods,
  takeRestoreFailure,
} from "./pending-mods.js";
import { canReloadPage, requestRestore } from "./restore-request.js";
import { runRestore } from "./restore-run.js";
import { exportSaveData, type KeyValueStorage } from "./save-data.js";
import type { SaveFile } from "./save-file.js";
import { savedPackOf } from "./saved-packs.js";
import { startSession } from "./session-start.js";
import { dropStagedFile, setStagedMark, stagedFile, stagedMark, stageFile } from "./staged-restore.js";

const CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23";
const OTHER_CODE = "BCDEFGHJKMNPQRSTUVWXYZ234";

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
const locks: LinkLocks = { request: (_name, _options, callback) => callback(true) };

/** A file from another device: one deck, and a mod. */
async function fileWith(deckId: string): Promise<SaveFile> {
  const indexedDB = new IDBFactory();
  await new IdbDeckStorage(indexedDB).put(deck(deckId));
  return {
    ...(await exportSaveData({ indexedDB, localStorage: new MapStorage(), platform: "web" })),
    packs: [missing],
  };
}

let indexedDB: IDBFactory;
let storage: MapStorage;
let session: MapStorage;
let server: FakeServer;

beforeEach(() => {
  indexedDB = new IDBFactory();
  storage = new MapStorage();
  session = new MapStorage();
  server = new FakeServer();
  server.exists = true;
});

const deckIds = async () => (await new IdbDeckStorage(indexedDB).list()).map((one) => one.id as string).sort();
const restore = (file: SaveFile) =>
  runRestore(file, { indexedDB, localStorage: storage, platform: "web" }, (packs) => leavePendingMods(packs, session));
const service = () =>
  new SyncService({
    locks,
    storage,
    local: new IdbLocalSaveData({ indexedDB, localStorage: storage, openGameId: () => null }),
    state: new IdbSyncStateStore(indexedDB),
    replaceStaging: new IdbReplaceStaging(indexedDB),
    api: {} as SyncServiceApi,
    engineApi: server.api,
    onSaveDataChanged: () => () => undefined,
  });

describe("a restore and sync (PR #1447 review)", () => {
  test("the app's first sync after it deletes nothing in the cloud and brings back what the file lacked", async () => {
    saveSyncCode(storage, CODE);
    await new IdbDeckStorage(indexedDB).put(deck("synced"));
    await service().start();
    await settle();
    expect(server.records.size).toBeGreaterThan(0);

    await restore(await fileWith("restored"));
    expect(await deckIds()).toEqual(["restored"]);
    // The recovery code is not save data: the device is still linked.
    expect(storage.getItem("mcsync.code")).toBe(CODE);
    await service().start();
    await settle();
    expect([...server.records.values()].some((record) => record.deleted)).toBe(false);
    expect(await deckIds()).toEqual(["restored", "synced"]);
  });

  test("a sync join cut off by the reload: the link goes back as it was, the records it had put aside do not", async () => {
    const staging = new IdbReplaceStaging(indexedDB);
    const half = {
      operation: "join",
      mode: "replace",
      previous: null,
      next: OTHER_CODE,
      records: [{ key: "db:mc-decks:decks:old", value: deck("old") }],
      before: ["db:mc-decks:decks:old"],
      kept: null,
    } as const;
    await staging.write(half);
    saveSyncCode(storage, OTHER_CODE);
    await restore(await fileWith("restored"));
    await service().start();
    await settle();
    expect(await deckIds()).toEqual(["restored"]);
    expect(storage.getItem("mcsync.code")).toBeNull();
    expect(await staging.read()).toBeNull();
  });

  test("a restore that fails beside a sync join cut off: the old sync state is gone, the records are still there", async () => {
    const staging = new IdbReplaceStaging(indexedDB);
    const records = [{ key: "db:mc-decks:decks:old", value: deck("old") }];
    const writes = [{ key: "db:mc-decks:decks:new", hash: "h" }];
    const kept = { meta: {}, entries: [] } as never;
    await staging.write({ operation: "join", previous: CODE, next: OTHER_CODE, records, before: [], kept });
    await staging.recordWrites(writes, "join");
    const broken = { ...(await fileWith("x")), databases: null } as never;
    await expect(restore(broken)).rejects.toThrow();
    expect(await staging.read()).toMatchObject({ kept: null, records, writes });
  });
});

test("a join cut off in a version that still synced a per-device key is undone whole after the update (PR #1447 review)", async () => {
  const staging = new IdbReplaceStaging(indexedDB);
  const records = [
    { key: "db:mc-decks:decks:old", value: deck("old") },
    { key: "ls:mc-canvas-fallback-seen", value: "1" },
    { key: "ls:mc-worker-crash:text-paint", value: "starting" },
  ];
  const before = records.map(({ key }) => key);
  await staging.write({
    operation: "join",
    mode: "replace",
    previous: CODE,
    next: OTHER_CODE,
    records,
    before,
    kept: null,
  });
  saveSyncCode(storage, OTHER_CODE);
  await service().start();
  await settle();
  expect(await deckIds()).toEqual(["old"]);
  expect(storage.getItem("mcsync.code")).toBe(CODE);
  expect(storage.getItem("mc-worker-crash:text-paint")).toBeNull();
  expect(await staging.read()).toBeNull();
});

describe("what a restore leaves for the app after it", () => {
  test("the missing mods, until they are shown, and never exported or synced", async () => {
    await restore(await fileWith("x"));
    expect(hasImportNews(session)).toBe(true);
    expect(storage.getItem(PENDING_MODS_KEY)).toBeNull();
    const exported = await exportSaveData({ indexedDB, localStorage: storage });
    expect(Object.keys(exported.localStorage)).not.toContain(PENDING_MODS_KEY);
    expect(Object.keys(exported.databases)).not.toContain("mcrestore");
    const synced = await new IdbLocalSaveData({ indexedDB, localStorage: storage, openGameId: () => null }).snapshot();
    expect(synced.some((record) => record.key.includes("mcrestore"))).toBe(false);
    // Reading keeps it (a reload before the step shows loses nothing); showing clears it.
    expect(pendingMods(session)).toEqual([missing]);
    expect(pendingMods(session)).toEqual([missing]);
    clearPendingMods(session);
    expect(hasImportNews(session)).toBe(false);
    expect(pendingMods(session)).toBeNull();
  });

  test("nothing missing clears a list an earlier one left; an unreadable list still opens the page, which clears it", () => {
    leavePendingMods([missing], session);
    leavePendingMods([], session);
    expect(hasImportNews(session)).toBe(false);
    session.setItem(PENDING_MODS_KEY, "{not json");
    expect(pendingMods(session)).toEqual([]);
  });

  test("a failure, once", () => {
    leaveRestoreFailure("other-tabs", session);
    expect(hasImportNews(session)).toBe(true);
    expect(takeRestoreFailure(session)).toBe("other-tabs");
    expect(hasImportNews(session)).toBe(false);
    expect(takeRestoreFailure(session)).toBeNull();
  });
});

describe("the app that comes up after it, with the storage of its own shell", () => {
  afterEach(() => vi.unstubAllGlobals());
  /** A launch: this device's `localStorage`, a `sessionStorage` of its own, and nothing else from before. */
  const launch = (app: boolean): MapStorage => {
    const own = new MapStorage();
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("sessionStorage", own);
    vi.stubGlobal("__TAURI_INTERNALS__", app ? {} : undefined);
    return own;
  };

  test("an app ended before the player answered offers the list, and says why an import failed, at its next start", () => {
    launch(true);
    leavePendingMods([missing]);
    leaveRestoreFailure("interrupted");
    launch(true);
    expect(hasImportNews()).toBe(true);
    expect(takeRestoreFailure()).toBe("interrupted");
    expect(pendingMods()).toEqual([missing]);
    // Answered: no later start asks again.
    clearPendingMods();
    launch(true);
    expect(hasImportNews()).toBe(false);
    expect(storage.length).toBe(0);
  });

  test("an app whose storage the import has filled still offers this import's list, not an earlier one's", () => {
    launch(true);
    leavePendingMods([{ id: "earlier" }]);
    const full = vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    leavePendingMods([missing]);
    full.mockRestore();
    expect(pendingMods()).toEqual([missing]);
    clearPendingMods();
    expect(hasImportNews()).toBe(false);
  });

  test("in a browser the list is the importing tab's alone, over its reloads", () => {
    const tab = launch(false);
    leavePendingMods([missing]);
    leaveRestoreFailure("other-tabs");
    launch(false);
    expect(hasImportNews()).toBe(false);
    vi.stubGlobal("sessionStorage", tab);
    expect(pendingMods()).toEqual([missing]);
  });
});

describe("the file over the reload", () => {
  const request = (over: Partial<Parameters<typeof requestRestore>[1]> = {}) => ({
    canReload: async () => true,
    askOthers: async () => undefined,
    stage: (id: string, file: SaveFile) => stageFile(id, file, indexedDB),
    mark: (mark: Parameters<typeof setStagedMark>[0]) => setStagedMark(mark, session),
    unmark: () => undefined,
    drop: (id: string) => dropStagedFile(id, indexedDB),
    onLeaving: () => () => undefined,
    flush: async () => undefined,
    reload: () => undefined,
    reloadMs: 5,
    ...over,
  });

  test("is there for the new page, and gone with it", async () => {
    const file = await fileWith("x");
    await requestRestore(file, request()).catch(() => undefined);
    const { id } = stagedMark(session)!;
    expect(await stagedFile(id, indexedDB)).toMatchObject({ file });
    await dropStagedFile(id, indexedDB);
    expect(await stagedFile(id, indexedDB)).toBeNull();
  });

  test("a file or a mark that cannot be kept: no reload, and nothing to restore later", async () => {
    let reloads = 0;
    const reload = () => void reloads++;
    const file = await fileWith("x");
    const full = request({ reload, stage: () => Promise.reject(new Error("quota")) });
    await expect(requestRestore(file, full)).rejects.toMatchObject({ reason: "not-kept" });
    expect(stagedMark(session)).toBeNull();
    let dropped = "";
    const unmarked = request({ reload, mark: () => false, drop: async (id) => void (dropped = id) });
    await expect(requestRestore(file, unmarked)).rejects.toMatchObject({ reason: "not-kept" });
    expect(dropped).not.toBe("");
    expect(reloads).toBe(0);
  });

  test("a file that is not put away in time is refused, and one that lands after that restores nothing", async () => {
    const file = await fileWith("x");
    let reloads = 0;
    let open = (): void => undefined;
    const stuck = new Promise<void>((resolve) => (open = resolve));
    let late = { id: "", landed: Promise.resolve() };
    const slow = request({
      reload: () => void reloads++,
      stageMs: 5,
      stage: (id, staged) => {
        const landed = stuck.then(() => stageFile(id, staged, indexedDB));
        late = { id, landed };
        return landed;
      },
    });
    await expect(requestRestore(file, slow)).rejects.toMatchObject({ reason: "not-kept" });
    open();
    await late.landed;
    await vi.waitFor(async () => expect(await stagedFile(late.id, indexedDB)).toBeNull());

    expect([reloads, stagedMark(session)]).toEqual([0, null]);
    // The next start has nothing to import.
    let job: unknown = "unset";
    await startSession({
      gate: { start: async (_wait, given) => void (job = given) },
      wait: { show: () => undefined, hide: () => undefined, ask: async () => false },
      run: async () => undefined,
      fail: () => undefined,
      reload: () => undefined,
      marks: session,
      local: storage,
      indexedDB,
    });
    expect(job).toBeNull();
  });

  test("no connection to reload over: refused before any other tab is asked, with nothing kept", async () => {
    const did: string[] = [];
    const offline = request({
      canReload: async () => false,
      askOthers: async () => void did.push("asked"),
      stage: async () => void did.push("staged"),
      reload: () => void did.push("reloaded"),
    });
    await expect(requestRestore(await fileWith("x"), offline)).rejects.toMatchObject({ reason: "offline" });
    expect(did).toEqual([]);
    expect(stagedMark(session)).toBeNull();
  });

  test("a page can reload where its site is up; an app always can", async () => {
    const url = "https://game.example/";
    for (const [status, up] of [
      [200, true],
      [404, true],
      [502, false],
    ] as const)
      expect(await canReloadPage(false, url, async () => ({ status }))).toBe(up);
    expect(await canReloadPage(false, url, () => Promise.reject(new TypeError("Failed to fetch")))).toBe(false);
    // One that never answers is given up on.
    const stalled = (_url: string, { signal }: RequestInit) =>
      new Promise<never>((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason)));
    expect(await canReloadPage(false, url, stalled, 20)).toBe(false);
    expect(await canReloadPage(true, url, () => Promise.reject(new Error("asked")))).toBe(true);
  });

  test("a mark whose file is gone starts the game, and says that nothing was replaced", async () => {
    setStagedMark({ id: "gone" }, session);
    const failures: string[] = [];
    let job: unknown = "unset";
    await startSession({
      gate: { start: async (_wait, given) => void (job = given) },
      wait: { show: () => undefined, hide: () => undefined, ask: async () => false },
      run: async () => undefined,
      fail: (reason) => void failures.push(reason),
      reload: () => undefined,
      marks: session,
      local: storage,
      indexedDB,
    });
    expect([job, failures, stagedMark(session)]).toEqual([null, ["not-kept"], null]);
  });
});
