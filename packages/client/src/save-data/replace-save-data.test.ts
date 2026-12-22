import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { accountCredentials, loadAccountSession, saveAccountSession } from "../sync/account/account-session.js";
import { FakeLocal, FakeServer, FakeState } from "../sync/sync-fakes.js";
import { IdbLocalSaveData } from "../sync/sync-local.js";
import { MemoryReplaceStaging } from "../sync/sync-replace-staging.js";
import { SyncService, type LinkLocks } from "../sync/sync-service.js";
import type { ReplaceableLocalSaveData } from "../sync/sync-types.js";
import { MAX_ONLINE_COPIES } from "../engine/campaign-storage.js";
import { SAVED_DATABASES } from "./databases.js";
import { replaceSaveData, replaceWouldDelete, type ReplaceSaveDataDeps } from "./replace-save-data.js";
import { committed, exportSaveData, open, settle, type KeyValueStorage } from "./save-data.js";
import type { SaveFile } from "./save-file.js";

class MapStorage implements KeyValueStorage {
  constructor(readonly map = new Map<string, string>()) {}
  get length() {
    return this.map.size;
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

const SESSION = {
  token: `mca.${"a".repeat(32)}.${"b".repeat(16)}.${"c".repeat(43)}`,
  accountId: "a".repeat(32),
  spaceId: "d".repeat(32),
  dataKey: Buffer.alloc(32, 7).toString("base64"),
};

const soloLocks: LinkLocks = { request: (_name, _options, callback) => callback(true) };

/** How many WebCrypto and gzip calls are running: they use worker threads (`sync-service.test.ts`). */
let running = 0;
type AsyncMethods = Record<string, (...args: unknown[]) => Promise<unknown>>;
function countCalls(target: object, methods: readonly string[]): void {
  for (const method of methods) {
    const original = (target as AsyncMethods)[method]!;
    vi.spyOn(target as AsyncMethods, method).mockImplementation(function (this: unknown, ...args) {
      running++;
      return original.apply(this, args).finally(() => running--);
    });
  }
}
beforeAll(() => {
  countCalls(crypto.subtle, ["importKey", "deriveBits", "deriveKey", "encrypt", "decrypt", "digest", "sign"]);
  countCalls(Response.prototype, ["arrayBuffer"]);
  vi.stubGlobal("IDBKeyRange", IDBKeyRange);
});
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const settleRuns = async () => {
  for (let quiet = 0; quiet < 40; quiet++) {
    await new Promise((r) => setTimeout(r, 0));
    if (running > 0) quiet = -1;
  }
};

interface Over {
  local?: ReplaceableLocalSaveData;
  state?: FakeState;
  storage?: MapStorage;
  staging?: MemoryReplaceStaging;
}

/** A signed-in device over the shared fake server. */
function device(server: FakeServer, over: Over = {}) {
  const storage = over.storage ?? new MapStorage();
  const local = (over.local ?? new FakeLocal()) as FakeLocal;
  const state = over.state ?? new FakeState();
  const staging = over.staging ?? new MemoryReplaceStaging();
  const applied = { count: 0 };
  const service = new SyncService({
    locks: soloLocks,
    storage,
    local,
    state,
    replaceStaging: staging,
    engineApi: server.api,
    api: { createSpace: server.api.createSpace, spaceInfo: vi.fn(), deleteSpace: vi.fn() },
    onSaveDataChanged: () => () => {},
    accountCredentials: async () => {
      const session = loadAccountSession(storage);
      return session ? accountCredentials(session) : null;
    },
  });
  service.onApplied(() => applied.count++);
  return { service, storage, local, state, staging, server, applied };
}

async function signIn(d: ReturnType<typeof device>) {
  saveAccountSession(d.storage, SESSION);
  expect(await d.service.linkAccount(await accountCredentials(SESSION))).toBe("linked");
  await settleRuns();
}

const sync = async (d: ReturnType<typeof device>) => {
  const result = await d.service.syncNow();
  await settleRuns();
  return result;
};

type Rows = Partial<Record<"games" | "baselines" | "commands" | "decks" | "campaigns", object[]>>;

async function idb(rows: Rows) {
  const factory = new IDBFactory();
  for (const spec of SAVED_DATABASES) {
    const db = await open(factory, spec);
    const names = spec.stores.map((store) => store.name);
    const transaction = db.transaction(names, "readwrite");
    const done = committed(transaction);
    for (const name of names) for (const row of rows[name as keyof Rows] ?? []) transaction.objectStore(name).put(row);
    await done;
    db.close();
  }
  return factory;
}

const game = (id: string, commands: number, extra: object = {}): Rows => ({
  games: [{ id, updatedAt: 10, commandCount: commands, status: "active", campaignId: null, ...extra }],
  baselines: [{ gameId: id }],
  commands: Array.from({ length: commands }, (_, seq) => ({ gameId: id, seq, command: `file${seq}` })),
});

async function fileOf(rows: Rows, entries: Record<string, string> = {}): Promise<SaveFile> {
  return exportSaveData({ indexedDB: await idb(rows), localStorage: new MapStorage(new Map(Object.entries(entries))) });
}

const unlocks = (heroIds: string[], extra: object = {}) =>
  JSON.stringify({ version: 2, heroIds, campaignIds: [], charges: [], ...extra });

const theFile = () =>
  fileOf(
    {
      ...game("kept", 2),
      decks: [{ id: "fd", name: "File deck", updatedAt: "2020-01-01T00:00:00.000Z" }],
      campaigns: [{ id: "fc", campaignId: "trors" }],
    },
    {
      "mc-unlocks": unlocks(["filehero"], { unlockAll: true }),
      "mc-deck-feats": '{"feat":true}',
      "mc-retained-progress:old": '{"id":"old"}',
      "mc-settings": '{"darkMode":false}',
      "mc-setting:darkMode": "false",
      "mc-installed-mod:filemod": '{"id":"filemod"}',
    },
  );

/** What a device held before: its own saves, settings and mods. */
async function seed(local: FakeLocal) {
  await local.setGame("kept", 90, { updatedAt: 5000 });
  await local.setGame("extra", 3, { updatedAt: 6000 });
  local.setDeck("mine", "My deck", 7000);
  local.values.set("db:mc-campaigns:campaigns:mc", { id: "mc", campaignId: "trors" });
  local.values.set("ls:mc-unlocks", unlocks(["minehero"], { freePicks: true }));
  local.values.set("ls:mc-achievements-seen", '["a"]');
  local.values.set("ls:mc-retained-progress:mine", '{"id":"mine"}');
  local.values.set("ls:mc-setting:darkMode", "true");
  local.values.set("ls:mc-installed-mod:mymod", '{"id":"mymod"}');
  local.values.set("ls:mc-settings", "device settings");
}

const deps = (d: ReturnType<typeof device>, over: Partial<ReplaceSaveDataDeps> = {}): ReplaceSaveDataDeps => ({
  sync: async () => d.service,
  indexedDB: new IDBFactory(),
  otherPagesOpen: async () => false,
  ...over,
});

/** A and B, both signed in and level with the account. */
async function twoDevices() {
  const server = new FakeServer();
  const a = device(server);
  await seed(a.local);
  await signIn(a);
  const b = device(server);
  await signIn(b);
  return { server, a, b };
}

/** The synced saves and progress of a device: what "holds exactly the file's" means. */
const savesOf = (local: FakeLocal) =>
  Object.fromEntries(
    [...local.values]
      .filter(([key]) => !/^ls:mc-(settings|setting:|installed-mod)/.test(key))
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );

const FILE_KEYS = [
  "db:mc-campaigns:campaigns:fc",
  "db:mc-decks:decks:fd",
  "game:kept:baseline",
  "game:kept:log:0",
  "game:kept:meta",
  "ls:mc-deck-feats",
  "ls:mc-retained-progress:old",
  "ls:mc-unlocks",
];

function expectFileSaves(local: FakeLocal) {
  expect(Object.keys(savesOf(local))).toEqual(FILE_KEYS);
  expect(local.gameCommands("kept")).toEqual(["file0", "file1"]);
  expect(JSON.parse(local.values.get("ls:mc-unlocks") as string).heroIds).toEqual(["filehero"]);
}

describe("replaceSaveData", () => {
  test("both devices and the account end with the file's saves; settings and mods stay", async () => {
    const { a, b, server } = await twoDevices();
    expect(await replaceSaveData(await theFile(), deps(a))).toEqual({
      ok: true,
      games: 1,
      campaigns: 1,
      decks: 1,
      copiesSkipped: 0,
    });
    expect(a.applied.count).toBeGreaterThan(0);
    expect(a.staging.value).toBeNull();
    await sync(b);
    for (const d of [a, b]) {
      expectFileSaves(d.local);
      expect(d.local.values.get("ls:mc-setting:darkMode")).toBe("true");
      expect(d.local.values.has("ls:mc-installed-mod:mymod")).toBe(true);
      expect(d.local.values.has("ls:mc-installed-mod:filemod")).toBe(false);
    }
    expect(a.local.values.get("ls:mc-settings")).toBe("device settings");
    // This device's switches stay, the file's do not come.
    const picks = JSON.parse(a.local.values.get("ls:mc-unlocks") as string);
    expect(picks.freePicks).toBe(true);
    expect(picks.unlockAll).toBeUndefined();
    // A new device sees the same.
    const c = device(server);
    await signIn(c);
    expectFileSaves(c.local);
  });

  test("a second replace with the same file writes nothing", async () => {
    const { a, server } = await twoDevices();
    const file = await theFile();
    await replaceSaveData(file, deps(a));
    const cursor = server.cursor;
    expect((await replaceSaveData(file, deps(a))).ok).toBe(true);
    expect(server.cursor).toBe(cursor);
  });

  test("what another device saved and this one had not seen is replaced too", async () => {
    const { a, b } = await twoDevices();
    b.local.setDeck("late", "Saved on B", 8000);
    await sync(b);
    await replaceSaveData(await theFile(), deps(a));
    await sync(b);
    expectFileSaves(a.local);
    expectFileSaves(b.local);
  });

  test("another device's unsent new save joins the file's; its open game waits, then goes", async () => {
    const { a, b } = await twoDevices();
    b.local.setDeck("new", "Made offline", 9000);
    b.local.open = "extra";
    await replaceSaveData(await theFile(), deps(a));
    await sync(b);
    expect(b.local.values.has("game:extra:meta")).toBe(true);
    expect(b.local.values.has("db:mc-decks:decks:new")).toBe(true);
    b.local.open = null;
    await sync(b);
    await sync(a);
    expect(b.local.values.has("game:extra:meta")).toBe(false);
    expect(a.local.values.has("db:mc-decks:decks:new")).toBe(true);
  });

  test("a turn taken on a deleted game elsewhere brings it back: an edit beats a delete", async () => {
    const { a, b } = await twoDevices();
    b.local.open = "extra";
    await replaceSaveData(await theFile(), deps(a));
    await b.local.setGame("extra", 5, { updatedAt: 9000 });
    await sync(b);
    b.local.open = null;
    await sync(b);
    await sync(a);
    expect(b.local.gameCommands("extra")).toHaveLength(5);
    expect(a.local.gameCommands("extra")).toHaveLength(5);
  });

  test("offline: refused with nothing changed", async () => {
    const { a, server } = await twoDevices();
    const before = new Map(a.local.values);
    server.down = true;
    expect(await replaceSaveData(await theFile(), deps(a))).toEqual({ ok: false, reason: "offline" });
    expect(a.local.values).toEqual(before);
    expect(a.staging.value).toBeNull();
  });

  test("a game open here, or another tab, is refused", async () => {
    const { a } = await twoDevices();
    const before = new Map(a.local.values);
    const file = await theFile();
    expect(await replaceSaveData(file, deps(a, { otherPagesOpen: async () => true }))).toEqual({
      ok: false,
      reason: "game-open",
    });
    a.local.open = "extra";
    expect(await replaceSaveData(file, deps(a))).toEqual({ ok: false, reason: "game-open" });
    expect(a.local.values).toEqual(before);
  });

  test("an empty file, settings, mods or kept progress alone, is refused", async () => {
    const { a } = await twoDevices();
    const before = new Map(a.local.values);
    for (const file of [
      await fileOf({}),
      await fileOf({}, { "mc-unlocks": unlocks(["x"]), "mc-settings": "{}" }),
      await fileOf({}, { "mc-retained-progress:old": '{"id":"old"}' }),
    ]) {
      expect(await replaceSaveData(file, deps(a))).toEqual({ ok: false, reason: "empty" });
    }
    expect(a.local.values).toEqual(before);
  });

  test("a device with no account link (signed out, or a recovery code) is refused", async () => {
    const d = device(new FakeServer());
    await seed(d.local);
    const before = new Map(d.local.values);
    expect(await replaceSaveData(await theFile(), deps(d))).toEqual({ ok: false, reason: "failed" });
    expect(d.local.values).toEqual(before);
  });

  test("a game a newer build wrote cannot be sent, so the file is refused", async () => {
    const { a } = await twoDevices();
    const file = await fileOf(game("g", 1, { lastPlayedOn: { appVersion: "999.0.0" } }));
    expect(await replaceSaveData(file, deps(a))).toEqual({ ok: false, reason: "newer" });
  });

  test("storage failing mid-write puts the saves and the sync state back", async () => {
    const { a, server } = await twoDevices();
    const before = new Map(a.local.values);
    const entries = new Map(a.state.map);
    const apply = a.local.apply.bind(a.local);
    let fail = true;
    a.local.apply = async (write, deleted) => {
      if (!fail) return apply(write, deleted);
      fail = false;
      await apply(write.slice(0, 2), deleted.slice(0, 3));
      throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
    };
    const cursor = server.cursor;
    expect(await replaceSaveData(await theFile(), deps(a))).toEqual({ ok: false, reason: "storage" });
    expect(a.local.values).toEqual(before);
    expect(a.state.map).toEqual(entries);
    expect(a.staging.value).toBeNull();
    await sync(a);
    expect(server.cursor).toBe(cursor);
  });

  test("a staging that cannot be written changes nothing", async () => {
    const { a } = await twoDevices();
    const before = new Map(a.local.values);
    a.staging.recordWrites = async () => {
      throw new Error("full");
    };
    expect(await replaceSaveData(await theFile(), deps(a))).toEqual({ ok: false, reason: "storage" });
    expect(a.local.values).toEqual(before);
    expect(a.staging.value).toBeNull();
  });

  /** The app closed: the call never returns, and a new service starts over the same storage. */
  async function restart(a: ReturnType<typeof device>, local: FakeLocal = a.local) {
    const next = device(a.server, { local, state: a.state, storage: a.storage, staging: a.staging });
    await next.service.start();
    await settleRuns();
    return next;
  }

  const hang = () => new Promise<never>(() => {});

  for (const [name, stage] of [
    ["before the first write", (d: ReturnType<typeof device>) => void (d.local.apply = hang)],
    [
      "half way through the write",
      (d: ReturnType<typeof device>) => {
        const apply = d.local.apply.bind(d.local);
        d.local.apply = async (write, deleted) => {
          await apply(write.slice(0, 3), deleted.slice(0, 2));
          return hang();
        };
      },
    ],
    ["after the write, before the commit", (d: ReturnType<typeof device>) => void (d.staging.commit = hang)],
  ] as const) {
    test(`closed ${name}: the next start puts the old saves back`, async () => {
      const { a, server } = await twoDevices();
      const before = new Map(a.local.values);
      const cursor = server.cursor;
      const original = { apply: a.local.apply, commit: a.staging.commit };
      stage(a);
      void replaceSaveData(await theFile(), deps(a));
      await settleRuns();
      expect(a.staging.value).not.toBeNull();
      Object.assign(a.local, { apply: original.apply });
      Object.assign(a.staging, { commit: original.commit });
      const next = await restart(a);
      expect(next.local.values).toEqual(before);
      expect(a.staging.value).toBeNull();
      expect(next.service.hasAccountLink()).toBe(true);
      await sync(next);
      expect(server.cursor).toBe(cursor);
    });
  }

  test("closed after the commit, before the push: the next start sends the file's saves", async () => {
    const { a, b, server } = await twoDevices();
    const commit = a.staging.commit.bind(a.staging);
    a.staging.commit = async (operation) => {
      await commit(operation);
      server.down = true;
    };
    void replaceSaveData(await theFile(), deps(a));
    await settleRuns();
    server.down = false;
    const next = await restart(a);
    await sync(next);
    await sync(b);
    expectFileSaves(next.local);
    expectFileSaves(b.local);
  });

  test("a push that fails half way is finished by a later sync", async () => {
    const { a, b, server } = await twoDevices();
    server.failBatchNumber = server.calls.batch + 1;
    expect((await replaceSaveData(await theFile(), deps(a))).ok).toBe(true);
    await sync(a);
    await sync(b);
    expectFileSaves(a.local);
    expectFileSaves(b.local);
  });

  test("a save that cannot be put back keeps the journal, stops sync, and is restored at the next start", async () => {
    const { a, server } = await twoDevices();
    const before = new Map(a.local.values);
    const cursor = server.cursor;
    const apply = a.local.apply;
    a.local.apply = async (write, deleted) => {
      await apply.call(a.local, write.slice(0, 1), deleted.slice(0, 1));
      a.local.apply = async () => {
        throw new Error("full");
      };
      throw new Error("full");
    };
    expect(await replaceSaveData(await theFile(), deps(a))).toEqual({ ok: false, reason: "storage" });
    expect(a.staging.value).not.toBeNull();
    await sync(a);
    expect(server.cursor).toBe(cursor);
    a.local.apply = apply;
    // Made after the failure, so not the replace's to undo.
    a.local.setDeck("after", "Made since", 9000);
    const next = await restart(a);
    expect(next.local.values.has("db:mc-decks:decks:after")).toBe(true);
    next.local.values.delete("db:mc-decks:decks:after");
    expect(next.local.values).toEqual(before);
  });

  test("a journal left when the player has since signed out restores the saves and no session", async () => {
    const { a } = await twoDevices();
    const before = new Map(a.local.values);
    const apply = a.local.apply;
    a.local.apply = async (write, deleted) => {
      await apply.call(a.local, write, deleted);
      return hang();
    };
    void replaceSaveData(await theFile(), deps(a));
    await settleRuns();
    a.local.apply = apply;
    a.storage.removeItem("mcsync.account");
    const next = await restart(a);
    expect(next.local.values).toEqual(before);
    expect(next.service.isOn()).toBe(false);
    expect(a.state.map.size).toBe(0);
  });
});

describe("replaceSaveData and campaign runs sync holds apart", () => {
  test("a run kept in the account behind this device's online copy is deleted there too", async () => {
    const { a, b } = await twoDevices();
    const key = "db:mc-campaigns:campaigns:mc";
    const entry = a.state.map.get(key)!;
    a.local.values.delete(key);
    a.state.map.set(key, { ...entry, hash: "", stamp: 0, deleted: true, kept: true });
    expect((await replaceSaveData(await theFile(), deps(a))).ok).toBe(true);
    await sync(b);
    expect(b.local.values.has(key)).toBe(false);
    expect(a.state.map.get(key)?.kept).toBeUndefined();
  });
});

describe("replaceSaveData over the real stores", () => {
  const real = async (rows: Rows) => {
    const factory = await idb(rows);
    const storage = new MapStorage();
    const local = new IdbLocalSaveData({ indexedDB: factory, localStorage: storage, openGameId: () => null });
    const d = device(new FakeServer(), { local, storage });
    return { ...d, local, factory };
  };
  const all = async (factory: IDBFactory, database: string, store: string) => {
    const db = await open(
      factory,
      SAVED_DATABASES.find((spec) => spec.name === database)!,
    );
    try {
      return await settle(db.transaction(store, "readonly").objectStore(store).getAll());
    } finally {
      db.close();
    }
  };
  const copy = (id: string, revision: number) => ({
    id,
    campaignId: "trors",
    revision,
    writeId: `w${revision}`,
    online: {
      role: "copy",
      runId: id,
      stamp: { branch: id, rev: revision, writeId: `w${revision}`, ancestry: [] },
      receivedAt: 1,
      cloudRun: "held",
    },
  });

  test("the file's own run takes the place of an online copy, and its copies go in up to the cap", async () => {
    const d = await real({ campaigns: [copy("run", 1)] });
    saveAccountSession(d.storage as MapStorage, SESSION);
    expect(await d.service.linkAccount(await accountCredentials(SESSION))).toBe("linked");
    await settleRuns();
    const theirs = Array.from({ length: MAX_ONLINE_COPIES + 1 }, (_, i) => copy(`theirs${i}`, 1));
    const file = await fileOf({ campaigns: [{ id: "run", campaignId: "trors" }, ...theirs] });
    const result = await replaceSaveData(file, deps(d as never, { indexedDB: d.factory }));
    expect(result).toEqual({ ok: true, games: 0, campaigns: 1 + MAX_ONLINE_COPIES, decks: 0, copiesSkipped: 1 });
    const runs = (await all(d.factory, "mc-campaigns", "campaigns")) as { id: string; online?: object }[];
    expect(runs.find((row) => row.id === "run")?.online).toBeUndefined();
    expect(runs.filter((row) => row.online)).toHaveLength(MAX_ONLINE_COPIES);
    expect(d.server.liveCount()).toBe(1);
  });

  test("the confirm counts this device's saves but the online copies it keeps", async () => {
    const factory = await idb({ ...game("g", 1), decks: [{ id: "d" }], campaigns: [{ id: "c" }, copy("held", 1)] });
    expect(await replaceWouldDelete(factory)).toEqual({ games: 1, campaigns: 1, decks: 1 });
  });

  test("games, rows and copies are written as sync reads them back", async () => {
    const d = await real({
      ...game("kept", 200),
      decks: [{ id: "mine" }],
      campaigns: [copy("held", 1)],
    });
    saveAccountSession(d.storage as MapStorage, SESSION);
    expect(await d.service.linkAccount(await accountCredentials(SESSION))).toBe("linked");
    await settleRuns();
    const file = await fileOf(
      { ...game("kept", 2), ...{ decks: [{ id: "a/#b" }] }, campaigns: [{ id: "c", campaignId: "trors" }] },
      { "mc-deck-feats": '{"feat":true}' },
    );
    const result = await replaceSaveData(file, deps(d as never, { indexedDB: d.factory }));
    expect(result).toEqual({ ok: true, games: 1, campaigns: 1, decks: 1, copiesSkipped: 0 });
    expect(await all(d.factory, "mc-saves", "commands")).toHaveLength(2);
    expect(await all(d.factory, "mc-decks", "decks")).toEqual([{ id: "a/#b" }]);
    const runs = (await all(d.factory, "mc-campaigns", "campaigns")) as { id: string }[];
    expect(runs.map((row) => row.id)).toEqual(["c", "held"]);
    expect(d.storage.getItem("mc-deck-feats")).toBe('{"feat":true}');
    // Read back, everything hashes as planned: nothing is left to push.
    const cursor = d.server.cursor;
    await sync(d as never);
    expect(d.server.cursor).toBe(cursor);
  });
});
