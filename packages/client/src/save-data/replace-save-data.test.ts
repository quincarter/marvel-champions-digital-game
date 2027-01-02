import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { parseGuidePrefs } from "../guide/guide-prefs.js";
import { sealRecord } from "../sync/sync-records.js";
import { hashValue } from "../sync/sync-local.js";
import { accountCredentials, loadAccountSession, saveAccountSession } from "../sync/account/account-session.js";
import { FakeLocal, FakeServer, FakeState } from "../sync/sync-fakes.js";
import { IdbLocalSaveData } from "../sync/sync-local.js";
import { MemoryReplaceStaging } from "../sync/sync-replace-staging.js";
import { SyncService, type LinkLocks } from "../sync/sync-service.js";
import type { ReplaceableLocalSaveData } from "../sync/sync-types.js";
import { MAX_ONLINE_COPIES } from "../engine/campaign-storage.js";
import { SESSION_LOCK } from "./session-gate.js";
import { SAVED_DATABASES } from "./databases.js";
import { otherPagesOpen, replaceSaveData, replaceWouldDelete, type ReplaceSaveDataDeps } from "./replace-save-data.js";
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
  locks?: LinkLocks;
}

/** A signed-in device over the shared fake server. */
function device(server: FakeServer, over: Over = {}) {
  const storage = over.storage ?? new MapStorage();
  const local = (over.local ?? new FakeLocal()) as FakeLocal;
  const state = over.state ?? new FakeState();
  const staging = over.staging ?? new MemoryReplaceStaging();
  const applied = { count: 0 };
  const service = new SyncService({
    locks: over.locks ?? soloLocks,
    storage,
    local,
    state,
    replaceStaging: staging,
    engineApi: server.api,
    api: {
      createSpace: server.api.createSpace,
      spaceInfo: async () => ({ ok: true, info: server.info() }),
      deleteSpace: vi.fn(),
    },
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
  local.values.set(
    "ls:mc-unlocks",
    unlocks(["minehero"], { freePicks: true, freePicksSwitches: { "hero:mine": { on: true, at: 0 } } }),
  );
  local.values.set("ls:mc-achievements-seen", '["a"]');
  local.values.set("ls:mc-dossier-seen", '{"fc":{"log":5}}');
  local.values.set("ls:mc-story-pages-seen", '{"fc":["stone"]}');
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

/** Text gzip can't shrink much, the same every run. */
const noise = (seed: number, length = 20_000) => {
  let n = seed + 1;
  return Array.from({ length }, () => (n = (n * 48271) % 2147483647).toString(36).slice(-1)).join("");
};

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
  test("having finished the first tutorial, and the one left partway, come from the file, not from this device (#1753)", async () => {
    const lessonsDone = [
      "how-to-win",
      "paying-for-cards",
      "hero-and-alter-ego",
      "villain-phase",
      "threat-and-thwarting",
    ];
    const old = JSON.stringify({ version: 1, tutorial: { lessonsDone, finished: true } });
    const credited = async (mine: string, entries: Record<string, string>) => {
      const a = device(new FakeServer());
      a.local.values.set("ls:mc-guide", mine);
      await signIn(a);
      const file = await fileOf(game("kept", 2), entries);
      expect(await replaceSaveData(file, undefined, deps(a))).toMatchObject({ ok: true });
      return parseGuidePrefs(a.local.values.get("ls:mc-guide") as string).tutorial;
    };
    const run = { gameId: "kept", lessonsDone: ["how-to-win"], over: false };
    const halfway = JSON.stringify({ version: 2, tutorial: { lessonsDone: [], run } });
    expect(await credited(old, {})).toMatchObject({ finishedFirst: false });
    expect(await credited(JSON.stringify({ version: 2 }), { "mc-guide": old })).toMatchObject({ finishedFirst: true });
    expect(await credited(old, { "mc-guide": halfway })).toMatchObject({ run });
    expect(await credited(halfway, { "mc-guide": old })).toMatchObject({ run: null });
  });

  test("both devices and the account end with the file's saves; settings and mods stay", async () => {
    const { a, b, server } = await twoDevices();
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({
      ok: true,
      games: 1,
      campaigns: 1,
      decks: 1,
      copiesSkipped: 0,
      uploaded: true,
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
    // Its switches hold what was earned before the replace; they are made again from the file's progress (#1833).
    expect(picks.freePicksSwitches).toBeUndefined();
    // A new device sees the same.
    const c = device(server);
    await signIn(c);
    expectFileSaves(c.local);
  });

  test("with Free picks on here and in the file, the file's own switches come with its progress (#1833)", async () => {
    const { a } = await twoDevices();
    const file = await theFile();
    const freePicksSwitches = { "hero:closed": { on: false, at: 7 } };
    const saved = unlocks(["filehero"], { freePicks: true, freePicksSwitches });
    await replaceSaveData({ ...file, localStorage: { ...file.localStorage, "mc-unlocks": saved } }, undefined, deps(a));
    expect(JSON.parse(a.local.values.get("ls:mc-unlocks") as string)).toMatchObject({
      heroIds: ["filehero"],
      freePicksSwitches,
    });
  });

  test("a second replace with the same file writes nothing", async () => {
    const { a, server } = await twoDevices();
    const file = await theFile();
    await replaceSaveData(file, undefined, deps(a));
    const cursor = server.cursor;
    expect((await replaceSaveData(file, undefined, deps(a))).ok).toBe(true);
    expect(server.cursor).toBe(cursor);
  });

  test("what another device saved and this one had not seen is replaced too", async () => {
    const { a, b } = await twoDevices();
    b.local.setDeck("late", "Saved on B", 8000);
    await sync(b);
    await replaceSaveData(await theFile(), undefined, deps(a));
    await sync(b);
    expectFileSaves(a.local);
    expectFileSaves(b.local);
  });

  test("another device's unsent new save joins the file's; its open game waits, then goes", async () => {
    const { a, b } = await twoDevices();
    b.local.setDeck("new", "Made offline", 9000);
    b.local.open = "extra";
    await replaceSaveData(await theFile(), undefined, deps(a));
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
    await replaceSaveData(await theFile(), undefined, deps(a));
    await b.local.setGame("extra", 5, { updatedAt: 9000 });
    await sync(b);
    b.local.open = null;
    await sync(b);
    await sync(a);
    expect(b.local.gameCommands("extra")).toHaveLength(5);
    expect(a.local.gameCommands("extra")).toHaveLength(5);
  });

  test("two rows of one command in the file keep one", async () => {
    const { a } = await twoDevices();
    const file = await theFile();
    const commands = file.databases!["mc-saves"]!.stores.commands!;
    (commands as unknown[]).push({ ...(commands[0] as object) });
    await replaceSaveData(file, undefined, deps(a));
    expect(a.local.gameCommands("kept")).toEqual(["file0", "file1"]);
  });

  test("offline: refused with nothing changed", async () => {
    const { a, server } = await twoDevices();
    const before = new Map(a.local.values);
    server.down = true;
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({ ok: false, reason: "offline" });
    expect(a.local.values).toEqual(before);
    expect(a.staging.value).toBeNull();
  });

  test("a game open here, or another tab, is refused", async () => {
    const { a } = await twoDevices();
    const before = new Map(a.local.values);
    const file = await theFile();
    expect(await replaceSaveData(file, undefined, deps(a, { otherPagesOpen: async () => true }))).toEqual({
      ok: false,
      reason: "game-open",
    });
    a.local.open = "extra";
    expect(await replaceSaveData(file, undefined, deps(a))).toEqual({ ok: false, reason: "game-open" });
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
      expect(await replaceSaveData(file, undefined, deps(a))).toEqual({ ok: false, reason: "empty" });
    }
    expect(a.local.values).toEqual(before);
  });

  test("a device with no account link (signed out, or a recovery code) is refused", async () => {
    const d = device(new FakeServer());
    await seed(d.local);
    const before = new Map(d.local.values);
    expect(await replaceSaveData(await theFile(), undefined, deps(d))).toEqual({ ok: false, reason: "failed" });
    expect(d.local.values).toEqual(before);
  });

  test("a game a newer build wrote cannot be sent, so the file is refused", async () => {
    const { a } = await twoDevices();
    const file = await fileOf(game("g", 1, { lastPlayedOn: { appVersion: "999.0.0" } }));
    expect(await replaceSaveData(file, undefined, deps(a))).toEqual({ ok: false, reason: "newer" });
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
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({ ok: false, reason: "storage" });
    expect(a.local.values).toEqual(before);
    expect(a.state.map).toEqual(entries);
    expect(a.staging.value).toBeNull();
    await sync(a);
    expect(server.cursor).toBe(cursor);
  });

  test("a write that fails for another reason is not called a full disk", async () => {
    const { a } = await twoDevices();
    const apply = a.local.apply.bind(a.local);
    a.local.apply = async () => {
      a.local.apply = apply;
      throw new Error("broken");
    };
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({ ok: false, reason: "failed" });
  });

  test("a staging that cannot be written changes nothing", async () => {
    const { a } = await twoDevices();
    const before = new Map(a.local.values);
    a.staging.recordWrites = async () => {
      throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
    };
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({ ok: false, reason: "storage" });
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
      void replaceSaveData(await theFile(), undefined, deps(a));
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
    void replaceSaveData(await theFile(), undefined, deps(a));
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
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toMatchObject({ ok: true, uploaded: false });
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
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({
      ok: false,
      reason: "recovery-pending",
    });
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
    void replaceSaveData(await theFile(), undefined, deps(a));
    await settleRuns();
    a.local.apply = apply;
    a.storage.removeItem("mcsync.account");
    const next = await restart(a);
    expect(next.local.values).toEqual(before);
    expect(next.service.isOn()).toBe(false);
    expect(a.state.map.size).toBe(0);
  });
});

describe("what the player is asked", () => {
  test("counts after a sync, so what another device saved is in the numbers", async () => {
    const { a, b } = await twoDevices();
    b.local.setDeck("late", "Saved on B", 8000);
    await b.local.setGame("lateGame", 2, { updatedAt: 8000 });
    await sync(b);
    const found = await replaceWouldDelete(await theFile(), deps(a));
    expect(found).toMatchObject({ ok: true, games: 3, campaigns: 1, decks: 2 });
    expect(a.local.values.has("db:mc-decks:decks:late")).toBe(true);
    expect(a.staging.value).toBeNull();
  });

  test("a save that arrived since the question refuses the replace", async () => {
    const { a, b } = await twoDevices();
    const file = await theFile();
    const asked = await replaceWouldDelete(file, deps(a));
    if (!asked.ok) throw new Error(asked.reason);
    b.local.setDeck("late", "Saved on B", 8000);
    await sync(b);
    const result = await replaceSaveData(file, asked.shown, deps(a));
    expect(result).toEqual({ ok: false, reason: "saves-changed" });
    expect(a.local.values.has("game:extra:meta")).toBe(true);
    const again = await replaceWouldDelete(file, deps(a));
    if (!again.ok) throw new Error(again.reason);
    expect(again.decks).toBe(2);
    expect((await replaceSaveData(file, again.shown, deps(a))).ok).toBe(true);
  });

  test("a save made between the reading and the write is kept, and the replace refused", async () => {
    const { a } = await twoDevices();
    const recordWrites = a.staging.recordWrites.bind(a.staging);
    a.staging.recordWrites = async (writes, operation) => {
      await a.local.setGame("extra", 4, { updatedAt: 9000 });
      return recordWrites(writes, operation);
    };
    const before = savesOf(a.local);
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({
      ok: false,
      reason: "saves-changed",
    });
    expect(a.local.gameCommands("extra")).toHaveLength(4);
    expect(a.local.gameCommands("kept")).toEqual(Array.from({ length: 90 }, (_, i) => `c${i}`));
    expect(Object.keys(savesOf(a.local))).toEqual(Object.keys(before));
    expect(a.staging.value).toBeNull();
  });

  test("refused when nothing can tell whether another page is open", async () => {
    const { a } = await twoDevices();
    const found = await replaceSaveData(await theFile(), undefined, deps(a, { otherPagesOpen: async () => null }));
    expect(found).toEqual({ ok: false, reason: "unknown-pages" });
  });

  test("a game opened while the replace was syncing refuses it", async () => {
    const { a } = await twoDevices();
    let asked = 0;
    const found = await replaceSaveData(
      await theFile(),
      undefined,
      deps(a, { otherPagesOpen: async () => asked++ > 0 }),
    );
    expect(found).toEqual({ ok: false, reason: "game-open" });
    expect(a.local.values.has("game:extra:meta")).toBe(true);
  });

  test("an account with a record this version cannot read refuses it", async () => {
    const { a, b, server } = await twoDevices();
    b.local.setDeck("late", "Saved on B", 8000);
    await sync(b);
    server.records.set("damaged", { version: ++server.cursor, deleted: false, data: "AAAA" });
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({ ok: false, reason: "failed" });
    // What the sync brought stays; nothing was replaced.
    expect(a.local.values.has("game:extra:meta")).toBe(true);
    expect(a.local.values.has("db:mc-decks:decks:fd")).toBe(false);
  });
});

describe("an account a sync cannot take in whole", () => {
  /** Puts a record in the account that only the server has, as another device's upload would. */
  const upload = async (server: FakeServer, key: string, value: unknown, db?: number) => {
    const creds = await accountCredentials(SESSION);
    const writer = { app: "999.0.0", content: "pool-999.0.0" };
    const sealed = await sealRecord(creds, key, value, 90, db === undefined ? {} : { writer, db });
    server.records.set(sealed.recordKey, { version: ++server.cursor, deleted: false, data: sealed.data });
  };
  const refusedUntouched = async (a: ReturnType<typeof device>, reason: string) => {
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({ ok: false, reason });
    expect(a.local.values.has("game:extra:meta")).toBe(true);
    expect(a.local.values.has("db:mc-decks:decks:fd")).toBe(false);
  };

  test("a game still uploading from elsewhere refuses it", async () => {
    const { a, server } = await twoDevices();
    const logHash = await hashValue([["game:half:log:0", await hashValue({ commands: ["h0"] })]]);
    await upload(server, "game:half:meta", { id: "half", updatedAt: 70, commandCount: 1, status: "active", logHash });
    await refusedUntouched(a, "busy");
  });

  test("a save only a newer build can read refuses it", async () => {
    const { a, server } = await twoDevices();
    await upload(server, "db:mc-decks:decks:newer", { id: "newer", name: "Newer" }, 999);
    await refusedUntouched(a, "failed");
  });

  test("signing out while it syncs refuses it", async () => {
    const { a, server } = await twoDevices();
    const api = server.api as { changes: typeof server.api.changes };
    const changes = api.changes;
    api.changes = async (creds, since) => {
      const found = await changes(creds, since);
      a.storage.removeItem("mcsync.account");
      return found;
    };
    await refusedUntouched(a, "failed");
  });
});

describe("page counting", () => {
  const locks = (held: number) =>
    ({ query: async () => ({ held: Array.from({ length: held }, () => ({ name: SESSION_LOCK })) }) }) as never;

  test("is unknown without locks or without a count of pages, and never guessed as one", async () => {
    expect(await otherPagesOpen({ native: false, locks: undefined, pages: async () => 1 })).toBeNull();
    expect(await otherPagesOpen({ native: false, locks: locks(1), pages: async () => null })).toBeNull();
    expect(await otherPagesOpen({ native: false, locks: locks(1), pages: async () => 1 })).toBe(false);
    expect(await otherPagesOpen({ native: false, locks: locks(2), pages: async () => null })).toBe(true);
    expect(await otherPagesOpen({ native: true, locks: undefined, pages: async () => null })).toBe(false);
  });
});

describe("replacing an account near its space cap", () => {
  const newDeck = (i: number) => `new${String(i).padStart(3, "0")}`;
  /** An account most of the way to its cap: the new saves fit only once the old are gone. */
  async function nearlyFull() {
    const two = await twoDevices();
    for (let i = 0; i < 6; i++) two.a.local.setDeck(`old${i}`, noise(i), 8000 + i);
    await sync(two.a);
    await sync(two.b);
    two.server.maxBytes = Math.round(two.server.bytes() * 1.4);
    const file = await fileOf({
      // More than one batch of them: in the ordinary order the first would fill the space before the old ones go.
      decks: Array.from({ length: 110 }, (_, i) => ({ id: newDeck(i), name: noise(100 + i, 800) })),
    });
    return { ...two, file };
  }
  const deckIds = (local: FakeLocal) => [...local.values.keys()].filter((key) => key.startsWith("db:mc-decks")).sort();
  const NEW = Array.from({ length: 110 }, (_, i) => `db:mc-decks:decks:${newDeck(i)}`);

  test("deletions go first, so it is taken", async () => {
    const { a, b, file } = await nearlyFull();
    expect(await replaceSaveData(file, undefined, deps(a))).toMatchObject({ ok: true, uploaded: true });
    await sync(b);
    expect(deckIds(b.local)).toEqual(NEW);
  });

  test("a run stopped after the deletions is finished by a later one", async () => {
    const { a, b, server, file } = await nearlyFull();
    // Refused, then the deletions, then the write that never arrives.
    server.failBatchNumber = server.calls.batch + 3;
    expect(await replaceSaveData(file, undefined, deps(a))).toMatchObject({ ok: true, uploaded: false });
    await sync(a);
    await sync(b);
    expect(deckIds(b.local)).toEqual(NEW);
  });

  test("a file too big for the space even alone is refused before anything changes", async () => {
    const { a, server, file } = await nearlyFull();
    server.maxBytes = 50_000;
    const before = new Map(a.local.values);
    expect(await replaceSaveData(file, undefined, deps(a))).toEqual({ ok: false, reason: "too-large" });
    expect(a.local.values).toEqual(before);
    expect(await replaceWouldDelete(file, deps(a))).toEqual({ ok: false, reason: "too-large" });
  });
});

/** The ids of the games a recovery brought back beside one played since. */
const keptCopies = (local: FakeLocal) =>
  [...local.values.keys()].flatMap((key) => /^game:(kept-.+):meta$/.exec(key)?.[1] ?? []);

describe("a recovery that runs again", () => {
  /** The write fails and so does the undo, then the player plays on. */
  async function failedThenPlayed() {
    const two = await twoDevices();
    const { a } = two;
    const apply = a.local.apply;
    a.local.apply = async (write, deleted) => {
      if (write.length === 0) return apply.call(a.local, write, deleted);
      await apply.call(a.local, write, []);
      a.local.apply = async () => {
        throw new Error("broken");
      };
      throw new Error("broken");
    };
    await replaceSaveData(await theFile(), undefined, deps(a));
    a.local.apply = apply;
    await a.local.setGame("kept", 3, { tag: "file", updatedAt: 9000 });
    return two;
  }
  const start = async (a: ReturnType<typeof device>) => {
    const next = device(a.server, { local: a.local, state: a.state, storage: a.storage, staging: a.staging });
    await next.service.start();
    await settleRuns();
    return next;
  };

  test("three failed starts leave one copy, and what was played on it stays", async () => {
    const { a } = await failedThenPlayed();
    const setMeta = a.state.setMeta.bind(a.state);
    a.state.setMeta = async () => {
      throw new Error("broken");
    };
    await start(a);
    const [copy] = keptCopies(a.local);
    await a.local.setGame(copy!, 91, { updatedAt: 9500 });
    await start(a);
    await start(a);
    expect(a.staging.value).not.toBeNull();
    a.state.setMeta = setMeta;
    await start(a);
    expect(a.staging.value).toBeNull();
    expect(keptCopies(a.local)).toEqual([copy]);
    expect(a.local.gameCommands(copy!)).toHaveLength(91);
  });

  test("a game open and still as it was gets no copy", async () => {
    const { a } = await twoDevices();
    const before = new Map(a.local.values);
    const apply = a.local.apply;
    a.local.apply = async () => new Promise<never>(() => {});
    void replaceSaveData(await theFile(), undefined, deps(a));
    await settleRuns();
    a.local.apply = apply;
    a.local.open = "extra";
    await start(a);
    expect(a.local.values).toEqual(before);
  });
});

describe("a removed game and what it earned", () => {
  const KEPT = "ls:mc-retained-progress:extra";
  const noisyDecks = (local: FakeLocal, count: number) => {
    for (let i = 0; i < count; i++) local.setDeck(`big${i}`, noise(200 + i), 9000 + i);
  };
  const remove = (local: FakeLocal, row = '{"id":"extra"}') => {
    for (const key of [...local.values.keys()]) if (key.startsWith("game:extra:")) local.values.delete(key);
    local.values.set(KEPT, row);
  };

  /** Cuts the connection at A's first batch, then its second, and so on, until a sync gets through. */
  async function dropAfterEachBatch(change: (a: ReturnType<typeof device>) => void) {
    for (let nth = 1; ; nth++) {
      const { a, b, server } = await twoDevices();
      change(a);
      server.failBatchNumber = server.calls.batch + nth;
      const run = await sync(a);
      server.failBatchNumber = null;
      await sync(b);
      const gone = !b.local.values.has("game:extra:meta");
      expect({ nth, lost: gone && !b.local.values.has(KEPT) }).toEqual({ nth, lost: false });
      if (run?.ok || (run && run.failure.kind !== "unavailable")) return { a, b, server, batches: nth - 1 };
    }
  }

  test("an ordinary push sends the progress no later than the deletion", async () => {
    const { b, batches } = await dropAfterEachBatch((a) => {
      remove(a.local);
      for (let i = 0; i < 120; i++) a.local.setDeck(`d${i}`, "d", 9000 + i);
    });
    expect(batches).toBeGreaterThan(1);
    expect(b.local.values.has("game:extra:meta")).toBe(false);
    expect(b.local.values.has(KEPT)).toBe(true);
  });

  test("so does a push into a full space, deletions first", async () => {
    const { b, batches } = await dropAfterEachBatch((a) => {
      a.server.maxBytes = a.server.bytes() + 200;
      remove(a.local);
      noisyDecks(a.local, 6);
    });
    expect(batches).toBeGreaterThan(1);
    expect(b.local.values.has("game:extra:meta")).toBe(false);
    expect(b.local.values.has(KEPT)).toBe(true);
  });

  test("where the progress does not fit, the game is not removed without it", async () => {
    const { a, b, server } = await twoDevices();
    server.maxBytes = server.bytes() + 200;
    remove(a.local, noise(7));
    expect(await sync(a)).toMatchObject({ ok: false, failure: { kind: "space-full" } });
    await sync(b);
    expect(b.local.values.has("game:extra:meta")).toBe(true);
  });

  test("what is left of a half-removed game still goes first", async () => {
    const { a, server } = await twoDevices();
    remove(a.local);
    const meta = a.state.map.get("game:extra:meta")!;
    a.state.map.set("game:extra:meta", { ...meta, deleted: true, hash: "", stamp: 0 });
    server.records.set(meta.recordKey, { version: meta.version, deleted: true });
    server.maxBytes = server.bytes() + 200;
    noisyDecks(a.local, 6);
    await sync(a);
    const log = a.state.map.get("game:extra:log:0")!;
    expect(server.records.get(log.recordKey)?.deleted).toBe(true);
  });
});

describe("a full account with a change unsent", () => {
  test("can still be replaced", async () => {
    const { a, b, server } = await twoDevices();
    server.maxBytes = server.bytes() + 2000;
    a.local.setDeck("unsent", noise(3), 9000);
    expect(await sync(a)).toMatchObject({ ok: false, failure: { kind: "space-full" } });
    expect(await replaceWouldDelete(await theFile(), deps(a))).toMatchObject({ ok: true, decks: 2 });
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toMatchObject({ ok: true, uploaded: true });
    await sync(b);
    expectFileSaves(b.local);
  });
});

describe("a failed replace, then more play", () => {
  /** Write fails part way and so does the undo; the player plays on; the app starts again. */
  test("leaves a game played since whole and brings the replaced one back beside it", async () => {
    const { a } = await twoDevices();
    const apply = a.local.apply;
    a.local.apply = async (write, deleted) => {
      // The deletions go through as they are; the writing of the new records fails.
      if (write.length === 0) return apply.call(a.local, write, deleted);
      await apply.call(a.local, write, []);
      a.local.apply = async () => {
        throw new Error("broken");
      };
      throw new Error("broken");
    };
    expect(await replaceSaveData(await theFile(), undefined, deps(a))).toEqual({
      ok: false,
      reason: "recovery-pending",
    });
    a.local.apply = apply;
    await a.local.setGame("kept", 3, { tag: "file", updatedAt: 9000 });
    const played = a.local.gameCommands("kept");
    const next = device(a.server, { local: a.local, state: a.state, storage: a.storage, staging: a.staging });
    await next.service.start();
    await settleRuns();
    expect(next.local.gameCommands("kept")).toEqual(played);
    expect(next.local.gameCommands(keptCopies(next.local)[0]!)).toEqual(Array.from({ length: 90 }, (_, i) => `c${i}`));
    expect(next.local.values.has("db:mc-decks:decks:fd")).toBe(false);
    expect(a.staging.value).toBeNull();
  });
});

describe("a replace cut short, its recovery", () => {
  test("a recovery that cannot write keeps the journal and stops sync until it can", async () => {
    const { a, server } = await twoDevices();
    const before = new Map(a.local.values);
    const cursor = server.cursor;
    const apply = a.local.apply;
    a.local.apply = async (write, deleted) => {
      await apply.call(a.local, write, deleted);
      return new Promise<never>(() => {});
    };
    void replaceSaveData(await theFile(), undefined, deps(a));
    await settleRuns();
    a.local.apply = async () => {
      throw new Error("broken");
    };
    const stuck = device(server, { local: a.local, state: a.state, storage: a.storage, staging: a.staging });
    await stuck.service.start();
    await sync(stuck);
    expect(a.staging.value).not.toBeNull();
    expect(server.cursor).toBe(cursor);
    a.local.apply = apply;
    const next = device(server, { local: a.local, state: a.state, storage: a.storage, staging: a.staging });
    await next.service.start();
    await settleRuns();
    expect(next.local.values).toEqual(before);
    expect(a.staging.value).toBeNull();
  });

  test("another tab changing the link holds the replace off", async () => {
    const { a } = await twoDevices();
    const busy: LinkLocks = { request: async () => Promise.reject(new Error("held")) };
    const other = device(a.server, {
      local: a.local,
      state: a.state,
      storage: a.storage,
      staging: a.staging,
      locks: busy,
    });
    const before = new Map(a.local.values);
    expect(await replaceSaveData(await theFile(), undefined, deps(other))).toEqual({ ok: false, reason: "busy" });
    expect(a.local.values).toEqual(before);
  });
});

describe("replaceSaveData and campaign runs sync holds apart", () => {
  test("a run kept in the account behind this device's online copy is deleted there too", async () => {
    const { a, b } = await twoDevices();
    const key = "db:mc-campaigns:campaigns:mc";
    const entry = a.state.map.get(key)!;
    a.local.values.delete(key);
    a.state.map.set(key, { ...entry, hash: "", stamp: 0, deleted: true, kept: true });
    expect((await replaceSaveData(await theFile(), undefined, deps(a))).ok).toBe(true);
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
    const result = await replaceSaveData(file, undefined, deps(d as never, { indexedDB: d.factory }));
    expect(result).toEqual({
      ok: true,
      games: 0,
      campaigns: 1 + MAX_ONLINE_COPIES,
      decks: 0,
      copiesSkipped: 1,
      uploaded: true,
    });
    const runs = (await all(d.factory, "mc-campaigns", "campaigns")) as { id: string; online?: object }[];
    expect(runs.find((row) => row.id === "run")?.online).toBeUndefined();
    expect(runs.filter((row) => row.online)).toHaveLength(MAX_ONLINE_COPIES);
    expect(d.server.liveCount()).toBe(1);
  });

  const linked = async (rows: Rows) => {
    const d = await real(rows);
    saveAccountSession(d.storage as MapStorage, SESSION);
    expect(await d.service.linkAccount(await accountCredentials(SESSION))).toBe("linked");
    await settleRuns();
    return d;
  };
  const onlineMark = async (factory: IDBFactory) =>
    ((await all(factory, "mc-campaigns", "campaigns")) as { id: string; online?: object }[]).find(
      (row) => row.id === "run",
    )?.online;

  test("the file's own run over an online copy does not depend on the copies being stored after", async () => {
    const d = await linked({ campaigns: [copy("run", 1)] });
    const file = await fileOf({ campaigns: [{ id: "run", campaignId: "trors" }, copy("theirs", 1)] });
    const closed = { open: () => new Proxy({}, { set: () => true }) } as unknown as IDBFactory;
    void replaceSaveData(file, undefined, deps(d as never, { indexedDB: closed }));
    await settleRuns();
    expect(await onlineMark(d.factory)).toBeUndefined();
  });

  test("a replace undone puts the online copy its own run went over back", async () => {
    const d = await linked({ campaigns: [copy("run", 1)] });
    const before = await all(d.factory, "mc-campaigns", "campaigns");
    const apply = d.local.apply.bind(d.local);
    d.local.apply = async () => {
      d.local.apply = apply;
      throw new Error("broken");
    };
    const file = await fileOf({ campaigns: [{ id: "run", campaignId: "trors" }] });
    const result = await replaceSaveData(file, undefined, deps(d as never, { indexedDB: d.factory }));
    expect(result).toEqual({ ok: false, reason: "failed" });
    expect(await all(d.factory, "mc-campaigns", "campaigns")).toEqual(before);
  });

  test("the question counts what the account holds, online copies aside", async () => {
    const d = await linked({ ...game("g", 1), decks: [{ id: "d" }], campaigns: [{ id: "c" }, copy("held", 1)] });
    const found = await replaceWouldDelete(await theFile(), deps(d as never, { indexedDB: d.factory }));
    expect(found).toMatchObject({ ok: true, games: 1, campaigns: 1, decks: 1 });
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
    const result = await replaceSaveData(file, undefined, deps(d as never, { indexedDB: d.factory }));
    expect(result).toEqual({ ok: true, games: 1, campaigns: 1, decks: 1, copiesSkipped: 0, uploaded: true });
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
