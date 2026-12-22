import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import type { SyncFailure } from "./sync-api.js";
import { deriveCredentials, loadSyncCode, saveSyncCode, type SyncCredentials } from "./sync-credentials.js";
import type { SyncEngineApi } from "./sync-engine.js";
import { FakeLocal, FakeServer, FakeState } from "./sync-fakes.js";
import { hashValue } from "./sync-local.js";
import type { Timers } from "./sync-scheduler.js";
import type { JoinPreview } from "./join-preview.js";
import { MemoryReplaceStaging } from "./sync-replace-staging.js";
import type { SyncOp } from "@mc/sync-worker/sync-protocol";
import { recordKeyOf, sealRecord } from "./sync-records.js";
import {
  SyncLockRefused,
  SyncService,
  type JoinChoice,
  type LinkLocks,
  type SyncServiceApi,
  type SyncServiceFailure,
} from "./sync-service.js";

const CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23";
const OTHER = "23456789ABCDEFGHJKMNPQRST";
const KEY = "K".repeat(22);

class MapStorage {
  readonly map = new Map<string, string>();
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

/**
 * One app instance's Web Locks with no other tab about: every request is granted at once. Tests of several tabs share a
 * `FakeLocks` instead, and tests of a browser without Web Locks pass `locks: null`.
 */
const soloLocks: LinkLocks = { request: (_name, _options, callback) => callback(true) };

/** The space API over one `FakeServer`: a space exists once created. */
function serviceApi(
  server: FakeServer,
  opts: { fail?: SyncFailure | null } = {},
): SyncServiceApi & { deleted: number } {
  const info = () => ({
    cursor: server.cursor,
    bytes: 0,
    maxBytes: 1,
    records: server.records.size,
    createdAt: server.epoch,
    epoch: server.epoch,
  });
  const api = {
    deleted: 0,
    createSpace: async (_creds: SyncCredentials) => {
      if (opts.fail) return { ok: false as const, failure: opts.fail };
      const created = !server.exists;
      server.exists = true;
      return { ok: true as const, created, info: info() };
    },
    spaceInfo: async (_creds: SyncCredentials) =>
      server.exists
        ? { ok: true as const, info: info() }
        : { ok: false as const, failure: { kind: "not-found" } as SyncFailure },
    deleteSpace: async (_creds: SyncCredentials) => {
      api.deleted++;
      server.exists = false;
      server.records.clear();
      return { ok: true as const };
    },
  };
  return api;
}

/** Two spaces, each its own `FakeServer`, chosen by the recovery code the call's credentials carry. */
function twoSpaces(byCode: Record<string, FakeServer>): { api: SyncServiceApi; engineApi: SyncEngineApi } {
  const pick = (creds: SyncCredentials) => byCode[creds.recoveryCode]!;
  return {
    api: {
      createSpace: (creds) => serviceApi(pick(creds)).createSpace(creds),
      spaceInfo: (creds) => serviceApi(pick(creds)).spaceInfo(creds),
      deleteSpace: (creds) => serviceApi(pick(creds)).deleteSpace(creds),
    },
    engineApi: {
      createSpace: (creds) => pick(creds).api.createSpace(creds),
      changes: (creds, since) => pick(creds).api.changes(creds, since),
      batch: (creds, ops) => pick(creds).api.batch(creds, ops),
    },
  };
}

function make(
  server = new FakeServer(),
  over: {
    api?: SyncServiceApi;
    engineApi?: SyncEngineApi;
    code?: string;
    onTable?: () => boolean;
    timers?: Timers;
    staging?: MemoryReplaceStaging;
    local?: FakeLocal;
    state?: FakeState;
    storage?: MapStorage;
    /**
     * The tabs' lock: `soloLocks` unless a test shares one (Node has Web Locks, which would outlive a "closed" app);
     * null is a browser without Web Locks.
     */
    locks?: LinkLocks | null;
    /** Replaces the save-data change feed, so a test can fire a change by hand. */
    onSaveDataChanged?: NonNullable<ConstructorParameters<typeof SyncService>[0]["onSaveDataChanged"]>;
  } = {},
) {
  const storage = over.storage ?? new MapStorage();
  if (over.code) saveSyncCode(storage, over.code);
  const local = over.local ?? new FakeLocal();
  const state = over.state ?? new FakeState();
  const staging = over.staging ?? new MemoryReplaceStaging();
  const api = over.api ?? serviceApi(server);
  const service = new SyncService({
    locks: over.locks === undefined ? soloLocks : over.locks,
    storage,
    local,
    state,
    replaceStaging: staging,
    api,
    engineApi: over.engineApi ?? server.api,
    onSaveDataChanged: over.onSaveDataChanged ?? (() => () => {}),
    newCode: () => CODE,
    ...(over.onTable ? { onTable: over.onTable } : {}),
    ...(over.timers ? { timers: over.timers } : {}),
  });
  return { service, storage, local, state, server, api, staging };
}

/**
 * How many WebCrypto and gzip calls are still running. They run on worker threads, so on a busy machine one can take
 * longer than any fixed number of event-loop turns: `settle` waits for them rather than guessing.
 */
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
  // The end of every gzip pipe (`sync-records.ts`).
  countCalls(Response.prototype, ["arrayBuffer"]);
});
afterAll(() => {
  vi.restoreAllMocks();
});

/** Until the sync has gone quiet: 40 event-loop turns in a row with none of those calls running. */
const settle = async () => {
  for (let quiet = 0; quiet < 40; quiet++) {
    await new Promise((r) => setTimeout(r, 0));
    if (running > 0) quiet = -1;
  }
};

describe("setUp", () => {
  test("creates the space, saves the code and syncs this device's saves", async () => {
    const d = make();
    d.local.setDeck("a", "Deck A", 5);
    const set = await d.service.setUp();
    expect(set).toEqual({ ok: true, recoveryCode: CODE });
    expect(d.service.isOn()).toBe(true);
    expect(loadSyncCode(d.storage)).toBe(CODE);
    await settle();
    expect(d.server.liveCount()).toBe(1);
    expect(d.service.status.get().state).toBe("synced");
  });

  test("saves nothing when the space can't be created", async () => {
    const server = new FakeServer();
    const d = make(server, { api: serviceApi(server, { fail: { kind: "unavailable" } }) });
    const set = await d.service.setUp();
    expect(set).toEqual({ ok: false, failure: { kind: "unavailable" } });
    expect(d.service.isOn()).toBe(false);
    expect(loadSyncCode(d.storage)).toBeNull();
    expect(d.service.status.get().state).toBe("off");
  });

  test("when already on, answers with the saved code and creates nothing", async () => {
    const d = make(new FakeServer(), { code: OTHER });
    expect(await d.service.setUp()).toEqual({ ok: true, recoveryCode: OTHER });
  });

  test("refuses when this browser can't keep the code", async () => {
    const server = new FakeServer();
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {},
    };
    const service = new SyncService({
      locks: soloLocks,
      storage,
      local: new FakeLocal(),
      state: new FakeState(),
      api: serviceApi(server),
      engineApi: server.api,
      onSaveDataChanged: () => () => {},
      newCode: () => CODE,
    });
    expect(await service.setUp()).toEqual({ ok: false, failure: { kind: "storage" } });
    expect(service.isOn()).toBe(false);
  });
});

describe("join", () => {
  test("a typed code (any case, grouped) joins an existing space and pulls its records", async () => {
    const server = new FakeServer();
    const a = make(server);
    a.local.setDeck("a", "Deck A", 5);
    await a.service.setUp();
    await settle();
    const b = make(server);
    expect(await b.service.join("abcde-fghjk-mnpqr-stuvw-xyz23")).toEqual({ ok: true });
    await settle();
    expect(b.local.values.get("db:mc-decks:decks:a")).toEqual({
      id: "a",
      name: "Deck A",
      updatedAt: new Date(5).toISOString(),
    });
    expect(loadSyncCode(b.storage)).toBe(CODE);
  });

  test("a code no space belongs to is wrong-code and creates nothing", async () => {
    const d = make();
    expect(await d.service.join(OTHER)).toEqual({ ok: false, failure: { kind: "wrong-code" } });
    expect(d.server.exists).toBe(false);
    expect(d.service.isOn()).toBe(false);
  });

  test("a malformed code is invalid-code", async () => {
    const d = make();
    expect(await d.service.join("ABC")).toEqual({ ok: false, failure: { kind: "invalid-code" } });
  });
});

describe("join when both sides hold saves (issue #1159)", () => {
  /** A space holding Deck A, made by another device. */
  async function spaceWithDeckA() {
    const server = new FakeServer();
    const a = make(server);
    a.local.setDeck("a", "Deck A", 5);
    await a.service.setUp();
    await settle();
    return server;
  }

  const asking = (choice: JoinChoice) => {
    const previews: JoinPreview[] = [];
    return {
      previews,
      onExisting: async (preview: JoinPreview) => {
        previews.push(preview);
        return choice;
      },
    };
  };

  test("no question when the space is empty: this device's saves go up", async () => {
    const server = new FakeServer();
    const a = make(server);
    await a.service.setUp();
    await settle();
    const b = make(server);
    b.local.setDeck("b", "Deck B", 6);
    const ask = asking("cancel");
    expect(await b.service.join(CODE, { onExisting: ask.onExisting })).toEqual({ ok: true });
    await settle();
    expect(ask.previews).toEqual([]);
    expect(server.liveCount()).toBe(1);
  });

  test("no question when this device has no saves", async () => {
    const server = await spaceWithDeckA();
    const b = make(server);
    const ask = asking("cancel");
    expect(await b.service.join(CODE, { onExisting: ask.onExisting })).toEqual({ ok: true });
    await settle();
    expect(ask.previews).toEqual([]);
    expect(b.local.values.has("db:mc-decks:decks:a")).toBe(true);
  });

  test("cancel joins nothing: the old code, the sync state and the saves are untouched", async () => {
    const server = await spaceWithDeckA();
    const b = make(server, { code: OTHER });
    b.local.setDeck("b", "Deck B", 6);
    await b.local.setGame("g1", 3, { updatedAt: 50 });
    const meta = { cursor: 7, lastSyncedAt: 40, spaceId: "other-space", epoch: 3 };
    b.state.metaValue = meta;
    const before = new Map(b.local.values);
    const ask = asking("cancel");
    expect(await b.service.join(CODE, { onExisting: ask.onExisting })).toEqual({
      ok: false,
      failure: { kind: "cancelled" },
    });
    expect(ask.previews).toEqual([
      {
        device: { games: 1, finishedGames: 0, gamesInProgress: 1, campaigns: 0, decks: 1, keptProgress: 0, other: 0 },
        spaceBytes: 0,
      },
    ]);
    expect(loadSyncCode(b.storage)).toBe(OTHER);
    expect(b.service.recoveryCode()).toBe(OTHER);
    expect(b.state.metaValue).toBe(meta);
    expect(b.local.values).toEqual(before);
    expect(b.local.applied).toEqual([]);
  });

  test("replace drops this device's saves and the space's arrive, with nothing deleted in the space", async () => {
    const server = await spaceWithDeckA();
    const b = make(server);
    b.local.setDeck("b", "Deck B", 6);
    await b.local.setGame("g1", 3, { updatedAt: 50 });
    let applied = 0;
    b.service.onApplied(() => applied++);
    expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: true });
    await settle();
    expect([...b.local.values.keys()]).toEqual(["db:mc-decks:decks:a"]);
    expect(server.liveCount()).toBe(1);
    expect([...server.records.values()].some((r) => r.deleted)).toBe(false);
    expect(applied).toBeGreaterThan(0);
    expect(loadSyncCode(b.storage)).toBe(CODE);
  });

  test("replace keeps the game open on this device", async () => {
    const server = await spaceWithDeckA();
    const b = make(server);
    b.local.setDeck("b", "Deck B", 6);
    await b.local.setGame("open", 3, { updatedAt: 50 });
    b.local.open = "open";
    expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: true });
    await settle();
    expect(b.local.values.has("db:mc-decks:decks:b")).toBe(false);
    expect(b.local.values.has("db:mc-decks:decks:a")).toBe(true);
    expect(b.local.gameCommands("open")).toEqual(["c0", "c1", "c2"]);
    expect(b.local.values.has("game:open:meta")).toBe(true);
  });

  test("replace keeps the open game's campaign run and its seats' saved decks", async () => {
    const server = await spaceWithDeckA();
    const b = make(server);
    b.local.setDeck("d1", "Played deck", 6);
    b.local.setDeck("d2", "Other deck", 6);
    // SaveMeta.campaignId is the box id; a run is keyed by its own id and names its box in its value.
    b.local.values.set("db:mc-campaigns:campaigns:campaign-1-abc", { id: "campaign-1-abc", campaignId: "trors" });
    b.local.values.set("db:mc-campaigns:campaigns:campaign-2-def", { id: "campaign-2-def", campaignId: "gmw" });
    await b.local.setGame("open", 3, { updatedAt: 50, campaignId: "trors" });
    const meta = b.local.values.get("game:open:meta") as { config: object };
    b.local.values.set("game:open:meta", { ...meta, config: { ...meta.config, players: [{ deckId: "d1" }, {}] } });
    b.local.open = "open";
    expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: true });
    await settle();
    expect(b.local.values.has("db:mc-campaigns:campaigns:campaign-1-abc")).toBe(true);
    expect(b.local.values.has("db:mc-decks:decks:d1")).toBe(true);
    expect(b.local.values.has("db:mc-campaigns:campaigns:campaign-2-def")).toBe(false);
    expect(b.local.values.has("db:mc-decks:decks:d2")).toBe(false);
    expect(b.local.values.has("db:mc-decks:decks:a")).toBe(true);
    expect(b.local.gameCommands("open")).toEqual(["c0", "c1", "c2"]);
  });

  /** Device B linked to its own space (OTHER) with its deck synced there, and the space at CODE holding Deck A. */
  async function linkedElsewhere() {
    const target = await spaceWithDeckA();
    const own = new FakeServer();
    own.exists = true;
    const spaces = twoSpaces({ [CODE]: target, [OTHER]: own });
    const b = make(target, { ...spaces, code: OTHER });
    b.local.setDeck("b", "Deck B", 6);
    await b.service.start();
    await settle();
    expect(own.liveCount()).toBe(1);
    expect(b.state.map.size).toBeGreaterThan(0);
    return { b, target, own, spaces };
  }

  /** The same device started again (the app reopened), over the same storage, saves, sync state and staging. */
  function restart(b: ReturnType<typeof make>, target: FakeServer, own: FakeServer) {
    return make(target, {
      ...twoSpaces({ [CODE]: target, [OTHER]: own }),
      storage: b.storage,
      local: b.local,
      state: b.state,
      staging: b.staging,
    });
  }

  /** A promise that never settles: the app closed while it was pending. */
  const never = () => new Promise<never>(() => {});

  const tombstones = (server: FakeServer) => [...server.records.values()].filter((r) => r.deleted).length;

  /** What a space holds and how many writes it took: a replace that failed must leave all of it as it was. */
  const spaceOf = (server: FakeServer) => ({
    cursor: server.cursor,
    batches: server.calls.batch,
    records: JSON.stringify([...server.records.entries()]),
  });

  /** Adds a record that never opens (sealed under another key, or damaged) and answers the space as it then is. */
  const unreadableIn = (server: FakeServer) => {
    server.cursor++;
    server.records.set("unreadable", { version: server.cursor, deleted: false, data: "AAAA" });
    return spaceOf(server);
  };

  /**
   * Adds a deck a newer build wrote, under a database version this build lacks (it parks it unapplied), and answers
   * the space as it then is.
   */
  const newerIn = async (server: FakeServer) => {
    const creds = await deriveCredentials(CODE);
    const { recordKey, data } = await sealRecord(
      creds,
      "db:mc-decks:decks:from-newer",
      { id: "from-newer", name: "From a newer build" },
      90,
      { writer: { app: "999.0.0", content: "pool-999.0.0" }, db: 999 },
    );
    server.cursor++;
    server.records.set(recordKey, { version: server.cursor, deleted: false, data });
    return spaceOf(server);
  };

  /**
   * Adds a game another device was cut off uploading: its meta, baseline and second log chunk arrived, its first chunk
   * did not, so the meta's log hash names a log the space does not hold. Answers the space as it then is.
   */
  const halfUploadIn = async (server: FakeServer) => {
    const creds = await deriveCredentials(CODE);
    const chunk0 = { commands: ["h0", "h1"] };
    const chunk1 = { commands: ["h2"] };
    const logHash = await hashValue([
      ["game:half:log:0", await hashValue(chunk0)],
      ["game:half:log:1", await hashValue(chunk1)],
    ]);
    const parts: [string, unknown][] = [
      ["game:half:meta", { id: "half", updatedAt: 70, round: 1, commandCount: 3, status: "active", logHash }],
      ["game:half:baseline", { gameId: "half", marker: "b" }],
      ["game:half:log:1", chunk1],
    ];
    for (const [key, value] of parts) {
      const { recordKey, data } = await sealRecord(creds, key, value, 70);
      server.cursor++;
      server.records.set(recordKey, { version: server.cursor, deleted: false, data });
    }
    return spaceOf(server);
  };

  test("replace from another space pushes no deletion to either space", async () => {
    const { b, target, own } = await linkedElsewhere();
    expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: true });
    await settle();
    expect([...b.local.values.keys()]).toEqual(["db:mc-decks:decks:a"]);
    expect(tombstones(own)).toBe(0);
    expect(tombstones(target)).toBe(0);
    expect(own.liveCount()).toBe(1);
    expect(loadSyncCode(b.storage)).toBe(CODE);
  });

  test("a replace whose delete and write-back both fail keeps the staging and sync off; the next start relinks (Codex high)", async () => {
    const { b, target, own } = await linkedElsewhere();
    const stateBefore = new Map(b.state.map);
    const apply = b.local.apply.bind(b.local);
    // The delete lands and then fails; the write-back fails too.
    b.local.apply = async (write, deleted) => {
      await apply([], deleted);
      throw new Error("disk full");
    };
    const result = await b.service.join(CODE, asking("replace"));
    expect(result).toEqual({ ok: false, failure: { kind: "error", message: "disk full" } });
    await settle();
    // The staging holds the only copy of what was deleted, and nothing is linked.
    expect(b.staging.value?.records.map((r) => r.key)).toEqual(["db:mc-decks:decks:b"]);
    expect(b.local.values.has("db:mc-decks:decks:b")).toBe(false);
    expect(loadSyncCode(b.storage)).toBeNull();
    expect(b.service.isOn()).toBe(false);
    b.local.apply = apply;
    const next = restart(b, target, own);
    await next.service.start();
    expect(next.staging.value).toBeNull();
    expect(next.service.recoveryCode()).toBe(OTHER);
    expect(b.state.map).toEqual(stateBefore);
    await settle();
    expect(tombstones(own)).toBe(0);
    expect(tombstones(target)).toBe(0);
    expect([...b.local.values.keys()]).toEqual(["db:mc-decks:decks:b"]);
  });

  /** The write of the account's saves fails, then the undo; the player plays on and the app starts again. */
  const failedThenPlayed = async (game: string, mine: boolean) => {
    const { b, target, own } = await linkedElsewhere();
    const creds = make(target, { code: CODE });
    creds.local.setDeck("a", "Deck A", 5);
    await creds.local.setGame(game, 3, { tag: "s", updatedAt: 60 });
    await creds.service.start();
    await settle();
    if (mine) await b.local.setGame(game, 90, { tag: "o", updatedAt: 50 });
    const apply = b.local.apply.bind(b.local);
    b.local.apply = async (write, deleted) => {
      await apply(write, deleted);
      if (!write.some(({ key }) => key.startsWith(`game:${game}:`))) return;
      b.local.apply = async () => {
        throw new Error("disk full");
      };
      throw new Error("disk full");
    };
    expect((await b.service.join(CODE, asking("replace"))).ok).toBe(false);
    await settle();
    expect(b.local.gameCommands(game)).toEqual(["s0", "s1", "s2"]);
    b.local.apply = apply;
    await b.local.setGame(game, 5, { tag: "s", updatedAt: 9000 });
    const played = Object.fromEntries([...b.local.values].filter(([key]) => key.startsWith(`game:${game}:`)));
    const next = restart(b, target, own);
    await next.service.start();
    await settle();
    const now = Object.fromEntries([...b.local.values].filter(([key]) => key.startsWith(`game:${game}:`)));
    return { b, played, now };
  };

  test("undoing a failed join keeps a game played since whole, with the replaced one beside it", async () => {
    const { b, played, now } = await failedThenPlayed("g", true);
    expect(now).toEqual(played);
    const copies = [...b.local.values.keys()].filter((key) => /^game:kept-.+-g:meta$/.test(key));
    expect(copies).toHaveLength(1);
    expect(b.local.gameCommands(copies[0]!.slice(5, -5))).toEqual(Array.from({ length: 90 }, (_, i) => `o${i}`));
  });

  test("undoing a failed join leaves no half of a pulled game that was played since", async () => {
    const { played, now } = await failedThenPlayed("new", false);
    expect(now).toEqual(played);
  });

  test("a replace whose delete never lands writes nothing back: the old space is relinked with its state", async () => {
    const { b, own } = await linkedElsewhere();
    const before = new Map(b.local.values);
    const stateBefore = new Map(b.state.map);
    b.local.failApply = true;
    const result = await b.service.join(CODE, asking("replace"));
    expect(result).toEqual({ ok: false, failure: { kind: "error", message: "disk full" } });
    b.local.failApply = false;
    // The records still hold what was staged: no write-back is needed.
    expect(b.local.applied).toEqual([]);
    expect(b.local.values).toEqual(before);
    expect(b.staging.value).toBeNull();
    expect(b.service.recoveryCode()).toBe(OTHER);
    await settle();
    expect(b.state.map).toEqual(stateBefore);
    expect(tombstones(own)).toBe(0);
  });

  test("an old sync state that can't be read stops the join before anything changes (Codex high)", async () => {
    const { b, own } = await linkedElsewhere();
    const before = new Map(b.local.values);
    const stateBefore = new Map(b.state.map);
    const metaBefore = b.state.metaValue;
    const entries = b.state.entries.bind(b.state);
    b.state.entries = async () => {
      throw new Error("IndexedDB unavailable");
    };
    let staged = 0;
    const write = b.staging.write.bind(b.staging);
    b.staging.write = async (value) => {
      staged++;
      return write(value);
    };
    for (const choice of ["replace", "merge"] as const) {
      expect(await b.service.join(CODE, asking(choice))).toEqual({ ok: false, failure: { kind: "storage" } });
      expect(staged).toBe(0);
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
      expect(b.state.metaValue).toBe(metaBefore);
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      expect(b.service.recoveryCode()).toBe(OTHER);
    }
    // The relink's own sync ran into the same unreadable state; once it reads again, the old space syncs on.
    await settle();
    b.state.entries = entries;
    b.local.setDeck("c", "Deck C", 7);
    expect((await b.service.syncNow())?.ok).toBe(true);
    expect(own.liveCount()).toBe(2);
    expect(tombstones(own)).toBe(0);
  });

  test("storage that refuses the new code: nothing deleted, the old link kept", async () => {
    const { b, target, own } = await linkedElsewhere();
    b.local.setDeck("c", "Deck C", 7);
    const before = new Map(b.local.values);
    const stateBefore = new Map(b.state.map);
    b.storage.setItem = (key: string, value: string) => {
      if (value === CODE) throw new Error("quota");
      b.storage.map.set(key, value);
    };
    expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "storage" } });
    expect(b.local.applied.flatMap((a) => a.deletes)).toEqual([]);
    expect(b.local.values).toEqual(before);
    expect(b.state.map).toEqual(stateBefore);
    expect(loadSyncCode(b.storage)).toBe(OTHER);
    expect(b.service.recoveryCode()).toBe(OTHER);
    expect(await b.service.syncNow()).not.toBeNull();
    expect(own.liveCount()).toBe(2);
    expect(tombstones(own)).toBe(0);
    expect(tombstones(target)).toBe(0);
  });

  test("a replace whose delete fails part-way writes the records back and relinks the old space", async () => {
    const { b, target, own } = await linkedElsewhere();
    b.local.setDeck("c", "Deck C", 7);
    await b.local.setGame("g1", 3, { updatedAt: 50 });
    const before = new Map(b.local.values);
    const apply = b.local.apply.bind(b.local);
    let calls = 0;
    b.local.apply = async (write, deleted) => {
      if (++calls === 1) {
        // Some databases' shares are already deleted when one throws (`LocalSaveData.apply`).
        for (const key of deleted.slice(0, 2)) b.local.values.delete(key);
        throw new Error("disk full");
      }
      return apply(write, deleted);
    };
    const result = await b.service.join(CODE, asking("replace"));
    expect(result).toEqual({ ok: false, failure: { kind: "error", message: "disk full" } });
    await settle();
    expect(b.local.values).toEqual(before);
    expect(loadSyncCode(b.storage)).toBe(OTHER);
    expect(b.service.isOn()).toBe(true);
    expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
    expect(tombstones(own)).toBe(0);
    expect(tombstones(target)).toBe(0);
  });

  test("a replace whose new code can't be saved after the delete writes the records back and relinks", async () => {
    const { b, target, own } = await linkedElsewhere();
    b.local.setDeck("c", "Deck C", 7);
    const before = new Map(b.local.values);
    let writes = 0;
    b.storage.setItem = (key: string, value: string) => {
      // The storage check passes; the save after the delete is refused.
      if (value === CODE && ++writes > 1) throw new Error("quota");
      b.storage.map.set(key, value);
    };
    expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "storage" } });
    await settle();
    expect(b.local.applied.some((a) => a.deletes.length > 0)).toBe(true);
    expect(b.local.values).toEqual(before);
    expect(loadSyncCode(b.storage)).toBe(OTHER);
    expect(b.service.isOn()).toBe(true);
    expect(tombstones(own)).toBe(0);
    expect(tombstones(target)).toBe(0);
    expect(own.liveCount()).toBe(2);
  });

  test("a failed replace on a device that was not linked writes the records back and stays unlinked", async () => {
    const server = await spaceWithDeckA();
    const b = make(server);
    b.local.setDeck("b", "Deck B", 6);
    const before = new Map(b.local.values);
    let writes = 0;
    b.storage.setItem = (key: string, value: string) => {
      if (++writes > 1) throw new Error("quota");
      b.storage.map.set(key, value);
    };
    let changes = 0;
    b.service.onLinkChange(() => changes++);
    expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "storage" } });
    await settle();
    expect(b.local.values).toEqual(before);
    expect(loadSyncCode(b.storage)).toBeNull();
    expect(b.service.isOn()).toBe(false);
    expect(tombstones(server)).toBe(0);
    // Screens that showed the join under way hear that it ended unlinked.
    expect(changes).toBe(1);
  });

  test("a failed replace puts the old space's sync state back, so an unpushed preference edit survives the relink", async () => {
    const { b, own } = await linkedElsewhere();
    b.local.values.set("ls:mc-music-volume", "0.5");
    await b.service.syncNow();
    await settle();
    expect(own.liveCount()).toBe(2);
    // Changed here and not pushed yet when the player joins another space.
    b.local.values.set("ls:mc-music-volume", "0.9");
    const stateBefore = new Map(b.state.map);
    let writes = 0;
    b.storage.setItem = (key: string, value: string) => {
      // The storage check passes; the save after the delete is refused, so the join rolls back.
      if (value === CODE && ++writes > 1) throw new Error("quota");
      b.storage.map.set(key, value);
    };
    expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "storage" } });
    await settle();
    expect(b.service.recoveryCode()).toBe(OTHER);
    expect(b.local.values.get("ls:mc-music-volume")).toBe("0.9");
    // The relink's sync pushed the edit: a fresh device on the old space pulls 0.9, not the space's older 0.5.
    const c = make(own, { code: OTHER });
    await c.service.start();
    await settle();
    expect(c.local.values.get("ls:mc-music-volume")).toBe("0.9");
    expect(b.state.map.get("ls:mc-music-volume")?.hash).not.toBe(stateBefore.get("ls:mc-music-volume")?.hash);
  });

  test("storage that takes the new code but refuses the old one back refuses the join and never names the new space", async () => {
    const { b, target, own } = await linkedElsewhere();
    const before = new Map(b.local.values);
    b.storage.setItem = (key: string, value: string) => {
      if (value === OTHER) throw new Error("quota");
      b.storage.map.set(key, value);
    };
    expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "storage" } });
    expect(loadSyncCode(b.storage)).not.toBe(CODE);
    expect(b.local.applied.flatMap((a) => a.deletes)).toEqual([]);
    expect(b.local.values).toEqual(before);
    // This session keeps syncing the old space.
    expect(b.service.recoveryCode()).toBe(OTHER);
    expect(tombstones(own)).toBe(0);
    expect(tombstones(target)).toBe(0);
  });

  test("a join that linked the same space while the player decided is not replaced over", async () => {
    const server = await spaceWithDeckA();
    const b = make(server);
    b.local.setDeck("b", "Deck B", 6);
    const result = await b.service.join(CODE, {
      onExisting: async () => {
        expect(await b.service.join(CODE)).toEqual({ ok: true });
        await settle();
        return "replace";
      },
    });
    expect(result).toEqual({ ok: true });
    await settle();
    expect(b.local.applied.flatMap((a) => a.deletes)).toEqual([]);
    expect(b.local.values.has("db:mc-decks:decks:b")).toBe(true);
    expect(b.local.values.has("db:mc-decks:decks:a")).toBe(true);
    expect(tombstones(server)).toBe(0);
    expect(loadSyncCode(b.storage)).toBe(CODE);
  });

  test("a device holding only removed games' kept progress is asked, and the preview says so (Codex P2)", async () => {
    const server = await spaceWithDeckA();
    const b = make(server);
    b.local.values.set("ls:mc-retained-progress:g1", JSON.stringify({ id: "g1", status: "won" }));
    b.local.values.set("ls:mc-retained-progress:g2", JSON.stringify({ id: "g2", status: "won" }));
    const ask = asking("cancel");
    expect(await b.service.join(CODE, { onExisting: ask.onExisting })).toEqual({
      ok: false,
      failure: { kind: "cancelled" },
    });
    expect(ask.previews.map((p) => p.device.keptProgress)).toEqual([2]);
    expect(b.service.isOn()).toBe(false);
  });

  /** Space B (OTHER) holding Deck Z, pushed by its own device, beside the space at CODE holding Deck A. */
  async function spacesAandB() {
    const target = await spaceWithDeckA();
    const spaceB = new FakeServer();
    spaceB.exists = true;
    const z = make(spaceB, { code: OTHER });
    z.local.setDeck("z", "Deck Z", 9);
    await z.service.start();
    await settle();
    expect(spaceB.liveCount()).toBe(1);
    return { target, spaceB, spaces: twoSpaces({ [CODE]: target, [OTHER]: spaceB }) };
  }

  test("a stale Replace after another join linked space B changes nothing: B stays linked, nothing cleared (Codex P2)", async () => {
    const { target, spaceB, spaces } = await spacesAandB();
    const b = make(target, spaces);
    b.local.setDeck("b", "Deck B", 6);
    const result = await b.service.join(CODE, {
      onExisting: async () => {
        // While the player looks at the question, another join links space B and syncs it.
        expect(await b.service.join(OTHER)).toEqual({ ok: true });
        await settle();
        return "replace";
      },
    });
    expect(result).toEqual({ ok: false, failure: { kind: "link-changed" } });
    await settle();
    expect(loadSyncCode(b.storage)).toBe(OTHER);
    expect(b.service.recoveryCode()).toBe(OTHER);
    expect(b.local.applied.flatMap((a) => a.deletes)).toEqual([]);
    expect(b.local.values.has("db:mc-decks:decks:b")).toBe(true);
    expect(b.local.values.has("db:mc-decks:decks:z")).toBe(true);
    expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
    expect(b.state.map.size).toBeGreaterThan(0);
    expect(tombstones(spaceB)).toBe(0);
    expect(tombstones(target)).toBe(0);
  });

  test("a stale answer after an unlink, or a merge after another join, changes nothing", async () => {
    const { b, target, own } = await linkedElsewhere();
    const unlinked = await b.service.join(CODE, {
      onExisting: async () => {
        await b.service.unlink();
        return "replace";
      },
    });
    expect(unlinked).toEqual({ ok: false, failure: { kind: "link-changed" } });
    expect(b.service.isOn()).toBe(false);
    expect(b.local.applied.flatMap((a) => a.deletes)).toEqual([]);
    expect(tombstones(own)).toBe(0);
    expect(tombstones(target)).toBe(0);

    // A merge is stale too: it would stop syncing the space the other join just linked.
    const merged = await b.service.join(CODE, {
      onExisting: async () => {
        expect(await b.service.join(OTHER)).toEqual({ ok: true });
        return "merge";
      },
    });
    expect(merged).toEqual({ ok: false, failure: { kind: "link-changed" } });
    expect(b.service.recoveryCode()).toBe(OTHER);
  });

  test("link changes run one at a time: an unlink during a join's replace waits for it, then unlinks", async () => {
    const server = await spaceWithDeckA();
    const b = make(server);
    b.local.setDeck("b", "Deck B", 6);
    const apply = b.local.apply.bind(b.local);
    let open!: () => void;
    const gate = new Promise<void>((resolve) => (open = resolve));
    let gated = false;
    b.local.apply = async (write, deleted) => {
      if (!gated && deleted.length > 0) {
        gated = true;
        await gate;
      }
      return apply(write, deleted);
    };
    const order: string[] = [];
    const joining = b.service.join(CODE, asking("replace")).then((r) => {
      order.push("join");
      return r;
    });
    await settle();
    expect(gated).toBe(true);
    const unlinking = b.service.unlink().then(() => order.push("unlink"));
    await settle();
    expect(order).toEqual([]);
    open();
    expect(await joining).toEqual({ ok: true });
    await unlinking;
    expect(order).toEqual(["join", "unlink"]);
    expect(b.service.isOn()).toBe(false);
    expect(loadSyncCode(b.storage)).toBeNull();
  });

  describe("a replace is staged until the new space's first sync succeeds (Codex review, PR #1403)", () => {
    test("success drops the staging, which held the deleted records while the replace ran", async () => {
      const { b } = await linkedElsewhere();
      const write = b.staging.write.bind(b.staging);
      const staged: string[][] = [];
      b.staging.write = async (value) => {
        staged.push(value.records.map((r) => r.key));
        // Staged before anything is deleted.
        expect(b.local.values.has("db:mc-decks:decks:b")).toBe(true);
        return write(value);
      };
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: true });
      expect(staged).toEqual([["db:mc-decks:decks:b"]]);
      expect(b.staging.value).toBeNull();
      // The join answered only once the first sync had pulled the space's records.
      expect([...b.local.values.keys()]).toEqual(["db:mc-decks:decks:a"]);
    });

    test("a first sync that fails (offline) writes the records back, relinks the old space and answers its failure", async () => {
      const { b, target, own } = await linkedElsewhere();
      b.local.setDeck("c", "Deck C", 7);
      await b.service.syncNow();
      const before = new Map(b.local.values);
      const stateBefore = new Map(b.state.map);
      target.down = true;
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "unavailable" } });
      target.down = false;
      expect(b.local.values).toEqual(before);
      expect(b.service.recoveryCode()).toBe(OTHER);
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      expect(b.staging.value).toBeNull();
      await settle();
      expect(b.state.map).toEqual(stateBefore);
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
      expect(own.liveCount()).toBe(2);
    });

    test("a first sync that fails after pulling deletes what it pulled, so nothing of the new space reaches the old", async () => {
      const { b, target, own } = await linkedElsewhere();
      // The open game is kept by the replace (and never pushed by its first sync); that sync fails after the pull applied.
      await b.local.setGame("open", 3, { updatedAt: 50 });
      b.local.open = "open";
      await b.service.syncNow();
      const before = new Map(b.local.values);
      // The first sync pulls, then fails its check: a record of the space it could not read.
      const destBefore = unreadableIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-incomplete" },
      });
      expect(spaceOf(target)).toEqual(destBefore);
      expect(b.local.applied.some((a) => a.writes.includes("db:mc-decks:decks:a"))).toBe(true);
      expect(b.local.values).toEqual(before);
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect([...own.records.keys()].length).toBe(own.liveCount());
      expect(own.liveCount()).toBe(4);
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
    });

    test("a space holding a newer build's record is not committed: saves, old link and space stay (Codex P1)", async () => {
      const { b, target, own } = await linkedElsewhere();
      b.local.setDeck("c", "Deck C", 7);
      await b.service.syncNow();
      const before = new Map(b.local.values);
      const stateBefore = new Map(b.state.map);
      const ownBefore = spaceOf(own);
      // The space holds Deck A, which this build applies, and a deck from a newer build, which it parks unapplied.
      const destBefore = await newerIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-needs-update" },
      });
      expect(spaceOf(target)).toEqual(destBefore);
      expect(b.local.values).toEqual(before);
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(b.service.recoveryCode()).toBe(OTHER);
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      expect(b.staging.value).toBeNull();
      await settle();
      expect(b.state.map).toEqual(stateBefore);
      expect(spaceOf(own)).toEqual(ownBefore);
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
    });

    test("a space with a game half uploaded is not committed: saves, old link and space stay (Codex P1)", async () => {
      const { b, target, own } = await linkedElsewhere();
      b.local.setDeck("c", "Deck C", 7);
      await b.service.syncNow();
      expect(b.local.openGameId()).toBeNull();
      const before = new Map(b.local.values);
      const stateBefore = new Map(b.state.map);
      const ownBefore = spaceOf(own);
      // The space holds Deck A, which applies, and a game another device was cut off uploading, which waits.
      const destBefore = await halfUploadIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-incomplete" },
      });
      expect(spaceOf(target)).toEqual(destBefore);
      expect(b.local.values).toEqual(before);
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect([...b.local.values.keys()].some((key) => key.startsWith("game:half:"))).toBe(false);
      expect(b.service.recoveryCode()).toBe(OTHER);
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      expect(b.staging.value).toBeNull();
      await settle();
      expect(b.state.map).toEqual(stateBefore);
      expect(spaceOf(own)).toEqual(ownBefore);
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
    });

    test("a failed first sync undoes only what it wrote: records made or changed meanwhile stay (Codex high)", async () => {
      const { b, target, own } = await linkedElsewhere();
      await b.local.setGame("open", 3, { updatedAt: 50 });
      b.local.open = "open";
      await b.service.syncNow();
      const recorded: string[][] = [];
      const recordWrites = b.staging.recordWrites.bind(b.staging);
      b.staging.recordWrites = async (writes) => {
        // Recorded before the write is applied.
        for (const { key } of writes) expect(b.local.values.has(key)).toBe(false);
        recorded.push(writes.map((w) => w.key));
        return recordWrites(writes);
      };
      const apply = b.local.apply.bind(b.local);
      b.local.apply = async (write, deleted) => {
        await apply(write, deleted);
        if (write.some((w) => w.key === "db:mc-decks:decks:a")) {
          // Another tab, while the first sync runs: a new deck, and Deck A (just pulled) renamed.
          b.local.setDeck("made", "Made meanwhile", 9);
          b.local.values.set("db:mc-decks:decks:a", { id: "a", name: "Deck A, renamed" });
        }
      };
      // The first sync pulls, then fails its check: a record of the space it could not read.
      const destBefore = unreadableIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-incomplete" },
      });
      expect(spaceOf(target)).toEqual(destBefore);
      expect(recorded).toEqual([["db:mc-decks:decks:a"]]);
      expect(b.local.values.has("db:mc-decks:decks:made")).toBe(true);
      expect(b.local.values.get("db:mc-decks:decks:a")).toEqual({ id: "a", name: "Deck A, renamed" });
      expect(b.local.values.has("db:mc-decks:decks:b")).toBe(true);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    test("a setting the failed first sync brought in leaves mc-settings too, or it would come back from there", async () => {
      const { b, target } = await linkedElsewhere();
      const a = make(target, { code: CODE });
      a.local.values.set("ls:mc-setting:darkMode", "true");
      await a.service.start();
      await settle();
      const apply = b.local.apply.bind(b.local);
      let brought = false;
      b.local.apply = async (write, deleted) => {
        await apply(write, deleted);
        if (!write.some((w) => w.key === "ls:mc-setting:darkMode")) return;
        // What `SettingsStore` does once the sync says it applied something.
        brought = true;
        b.storage.setItem("mc-settings", JSON.stringify({ version: 1, darkMode: true, musicVolume: 3 }));
      };
      unreadableIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toMatchObject({ ok: false });
      expect(brought).toBe(true);
      expect(b.local.values.has("ls:mc-setting:darkMode")).toBe(false);
      expect(JSON.parse(b.storage.getItem("mc-settings")!)).toEqual({ version: 1, musicVolume: 3 });
    });

    test("a staged record changed meanwhile keeps the newer value when the replace is undone (Codex high)", async () => {
      const { b, target, own } = await linkedElsewhere();
      await b.local.setGame("open", 3, { updatedAt: 50 });
      b.local.open = "open";
      b.local.setDeck("c", "Deck C", 7);
      await b.service.syncNow();
      const deckC = b.local.values.get("db:mc-decks:decks:c");
      const apply = b.local.apply.bind(b.local);
      b.local.apply = async (write, deleted) => {
        await apply(write, deleted);
        // Another tab, while the first sync runs: Deck B (deleted by the replace) saved again, edited.
        if (write.some((w) => w.key === "db:mc-decks:decks:a"))
          b.local.values.set("db:mc-decks:decks:b", { id: "b", name: "Deck B, edited in another tab" });
      };
      // The first sync pulls, then fails its check: a record of the space it could not read.
      const destBefore = unreadableIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-incomplete" },
      });
      expect(spaceOf(target)).toEqual(destBefore);
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual({ id: "b", name: "Deck B, edited in another tab" });
      // Deck C, untouched since it was deleted, is written back.
      expect(b.local.values.get("db:mc-decks:decks:c")).toEqual(deckC);
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    test("a relink of the old space that fails keeps the staging and sync off; the next start relinks (Codex high)", async () => {
      const { b, target, own } = await linkedElsewhere();
      const before = new Map(b.local.values);
      const stateBefore = new Map(b.state.map);
      // The join's storage check writes the old code back once; the rollback's relink is the second write: refused.
      let oldWrites = 0;
      const setItem = b.storage.setItem.bind(b.storage);
      b.storage.setItem = (key: string, value: string) => {
        if (value === OTHER && ++oldWrites === 2) throw new Error("quota");
        setItem(key, value);
      };
      target.down = true;
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "unavailable" } });
      target.down = false;
      expect(oldWrites).toBe(2);
      expect(b.local.values).toEqual(before);
      expect(b.staging.value?.previous).toBe(OTHER);
      expect(b.service.isOn()).toBe(false);
      expect(b.service.status.get().state).toBe("off");
      expect(loadSyncCode(b.storage)).toBeNull();
      expect(await b.service.join(OTHER)).toEqual({ ok: false, failure: { kind: "storage" } });
      expect(await b.service.setUp()).toEqual({ ok: false, failure: { kind: "storage" } });

      b.storage.setItem = setItem;
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(next.service.recoveryCode()).toBe(OTHER);
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    test("a first sync's writes are in the staging before they land, so a restart mid-sync undoes them (Codex high)", async () => {
      const { b, target, own } = await linkedElsewhere();
      const before = new Map(b.local.values);
      const apply = b.local.apply.bind(b.local);
      b.local.apply = async (write, deleted) => {
        await apply(write, deleted);
        // The tab closes right after the first sync's pull was written.
        if (write.some((w) => w.key === "db:mc-decks:decks:a")) return never();
      };
      void b.service.join(CODE, asking("replace"));
      await settle();
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(true);
      expect(b.staging.value?.writes?.map((w) => w.key)).toEqual(["db:mc-decks:decks:a"]);
      b.local.apply = apply;
      // Made after the restart, before sync started.
      b.local.setDeck("later", "Made later", 9);
      const next = restart(b, target, own);
      await next.service.start();
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(b.local.values.has("db:mc-decks:decks:later")).toBe(true);
      b.local.values.delete("db:mc-decks:decks:later");
      expect(b.local.values).toEqual(before);
      expect(next.service.recoveryCode()).toBe(OTHER);
    });

    test("a write that can't be recorded fails the first sync, and the replace is undone", async () => {
      const { b, own } = await linkedElsewhere();
      const before = new Map(b.local.values);
      b.staging.recordWrites = async () => {
        throw new Error("quota");
      };
      const result = await b.service.join(CODE, asking("replace"));
      expect(result.ok).toBe(false);
      expect(b.local.values).toEqual(before);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    test("an old sync state that can't be put back keeps the staging and sync off; the next start restores it (Codex high)", async () => {
      const { b, target, own } = await linkedElsewhere();
      b.local.setDeck("c", "Deck C", 7);
      await b.service.syncNow();
      const before = new Map(b.local.values);
      const stateBefore = new Map(b.state.map);
      const putEntries = b.state.putEntries.bind(b.state);
      target.down = true;
      b.state.putEntries = async (entries) => {
        // Only the rollback's restore writes entries here (the new space's sync is down).
        if (entries.some((e) => stateBefore.has(e.key))) throw new Error("disk full");
        return putEntries(entries);
      };
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "unavailable" } });
      target.down = false;
      // The records are back, but not the state: sync stays off and the staging stays.
      expect(b.local.values).toEqual(before);
      expect(b.state.map.size).toBe(0);
      expect(b.staging.value).not.toBeNull();
      expect(b.service.isOn()).toBe(false);
      expect(loadSyncCode(b.storage)).toBeNull();
      expect(await b.service.join(OTHER)).toEqual({ ok: false, failure: { kind: "storage" } });
      await settle();
      expect(tombstones(own)).toBe(0);

      b.state.putEntries = putEntries;
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
      expect(next.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(own.liveCount()).toBe(2);
    });

    test("a first sync that fails and a write-back that fails keep the staging and sync off; the next start restores (Codex high)", async () => {
      const { b, target, own } = await linkedElsewhere();
      b.local.setDeck("c", "Deck C", 7);
      await b.service.syncNow();
      const before = new Map(b.local.values);
      const stateBefore = new Map(b.state.map);
      const apply = b.local.apply.bind(b.local);
      // The delete goes through; writing the records back is refused.
      b.local.apply = async (write, deleted) => {
        if (write.length > 0) throw new Error("disk full");
        return apply(write, deleted);
      };
      target.down = true;
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "unavailable" } });
      target.down = false;
      expect(b.local.values.has("db:mc-decks:decks:b")).toBe(false);
      expect(b.staging.value?.records.map((r) => r.key).sort()).toEqual(["db:mc-decks:decks:b", "db:mc-decks:decks:c"]);
      expect(b.service.isOn()).toBe(false);
      expect(loadSyncCode(b.storage)).toBeNull();
      expect(b.service.status.get().state).toBe("off");
      // Sync stays off this session: nothing may replace the staging before the next start.
      expect(await b.service.join(OTHER)).toEqual({ ok: false, failure: { kind: "storage" } });
      expect(await b.service.setUp()).toEqual({ ok: false, failure: { kind: "storage" } });
      expect(b.staging.value).not.toBeNull();
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);

      b.local.apply = apply;
      const next = restart(b, target, own);
      await next.service.start();
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
      expect(next.staging.value).toBeNull();
      expect(next.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(own.liveCount()).toBe(2);
    });

    test("a staging that can't be written stops the replace before anything is deleted", async () => {
      const { b, own } = await linkedElsewhere();
      const before = new Map(b.local.values);
      b.staging.write = async () => {
        throw new Error("quota");
      };
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "error", message: "quota" },
      });
      expect(b.local.applied.flatMap((a) => a.deletes)).toEqual([]);
      expect(b.local.values).toEqual(before);
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    /** A device whose replace into CODE was cut off after the new space's first records arrived. */
    async function interrupted(previous: string | null) {
      const { target } = { target: await spaceWithDeckA() };
      const own = new FakeServer();
      own.exists = true;
      const local = new FakeLocal();
      local.setDeck("b", "Deck B", 6);
      local.setDeck("kept", "Open game's deck", 6);
      const deckB = local.values.get("db:mc-decks:decks:b");
      const keptEntry = { key: "db:mc-decks:decks:b", recordKey: "r", version: 1, hash: "h", stamp: 6, deleted: false };
      const staging = new MemoryReplaceStaging();
      staging.value = {
        previous,
        next: CODE,
        records: [{ key: "db:mc-decks:decks:b", value: deckB }],
        before: ["db:mc-decks:decks:b", "db:mc-decks:decks:kept"],
        kept: { meta: { cursor: 4, lastSyncedAt: 30, spaceId: "own", epoch: 2 }, entries: [keptEntry] },
      };
      // Deck B deleted, the new code saved, Deck A pulled (and recorded as the first sync's write); then the tab closed.
      local.values.delete("db:mc-decks:decks:b");
      local.setDeck("a", "Deck A", 5);
      staging.value = {
        ...staging.value,
        writes: [{ key: "db:mc-decks:decks:a", hash: await hashValue(local.values.get("db:mc-decks:decks:a")) }],
      };
      const state = new FakeState();
      state.metaValue = { cursor: 1, lastSyncedAt: null, spaceId: "new", epoch: 1 };
      const b = make(target, {
        ...twoSpaces({ [CODE]: target, [OTHER]: own }),
        code: CODE,
        staging,
        local,
        state,
      });
      return { b, target, own, deckB, keptEntry };
    }

    test("an interrupted replace is undone at the next start and the old space relinked", async () => {
      const { b, own, target, deckB, keptEntry } = await interrupted(OTHER);
      let started = false;
      b.state.setMeta = async (meta) => {
        // The old space's state is back before its first run.
        if (!started) expect(meta).toEqual({ cursor: 4, lastSyncedAt: 30, spaceId: "own", epoch: 2 });
        started = true;
        b.state.metaValue = meta;
      };
      const put = b.state.putEntries.bind(b.state);
      const restoredEntries: unknown[] = [];
      b.state.putEntries = async (entries) => {
        if (!started) restoredEntries.push(...entries);
        return put(entries);
      };
      await b.service.start();
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual(deckB);
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(b.local.values.has("db:mc-decks:decks:kept")).toBe(true);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      expect(started).toBe(true);
      expect(restoredEntries).toEqual([keptEntry]);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
    });

    test("an interrupted replace from an unlinked device is undone and leaves it unlinked", async () => {
      const { b, deckB } = await interrupted(null);
      await b.service.start();
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual(deckB);
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(b.staging.value).toBeNull();
      expect(b.service.isOn()).toBe(false);
      expect(loadSyncCode(b.storage)).toBeNull();
      expect(b.state.metaValue.spaceId).toBeNull();
    });

    test("undo at start deletes only what the first sync wrote and still holds it: the player's own records stay (Codex high)", async () => {
      const { b } = await interrupted(OTHER);
      // Made on this device after the replace (another tab, or before this start), and Deck A changed since it arrived.
      b.local.setDeck("made", "Made meanwhile", 8);
      b.local.setDeck("pulled-changed", "Pulled, then changed", 5);
      const pulled = { key: "db:mc-decks:decks:pulled-changed", hash: await hashValue({ id: "x" }) };
      b.staging.value = { ...b.staging.value!, writes: [...b.staging.value!.writes!, pulled] };
      await b.service.start();
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(b.local.values.has("db:mc-decks:decks:made")).toBe(true);
      expect(b.local.values.has("db:mc-decks:decks:pulled-changed")).toBe(true);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
    });

    test("undo at start writes a staged record back over the first sync's copy, never over a value changed since (Codex high)", async () => {
      const { b, deckB } = await interrupted(OTHER);
      // Deck C was staged and deleted, then the first sync wrote the space's Deck C under its key; Deck B, also staged
      // and deleted, was saved again by the player before this start.
      const deckC = { id: "c", name: "Deck C, this device's" };
      const pulledC = { id: "c", name: "Deck C, the new space's" };
      b.local.values.set("db:mc-decks:decks:c", pulledC);
      b.local.values.set("db:mc-decks:decks:b", { id: "b", name: "Deck B, saved again" });
      b.staging.value = {
        ...b.staging.value!,
        records: [
          { key: "db:mc-decks:decks:b", value: deckB, hash: await hashValue(deckB) },
          { key: "db:mc-decks:decks:c", value: deckC, hash: await hashValue(deckC) },
        ],
        before: [...b.staging.value!.before, "db:mc-decks:decks:c"],
        writes: [...b.staging.value!.writes!, { key: "db:mc-decks:decks:c", hash: await hashValue(pulledC) }],
      };
      await b.service.start();
      expect(b.local.values.get("db:mc-decks:decks:c")).toEqual(deckC);
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual({ id: "b", name: "Deck B, saved again" });
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
    });

    test("an old code that can't be saved at start keeps the staging and sync off; the next start saves it (Codex high)", async () => {
      const { b, target, own, deckB } = await interrupted(OTHER);
      const setItem = b.storage.setItem.bind(b.storage);
      b.storage.setItem = (key: string, value: string) => {
        if (value === OTHER) throw new Error("quota");
        setItem(key, value);
      };
      await b.service.start();
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual(deckB);
      expect(b.staging.value?.previous).toBe(OTHER);
      expect(b.service.isOn()).toBe(false);
      expect(b.service.status.get().state).toBe("off");
      expect(loadSyncCode(b.storage)).toBeNull();
      expect(await b.service.join(OTHER)).toEqual({ ok: false, failure: { kind: "storage" } });

      b.storage.setItem = setItem;
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(next.service.recoveryCode()).toBe(OTHER);
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual(deckB);
    });

    test("a staging that can't be read at start keeps sync off, refuses link changes and keeps it all for the next start (Codex high)", async () => {
      const { b, target, own, deckB } = await interrupted(OTHER);
      const staged = b.staging.value;
      const read = b.staging.read.bind(b.staging);
      b.staging.read = async () => {
        throw new Error("IndexedDB unavailable");
      };
      const calls = target.calls.changes + target.calls.batch;
      await b.service.start();
      expect(b.service.isOn()).toBe(false);
      expect(b.service.status.get().state).toBe("off");
      expect(await b.service.join(OTHER)).toEqual({ ok: false, failure: { kind: "storage" } });
      expect(await b.service.setUp()).toEqual({ ok: false, failure: { kind: "storage" } });
      expect(b.staging.value).toBe(staged);
      expect(loadSyncCode(b.storage)).toBe(CODE);
      expect(b.local.applied).toEqual([]);
      await settle();
      expect(target.calls.changes + target.calls.batch).toBe(calls);

      b.staging.read = read;
      const next = restart(b, target, own);
      await next.service.start();
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual(deckB);
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(next.staging.value).toBeNull();
      expect(next.service.recoveryCode()).toBe(OTHER);
    });

    test("an old sync state that can't be put back at start keeps the staging and sync off; the next start restores (Codex high)", async () => {
      const { b, target, own, deckB, keptEntry } = await interrupted(OTHER);
      const setMeta = b.state.setMeta.bind(b.state);
      b.state.setMeta = async () => {
        throw new Error("disk full");
      };
      await b.service.start();
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual(deckB);
      expect(b.staging.value).not.toBeNull();
      expect(b.service.isOn()).toBe(false);
      expect(loadSyncCode(b.storage)).toBeNull();
      expect(b.state.map.size).toBe(0);
      expect(await b.service.join(OTHER)).toEqual({ ok: false, failure: { kind: "storage" } });

      const restored: unknown[] = [];
      b.state.setMeta = async (meta) => {
        if (restored.length === 0) restored.push(meta);
        return setMeta(meta);
      };
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(restored).toEqual([{ cursor: 4, lastSyncedAt: 30, spaceId: "own", epoch: 2 }]);
      expect(keptEntry.key).toBe("db:mc-decks:decks:b");
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual(deckB);
      expect(next.service.recoveryCode()).toBe(OTHER);
    });

    test("an undo that can't write at start keeps the staging for the next start, with sync off", async () => {
      const { b } = await interrupted(OTHER);
      const staged = b.staging.value;
      b.local.failApply = true;
      await b.service.start();
      expect(b.staging.value).toBe(staged);
      expect(b.service.isOn()).toBe(false);
    });

    test("a staging left after the first sync finished but never committed is undone", async () => {
      const { b, deckB } = await interrupted(OTHER);
      const { spaceId } = await deriveCredentials(CODE);
      // The engine wrote the new space's finished sync state; the service never checked the result.
      b.state.metaValue = { cursor: 1, lastSyncedAt: 99, spaceId, epoch: 1 };
      await b.service.start();
      expect(b.staging.value).toBeNull();
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual(deckB);
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(b.service.recoveryCode()).toBe(OTHER);
    });

    test("a committed staging left behind is only dropped", async () => {
      const { b } = await interrupted(OTHER);
      const { spaceId } = await deriveCredentials(CODE);
      b.state.metaValue = { cursor: 1, lastSyncedAt: 99, spaceId, epoch: 1 };
      await b.staging.commit();
      const before = new Map(b.local.values);
      await b.service.start();
      expect(b.staging.value).toBeNull();
      expect(b.local.applied).toEqual([]);
      expect(b.local.values).toEqual(before);
      expect(b.service.recoveryCode()).toBe(CODE);
    });
  });

  describe("a replace keeps the device's saves unless the space it showed arrives whole (Codex re-review, PR #1403)", () => {
    test("a space deleted after the question is not made again: the replace is undone and the old space relinked", async () => {
      const { b, target, own } = await linkedElsewhere();
      const before = new Map(b.local.values);
      const created = target.calls.createSpace;
      const ask = {
        onExisting: async () => {
          // Another device deletes the cloud copy while this one decides.
          target.exists = false;
          target.records.clear();
          return "replace" as const;
        },
      };
      expect(await b.service.join(CODE, ask)).toEqual({ ok: false, failure: { kind: "not-found" } });
      expect(target.exists).toBe(false);
      expect(target.calls.createSpace).toBe(created);
      expect(b.local.values).toEqual(before);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(own.liveCount()).toBe(1);
    });

    test("a space recreated (empty, a new epoch) after the question fails the replace too", async () => {
      const { b, target, own } = await linkedElsewhere();
      const before = new Map(b.local.values);
      const batches = target.calls.batch;
      const ask = {
        onExisting: async () => {
          target.recreate();
          return "replace" as const;
        },
      };
      expect(await b.service.join(CODE, ask)).toEqual({ ok: false, failure: { kind: "not-found" } });
      expect(target.calls.batch).toBe(batches);
      expect(b.local.values).toEqual(before);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(target.liveCount()).toBe(0);
      expect(tombstones(own)).toBe(0);
    });

    test("a space record that can't be read fails the replace: the device keeps its saves", async () => {
      const { b, target, own } = await linkedElsewhere();
      const before = new Map(b.local.values);
      // A record sealed under another key (or damaged): it never opens.
      target.cursor++;
      target.records.set("unreadable", { version: target.cursor, deleted: false, data: "AAAA" });
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-incomplete" },
      });
      expect(b.local.values).toEqual(before);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
    });

    describe("a replace sends the space nothing until it has committed (Codex P1, PR #1403)", () => {
      /** Device B linked to OTHER, playing a game the space has never seen: the replace keeps it. */
      async function withOpenGame() {
        const linked = await linkedElsewhere();
        await linked.b.local.setGame("open", 3, { updatedAt: 50 });
        linked.b.local.open = "open";
        await linked.b.service.syncNow();
        return { ...linked, before: new Map(linked.b.local.values) };
      }

      const failures: {
        readonly step: string;
        readonly arrange: (d: Awaited<ReturnType<typeof withOpenGame>>) => void;
        readonly failure: SyncServiceFailure;
      }[] = [
        {
          step: "the staging can't be written",
          arrange: ({ b }) => {
            b.staging.write = async () => {
              throw new Error("quota");
            };
          },
          failure: { kind: "error", message: "quota" },
        },
        {
          step: "the delete fails",
          arrange: ({ b }) => {
            const apply = b.local.apply.bind(b.local);
            let calls = 0;
            b.local.apply = async (write, deleted) => {
              if (++calls === 1) throw new Error("disk full");
              return apply(write, deleted);
            };
          },
          failure: { kind: "error", message: "disk full" },
        },
        {
          step: "the new code can't be saved",
          arrange: ({ b }) => {
            let writes = 0;
            b.storage.setItem = (key: string, value: string) => {
              if (value === CODE && ++writes > 1) throw new Error("quota");
              b.storage.map.set(key, value);
            };
          },
          failure: { kind: "storage" },
        },
        {
          step: "the first sync's pull fails",
          arrange: ({ target }) => {
            target.down = true;
          },
          failure: { kind: "unavailable" },
        },
        {
          step: "a record of the space can't be read",
          arrange: ({ target }) => void unreadableIn(target),
          failure: { kind: "replace-incomplete" },
        },
        {
          step: "the commit can't be written",
          arrange: ({ b }) => {
            b.staging.commit = async () => {
              throw new Error("quota");
            };
            b.staging.clear = async () => {
              throw new Error("quota");
            };
          },
          failure: { kind: "storage" },
        },
      ];

      for (const { step, arrange, failure } of failures) {
        test(`${step}: the replace fails and the space received no batch`, async () => {
          const d = await withOpenGame();
          arrange(d);
          const destBefore = spaceOf(d.target);
          expect(await d.b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure });
          await settle();
          expect(spaceOf(d.target)).toEqual(destBefore);
          expect(d.b.local.values).toEqual(d.before);
          expect(d.b.service.recoveryCode()).toBe(OTHER);
        });
      }

      test("a replace cut off before its commit (app closed) has sent the space nothing", async () => {
        const d = await withOpenGame();
        d.b.staging.commit = never;
        const destBefore = spaceOf(d.target);
        void d.b.service.join(CODE, asking("replace"));
        await settle();
        expect(d.b.local.values.has("db:mc-decks:decks:a")).toBe(true);
        expect(spaceOf(d.target)).toEqual(destBefore);
      });

      test("after the commit, the next run pushes only what the replace kept, never the saves it dropped", async () => {
        const d = await withOpenGame();
        const destBefore = spaceOf(d.target);
        expect(await d.b.service.join(CODE, asking("replace"))).toEqual({ ok: true });
        // The replace itself wrote nothing to the space.
        expect(spaceOf(d.target)).toEqual(destBefore);
        const sent: string[] = [];
        const creds = await deriveCredentials(CODE);
        const batch = d.spaces.engineApi.batch;
        Object.assign(d.spaces.engineApi, {
          batch: async (c: SyncCredentials, ops: readonly SyncOp[]) => {
            if (c.recoveryCode === CODE) sent.push(...ops.map((op) => op.key));
            return batch(c, ops);
          },
        });
        expect((await d.b.service.syncNow())?.ok).toBe(true);
        const keysOf = async (keys: string[]) => Promise.all(keys.map((key) => recordKeyOf(creds, key)));
        expect(sent.length).toBeGreaterThan(0);
        expect(new Set(sent)).toEqual(
          new Set(await keysOf([...d.b.local.values.keys()].filter((k) => k.startsWith("game:open")))),
        );
        expect(sent).not.toContain(await recordKeyOf(creds, "db:mc-decks:decks:b"));
        expect(tombstones(d.target)).toBe(0);
      });
    });

    test("once the replace succeeded, the space's later syncs are not held to the question's epoch", async () => {
      const { b, target } = await linkedElsewhere();
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: true });
      target.recreate();
      expect((await b.service.syncNow())?.ok).toBe(true);
    });

    test("a save edited between the snapshot and the delete is kept, and the replace undone (saves-changed)", async () => {
      const { b, own } = await linkedElsewhere();
      b.local.setDeck("c", "Deck C", 7);
      await b.service.syncNow();
      const deckC = b.local.values.get("db:mc-decks:decks:c");
      const write = b.staging.write.bind(b.staging);
      b.staging.write = async (value) => {
        await write(value);
        // Another tab saves Deck B after the snapshot, before the delete.
        b.local.values.set("db:mc-decks:decks:b", { id: "b", name: "Deck B, edited meanwhile" });
      };
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "saves-changed" } });
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual({ id: "b", name: "Deck B, edited meanwhile" });
      // Deck C was deleted (unchanged) and is written back by the undo.
      expect(b.local.values.get("db:mc-decks:decks:c")).toEqual(deckC);
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(false);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    test("a save edited after the delete, during a first sync that then fails, keeps the edit", async () => {
      const { b, target, own } = await linkedElsewhere();
      await b.local.setGame("open", 3, { updatedAt: 50 });
      b.local.open = "open";
      await b.service.syncNow();
      const write = b.staging.write.bind(b.staging);
      let staged = false;
      b.staging.write = async (value) => {
        await write(value);
        staged = true;
      };
      const apply = b.local.apply.bind(b.local);
      b.local.apply = async (writes, deleted) => {
        await apply(writes, deleted);
        // Right after the replace's delete: Deck B saved again in another tab.
        if (staged && deleted.includes("db:mc-decks:decks:b")) {
          staged = false;
          b.local.values.set("db:mc-decks:decks:b", { id: "b", name: "Deck B, saved again" });
        }
      };
      // The first sync pulls, then fails its check: a record of the space it could not read.
      const destBefore = unreadableIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-incomplete" },
      });
      expect(spaceOf(target)).toEqual(destBefore);
      expect(b.local.values.get("db:mc-decks:decks:b")).toEqual({ id: "b", name: "Deck B, saved again" });
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    test("a past game's removal waits for the replace's snapshot, staging and delete", async () => {
      const { b } = await linkedElsewhere();
      const order: string[] = [];
      const write = b.staging.write.bind(b.staging);
      let removal: Promise<void> | null = null;
      b.staging.write = async (value) => {
        removal = b.service.whileSyncPaused(async () => {
          order.push("removal");
        });
        await settle();
        order.push("staged");
        await write(value);
      };
      const apply = b.local.apply.bind(b.local);
      b.local.apply = async (writes, deleted) => {
        if (deleted.includes("db:mc-decks:decks:b")) order.push("deleted");
        await apply(writes, deleted);
      };
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: true });
      await removal;
      expect(order.slice(0, 3)).toEqual(["staged", "deleted", "removal"]);
    });

    test("a kept seat deck the failed first sync overwrote is put back; one edited since stays", async () => {
      const { b, target, own } = await linkedElsewhere();
      b.local.setDeck("p", "Seat deck", 6);
      await b.local.setGame("open", 3, { updatedAt: 50 });
      const meta = b.local.values.get("game:open:meta") as object;
      b.local.values.set("game:open:meta", { ...meta, config: { scenarioId: "rhino", players: [{ deckId: "p" }] } });
      b.local.open = "open";
      await b.service.syncNow();
      const seatDeck = b.local.values.get("db:mc-decks:decks:p");
      // The space holds a newer copy of the same deck: the first sync pulls it over the kept one.
      await target.foreignWrite(
        await deriveCredentials(CODE),
        "db:mc-decks:decks:p",
        { id: "p", name: "Seat deck, the space's", updatedAt: new Date(60).toISOString() },
        60,
      );
      const staged: { key: string; protected?: true }[][] = [];
      const write = b.staging.write.bind(b.staging);
      b.staging.write = async (value) => {
        staged.push(value.records.map(({ key, protected: kept }) => (kept ? { key, protected: kept } : { key })));
        return write(value);
      };
      // The first sync pulls, then fails its check: a record of the space it could not read.
      const destBefore = unreadableIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-incomplete" },
      });
      expect(spaceOf(target)).toEqual(destBefore);
      expect(staged[0]).toContainEqual({ key: "db:mc-decks:decks:p", protected: true });
      expect(b.local.applied.some((a) => a.writes.includes("db:mc-decks:decks:p"))).toBe(true);
      expect(b.local.values.get("db:mc-decks:decks:p")).toEqual(seatDeck);
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    test("a kept seat deck changed after the first sync wrote it is not put back over the change", async () => {
      const { b, target } = await linkedElsewhere();
      b.local.setDeck("p", "Seat deck", 6);
      await b.local.setGame("open", 3, { updatedAt: 50 });
      const meta = b.local.values.get("game:open:meta") as object;
      b.local.values.set("game:open:meta", { ...meta, config: { scenarioId: "rhino", players: [{ deckId: "p" }] } });
      b.local.open = "open";
      await b.service.syncNow();
      await target.foreignWrite(
        await deriveCredentials(CODE),
        "db:mc-decks:decks:p",
        { id: "p", name: "Seat deck, the space's", updatedAt: new Date(60).toISOString() },
        60,
      );
      const apply = b.local.apply.bind(b.local);
      b.local.apply = async (writes, deleted) => {
        await apply(writes, deleted);
        if (writes.some((w) => w.key === "db:mc-decks:decks:p"))
          b.local.values.set("db:mc-decks:decks:p", { id: "p", name: "Seat deck, edited at the table" });
      };
      // The first sync pulls, then fails its check: a record of the space it could not read.
      const destBefore = unreadableIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-incomplete" },
      });
      expect(spaceOf(target)).toEqual(destBefore);
      expect(b.local.values.get("db:mc-decks:decks:p")).toEqual({ id: "p", name: "Seat deck, edited at the table" });
    });

    test("a kept campaign run the failed first sync overwrote is put back", async () => {
      const { b, target } = await linkedElsewhere();
      const run = { id: "run1", campaignId: "box", name: "Run", updatedAt: 6 };
      b.local.values.set("db:mc-campaigns:campaigns:run1", run);
      await b.local.setGame("open", 3, { updatedAt: 50, campaignId: "box" });
      b.local.open = "open";
      await b.service.syncNow();
      // The space holds a newer copy of the same run.
      await target.foreignWrite(
        await deriveCredentials(CODE),
        "db:mc-campaigns:campaigns:run1",
        { id: "run1", campaignId: "box", name: "Run, the space's", updatedAt: 60 },
        60,
      );
      // The first sync pulls, then fails its check: a record of the space it could not read.
      const destBefore = unreadableIn(target);
      expect(await b.service.join(CODE, asking("replace"))).toEqual({
        ok: false,
        failure: { kind: "replace-incomplete" },
      });
      expect(spaceOf(target)).toEqual(destBefore);
      expect(b.local.applied.some((a) => a.writes.includes("db:mc-campaigns:campaigns:run1"))).toBe(true);
      expect(b.local.values.get("db:mc-campaigns:campaigns:run1")).toEqual(run);
      expect(b.service.recoveryCode()).toBe(OTHER);
    });
  });

  describe("a join closed at any point is settled at the next start (Codex medium, PR #1403)", () => {
    /** Device B linked to OTHER with Decks B and C synced, and what it held before the join. */
    async function linkedWithTwoDecks() {
      const linked = await linkedElsewhere();
      linked.b.local.setDeck("c", "Deck C", 7);
      await linked.b.service.syncNow();
      await settle();
      return {
        ...linked,
        before: new Map(linked.b.local.values),
        stateBefore: new Map(linked.b.state.map),
        metaBefore: linked.b.state.metaValue,
      };
    }

    test("replace: the staging is written before the old link or sync state is cleared", async () => {
      const { b } = await linkedWithTwoDecks();
      const write = b.staging.write.bind(b.staging);
      const seen: { code: string | null; entries: number; mode: string | undefined }[] = [];
      b.staging.write = async (value) => {
        seen.push({ code: loadSyncCode(b.storage), entries: b.state.map.size, mode: value.mode });
        expect(value.previous).toBe(OTHER);
        expect(value.kept?.entries.length).toBe(b.state.map.size);
        return write(value);
      };
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: true });
      expect(seen).toEqual([{ code: OTHER, entries: 2, mode: "replace" }]);
    });

    test("replace closed after staging, before anything was cleared: only the staging is dropped", async () => {
      const { b, target, own, before, stateBefore, metaBefore } = await linkedWithTwoDecks();
      const write = b.staging.write.bind(b.staging);
      b.staging.write = async (value) => {
        await write(value);
        return never();
      };
      void b.service.join(CODE, asking("replace"));
      await settle();
      expect(b.staging.value).not.toBeNull();
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      const next = restart(b, target, own);
      const applied = b.local.applied.length;
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.local.applied.length).toBe(applied);
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
      expect(b.state.metaValue).toEqual(metaBefore);
      expect(next.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
    });

    test("replace closed after the old link was cleared: the link and sync state are put back", async () => {
      const { b, target, own, before, stateBefore, metaBefore } = await linkedWithTwoDecks();
      const clear = b.state.clear.bind(b.state);
      b.state.clear = async () => {
        await clear();
        return never();
      };
      void b.service.join(CODE, asking("replace"));
      await settle();
      expect(loadSyncCode(b.storage)).toBeNull();
      expect(b.state.map.size).toBe(0);
      b.state.clear = clear;
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
      expect(b.state.metaValue).toEqual(metaBefore);
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      expect(next.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(own.liveCount()).toBe(2);
    });

    test("replace closed with the records partly deleted: they are written back and the old space relinked", async () => {
      const { b, target, own, before, stateBefore } = await linkedWithTwoDecks();
      const apply = b.local.apply.bind(b.local);
      b.local.apply = async (write, deleted) => {
        if (deleted.length > 0) {
          b.local.values.delete(deleted[0]!);
          return never();
        }
        return apply(write, deleted);
      };
      void b.service.join(CODE, asking("replace"));
      await settle();
      expect(b.local.values.size).toBe(before.size - 1);
      b.local.apply = apply;
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
      expect(next.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
    });

    test("replace closed after the new code was saved, during its first sync: undone, the old space relinked", async () => {
      const { b, target, own, spaces, before, stateBefore } = await linkedWithTwoDecks();
      const changes = spaces.engineApi.changes;
      const hung: SyncEngineApi["changes"] = (creds, since) =>
        creds.recoveryCode === CODE ? never() : changes(creds, since);
      Object.assign(spaces.engineApi, { changes: hung });
      void b.service.join(CODE, asking("replace"));
      await settle();
      expect(loadSyncCode(b.storage)).toBe(CODE);
      expect(b.local.values.has("db:mc-decks:decks:b")).toBe(false);
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
    });

    test("replace closed after its commit marker, before the staging was dropped: only dropped", async () => {
      const { b, target, own } = await linkedWithTwoDecks();
      const clear = b.staging.clear.bind(b.staging);
      b.staging.clear = never;
      void b.service.join(CODE, asking("replace"));
      await settle();
      expect(b.staging.value?.committed).toBe(true);
      expect([...b.local.values.keys()]).toEqual(["db:mc-decks:decks:a"]);
      b.staging.clear = clear;
      const next = restart(b, target, own);
      const applied = b.local.applied.length;
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.local.applied.length).toBe(applied);
      expect(next.service.recoveryCode()).toBe(CODE);
      expect([...b.local.values.keys()]).toEqual(["db:mc-decks:decks:a"]);
    });

    test("replace closed after its first sync wrote the sync state, before the check: undone at start", async () => {
      const { b, target, own, before } = await linkedWithTwoDecks();
      // A record of the new space that never opens: the check fails the replace, but the app closes first.
      target.cursor++;
      target.records.set("unreadable", { version: target.cursor, deleted: false, data: "AAAA" });
      const { spaceId } = await deriveCredentials(CODE);
      const setMeta = b.state.setMeta.bind(b.state);
      b.state.setMeta = async (meta) => {
        await setMeta(meta);
        // The engine's finished sync state is written; the app closes before the service sees the run's result.
        if (meta.spaceId === spaceId && meta.lastSyncedAt !== null) return never();
      };
      void b.service.join(CODE, asking("replace"));
      await settle();
      expect(b.state.metaValue).toMatchObject({ spaceId });
      expect(b.state.metaValue.lastSyncedAt).not.toBeNull();
      expect(b.staging.value).not.toBeNull();
      expect(b.staging.value?.committed).toBeUndefined();
      expect(loadSyncCode(b.storage)).toBe(CODE);
      b.state.setMeta = setMeta;
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.local.values).toEqual(before);
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      expect(next.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(own.liveCount()).toBe(2);
    });

    test("a replace whose commit can't be written at all is undone now: the start would undo it anyway", async () => {
      const { b, own, before } = await linkedWithTwoDecks();
      b.staging.commit = async () => {
        throw new Error("quota");
      };
      const clear = b.staging.clear.bind(b.staging);
      let clears = 0;
      b.staging.clear = async () => {
        // The commit's drop fails; the rollback's drop works.
        if (clears++ === 0) throw new Error("quota");
        return clear();
      };
      expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "storage" } });
      expect(b.local.values).toEqual(before);
      expect(b.staging.value).toBeNull();
      expect(b.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    test("merge stages the old link before clearing it, and drops it once the new code is saved", async () => {
      const { b, own } = await linkedWithTwoDecks();
      const write = b.staging.write.bind(b.staging);
      const seen: { code: string | null; entries: number; mode: string | undefined; records: number }[] = [];
      b.staging.write = async (value) => {
        seen.push({
          code: loadSyncCode(b.storage),
          entries: b.state.map.size,
          mode: value.mode,
          records: value.records.length,
        });
        return write(value);
      };
      expect(await b.service.join(CODE, asking("merge"))).toEqual({ ok: true });
      expect(seen).toEqual([{ code: OTHER, entries: 2, mode: "merge", records: 0 }]);
      expect(b.staging.value).toBeNull();
      await settle();
      expect(b.local.values.has("db:mc-decks:decks:a")).toBe(true);
      expect(b.local.values.has("db:mc-decks:decks:b")).toBe(true);
      expect(tombstones(own)).toBe(0);
    });

    test("merge onto an unlinked device stages nothing: there is no old link to lose", async () => {
      const server = await spaceWithDeckA();
      const b = make(server);
      b.local.setDeck("b", "Deck B", 6);
      let writes = 0;
      b.staging.write = async () => {
        writes++;
      };
      expect(await b.service.join(CODE, asking("merge"))).toEqual({ ok: true });
      expect(writes).toBe(0);
    });

    test("merge whose staging can't be written changes nothing: the old space stays linked", async () => {
      const { b, before, stateBefore } = await linkedWithTwoDecks();
      b.staging.write = async () => {
        throw new Error("quota");
      };
      expect(await b.service.join(CODE, asking("merge"))).toEqual({
        ok: false,
        failure: { kind: "error", message: "quota" },
      });
      expect(loadSyncCode(b.storage)).toBe(OTHER);
      expect(b.service.recoveryCode()).toBe(OTHER);
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
    });

    test("merge closed after staging, before anything was cleared: only the staging is dropped", async () => {
      const { b, target, own, stateBefore } = await linkedWithTwoDecks();
      const write = b.staging.write.bind(b.staging);
      b.staging.write = async (value) => {
        await write(value);
        return never();
      };
      void b.service.join(CODE, asking("merge"));
      await settle();
      expect(b.staging.value?.mode).toBe("merge");
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.state.map).toEqual(stateBefore);
      expect(next.service.recoveryCode()).toBe(OTHER);
    });

    test("merge closed after the old link was cleared: the link and sync state are put back", async () => {
      const { b, target, own, before, stateBefore, metaBefore } = await linkedWithTwoDecks();
      const clear = b.state.clear.bind(b.state);
      b.state.clear = async () => {
        await clear();
        return never();
      };
      void b.service.join(CODE, asking("merge"));
      await settle();
      expect(loadSyncCode(b.storage)).toBeNull();
      b.state.clear = clear;
      const next = restart(b, target, own);
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.local.values).toEqual(before);
      expect(b.state.map).toEqual(stateBefore);
      expect(b.state.metaValue).toEqual(metaBefore);
      expect(next.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
    });

    test("merge closed after the new code was saved: the join stands and the staging is dropped", async () => {
      const { b, target, own } = await linkedWithTwoDecks();
      const clear = b.staging.clear.bind(b.staging);
      b.staging.clear = never;
      void b.service.join(CODE, asking("merge"));
      await settle();
      expect(loadSyncCode(b.storage)).toBe(CODE);
      b.staging.clear = clear;
      const next = restart(b, target, own);
      const applied = b.local.applied.length;
      await next.service.start();
      expect(next.staging.value).toBeNull();
      expect(b.local.applied.length).toBe(applied);
      expect(next.service.recoveryCode()).toBe(CODE);
      expect(b.local.values.has("db:mc-decks:decks:b")).toBe(true);
    });
  });

  test("merge keeps both devices' saves, as a join without the question does", async () => {
    const server = await spaceWithDeckA();
    const b = make(server);
    b.local.setDeck("b", "Deck B", 6);
    const ask = asking("merge");
    expect(await b.service.join(CODE, { onExisting: ask.onExisting })).toEqual({ ok: true });
    await settle();
    expect(ask.previews).toHaveLength(1);
    expect(b.local.values.has("db:mc-decks:decks:a")).toBe(true);
    expect(b.local.values.has("db:mc-decks:decks:b")).toBe(true);
    expect(server.liveCount()).toBe(2);
  });

  test("joinWithInput and joinFromLink pass the question on", async () => {
    const server = await spaceWithDeckA();
    const local = new FakeLocal();
    local.setDeck("b", "Deck B", 6);
    const b = new SyncService({
      locks: soloLocks,
      storage: new MapStorage(),
      local,
      state: new FakeState(),
      api: serviceApi(server),
      engineApi: server.api,
      onSaveDataChanged: () => () => {},
      receiveLink: async () => ({ ok: true, recoveryCode: CODE }),
    });
    const ask = asking("cancel");
    const cancelled = { ok: false, failure: { kind: "cancelled" } };
    expect(await b.joinWithInput(CODE, { onExisting: ask.onExisting })).toEqual(cancelled);
    expect(await b.joinFromLink({ room: "ABCDEFGH", key: KEY }, { onExisting: ask.onExisting })).toEqual(cancelled);
    expect(ask.previews).toHaveLength(2);
    expect(b.isOn()).toBe(false);
  });

  describe("tabs share the staging under one lock (Codex P1, PR #1403)", () => {
    const THIRD = "3456789ABCDEFGHJKMNPQRSTU";

    /**
     * The Web Locks of one origin, shared by the tabs (services) given it: one holder at a time, the rest queued in
     * order. `closeHolder` is a tab closed or killed while holding it: the lock is released, its work never settles.
     */
    class FakeLocks implements LinkLocks {
      #holder: { freed: boolean } | null = null;
      readonly #waiting: { go: () => void }[] = [];
      held = false;
      /** Every request is refused (the browser threw before running the callback). */
      refuse = false;
      /** The names of the requests made, `ifAvailable` ones marked. */
      readonly requests: string[] = [];
      request<T>(
        _name: string,
        options: { ifAvailable?: boolean; signal?: AbortSignal },
        callback: (granted: boolean) => Promise<T>,
      ): Promise<T> {
        this.requests.push(options.ifAvailable ? "ifAvailable" : options.signal ? "wait" : "exclusive");
        if (this.refuse) return Promise.reject(new Error("locks refused"));
        if (this.#holder === null) return this.#run(callback);
        if (options.ifAvailable) return callback(false);
        return new Promise<T>((resolve, reject) => {
          const waiter = { go: () => this.#run(callback).then(resolve, reject) };
          this.#waiting.push(waiter);
          options.signal?.addEventListener("abort", () => {
            const at = this.#waiting.indexOf(waiter);
            if (at < 0) return;
            this.#waiting.splice(at, 1);
            reject(new Error("AbortError"));
          });
        });
      }
      #run<T>(callback: (granted: boolean) => Promise<T>): Promise<T> {
        const hold = { freed: false };
        this.#holder = hold;
        this.held = true;
        return callback(true).finally(() => this.#free(hold));
      }
      #free(hold: { freed: boolean }) {
        if (hold.freed) return;
        hold.freed = true;
        const next = this.#waiting.shift();
        if (next) next.go();
        else {
          this.#holder = null;
          this.held = false;
        }
      }
      closeHolder() {
        if (this.#holder) this.#free(this.#holder);
      }
    }

    /** A second tab of device B, over the same storage, saves, sync state and staging, and the same lock. */
    function secondTab(
      b: ReturnType<typeof make>,
      spaces: Record<string, FakeServer>,
      locks: FakeLocks,
    ): ReturnType<typeof make> {
      return make(spaces[CODE]!, {
        ...twoSpaces(spaces),
        storage: b.storage,
        local: b.local,
        state: b.state,
        staging: b.staging,
        locks,
      });
    }

    /** Device B (tab 1, linked to OTHER) with the lock, its replace onto CODE paused in its first sync until `go`. */
    async function replacing() {
      const { b: unlocked, target, own } = await linkedElsewhere();
      const locks = new FakeLocks();
      const spaces = { [CODE]: target, [OTHER]: own };
      const before = new Map(unlocked.local.values);
      const stateBefore = new Map(unlocked.state.map);
      let go!: () => void;
      const gate = new Promise<void>((resolve) => (go = resolve));
      const engineApi = twoSpaces(spaces).engineApi;
      const paused = make(target, {
        api: twoSpaces(spaces).api,
        engineApi: {
          ...engineApi,
          changes: async (creds, since) => {
            if (creds.recoveryCode === CODE) await gate;
            return engineApi.changes(creds, since);
          },
        },
        storage: unlocked.storage,
        local: unlocked.local,
        state: unlocked.state,
        staging: unlocked.staging,
        locks,
      });
      await paused.service.start();
      const joined = paused.service.join(CODE, asking("replace"));
      await settle();
      // Staged, the old link left, its records deleted, the new code saved: the first sync is under way.
      expect(paused.staging.value?.next).toBe(CODE);
      expect(loadSyncCode(paused.storage)).toBe(CODE);
      expect(paused.local.values.has("db:mc-decks:decks:b")).toBe(false);
      expect(locks.held).toBe(true);
      return { tab1: paused, joined, go, locks, target, own, spaces, before, stateBefore };
    }

    test("a tab that starts mid-replace waits for it and leaves its journal alone", async () => {
      const { tab1, joined, go, locks, spaces } = await replacing();
      const journal = tab1.staging.value;
      const tab2 = secondTab(tab1, spaces, locks);
      let started = false;
      const starting = tab2.service.start().then(() => (started = true));
      await settle();
      expect(started).toBe(false);
      expect(tab1.staging.value).toBe(journal);
      expect(loadSyncCode(tab1.storage)).toBe(CODE);
      go();
      expect(await joined).toEqual({ ok: true });
      await starting;
      expect(tab1.staging.value).toBeNull();
      expect(tab2.service.recoveryCode()).toBe(CODE);
      expect([...tab1.local.values.keys()]).toEqual(["db:mc-decks:decks:a"]);
    });

    test("a tab killed mid-replace releases the lock: the waiting tab's start undoes its replace", async () => {
      const { tab1, locks, spaces, before, stateBefore, own, target } = await replacing();
      const tab2 = secondTab(tab1, spaces, locks);
      let started = false;
      const starting = tab2.service.start().then(() => (started = true));
      await settle();
      expect(started).toBe(false);
      expect(tab1.staging.value).not.toBeNull();
      // Tab 1 closes: its first sync never finishes, and the browser releases its lock.
      locks.closeHolder();
      await starting;
      expect(tab1.staging.value).toBeNull();
      expect(tab1.local.values).toEqual(before);
      expect(tab1.state.map).toEqual(stateBefore);
      expect(loadSyncCode(tab1.storage)).toBe(OTHER);
      expect(tab2.service.recoveryCode()).toBe(OTHER);
      await settle();
      expect(tombstones(own)).toBe(0);
      expect(tombstones(target)).toBe(0);
    });

    test("a join answered in another tab mid-replace waits, then finds the link changed and changes nothing", async () => {
      const third = await spaceWithDeckA();
      const { b: unlocked, target, own } = await linkedElsewhere();
      const locks = new FakeLocks();
      const spaces = { [CODE]: target, [OTHER]: own, [THIRD]: third };
      // Tab 2 opened before the replace, linked to OTHER like tab 1; its question stays open until `answer`.
      const tab2 = secondTab(unlocked, spaces, locks);
      let answer!: () => void;
      const answered = new Promise<void>((resolve) => (answer = resolve));
      const joining = tab2.service.join(THIRD, {
        onExisting: async () => {
          await answered;
          return "replace";
        },
      });
      await settle();
      let go!: () => void;
      const gate = new Promise<void>((resolve) => (go = resolve));
      const engineApi = twoSpaces(spaces).engineApi;
      const tab1 = make(target, {
        api: twoSpaces(spaces).api,
        engineApi: {
          ...engineApi,
          changes: async (creds, since) => {
            if (creds.recoveryCode === CODE) await gate;
            return engineApi.changes(creds, since);
          },
        },
        storage: unlocked.storage,
        local: unlocked.local,
        state: unlocked.state,
        staging: unlocked.staging,
        locks,
      });
      await tab1.service.start();
      const joined = tab1.service.join(CODE, asking("replace"));
      await settle();
      const journal = tab1.staging.value;
      expect(journal?.next).toBe(CODE);
      answer();
      await settle();
      // Tab 2's commit waits for the lock: tab 1's journal is untouched.
      expect(tab1.staging.value).toBe(journal);
      go();
      expect(await joined).toEqual({ ok: true });
      expect(await joining).toEqual({ ok: false, failure: { kind: "link-changed" } });
      expect(loadSyncCode(tab1.storage)).toBe(CODE);
      expect(tab2.service.recoveryCode()).toBe(CODE);
      expect(tab1.staging.value).toBeNull();
      await settle();
      expect([...tab1.local.values.keys()]).toEqual(["db:mc-decks:decks:a"]);
      expect(tombstones(third)).toBe(0);
      expect(tombstones(own)).toBe(0);
    });

    /** A change feed and timers a test drives by hand: `change()` is a deck saved, `fire()` runs every timer set. */
    function manual() {
      let listener: ((reason: "deck") => void) | null = null;
      const fns = new Map<number, () => void>();
      let next = 0;
      return {
        onSaveDataChanged: (l: (reason: never) => void) => {
          listener = l as (reason: "deck") => void;
          return () => {};
        },
        timers: {
          set: (fn: () => void) => {
            fns.set(++next, fn);
            return next;
          },
          clear: (handle: unknown) => void fns.delete(handle as number),
        } satisfies Timers,
        change: () => listener?.("deck"),
        fire: () => {
          const due = [...fns.values()];
          fns.clear();
          for (const fn of due) fn();
        },
      };
    }

    const snapshotOf = (server: FakeServer) => JSON.stringify([...server.records.entries()]);

    describe("ordinary runs of an open tab are fenced by the same lock (Codex P1, PR #1403)", () => {
      test("a tab mid-run on the old space holds a replace in another tab off; later runs reach only the new space", async () => {
        const { b: unlocked, target, own } = await linkedElsewhere();
        const locks = new FakeLocks();
        const spaces = { [CODE]: target, [OTHER]: own };
        const api = twoSpaces(spaces);
        const feed = manual();
        // Tab A opens first and idles; tab B's start run on OTHER is held at the server until `go`.
        const tabA = secondTab(unlocked, spaces, locks);
        await tabA.service.start();
        await settle();
        let go!: () => void;
        const gate = new Promise<void>((resolve) => (go = resolve));
        const tabB = make(target, {
          api: api.api,
          engineApi: {
            ...api.engineApi,
            changes: async (creds, since) => {
              if (creds.recoveryCode === OTHER) await gate;
              return api.engineApi.changes(creds, since);
            },
          },
          storage: unlocked.storage,
          local: unlocked.local,
          state: unlocked.state,
          staging: unlocked.staging,
          locks,
          ...feed,
        });
        await tabB.service.start();
        await settle();
        expect(locks.held).toBe(true);
        const ownBefore = snapshotOf(own);
        const joined = tabA.service.join(CODE, asking("replace"));
        await settle();
        // A waits for B's run: nothing is staged, cleared or linked yet.
        expect(tabA.staging.value).toBeNull();
        expect(loadSyncCode(tabA.storage)).toBe(OTHER);
        expect(tabA.local.values.has("db:mc-decks:decks:b")).toBe(true);
        go();
        expect(await joined).toEqual({ ok: true });
        expect(loadSyncCode(tabA.storage)).toBe(CODE);
        expect(tabA.local.values.has("db:mc-decks:decks:b")).toBe(false);
        expect(snapshotOf(own)).toBe(ownBefore);
        // B's change timer fires after the commit: its engine is still the OLD one, so the run adopts NEW instead.
        feed.change();
        feed.fire();
        await settle();
        expect(tabB.service.recoveryCode()).toBe(CODE);
        expect(snapshotOf(own)).toBe(ownBefore);
        expect(tombstones(own)).toBe(0);
        expect(own.records.has("db:mc-decks:decks:a")).toBe(false);
        // Sync now does the same through the other path, and still reaches only NEW.
        const result = await tabB.service.syncNow();
        expect(result?.ok).toBe(true);
        expect(snapshotOf(own)).toBe(ownBefore);
        expect(tombstones(own)).toBe(0);
        expect(tabB.service.recoveryCode()).toBe(CODE);
        expect(tombstones(target)).toBe(0);
      });

      test("Sync now in a stale tab adopts the new link and runs it; the old space is never written", async () => {
        const { b: unlocked, target, own } = await linkedElsewhere();
        const locks = new FakeLocks();
        const spaces = { [CODE]: target, [OTHER]: own };
        const tabA = secondTab(unlocked, spaces, locks);
        const tabB = secondTab(unlocked, spaces, locks);
        await tabA.service.start();
        await tabB.service.start();
        await settle();
        const ownBefore = snapshotOf(own);
        expect(await tabA.service.join(CODE, asking("replace"))).toEqual({ ok: true });
        expect(tabB.service.recoveryCode()).toBe(OTHER);
        const result = await tabB.service.syncNow();
        expect(result?.ok).toBe(true);
        expect(tabB.service.recoveryCode()).toBe(CODE);
        expect(snapshotOf(own)).toBe(ownBefore);
      });

      test("a timer run during another tab's replace is skipped and reaches no space", async () => {
        const { b: unlocked, target, own } = await linkedElsewhere();
        const locks = new FakeLocks();
        const spaces = { [CODE]: target, [OTHER]: own };
        const feed = manual();
        const tabB = make(target, {
          ...twoSpaces(spaces),
          storage: unlocked.storage,
          local: unlocked.local,
          state: unlocked.state,
          staging: unlocked.staging,
          locks,
          ...feed,
        });
        await tabB.service.start();
        await settle();
        let go!: () => void;
        const gate = new Promise<void>((resolve) => (go = resolve));
        const api = twoSpaces(spaces);
        const tabA = make(target, {
          api: api.api,
          engineApi: {
            ...api.engineApi,
            changes: async (creds, since) => {
              if (creds.recoveryCode === CODE) await gate;
              return api.engineApi.changes(creds, since);
            },
          },
          storage: unlocked.storage,
          local: unlocked.local,
          state: unlocked.state,
          staging: unlocked.staging,
          locks,
        });
        await tabA.service.start();
        const joined = tabA.service.join(CODE, asking("replace"));
        await settle();
        expect(locks.held).toBe(true);
        const [ownBefore, targetBefore] = [snapshotOf(own), snapshotOf(target)];
        const stateBefore = new Map(tabB.state.map);
        feed.change();
        feed.fire();
        await settle();
        expect(locks.requests).toContain("ifAvailable");
        expect(snapshotOf(own)).toBe(ownBefore);
        expect(snapshotOf(target)).toBe(targetBefore);
        expect(tabB.state.map).toEqual(stateBefore);
        expect(tabB.service.status.get().state).not.toBe("syncing");
        go();
        expect(await joined).toEqual({ ok: true });
        // The retry it left behind runs after the commit, on the new link only.
        feed.fire();
        await settle();
        expect(tabB.service.recoveryCode()).toBe(CODE);
        expect(snapshotOf(own)).toBe(ownBefore);
        expect(tombstones(own)).toBe(0);
      });

      test("when the lock cannot be requested a replace and an ordinary run refuse instead of running unlocked", async () => {
        const { b: unlocked, target, own } = await linkedElsewhere();
        const locks = new FakeLocks();
        const spaces = { [CODE]: target, [OTHER]: own };
        const tab = secondTab(unlocked, spaces, locks);
        await tab.service.start();
        await settle();
        const [ownBefore, targetBefore] = [snapshotOf(own), snapshotOf(target)];
        const savesBefore = new Map(tab.local.values);
        locks.refuse = true;
        expect(await tab.service.join(CODE, asking("replace"))).toEqual({
          ok: false,
          failure: { kind: "unavailable" },
        });
        expect(await tab.service.syncNow()).toBeNull();
        expect(await tab.service.unlink()).toBe(false);
        expect(loadSyncCode(tab.storage)).toBe(OTHER);
        expect(tab.staging.value).toBeNull();
        expect(tab.local.values).toEqual(savesBefore);
        expect(snapshotOf(own)).toBe(ownBefore);
        expect(snapshotOf(target)).toBe(targetBefore);
      });

      test("when the lock cannot be requested at start, the journal is left alone and sync stays off", async () => {
        const { b: unlocked, target, own } = await linkedElsewhere();
        const locks = new FakeLocks();
        await unlocked.staging.write({
          operation: "left-behind",
          mode: "replace",
          previous: OTHER,
          next: CODE,
          records: [],
          before: [],
          kept: null,
        });
        locks.refuse = true;
        const tab = secondTab(unlocked, { [CODE]: target, [OTHER]: own }, locks);
        await tab.service.start();
        expect(tab.staging.value?.operation).toBe("left-behind");
        expect(tab.service.isOn()).toBe(false);
        expect(tab.service.status.get().state).toBe("off");
        locks.refuse = false;
        const next = secondTab(unlocked, { [CODE]: target, [OTHER]: own }, locks);
        await next.service.start();
        expect(next.staging.value).toBeNull();
        expect(next.service.recoveryCode()).toBe(OTHER);
      });

      describe("past games' removal takes the same lock (Codex P1, PR #1403)", () => {
        const RETAINED = "ls:mc-retained-progress:g1";
        const gameKeys = (local: FakeLocal) => [...local.values.keys()].filter((key) => key.startsWith("game:g1:"));

        /** Two tabs of one device linked to CODE over shared saves, state and lock; B's runs wait at `gate` once shut. */
        async function twoTabs() {
          const server = new FakeServer();
          server.exists = true;
          const locks = new FakeLocks();
          const feedB = manual();
          let gate: Promise<void> | null = null;
          const tabA = make(server, { code: CODE, locks });
          tabA.local.setDeck("a", "Deck A", 5);
          await tabA.local.setGame("g1", 3, { updatedAt: 50 });
          const tabB = make(server, {
            code: CODE,
            storage: tabA.storage,
            local: tabA.local,
            state: tabA.state,
            staging: tabA.staging,
            locks,
            engineApi: {
              ...server.api,
              changes: async (creds, since) => {
                await gate;
                return server.api.changes(creds, since);
              },
            },
            ...feedB,
          });
          await tabA.service.start();
          await tabB.service.start();
          await settle();
          let open!: () => void;
          return {
            server,
            locks,
            tabA,
            tabB,
            feedB,
            shut: () => {
              gate = new Promise<void>((resolve) => (open = resolve));
            },
            open: () => open(),
          };
        }

        /** What a removal's work does: the kept row is written, then the game deleted. */
        const removal = (local: FakeLocal) => async () => {
          local.values.set(RETAINED, { id: "g1", won: true });
          for (const key of gameKeys(local)) local.values.delete(key);
          return 1;
        };

        test("waits for another tab's run, then removes; later runs there push the tombstones and keep the row", async () => {
          const t = await twoTabs();
          const gameRecords = gameKeys(t.tabA.local).length;
          expect(gameRecords).toBeGreaterThan(0);
          const live = t.server.liveCount();
          t.shut();
          t.feedB.change();
          t.feedB.fire();
          await settle();
          expect(t.tabB.service.status.get().state).toBe("syncing");
          let ran = false;
          const removing = t.tabA.service.whileSyncPaused(async () => {
            ran = true;
            return removal(t.tabA.local)();
          });
          await settle();
          expect(ran).toBe(false);
          expect(t.tabA.local.values.has(RETAINED)).toBe(false);
          t.open();
          expect(await removing).toBe(1);
          expect(ran).toBe(true);
          await settle();
          // Tab A's own rerun pushed the tombstones and the kept row.
          expect(t.server.liveCount()).toBe(live - gameRecords + 1);
          // Tab B's timer run reads the saves again under the lock: nothing comes back, the row stays.
          t.feedB.change();
          t.feedB.fire();
          await settle();
          expect(gameKeys(t.tabB.local)).toEqual([]);
          expect(t.tabB.local.values.has(RETAINED)).toBe(true);
          expect(t.server.liveCount()).toBe(live - gameRecords + 1);
          expect(tombstones(t.server)).toBeGreaterThanOrEqual(gameRecords);
        });

        test("another tab's timer run during the removal is skipped, then runs after it", async () => {
          const t = await twoTabs();
          const live = t.server.liveCount();
          const gameRecords = gameKeys(t.tabA.local).length;
          let finish!: () => void;
          const removing = t.tabA.service.whileSyncPaused(async () => {
            const done = await removal(t.tabA.local)();
            await new Promise<void>((resolve) => (finish = resolve));
            return done;
          });
          await settle();
          expect(t.locks.held).toBe(true);
          t.feedB.change();
          t.feedB.fire();
          await settle();
          expect(t.locks.requests).toContain("ifAvailable");
          expect(t.server.liveCount()).toBe(live);
          finish();
          await removing;
          await settle();
          t.feedB.change();
          t.feedB.fire();
          await settle();
          expect(t.server.liveCount()).toBe(live - gameRecords + 1);
          expect(gameKeys(t.tabB.local)).toEqual([]);
        });

        test("when the lock cannot be requested nothing is removed and the failure is thrown", async () => {
          const t = await twoTabs();
          const before = new Map(t.tabA.local.values);
          let ran = false;
          t.locks.refuse = true;
          await expect(
            t.tabA.service.whileSyncPaused(async () => {
              ran = true;
              return 1;
            }),
          ).rejects.toBeInstanceOf(SyncLockRefused);
          expect(ran).toBe(false);
          expect(t.tabA.local.values).toEqual(before);
          // The pause is lifted: with the lock back, a run goes ahead.
          t.locks.refuse = false;
          expect(await t.tabA.service.syncNow()).not.toBeNull();
        });
      });
    });

    describe("no Web Locks (locks: null): what needs the tabs' lock is refused, nothing changed (Codex P1, PR #1403)", () => {
      test("start keeps sync off for the session: nothing is recovered or pushed, the code and saves stay", async () => {
        const { b, target, own } = await linkedElsewhere();
        await b.staging.write({
          operation: "tab-1",
          previous: OTHER,
          next: CODE,
          records: [],
          before: [],
          kept: null,
        });
        const journal = b.staging.value;
        const values = new Map(b.local.values);
        const live = own.liveCount();
        b.local.setDeck("c", "Deck C", 7);
        const tab = make(target, {
          ...twoSpaces({ [CODE]: target, [OTHER]: own }),
          storage: b.storage,
          local: b.local,
          state: b.state,
          staging: b.staging,
          locks: null,
        });
        await tab.service.start();
        await settle();
        expect(tab.service.isOn()).toBe(false);
        expect(tab.service.status.get().state).toBe("off");
        expect(await tab.service.syncNow()).toBeNull();
        expect(own.liveCount()).toBe(live);
        expect(target.liveCount()).toBe(1);
        expect(b.staging.value).toBe(journal);
        expect(loadSyncCode(b.storage)).toBe(OTHER);
        // Play goes on: this device's saves are as they were, the new deck included.
        expect([...values].every(([key, value]) => b.local.values.get(key) === value)).toBe(true);
        expect(b.local.values.has("db:mc-decks:decks:c")).toBe(true);
      });

      test("a join is refused unavailable: nothing linked, staged or deleted", async () => {
        const server = await spaceWithDeckA();
        const b = make(server, { locks: null });
        b.local.setDeck("b", "Deck B", 6);
        await b.service.start();
        const values = new Map(b.local.values);
        expect(await b.service.join(CODE, asking("replace"))).toEqual({ ok: false, failure: { kind: "unavailable" } });
        expect(await b.service.join(CODE)).toEqual({ ok: false, failure: { kind: "unavailable" } });
        expect(b.service.isOn()).toBe(false);
        expect(loadSyncCode(b.storage)).toBeNull();
        expect(b.staging.value).toBeNull();
        expect(b.local.values).toEqual(values);
        expect(server.liveCount()).toBe(1);
      });

      test("setting up is refused unavailable: no space is made", async () => {
        const server = new FakeServer();
        const d = make(server, { locks: null });
        await d.service.start();
        expect(await d.service.setUp()).toEqual({ ok: false, failure: { kind: "unavailable" } });
        expect(server.exists).toBe(false);
        expect(loadSyncCode(d.storage)).toBeNull();
      });

      test("unlink is refused and deleting the cloud copy is refused unavailable: the code and the space stay", async () => {
        const server = new FakeServer();
        server.exists = true;
        const api = serviceApi(server);
        const d = make(server, { api, code: CODE, locks: null });
        await d.service.start();
        expect(await d.service.unlink()).toBe(false);
        expect(await d.service.deleteCloudData()).toEqual({ ok: false, failure: { kind: "unavailable" } });
        expect(loadSyncCode(d.storage)).toBe(CODE);
        expect(api.deleted).toBe(0);
        expect(server.exists).toBe(true);
      });

      test("past games' removal throws SyncLockRefused with nothing removed, sync on or off", async () => {
        for (const code of [CODE, undefined]) {
          const server = new FakeServer();
          server.exists = true;
          const d = make(server, { ...(code ? { code } : {}), locks: null });
          await d.local.setGame("g1", 3, { updatedAt: 50 });
          await d.service.start();
          const values = new Map(d.local.values);
          let ran = false;
          await expect(
            d.service.whileSyncPaused(async () => {
              ran = true;
              d.local.values.clear();
            }),
          ).rejects.toBeInstanceOf(SyncLockRefused);
          expect(ran).toBe(false);
          expect(d.local.values).toEqual(values);
        }
      });
    });

    test("a join never overwrites another join's staging", async () => {
      const staging = new MemoryReplaceStaging();
      await staging.write({ operation: "tab-1", previous: OTHER, next: CODE, records: [], before: [], kept: null });
      await expect(
        staging.write({ operation: "tab-2", previous: OTHER, next: THIRD, records: [], before: [], kept: null }),
      ).rejects.toThrow();
      await expect(staging.recordWrites([{ key: "k", hash: "h" }], "tab-2")).rejects.toThrow();
      await staging.commit("tab-2");
      await staging.clear("tab-2");
      expect(staging.value).toEqual({
        operation: "tab-1",
        previous: OTHER,
        next: CODE,
        records: [],
        before: [],
        kept: null,
      });
      await staging.clear("tab-1");
      expect(staging.value).toBeNull();
    });
  });
});

describe("linkDevice and joinFromLink", () => {
  test("link sends the stored code; the other device joins with it", async () => {
    const server = new FakeServer();
    const a = make(server);
    await a.service.setUp();
    const sent: string[] = [];
    const linker = new SyncService({
      locks: soloLocks,
      storage: a.storage,
      local: a.local,
      state: a.state,
      api: a.api,
      engineApi: server.api,
      onSaveDataChanged: () => () => {},
      sendLink: async (code) => {
        sent.push(code);
        return {
          ok: true,
          link: { room: "ABCDEFGH", key: KEY },
          typed: { room: "JKMNPQRS", digits: "12345678" },
          expiresAt: 99,
        };
      },
    });
    expect(await linker.linkDevice()).toEqual({
      ok: true,
      link: { room: "ABCDEFGH", key: KEY },
      expiresAt: 99,
      typedText: "JKMN-PQRS 1234-5678",
    });
    expect(sent).toEqual([CODE]);

    const b = new SyncService({
      locks: soloLocks,
      storage: new MapStorage(),
      local: new FakeLocal(),
      state: new FakeState(),
      api: a.api,
      engineApi: server.api,
      onSaveDataChanged: () => () => {},
      receiveLink: async () => ({ ok: true, recoveryCode: CODE }),
    });
    expect(await b.joinFromLink({ room: "ABCDEFGH", key: KEY })).toEqual({ ok: true });
    expect(b.isOn()).toBe(true);
  });

  test("a failed room is reported as a link failure and joins nothing", async () => {
    const d = new SyncService({
      locks: soloLocks,
      storage: new MapStorage(),
      local: new FakeLocal(),
      state: new FakeState(),
      onSaveDataChanged: () => () => {},
      receiveLink: async () => ({ ok: false, failure: { kind: "not-found" } }),
    });
    expect(await d.joinFromLink({ room: "ABCDEFGH", key: KEY })).toEqual({
      ok: false,
      failure: { kind: "link", failure: { kind: "not-found" } },
    });
    expect(d.isOn()).toBe(false);
  });

  test("join takes a typed link code, else a recovery code", async () => {
    const server = new FakeServer();
    const a = make(server);
    await a.service.setUp();
    const b = new SyncService({
      locks: soloLocks,
      storage: new MapStorage(),
      local: new FakeLocal(),
      state: new FakeState(),
      api: a.api,
      engineApi: server.api,
      onSaveDataChanged: () => () => {},
      receiveLinkCode: async (typed) =>
        typed.room === "ABCDEFGH" && typed.digits === "12345678"
          ? { ok: true, recoveryCode: CODE }
          : { ok: false, failure: { kind: "not-found" } },
    });
    expect(await b.joinWithInput("ABCD-EFGH 1234-5678")).toEqual({ ok: true });
    expect(b.isOn()).toBe(true);
    const c = make(server);
    expect(await c.service.joinWithInput(CODE)).toEqual({ ok: true });
  });

  test("linking while off is refused", async () => {
    const d = make();
    expect(await d.service.linkDevice()).toEqual({ ok: false, failure: { kind: "not-on" } });
  });
});

describe("whileSyncPaused (Past games' removal, Codex P1)", () => {
  /** A space API whose `changes` waits on a gate the test opens, counting the runs that reached it. */
  function gatedEngine(server: FakeServer) {
    const gates: (() => void)[] = [];
    let runs = 0;
    const engineApi: SyncEngineApi = {
      ...server.api,
      changes: async (creds, since) => {
        runs++;
        await new Promise<void>((resolve) => gates.push(resolve));
        return server.api.changes(creds, since);
      },
    };
    return {
      engineApi,
      runs: () => runs,
      open: () => {
        for (const gate of gates.splice(0)) gate();
      },
    };
  }

  test("waits out the run in progress, and no run starts until the work is done", async () => {
    const server = new FakeServer();
    server.exists = true;
    const gate = gatedEngine(server);
    const d = make(server, { code: CODE, engineApi: gate.engineApi });
    await d.service.start();
    await settle();
    expect(gate.runs()).toBe(1);
    const order: string[] = [];
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const removal = d.service.whileSyncPaused(async () => {
      order.push("work");
      // A Sync now (or a change's push) asked for meanwhile waits for the work.
      void d.service.syncNow();
      await settle();
      order.push(`runs ${gate.runs()}`);
      await held;
      return 7;
    });
    await settle();
    expect(order).toEqual([]);
    gate.open();
    await settle();
    await settle();
    expect(order).toEqual(["work", "runs 1"]);
    release();
    expect(await removal).toBe(7);
    await settle();
    expect(gate.runs()).toBe(2);
    gate.open();
    await settle();
    expect(d.service.status.get().state).toBe("synced");
  });

  test("a removal that never settles keeps runs paused, with no time limit (Codex medium)", async () => {
    const server = new FakeServer();
    server.exists = true;
    const timers: { fn: () => void; ms: number }[] = [];
    const fake: Timers = {
      set: (fn, ms) => {
        const timer = { fn, ms };
        timers.push(timer);
        return timer;
      },
      clear: () => {},
    };
    const gate = gatedEngine(server);
    const d = make(server, { code: CODE, engineApi: gate.engineApi, timers: fake });
    await d.service.start();
    await settle();
    expect(gate.runs()).toBe(1);
    const set = timers.length;
    void d.service.whileSyncPaused(() => new Promise<never>(() => {}));
    gate.open();
    await settle();
    // No timer is set to lift the pause: firing every timer the scheduler set still starts no run.
    expect(timers.slice(set).filter((t) => t.ms >= 60_000)).toEqual([]);
    void d.service.syncNow();
    for (const timer of timers.slice()) timer.fn();
    await settle();
    expect(gate.runs()).toBe(1);
  });

  test("the pause lifts as soon as the work settles", async () => {
    const server = new FakeServer();
    server.exists = true;
    const gate = gatedEngine(server);
    const d = make(server, { code: CODE, engineApi: gate.engineApi });
    await d.service.start();
    await settle();
    gate.open();
    await settle();
    let finish!: () => void;
    const removal = d.service.whileSyncPaused(() => new Promise<void>((resolve) => (finish = resolve)));
    await settle();
    void d.service.syncNow();
    await settle();
    expect(gate.runs()).toBe(1);
    finish();
    await removal;
    await settle();
    expect(gate.runs()).toBe(2);
    gate.open();
    await settle();
  });

  test("with sync off it just runs the work; a failure is passed on and releases the pause", async () => {
    const d = make();
    expect(await d.service.whileSyncPaused(async () => "done")).toBe("done");
    await expect(
      d.service.whileSyncPaused(async () => {
        throw new Error("quota");
      }),
    ).rejects.toThrow("quota");
    d.local.setDeck("a", "Deck A", 5);
    expect(await d.service.setUp()).toEqual({ ok: true, recoveryCode: CODE });
    await settle();
    expect(d.server.liveCount()).toBe(1);
  });
});

describe("unlink and deleteCloudData", () => {
  test("unlink forgets the code and sync state and keeps local saves and the cloud copy", async () => {
    const d = make();
    d.local.setDeck("a", "Deck A", 5);
    await d.service.setUp();
    await settle();
    await d.service.unlink();
    expect(d.service.isOn()).toBe(false);
    expect(loadSyncCode(d.storage)).toBeNull();
    expect(d.state.map.size).toBe(0);
    expect(d.service.status.get().state).toBe("off");
    expect(d.local.values.size).toBe(1);
    expect(d.server.liveCount()).toBe(1);
  });

  test("delete removes the cloud copy, then unlinks", async () => {
    const d = make();
    d.local.setDeck("a", "Deck A", 5);
    await d.service.setUp();
    await settle();
    expect(await d.service.deleteCloudData()).toEqual({ ok: true });
    expect((d.api as unknown as { deleted: number }).deleted).toBe(1);
    expect(d.service.isOn()).toBe(false);
    expect(d.server.exists).toBe(false);
    expect(d.local.values.size).toBe(1);
  });

  test("a failed delete changes nothing", async () => {
    const server = new FakeServer();
    const api = serviceApi(server);
    const failing: SyncServiceApi = {
      ...api,
      deleteSpace: async () => ({ ok: false, failure: { kind: "unavailable" } }),
    };
    const d = make(server, { api: failing });
    await d.service.setUp();
    expect(await d.service.deleteCloudData()).toEqual({ ok: false, failure: { kind: "unavailable" } });
    expect(d.service.isOn()).toBe(true);
  });
});

describe("conflicts", () => {
  async function conflictSetup(campaignId?: string, bOver: Parameters<typeof make>[1] = {}) {
    const server = new FakeServer();
    const game = (tag: string) => ({ tag, ...(campaignId ? { campaignId } : {}) });
    const a = make(server);
    await a.local.setGame("g1", 3, game("a"));
    await a.service.setUp();
    await settle();
    const b = make(server, bOver);
    await b.service.join(CODE);
    await settle();
    await a.local.setGame("g1", 5, game("a"));
    await b.local.setGame("g1", 6, game("b"));
    return { server, a, b };
  }

  test("a diverged game queues a prompt, and the answer settles it", async () => {
    const { a, b } = await conflictSetup();
    await a.service.syncNow();
    const seen: string[] = [];
    b.service.onConflict((pending) => {
      seen.push(pending.conflict.gameId);
      pending.answer("keep-remote");
    });
    await b.service.syncNow();
    expect(seen).toEqual(["g1"]);
    expect(b.local.gameCommands("g1")).toEqual(a.local.gameCommands("g1"));
    expect(b.service.pendingConflicts()).toEqual([]);
  });

  test("with no listener the question waits, and a late listener gets it", async () => {
    const { a, b } = await conflictSetup();
    await a.service.syncNow();
    const run = b.service.syncNow();
    await settle();
    expect(b.service.pendingConflicts()).toHaveLength(1);
    const seen: string[] = [];
    b.service.onConflict((pending) => {
      seen.push(pending.conflict.gameId);
      pending.answer("keep-local");
    });
    await run;
    expect(seen).toEqual(["g1"]);
  });

  test("unlinking with a question waiting answers it later: the run ends and nothing is written", async () => {
    const { a, b } = await conflictSetup();
    await a.service.syncNow();
    const before = b.local.gameCommands("g1");
    const run = b.service.syncNow();
    await settle();
    expect(b.service.pendingConflicts()).toHaveLength(1);
    await b.service.unlink();
    await run;
    expect(b.service.pendingConflicts()).toHaveLength(0);
    expect(b.local.gameCommands("g1")).toEqual(before);
  });

  test("signing in to an account with a question waiting answers it later, rather than waiting for it", async () => {
    // Real exclusion: the run that asks holds the lock until it is answered.
    let tail: Promise<unknown> = Promise.resolve();
    const locks: LinkLocks = {
      request: (_name, _options, callback) => {
        const held = tail.then(() => callback(true));
        tail = held.catch(() => undefined);
        return held;
      },
    };
    const { a, b } = await conflictSetup(undefined, { locks });
    await a.service.syncNow();
    const run = b.service.syncNow();
    await settle();
    expect(b.service.pendingConflicts()).toHaveLength(1);
    expect((await b.service.accountJoinPreview(await deriveCredentials(CODE))).ok).toBe(true);
    await run;
    expect(b.service.pendingConflicts()).toHaveLength(0);
  });

  test("keep-both on a campaign game is refused", async () => {
    const { a, b } = await conflictSetup("c");
    await a.service.syncNow();
    const run = b.service.syncNow();
    await settle();
    const [pending] = b.service.pendingConflicts();
    expect(pending!.conflict.campaign).toBe(true);
    pending!.answer("keep-both");
    expect(b.service.pendingConflicts()).toHaveLength(1);
    pending!.answer("keep-local");
    await run;
    expect(b.service.pendingConflicts()).toHaveLength(0);
  });

  test("with a game on the table the question is put off at once: the run ends, nothing is asked or written", async () => {
    let table = true;
    const { a, b } = await conflictSetup(undefined, { onTable: () => table });
    await a.service.syncNow();
    const asked: string[] = [];
    b.service.onConflict((pending) => asked.push(pending.conflict.gameId));
    const before = b.local.gameCommands("g1");
    const run = await b.service.syncNow();
    expect(run?.ok).toBe(true);
    expect(asked).toEqual([]);
    expect(b.local.gameCommands("g1")).toEqual(before);
    expect(b.service.takeHeldConflicts()).toBe(true);
    expect(b.service.takeHeldConflicts()).toBe(false);
    // Off the table, the next sync asks.
    table = false;
    const again = b.service.syncNow();
    await settle();
    expect(asked).toEqual(["g1"]);
    b.service.pendingConflicts()[0]!.answer("keep-local");
    await again;
  });

  test("Continue does not time out while a question about that game is waiting", async () => {
    // Continue's 4-second timeout is held and fired by hand once the question is up. A real 20 ms one raced the run
    // on a slow CI runner and could fire before the question was asked.
    let fireResumeTimeout: (() => void) | null = null;
    const held: Timers = {
      set: (fn, ms) => {
        if (ms !== 4000) return setTimeout(fn, ms);
        fireResumeTimeout = fn;
        return null;
      },
      clear: (h) => {
        if (h !== null) clearTimeout(h as never);
      },
    };
    const { a, b } = await conflictSetup(undefined, { timers: held });
    await a.service.syncNow();
    let done: string | null = null;
    const resume = b.service.syncBeforeResume("g1").then((r) => (done = r));
    await settle();
    expect(b.service.pendingConflicts()).toHaveLength(1);
    expect(fireResumeTimeout).not.toBeNull();
    fireResumeTimeout!();
    await settle();
    expect(done).toBeNull();
    b.service.pendingConflicts()[0]!.answer("keep-remote");
    await resume;
    expect(done).toBe("synced");
    expect(b.local.gameCommands("g1")).toEqual(a.local.gameCommands("g1"));
  });

  test("a question asked after a link change queued is answered later at once, so the change goes ahead", async () => {
    let inner: SyncEngineApi | null = null;
    let gate: Promise<void> = Promise.resolve();
    const engineApi: SyncEngineApi = {
      createSpace: (c) => inner!.createSpace(c),
      changes: async (c, since) => {
        await gate;
        return inner!.changes(c, since);
      },
      batch: (c, ops) => inner!.batch(c, ops),
    };
    const { server, a, b } = await conflictSetup(undefined, { engineApi });
    inner = server.api;
    await a.service.syncNow();
    let open!: () => void;
    gate = new Promise<void>((resolve) => (open = resolve));
    const run = b.service.syncNow();
    await settle();
    const unlinking = b.service.unlink();
    await settle();
    open();
    expect(await unlinking).toBe(true);
    await run;
    expect(b.service.pendingConflicts()).toHaveLength(0);
    expect(b.service.isOn()).toBe(false);
  });

  test("unlinking while a question is open answers it and finishes", async () => {
    const { a, b } = await conflictSetup();
    await a.service.syncNow();
    const run = b.service.syncNow();
    await settle();
    expect(b.service.pendingConflicts()).toHaveLength(1);
    await b.service.unlink();
    await run;
    expect(b.service.pendingConflicts()).toHaveLength(0);
    expect(b.service.isOn()).toBe(false);
  });
});

describe("app start and resume", () => {
  test("start with a saved code syncs; with none it stays off", async () => {
    const server = new FakeServer();
    const on = make(server, { code: CODE });
    on.local.setDeck("a", "Deck A", 5);
    server.exists = true;
    await on.service.start();
    await settle();
    expect(on.service.status.get().state).toBe("synced");
    expect(server.liveCount()).toBe(1);

    const off = make();
    await off.service.start();
    expect(off.service.status.get().state).toBe("off");
  });

  test("syncBeforeResume reports off when not linked, and announces checking while linked", async () => {
    const off = make();
    expect(await off.service.syncBeforeResume("g")).toBe("off");

    const server = new FakeServer();
    const on = make(server, { code: CODE });
    server.exists = true;
    await on.service.start();
    await settle();
    const events: boolean[] = [];
    on.service.onResumeChecking((checking) => events.push(checking));
    expect(await on.service.syncBeforeResume("g")).toBe("synced");
    expect(events).toEqual([true, false]);
  });

  test("applied remote changes notify listeners", async () => {
    const server = new FakeServer();
    const a = make(server);
    a.local.setDeck("a", "Deck A", 5);
    await a.service.setUp();
    await settle();
    const b = make(server);
    let applied = 0;
    b.service.onApplied(() => applied++);
    await b.service.join(CODE);
    await settle();
    expect(applied).toBeGreaterThan(0);
  });
});
