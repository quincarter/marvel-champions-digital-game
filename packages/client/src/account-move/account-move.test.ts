/**
 * "Move to another account" (issue #1159): two accounts on one device, end to end, through the real account, sync and
 * move services over an in-memory Worker and save store.
 */
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, test, vi } from "vitest";
import { exportSaveData, importSaveData } from "../save-data/save-data.js";
import { SAVED_DATABASES } from "../save-data/databases.js";
import { SEAT_BEACON_KEY } from "../live/seat-beacon.js";
import { retainedGameOf } from "../progression/retained-progress.js";
import { AccountService } from "../sync/account/account-service.js";
import { accountCredentials, loadAccountSession } from "../sync/account/account-session.js";
import type { ClerkPort } from "../sync/account/clerk-port.js";
import { LAST_SPACE_STORAGE_KEY } from "../sync/last-space.js";
import { saveSyncCode } from "../sync/sync-credentials.js";
import { SyncEngine } from "../sync/sync-engine.js";
import { FakeLocal, FakeServer, FakeState } from "../sync/sync-fakes.js";
import { recordKeyOf, sealRecord } from "../sync/sync-records.js";
import { MemoryReplaceStaging } from "../sync/sync-replace-staging.js";
import { SyncService, type LinkLocks } from "../sync/sync-service.js";
import { AccountMoveService } from "./account-move.js";
import { moveGuard } from "./move-guard.js";
import { IdbParcelStore, MemoryParcelStore, MOVE_DB, type Parcel } from "./parcel-store.js";

type Who = "a" | "b" | "c";

const sessionOf = (who: Who) => {
  const accountId = who.repeat(32);
  return {
    token: `mca.${accountId}.${"d".repeat(16)}.${"s".repeat(43)}`,
    accountId,
    spaceId: { a: "1", b: "2", c: "3" }[who].repeat(32),
    dataKey: btoa(String.fromCharCode(...new Uint8Array(32).fill({ a: 7, b: 8, c: 9 }[who]))),
  };
};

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

function oneTabLocks(): LinkLocks {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    request: (_name, _options, callback) => {
      const run = tail.then(() => callback(true));
      tail = run.catch(() => undefined);
      return run;
    },
  };
}

/** `localStorage` as the app has it: the `mc-*` entries are the ones the save store reads and writes. */
class DeviceStorage extends MapStorage {
  constructor(readonly local: FakeLocal) {
    super();
  }
  override getItem(key: string) {
    return key.startsWith("mc-") ? ((this.local.values.get(`ls:${key}`) as string) ?? null) : super.getItem(key);
  }
  override setItem(key: string, value: string) {
    if (key.startsWith("mc-")) this.local.values.set(`ls:${key}`, value);
    else super.setItem(key, value);
  }
}

const NOT_ANSWERED = "unanswered";

const OK_RUN = { ok: true, pulled: 0, pushed: 0, applied: 0, waiting: 0, conflicts: 0, skipped: 0 } as const;

async function world() {
  const local = new FakeLocal();
  const storage = new DeviceStorage(local);
  const state = new FakeState();
  const parcels = new MemoryParcelStore();
  const staging = new MemoryReplaceStaging();
  const servers = { a: new FakeServer(), b: new FakeServer(), c: new FakeServer() };
  const of = (c: { spaceId: string }) => servers[{ "1": "a", "2": "b", "3": "c" }[c.spaceId[0]!] as Who];
  /** `signOut`: how the Worker answers the session DELETE. `dead`: every session is refused. */
  const faults = { retain: false, signOut: 204, dead: false, deleting: false };

  const retain = (metas: readonly Parameters<typeof retainedGameOf>[0][]) => {
    if (faults.retain) return "failed" as const;
    for (const meta of metas) {
      const row = retainedGameOf(meta);
      if (row) local.values.set(`ls:mc-retained-progress:${meta.id}`, JSON.stringify(row));
    }
    return "kept" as const;
  };

  /** A fresh app over the same device: what a restart is. */
  const boot = async () => {
    const sync = new SyncService({
      api: {
        createSpace: (c) => of(c).api.createSpace(c),
        spaceInfo: async (c) => {
          const server = of(c);
          if (server.down) return { ok: false, failure: { kind: "unavailable" } };
          if (!server.exists) return { ok: false, failure: { kind: "not-found" } };
          return {
            ok: true,
            info: {
              cursor: server.cursor,
              bytes: 0,
              maxBytes: 1_000_000_000,
              records: server.records.size,
              createdAt: server.epoch,
              epoch: server.epoch,
            },
          };
        },
        deleteSpace: async () => ({ ok: true }),
      },
      storage,
      local,
      state,
      move: moveGuard(parcels, state, storage),
      replaceStaging: staging,
      locks: oneTabLocks(),
      engineApi: {
        createSpace: (c) => of(c).api.createSpace(c),
        changes: (c, since) => of(c).api.changes(c, since),
        batch: (c, ops) => of(c).api.batch(c, ops),
      },
      onSaveDataChanged: () => () => {},
      accountCredentials: async () => {
        const stored = loadAccountSession(storage);
        return stored ? accountCredentials(stored) : null;
      },
    });
    await sync.start();
    const move = new AccountMoveService({ sync, local, parcels, storage, retain });
    return { sync, move };
  };

  let app = await boot();

  const accountFor = (who: Who) => {
    const session = sessionOf(who);
    const port: ClerkPort = {
      session: { getToken: async () => "clerk-jwt" },
      startOAuth: async () => "https://provider.test",
      finishRedirect: async () => undefined,
      emailStart: async () => undefined,
      emailVerify: async () => undefined,
      signOut: async () => undefined,
    };
    return new AccountService({
      storage,
      sync: app.sync,
      baseUrl: () => "https://sync.test",
      fetch: (async (input: RequestInfo | URL, init: RequestInit = {}) => {
        if (String(input).endsWith("/auth/session") && init.method === "POST") {
          const { token: sessionToken, ...rest } = session;
          const device = { id: "d".repeat(16), name: "T", platform: "web", createdAt: 1, lastSeen: 2 };
          return Response.json(
            { sessionToken, ...rest, devices: [device], currentDeviceId: device.id },
            { status: 201 },
          );
        }
        if (faults.dead) return Response.json({ error: "unauthorized" }, { status: 401 });
        if (String(input).endsWith("/auth/account")) {
          if (faults.deleting) return Response.json({ reason: "deleting" }, { status: 409 });
          return Response.json({ deleted: true });
        }
        if (String(input).endsWith("/auth/session") && faults.signOut === 0) throw new TypeError("offline");
        return new Response(null, { status: String(input).endsWith("/auth/session") ? faults.signOut : 204 });
      }) as typeof globalThis.fetch,
      publishableKey: "pk_test",
      loadClerk: async () => port,
      isOnline: () => true,
      device: () => ({ platform: "web", name: "T" }),
      currentUrl: () => "https://game.test/account",
      replaceUrl: () => undefined,
      goTo: () => undefined,
    });
  };

  const sync = async () => {
    await app.sync.syncNow();
  };

  /** Signs in as a player does, answering the question about this device's saves with `choice`. */
  /** What the last question said about the account. */
  const shown: { accountEmpty?: boolean; move?: boolean; code?: string } = {};

  const signIn = async (who: Who, choice: "merge" | "replace" | "cancel" | typeof NOT_ANSWERED = NOT_ANSWERED) => {
    const service = accountFor(who);
    await service.open();
    await service.emailStart("me@example.com");
    await service.emailVerify("123456");
    const status = service.status();
    shown.move = status.kind === "existing-saves" && status.move === true;
    // The move's own question is a plain yes or no, answered yes unless the test says otherwise.
    const asked = status.kind === "existing-saves" && !shown.move;
    if (status.kind === "existing-saves") shown.accountEmpty = status.accountEmpty === true;
    const answer = choice === NOT_ANSWERED && shown.move ? "replace" : choice;
    if (status.kind === "existing-saves" && answer !== NOT_ANSWERED) await service.resolveExistingSaves(answer);
    const after = service.status();
    if (after.kind === "error" && after.code) shown.code = after.code;
    else delete shown.code;
    await sync();
    return { asked, status: service.status().kind };
  };

  const signOut = async () => {
    await accountFor("a").signOut(true);
  };

  /** The signed-in player deletes their account from this device. */
  const deleteAccount = async (who: Who) => {
    const service = accountFor(who);
    await service.open();
    await service.deleteAccount();
    servers[who].records.clear();
    servers[who].exists = false;
  };

  const meta = (id: string) => local.values.get(`game:${id}:meta`) as Record<string, unknown> | undefined;

  const game = async (id: string, opts: { finished?: boolean; count?: number; campaignId?: string } = {}) => {
    await local.setGame(id, opts.count ?? 80, { tag: id, ...(opts.campaignId ? { campaignId: opts.campaignId } : {}) });
    local.values.set(`game:${id}:meta`, {
      ...meta(id),
      createdAt: 500,
      config: { scenarioId: "rhino", players: [] },
      outcome: opts.finished === false ? null : { result: "win" },
      status: opts.finished === false ? "active" : "won",
    });
  };

  const holds = async (who: Who, key: string) => {
    const creds = await accountCredentials(sessionOf(who));
    const record = servers[who].records.get(await recordKeyOf(creds, key));
    return !!record && !record.deleted;
  };

  return {
    storage,
    local,
    state,
    parcels,
    servers,
    faults,
    staging,
    signIn,
    shown,
    accountFor,
    deleteAccount,
    signOut,
    sync,
    game,
    holds,
    meta,
    get app() {
      return app;
    },
    get move() {
      return app.move;
    },
    restart: async () => {
      app = await boot();
    },
  };
}

type World = Awaited<ReturnType<typeof world>>;

const SELECTION = { games: ["done", "open"], campaigns: [], decks: ["deck"] };

/** A, signed in, with a finished game, a game in progress, a game that stays, and a deck. */
async function mixed(): Promise<World> {
  const w = await world();
  await w.game("done");
  await w.game("open", { finished: false });
  await w.game("stays");
  w.local.setDeck("deck", "Moved deck", 1000);
  w.local.values.set("ls:mc-achievements-seen", JSON.stringify(["first-win"]));
  w.local.values.set("ls:mc-unlocks", JSON.stringify({ version: 1, picks: ["a-pick"] }));
  await w.signIn("a");
  return w;
}

/** As `mixed`, packed, signed out of A and into B. */
async function atB(): Promise<World> {
  const w = await mixed();
  expect(await w.move.start(SELECTION)).toEqual({ ok: true });
  await w.signOut();
  await w.signIn("b");
  return w;
}

/** Delivered to B, and signed back into A. */
async function backAtA(): Promise<World> {
  const w = await atB();
  expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 0 });
  await w.signOut();
  await w.signIn("a");
  return w;
}

const games = (w: World) => [...w.local.values.keys()].flatMap((key) => /^game:(.+):meta$/.exec(key)?.[1] ?? []).sort();

describe("move to another account", () => {
  afterEach(() => void vi.restoreAllMocks());

  test("end to end: games and decks reach B, leave A only when asked, and A keeps what they earned", async () => {
    const w = await mixed();
    const listed = await w.move.movableItems();
    expect(listed.map((i) => `${i.kind}:${i.id}`).sort()).toEqual([
      "deck:deck",
      "game:done",
      "game:open",
      "game:stays",
    ]);
    expect(await w.move.start(SELECTION)).toEqual({ ok: true });
    expect(await w.move.state()).toMatchObject({ phase: "waiting", here: "source", bound: false });
    expect(await w.move.deliver()).toEqual({ ok: false, reason: "source-account" });

    await w.signOut();
    // B is empty, and still nothing of A's is sent to it: the device takes B's (no) saves, unasked.
    expect(await w.signIn("b")).toEqual({ asked: false, status: "signed-in" });
    expect(games(w)).toEqual([]);
    expect(w.servers.b.liveCount()).toBe(0);
    expect(await w.move.state()).toMatchObject({ phase: "waiting", here: "target" });

    await w.restart();
    expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 0 });
    expect(games(w)).toEqual(["done", "open"]);
    expect(await w.holds("b", "game:done:log:1")).toBe(true);
    expect(await w.holds("b", "db:mc-decks:decks:deck")).toBe(true);
    // Announced achievements travel; unlock picks do not.
    expect(JSON.parse(w.storage.getItem("mc-achievements-seen")!)).toEqual(["first-win"]);
    expect(await w.holds("b", "ls:mc-unlocks")).toBe(false);
    expect(await w.move.state()).toMatchObject({ phase: "delivered", bound: true });
    expect(await w.move.removeMoved()).toEqual({ ok: false, reason: "wrong-account" });
    // A second add changes nothing.
    expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 0 });

    await w.signOut();
    expect(await w.signIn("a")).toEqual({ asked: false, status: "signed-in" });
    expect(games(w)).toEqual(["done", "open", "stays"]);
    const result = await w.move.removeMoved();
    expect(result).toMatchObject({ ok: true, report: { removed: ["done", "open"], kept: [], copied: { decks: 1 } } });
    expect(games(w)).toEqual(["stays"]);
    expect(w.local.values.has("db:mc-decks:decks:deck")).toBe(true);
    // The finished game is kept as progress; the one in progress is recorded as nothing.
    expect(w.local.values.has("ls:mc-retained-progress:done")).toBe(true);
    expect(w.local.values.has("ls:mc-retained-progress:open")).toBe(false);
    // A's other devices get the removals.
    expect(await w.holds("a", "game:done:meta")).toBe(false);
    expect(await w.holds("a", "game:open:log:0")).toBe(false);
    expect(await w.holds("b", "game:open:log:0")).toBe(true);
    await w.restart();
    expect((await w.move.state()).phase).toBe("finished");
    expect(await w.move.cancel()).toEqual({ ok: true });
    expect((await w.move.state()).phase).toBe("none");
  });

  test("a third account is refused, and so is a second parcel", async () => {
    const w = await atB();
    await w.move.deliver();
    expect(await w.move.start(SELECTION)).toMatchObject({ ok: false, reason: "parcel-exists" });
    await w.parcels.putParcel({
      ...((await w.parcels.parcel()) as Exclude<Parcel, { phase: "finished" }>),
      phase: "waiting",
    });
    await w.signOut();
    await w.signIn("c", "replace");
    expect(await w.move.deliver()).toEqual({ ok: false, reason: "wrong-account" });
  });

  test("B already holds another game under an id: it is left, and the game stays in A", async () => {
    const w = await atB();
    await w.game("done", { count: 3 });
    await w.sync();
    expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 1 });
    expect(w.local.gameCommands("done")).toHaveLength(3);
    await w.signOut();
    await w.signIn("a");
    expect(await w.move.removeMoved()).toMatchObject({
      report: { removed: ["open"], kept: [{ id: "done", reason: "not-delivered" }] },
    });
    expect(w.local.gameCommands("done")).toHaveLength(80);
  });

  test("B full: not delivered, nothing removed from A; it can be tried again", async () => {
    const w = await atB();
    const batch = w.servers.b.api.batch;
    const api = w.servers.b.api as { batch: typeof batch };
    api.batch = async () => ({ ok: false, failure: { kind: "space-full" } });
    expect(await w.move.deliver()).toEqual({ ok: false, reason: "space-full" });
    expect((await w.move.state()).phase).toBe("waiting");
    api.batch = batch;
    expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 0 });
    expect(w.servers.a.liveCount()).toBeGreaterThan(0);
    expect(await w.holds("a", "game:done:meta")).toBe(true);
  });

  test("B read back without a chunk: not proven, so not delivered", async () => {
    const w = await atB();
    const hidden = await recordKeyOf(await accountCredentials(sessionOf("b")), "game:done:log:1");
    const changes = w.servers.b.api.changes;
    const api = w.servers.b.api as { changes: typeof changes };
    api.changes = async (creds, since) => {
      const got = await changes(creds, since);
      if (!got.ok) return got;
      return { ok: true, changes: { ...got.changes, records: got.changes.records.filter((r) => r.key !== hidden) } };
    };
    expect(await w.move.deliver()).toEqual({ ok: false, reason: "not-proven" });
    expect(await w.move.state()).toMatchObject({
      phase: "delivered",
      items: [{ id: "done", delivery: "waiting" }, { delivery: "delivered" }, { delivery: "delivered" }],
    });
    api.changes = changes;
    expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 0 });
  });

  test("a game changed on A since the parcel was made stays on A and is reported", async () => {
    const w = await backAtA();
    await w.game("open", { finished: false, count: 90 });
    expect(await w.move.removeMoved()).toMatchObject({
      report: { removed: ["done"], kept: [{ id: "open", reason: "changed" }] },
    });
    expect(w.local.gameCommands("open")).toHaveLength(90);
    expect(await w.holds("a", "game:open:meta")).toBe(true);
  });

  test("a change another device of A made is pulled first, and keeps the game", async () => {
    const w = await backAtA();
    const creds = await accountCredentials(sessionOf("a"));
    const meta = { ...w.meta("done"), round: 99 };
    const key = await recordKeyOf(creds, "game:done:meta");
    const { data } = await sealRecord(creds, "game:done:meta", meta, 9_999_999);
    w.servers.a.records.set(key, { version: ++w.servers.a.cursor, deleted: false, data });
    expect(await w.move.removeMoved()).toMatchObject({ report: { kept: [{ id: "done", reason: "changed" }] } });
  });

  test("campaign: its game comes with it, the campaign stays in A, an unfolded result is not removed", async () => {
    const w = await world();
    await w.game("issue", { campaignId: "trors" });
    w.local.values.set("db:mc-campaigns:campaigns:run", {
      id: "run",
      campaignId: "trors",
      name: "Red Skull",
      status: "active",
      createdAt: 1,
      updatedAt: 2,
      history: [],
      attempt: null,
    });
    await w.signIn("a");
    expect(await w.move.start({ games: ["issue"], campaigns: ["run"], decks: [] })).toEqual({ ok: true });
    await w.signOut();
    await w.signIn("b");
    expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 0 });
    await w.signOut();
    await w.signIn("a");
    expect(await w.move.removeMoved()).toMatchObject({
      report: { removed: [], kept: [{ id: "issue", reason: "unfolded-campaign" }], copied: { campaigns: 1 } },
    });
  });

  test.each(["waiting", "delivered"] as const)("cancel while %s drops the parcel and changes no save", async (at) => {
    const w = at === "waiting" ? await mixed() : await backAtA();
    if (at === "waiting") await w.move.start(SELECTION);
    const before = new Map(w.local.values);
    expect(await w.move.cancel()).toEqual({ ok: true });
    expect(await w.move.state()).toEqual({ phase: "none" });
    expect(w.local.values).toEqual(before);
  });

  test("keep both: only after a delivery, and nothing is removed", async () => {
    const w = await mixed();
    await w.move.start(SELECTION);
    expect(await w.move.keepBoth()).toEqual({ ok: false, reason: "not-delivered" });
    const back = await backAtA();
    expect(await back.move.keepBoth()).toEqual({ ok: true });
    expect(games(back)).toEqual(["done", "open", "stays"]);
  });

  test("start refuses what the account does not hold, and offline", async () => {
    const w = await mixed();
    expect(await w.move.start({ games: ["nope"], campaigns: [], decks: [] })).toEqual({ ok: false, reason: "gone" });
    expect(await w.move.start({ games: [], campaigns: [], decks: [] })).toMatchObject({ reason: "nothing-selected" });
    w.servers.a.down = true;
    expect(await w.move.start(SELECTION)).toEqual({ ok: false, reason: "offline" });
    await w.signOut();
    expect(await w.move.start(SELECTION)).toEqual({ ok: false, reason: "not-signed-in" });
  });

  test("start that cannot write the parcel leaves none, and can be run again", async () => {
    const w = await mixed();
    vi.spyOn(w.parcels, "putParcel").mockRejectedValueOnce(new DOMException("full", "QuotaExceededError"));
    expect(await w.move.start(SELECTION)).toEqual({ ok: false, reason: "storage" });
    expect(await w.move.state()).toEqual({ phase: "none" });
    expect(await w.move.start(SELECTION)).toEqual({ ok: true });
  });

  /** A crash (a throw) at each write of `deliver`, then a restart and the same call again. */
  test.each([
    ["binding the parcel", 1],
    ["marking it delivered", 2],
  ])("deliver survives a crash while %s", async (_name, nth) => {
    const w = await atB();
    const put = w.parcels.putParcel.bind(w.parcels);
    let calls = 0;
    const spy = vi.spyOn(w.parcels, "putParcel").mockImplementation(async (parcel) => {
      if (++calls === nth) throw new Error("killed");
      await put(parcel);
    });
    expect((await w.move.deliver()).ok).toBe(false);
    spy.mockRestore();
    await w.restart();
    expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 0 });
    expect(games(w)).toEqual(["done", "open"]);
  });

  test("deliver: a full disk, then a lost connection, then success", async () => {
    const w = await atB();
    const apply = vi.spyOn(w.local, "apply").mockRejectedValueOnce(new DOMException("full", "QuotaExceededError"));
    expect(await w.move.deliver()).toEqual({ ok: false, reason: "storage" });
    apply.mockRestore();
    w.servers.b.failBatchNumber = w.servers.b.calls.batch + 1;
    expect(await w.move.deliver()).toEqual({ ok: false, reason: "offline" });
    await w.restart();
    expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 0 });
  });

  test.each([
    ["keeping the progress", (w: World) => void (w.faults.retain = true)],
    ["deleting", (w: World) => void vi.spyOn(w.local, "deleteUnchanged").mockRejectedValueOnce(new Error("killed"))],
    ["writing the report", (w: World) => void vi.spyOn(w.parcels, "putParcel").mockRejectedValueOnce(new Error("x"))],
  ])("removal survives a failure while %s", async (_name, arm) => {
    const w = await backAtA();
    arm(w);
    expect((await w.move.removeMoved()).ok).toBe(false);
    w.faults.retain = false;
    await w.restart();
    expect(await w.move.removeMoved()).toMatchObject({ ok: true, report: { removed: ["done", "open"], kept: [] } });
    await w.sync();
    expect(await w.holds("a", "game:done:meta")).toBe(false);
  });

  test("removal that loses its connection after deleting sends the deletes later", async () => {
    const w = await backAtA();
    w.servers.a.failBatchNumber = w.servers.a.calls.batch + 1;
    expect(await w.move.removeMoved()).toMatchObject({ ok: true });
    await w.restart();
    await w.sync();
    expect(await w.holds("a", "game:done:meta")).toBe(false);
  });

  test("no parcel: a device last synced with another account is asked before an empty one, not uploaded", async () => {
    const w = await mixed();
    await w.signOut();
    expect(await w.signIn("b")).toEqual({ asked: true, status: "existing-saves" });
    expect(w.shown.accountEmpty).toBe(true);
    expect(w.servers.b.liveCount()).toBe(0);
    await w.restart();
    // "Use the account's saves" works for an account with no space yet.
    expect(await w.signIn("b", "replace")).toEqual({ asked: true, status: "signed-in" });
    expect(games(w)).toEqual([]);
    expect(w.servers.b.liveCount()).toBe(0);
  });

  test.each([
    ["only settings", "ls:mc-guide", "{}", true],
    ["a deck", "db:mc-decks:decks:theirs", { id: "theirs", name: "Theirs" }, false],
  ])("the question says whether the other account holds saves: %s", async (_name, key, value, empty) => {
    const w = await mixed();
    await w.signOut();
    const creds = await accountCredentials(sessionOf("b"));
    await w.servers.b.foreignWrite(creds, key, value, 1000);
    expect(await w.signIn("b")).toEqual({ asked: true, status: "existing-saves" });
    expect(w.shown.accountEmpty).toBe(empty);
  });

  test("a first-ever sign-in with saves still uploads them without a question", async () => {
    const w = await world();
    await w.game("done");
    expect(await w.signIn("a")).toEqual({ asked: false, status: "signed-in" });
    expect(await w.holds("a", "game:done:meta")).toBe(true);
  });

  test("the parcel's database is outside what export and a replacing import touch", async () => {
    expect(SAVED_DATABASES.map((spec) => spec.name)).not.toContain(MOVE_DB);
    const factory = new IDBFactory();
    const parcels = new IdbParcelStore(factory);
    const parcel: Parcel = { phase: "finished", report: { removed: [], kept: [], copied: { campaigns: 0, decks: 0 } } };
    await parcels.putParcel(parcel);
    const deps = { indexedDB: factory, localStorage: null };
    await importSaveData(await exportSaveData(deps), deps);
    expect(await new IdbParcelStore(factory).parcel()).toEqual(parcel);
  });

  const camp = (w: World, game: number, updatedAt: number) =>
    w.local.values.set("db:mc-campaigns:campaigns:run", {
      id: "run",
      campaignId: "trors",
      name: `Issue ${game}`,
      status: "active",
      createdAt: 1,
      updatedAt,
      history: [],
      attempt: null,
    });

  /** Signs in to `who` expecting the move to refuse: not signed in, nothing changed here or there. */
  const refused = async (w: World, who: "a" | "b") => {
    const before = new Map(w.local.values);
    const cloud = w.servers[who].cursor;
    expect((await w.signIn(who)).status).toBe("error");
    expect(w.shown.code).toBe("move-unproven");
    expect(w.local.values).toEqual(before);
    expect(w.servers[who].cursor).toBe(cloud);
    expect(loadAccountSession(w.storage)).toBeNull();
  };

  describe("replacing this device's saves needs proof of every one", () => {
    test("asked once, with no way to add; merging is ignored and cancelling changes nothing", async () => {
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.signOut();
      const before = new Map(w.local.values);
      expect((await w.signIn("b", "merge")).status).toBe("existing-saves");
      expect(w.shown.move).toBe(true);
      expect((await w.signIn("b", "cancel")).status).toBe("signed-out");
      expect(w.local.values).toEqual(before);
      expect(w.servers.b.liveCount()).toBe(0);
      expect(await w.move.state()).toMatchObject({ phase: "waiting", bound: false });
      expect((await w.signIn("b")).status).toBe("signed-in");
      expect(games(w)).toEqual([]);
    });

    test("a device with nothing to lose is not asked", async () => {
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.signOut();
      for (const key of [...w.local.values.keys()]) if (!key.startsWith("ls:")) w.local.values.delete(key);
      expect((await w.signIn("b")).status).toBe("signed-in");
      expect(w.shown.move).toBe(false);
    });

    test.each([
      ["a game changed and never synced", (w: World) => w.game("stays", { count: 100 })],
      ["a game made after the sign-out", (w: World) => w.game("roommate")],
      ["an unlock pick made after it", async (w: World) => void w.local.values.set("ls:mc-unlocks", "{}")],
      ["a game open", async (w: World) => void (w.local.open = "stays")],
    ])("refused with %s", async (_name, change) => {
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.signOut();
      await change(w);
      await refused(w, "b");
      // The way out: cancel, and the ordinary question is asked, even of an account that holds nothing.
      expect(await w.move.cancel()).toEqual({ ok: true });
      w.local.open = null;
      expect(await w.signIn("b")).toEqual({ asked: true, status: "existing-saves" });
      expect(w.shown.move).toBe(false);
      expect(w.servers.b.liveCount()).toBe(0);
    });

    test("refused under a recovery code, and its saves never reach B", async () => {
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.signOut();
      // A fixed code, whose space (it starts "a") is none of the fake servers: a random one can fall on one.
      saveSyncCode(w.storage, "9KJK3KV2U9ZNVBN7B933Z6SST");
      await w.restart();
      const service = w.accountFor("b");
      await service.open();
      await service.emailStart("me@example.com");
      await service.emailVerify("123456");
      await service.resolveRecoveryLink(true);
      expect(service.status()).toMatchObject({ kind: "error", code: "move-unproven" });
      expect(w.servers.b.liveCount()).toBe(0);
    });

    test.each([
      ["offline", 0],
      ["refused", 401],
    ])("a sign-out that was %s proves nothing; signing back in to A and out again does", async (_name, answer) => {
      const w = await mixed();
      await w.move.start(SELECTION);
      w.faults.signOut = answer;
      await w.signOut();
      w.faults.signOut = 204;
      await refused(w, "b");
      await w.signIn("a", "merge");
      await w.signOut();
      expect((await w.signIn("b")).status).toBe("signed-in");
    });

    test.each(["found by the account", "found by sync"])(
      "a session that ended without a sign-out (%s) proves nothing",
      async (how) => {
        const w = await mixed();
        await w.move.start(SELECTION);
        // A note left by an earlier sign-out must not outlive it.
        await w.parcels.putNote({ spaceId: sessionOf("a").spaceId, hashes: [], stamp: "old" });
        if (how === "found by sync") {
          const gone = async () => ({ ok: false as const, failure: { kind: "not-found" as const } });
          Object.assign(w.servers.a.api, { createSpace: gone, changes: gone, batch: gone });
          await w.sync();
          await w.sync();
          expect(await w.parcels.note()).toBeNull();
          return;
        }
        w.faults.dead = true;
        const service = w.accountFor("a");
        await service.open();
        expect(service.status().kind).toBe("signed-out");
        expect(await w.parcels.note()).toBeNull();
        w.faults.dead = false;
        await refused(w, "b");
      },
    );

    test("signing in again drops the note of the last sign-out", async () => {
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.signOut();
      expect(await w.parcels.note()).not.toBeNull();
      await w.signIn("a", "merge");
      expect(await w.parcels.note()).toBeNull();
    });

    test("the way back: a campaign changed on B and not synced never overwrites A's copy", async () => {
      const w = await world();
      camp(w, 1, 10);
      await w.signIn("a");
      expect(await w.move.start({ games: [], campaigns: ["run"], decks: [] })).toEqual({ ok: true });
      await w.signOut();
      await w.signIn("b");
      expect((await w.move.deliver()).ok).toBe(true);
      w.servers.b.down = true;
      camp(w, 2, 20);
      await w.signOut();
      w.servers.b.down = false;
      await refused(w, "a");
      await w.signIn("b", "merge");
      await w.signOut();
      expect((await w.signIn("a")).status).toBe("signed-in");
      expect(w.shown.move).toBe(true);
      expect(w.local.values.get("db:mc-campaigns:campaigns:run")).toMatchObject({ name: "Issue 1" });
    });

    test("a save made between the check and the delete stops the replace", async () => {
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.signOut();
      const made = w.servers.b.api.createSpace;
      (w.servers.b.api as { createSpace: typeof made }).createSpace = async (creds) => {
        await w.game("late");
        return made(creds);
      };
      await w.signIn("b");
      expect(w.shown.code).toBe("move-unproven");
      expect(games(w)).toEqual(["done", "late", "open", "stays"]);
      expect(w.servers.b.liveCount()).toBe(0);
    });

    test("an account that is neither end of the move is asked as usual", async () => {
      const w = await atB();
      await w.move.deliver();
      await w.signOut();
      expect((await w.signIn("c")).asked).toBe(true);
      expect(w.shown.move).toBe(false);
    });
  });

  describe("deleting an account", () => {
    test("deleting B puts the parcel back to waiting, so nothing is removed from A without a new proof", async () => {
      const w = await atB();
      await w.move.deliver();
      await w.deleteAccount("b");
      expect(await w.move.state()).toMatchObject({ phase: "waiting", bound: false });
      await w.signIn("a", "replace");
      expect(await w.move.removeMoved()).toEqual({ ok: false, reason: "not-delivered" });
      expect(await w.holds("a", "game:done:meta")).toBe(true);
    });

    test("nothing is deleted when the move cannot be told", async () => {
      const w = await atB();
      await w.move.deliver();
      vi.spyOn(w.parcels, "putParcel").mockRejectedValueOnce(new Error("disk"));
      const service = w.accountFor("b");
      await service.open();
      await service.deleteAccount();
      expect(service.status()).toMatchObject({ kind: "error" });
      expect(loadAccountSession(w.storage)).not.toBeNull();
    });

    test("after deleting their own account, a new one is uploaded to without a question", async () => {
      const w = await mixed();
      await w.deleteAccount("a");
      expect(w.storage.getItem(LAST_SPACE_STORAGE_KEY)).toBeNull();
      expect(await w.signIn("b")).toEqual({ asked: false, status: "signed-in" });
      expect(await w.holds("b", "game:done:meta")).toBe(true);
    });

    test("deleting the first account mid-move leaves nothing proven in it", async () => {
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.parcels.putNote({ spaceId: sessionOf("a").spaceId, hashes: [], stamp: "old" });
      await w.deleteAccount("a");
      expect(await w.parcels.note()).toBeNull();
      expect(await w.move.state()).toMatchObject({ phase: "waiting" });
    });
  });

  describe("a deleted account while a move is pending", () => {
    test.each(["waiting", "delivered"] as const)(
      "own first account, %s: an empty one signed in to next is still asked",
      async (at) => {
        const w = at === "waiting" ? await mixed() : await backAtA();
        if (at === "waiting") await w.move.start(SELECTION);
        await w.deleteAccount("a");
        expect(w.storage.getItem(LAST_SPACE_STORAGE_KEY)).toBe(sessionOf("a").spaceId);
        w.servers.c.records.clear();
        expect(await w.signIn("c", "cancel")).toMatchObject({ asked: true });
        expect(w.shown.move).toBe(false);
        expect(w.servers.c.liveCount()).toBe(0);
      },
    );

    test("the other account, deleted: signing in to the first asks as usual", async () => {
      const w = await atB();
      await w.move.deliver();
      await w.deleteAccount("b");
      expect(await w.signIn("a", "cancel")).toMatchObject({ asked: true });
      expect(w.shown.move).toBe(false);
    });
  });

  test("the date they were confirmed is kept from the first read-back, and dropped with the delivery", async () => {
    const w = await atB();
    expect(await w.move.state()).not.toHaveProperty("confirmedAt");
    await w.move.deliver();
    const parcel = (await w.parcels.parcel()) as Exclude<Parcel, { phase: "finished" }>;
    expect(await w.move.state()).toMatchObject({ confirmedAt: expect.any(Number) });
    await w.parcels.putParcel({
      ...parcel,
      confirmedAt: 5,
      items: parcel.items.map((i) => ({ ...i, delivery: "waiting" })),
    });
    await w.move.deliver();
    expect(await w.move.state()).toMatchObject({ confirmedAt: 5 });
    await w.deleteAccount("b");
    expect(await w.move.state()).not.toHaveProperty("confirmedAt");
  });

  test("start fails when which account was last synced cannot be kept", async () => {
    const w = await mixed();
    w.storage.removeItem(LAST_SPACE_STORAGE_KEY);
    const set = w.storage.setItem.bind(w.storage);
    vi.spyOn(w.storage, "setItem").mockImplementation((key, value) => {
      if (key === LAST_SPACE_STORAGE_KEY) throw new Error("blocked");
      set(key, value);
    });
    // Sync's own run would record it too.
    expect(await w.move.start(SELECTION)).toEqual({ ok: false, reason: "storage" });
    expect(await w.move.state()).toEqual({ phase: "none" });
  });

  test("one item never proven does not hold the rest: it stays in A and is reported", async () => {
    const w = await atB();
    const hidden = await recordKeyOf(await accountCredentials(sessionOf("b")), "game:open:log:0");
    const changes = w.servers.b.api.changes;
    const api = w.servers.b.api as { changes: typeof changes };
    api.changes = async (creds, since) => {
      const got = await changes(creds, since);
      if (!got.ok) return got;
      return { ok: true, changes: { ...got.changes, records: got.changes.records.filter((r) => r.key !== hidden) } };
    };
    expect(await w.move.deliver()).toEqual({ ok: false, reason: "not-proven" });
    expect(await w.move.state()).toMatchObject({ phase: "delivered" });
    expect(await w.move.deliver()).toEqual({ ok: false, reason: "not-proven" });
    await w.signOut();
    await w.signIn("a");
    expect(await w.move.removeMoved()).toMatchObject({
      report: { removed: ["done"], kept: [{ id: "open", reason: "not-proven" }] },
    });
    expect(games(w)).toEqual(["open", "stays"]);
  });

  test("an unfinished campaign mission among the moved games is marked", async () => {
    const w = await world();
    await w.game("mission", { finished: false, campaignId: "trors" });
    await w.game("won", { campaignId: "trors" });
    await w.signIn("a");
    await w.move.start({ games: ["mission", "won"], campaigns: [], decks: [] });
    const state = await w.move.state();
    const marked = state.phase === "waiting" ? state.items.filter((i) => i.unfinishedMission).map((i) => i.id) : [];
    expect(marked).toEqual(["mission"]);
  });

  describe("removal checks", () => {
    test("needs a parcel, a delivery, and the first account signed in", async () => {
      expect(await (await mixed()).move.removeMoved()).toEqual({ ok: false, reason: "no-parcel" });
      const w = await mixed();
      await w.move.start(SELECTION);
      expect(await w.move.removeMoved()).toEqual({ ok: false, reason: "not-delivered" });
      const back = await backAtA();
      await back.signOut();
      expect(await back.move.removeMoved()).toEqual({ ok: false, reason: "not-signed-in" });
      expect(games(back)).toEqual(["done", "open", "stays"]);
    });

    test("run again after it finished, it answers the same report", async () => {
      const w = await backAtA();
      const first = await w.move.removeMoved();
      expect(await w.move.removeMoved()).toEqual(first);
    });

    test("removes nothing while the first account can't be reached or isn't all synced", async () => {
      const w = await backAtA();
      w.servers.a.down = true;
      expect(await w.move.removeMoved()).toEqual({ ok: false, reason: "offline" });
      w.servers.a.down = false;
      const run = vi.spyOn(SyncEngine.prototype, "sync");
      run.mockResolvedValueOnce({ ...OK_RUN, waiting: 1 });
      expect(await w.move.removeMoved()).toEqual({ ok: false, reason: "sync-incomplete" });
      run.mockRestore();
      expect(games(w)).toEqual(["done", "open", "stays"]);
    });

    test("a game already gone counts as removed; one that lost a record or is open stays", async () => {
      const gone = await backAtA();
      for (const key of [...gone.local.values.keys()]) {
        if (key.startsWith("game:done:")) gone.local.values.delete(key);
      }
      gone.local.values.delete("game:open:log:1");
      // Offline for the pull would stop the removal: the deletes go up and nothing of them comes back.
      expect(await gone.move.removeMoved()).toMatchObject({
        report: { removed: ["done"], kept: [{ id: "open", reason: "changed" }] },
      });
      const open = await backAtA();
      open.local.open = "done";
      expect(await open.move.removeMoved()).toMatchObject({
        report: { removed: ["open"], kept: [{ id: "done", reason: "game-open" }] },
      });
    });

    test("a game that changed as it was being deleted is reported kept", async () => {
      const w = await backAtA();
      vi.spyOn(w.local, "deleteUnchanged").mockResolvedValueOnce(["game:done:meta"]);
      expect(await w.move.removeMoved()).toMatchObject({
        report: { removed: ["open"], kept: [{ id: "done", reason: "changed" }] },
      });
    });
  });

  describe("delivery checks", () => {
    test("needs a parcel and an account", async () => {
      expect(await (await mixed()).move.deliver()).toEqual({ ok: false, reason: "no-parcel" });
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.signOut();
      expect(await w.move.deliver()).toEqual({ ok: false, reason: "not-signed-in" });
    });

    test("the first account under another space is still the first account", async () => {
      const w = await atB();
      const parcel = (await w.parcels.parcel()) as Exclude<Parcel, { phase: "finished" }>;
      await w.parcels.putParcel({ ...parcel, source: { ...parcel.source, accountId: sessionOf("b").accountId } });
      expect(await w.move.deliver()).toEqual({ ok: false, reason: "source-account" });
    });

    test("a read-back over several pages, with a record deleted on a later one, is not proof of it", async () => {
      const w = await atB();
      w.servers.b.pageSize = 3;
      expect(await w.move.deliver()).toEqual({ ok: true, conflicts: 0 });
      const later = await atB();
      later.servers.b.pageSize = 3;
      const hidden = await recordKeyOf(await accountCredentials(sessionOf("b")), "game:open:log:0");
      const changes = later.servers.b.api.changes;
      (later.servers.b.api as { changes: typeof changes }).changes = async (creds, since) => {
        const got = await changes(creds, since);
        if (!got.ok || got.changes.more) return got;
        const gone = { key: hidden, version: got.changes.cursor, deleted: true };
        return { ok: true, changes: { ...got.changes, records: [...got.changes.records, gone] } };
      };
      expect(await later.move.deliver()).toEqual({ ok: false, reason: "not-proven" });
    });
  });

  const hide = async (w: World, ...keys: string[]) => {
    const creds = await accountCredentials(sessionOf("b"));
    const hidden = new Set(await Promise.all(keys.map((key) => recordKeyOf(creds, key))));
    const api = w.servers.b.api as { changes: typeof w.servers.b.api.changes };
    const changes = api.changes;
    api.changes = async (c, since) => {
      const got = await changes(c, since);
      if (!got.ok) return got;
      return { ok: true, changes: { ...got.changes, records: got.changes.records.filter((r) => !hidden.has(r.key)) } };
    };
  };

  describe("start checks", () => {
    test("open games, lessons and a newer build's games are not offered, taken or brought by a campaign", async () => {
      const w = await mixed();
      await w.game("lesson");
      w.local.values.set("game:lesson:meta", { ...w.meta("lesson"), guided: { kind: "aspect" } });
      await w.game("newer");
      w.local.values.set("game:newer:meta", { ...w.meta("newer"), lastPlayedOn: { appVersion: "999.0.0" } });
      w.local.open = "stays";
      const offered = (await w.move.movableItems()).flatMap((item) => (item.kind === "game" ? [item.id] : []));
      expect(offered.sort()).toEqual(["done", "open"]);
      for (const id of ["lesson", "newer", "stays"]) {
        expect(await w.move.start({ games: [id], campaigns: [], decks: [] })).toEqual({ ok: false, reason: "gone" });
      }
    });

    test.each([
      ["campaign", { games: ["done"], campaigns: ["nope"], decks: [] }],
      ["deck", { games: ["done"], campaigns: [], decks: ["nope"] }],
    ])("a picked %s that is gone stops it", async (_name, selection) => {
      const w = await mixed();
      expect(await w.move.start(selection)).toEqual({ ok: false, reason: "gone" });
      expect(await w.move.state()).toEqual({ phase: "none" });
    });

    test("something the account's copy doesn't hold as it is here is not set aside", async () => {
      const w = await mixed();
      const entries = await w.state.entries();
      entries.delete("game:done:log:1");
      vi.spyOn(w.state, "entries").mockResolvedValue(entries);
      vi.spyOn(SyncEngine.prototype, "sync").mockResolvedValue(OK_RUN);
      expect(await w.move.start(SELECTION)).toMatchObject({ ok: false, reason: "not-synced" });
      expect(await w.move.state()).toEqual({ phase: "none" });
    });
  });

  describe("the whole device must be provable", () => {
    test("one save that never synced, picked or not, stops the move and is named", async () => {
      const w = await mixed();
      w.local.setDeck("huge", "Huge deck", 1000);
      const entries = await w.state.entries();
      vi.spyOn(w.state, "entries").mockResolvedValue(entries);
      vi.spyOn(SyncEngine.prototype, "sync").mockResolvedValue(OK_RUN);
      expect(await w.move.start(SELECTION)).toEqual({
        ok: false,
        reason: "not-synced",
        unsynced: { kind: "deck", id: "huge", name: "Huge deck" },
      });
      expect(await w.move.state()).toEqual({ phase: "none" });
    });

    test("a campaign's game that is not movable does not come with it", async () => {
      const w = await world();
      await w.game("lesson", { campaignId: "trors" });
      w.local.values.set("game:lesson:meta", { ...w.meta("lesson"), guided: { kind: "aspect" } });
      w.local.values.set("db:mc-campaigns:campaigns:run", {
        id: "run",
        campaignId: "trors",
        name: "Red Skull",
        status: "active",
        createdAt: 1,
        updatedAt: 2,
        history: [{ gameId: "lesson" }],
        attempt: null,
      });
      await w.signIn("a");
      expect(await w.move.start({ games: [], campaigns: ["run"], decks: [] })).toEqual({ ok: true });
      const parcel = (await w.parcels.parcel()) as Exclude<Parcel, { phase: "finished" }>;
      expect(parcel.items.map((item) => item.id)).toEqual(["run"]);
    });
  });

  describe("the last sync before signing out", () => {
    test("a change made moments ago is in the account, so B's sign-in is not refused", async () => {
      const w = await mixed();
      await w.move.start(SELECTION);
      // The run `start` leaves behind is over, so only the sign-out's own can carry what follows.
      await w.sync();
      await w.sync();
      w.local.setDeck("late", "Made just now", 2000);
      await w.signOut();
      expect(await w.holds("a", "db:mc-decks:decks:late")).toBe(true);
      expect((await w.signIn("b")).status).toBe("signed-in");
    });

    test("with no move pending, signing out runs none", async () => {
      const w = await mixed();
      const run = vi.spyOn(w.app.sync, "syncNow");
      await w.signOut();
      expect(run).not.toHaveBeenCalled();
    });
  });

  test("a note that could not be deleted on a dead session still proves nothing", async () => {
    const w = await mixed();
    await w.move.start(SELECTION);
    await w.signOut();
    const note = (await w.parcels.note())!;
    vi.spyOn(w.parcels, "putNote").mockRejectedValue(new Error("disk"));
    await w.app.sync.dropLeftAccountNote();
    expect(await w.parcels.note()).toEqual(note);
    await refused(w, "b");
  });

  test("what is only in the parcel is counted, and a deleted first account is named", async () => {
    const w = await atB();
    expect(await w.move.state()).toMatchObject({ onlyInParcel: 3 });
    await w.move.deliver();
    expect(await w.move.state()).not.toHaveProperty("onlyInParcel");
    const own = await mixed();
    await own.move.start(SELECTION);
    expect(await own.move.state()).not.toHaveProperty("onlyInParcel");
    await own.deleteAccount("a");
    expect(await own.move.state()).toMatchObject({ sourceDeleted: true });
  });

  describe("more delivery checks", () => {
    test("the first account's space is refused under another account id too", async () => {
      const w = await atB();
      const parcel = (await w.parcels.parcel()) as Exclude<Parcel, { phase: "finished" }>;
      await w.parcels.putParcel({ ...parcel, source: { ...parcel.source, spaceId: sessionOf("b").spaceId } });
      expect(await w.move.deliver()).toEqual({ ok: false, reason: "source-account" });
    });

    test("nothing is added when B's own saves can't be pulled first", async () => {
      const w = await atB();
      w.servers.b.down = true;
      expect(await w.move.deliver()).toEqual({ ok: false, reason: "offline" });
      expect(games(w)).toEqual([]);
    });

    test("nothing proven at all leaves it waiting", async () => {
      const w = await atB();
      await hide(w, "game:done:meta", "game:open:meta", "db:mc-decks:decks:deck");
      expect(await w.move.deliver()).toEqual({ ok: false, reason: "not-proven" });
      expect(await w.move.state()).toMatchObject({ phase: "waiting" });
    });

    test("trying the rest again leaves a proven item to B's owner", async () => {
      const w = await atB();
      await hide(w, "game:open:log:0");
      await w.move.deliver();
      await w.game("done", { count: 85 });
      await w.move.deliver();
      expect(await w.move.state()).toMatchObject({ items: [{ id: "done", delivery: "delivered" }, {}, {}] });
    });
  });

  describe("more proof checks", () => {
    const away = async () => {
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.signOut();
      return w;
    };

    test("a finished move, and a move bound elsewhere, ask the ordinary question", async () => {
      const done = await backAtA();
      await done.move.removeMoved();
      await done.signOut();
      expect(await done.signIn("b", "cancel")).toMatchObject({ asked: true });
      const bound = await backAtA();
      await bound.signOut();
      await bound.signIn("c", "cancel");
      expect(bound.shown.move).toBe(false);
    });

    test("a note of another account proves nothing", async () => {
      const w = await away();
      const note = (await w.parcels.note())!;
      await w.parcels.putNote({ ...note, spaceId: sessionOf("c").spaceId });
      await refused(w, "b");
    });

    test("where the online seat is does not stop the replace", async () => {
      const w = await away();
      w.local.values.set(`ls:${SEAT_BEACON_KEY}`, "seat");
      expect((await w.signIn("b")).status).toBe("signed-in");
    });

    test("an unlock pick made while the question is up stops the replace", async () => {
      const w = await away();
      const service = w.accountFor("b");
      await service.open();
      await service.emailStart("me@example.com");
      await service.emailVerify("123456");
      w.local.values.set("ls:mc-unlocks", "{}");
      await service.resolveExistingSaves("replace");
      expect(service.status()).toMatchObject({ kind: "error", code: "move-unproven" });
      expect(w.local.values.get("ls:mc-unlocks")).toBe("{}");
      expect(games(w)).toEqual(["done", "open", "stays"]);
    });

    test("the note is dropped once the replace is done, and by an offline sign-out", async () => {
      const w = await atB();
      expect(await w.parcels.note()).toBeNull();
      await w.parcels.putNote({ spaceId: sessionOf("b").spaceId, hashes: [], stamp: "old" });
      w.faults.signOut = 0;
      await w.signOut();
      expect(await w.parcels.note()).toBeNull();
    });

    test("a note holds only what is live and agreed in the account, and only for a move under way", async () => {
      const state = new FakeState();
      const parcels = new MemoryParcelStore();
      const guard = moveGuard(parcels, state, new MapStorage());
      const space = sessionOf("a").spaceId;
      const entry = (key: string, extra: object = {}) =>
        ({ key, recordKey: key, version: 1, hash: "h", stamp: 0, deleted: false, ...extra }) as const;
      await state.setMeta({ cursor: 1, lastSyncedAt: null, spaceId: space, epoch: 1 });
      await state.putEntries([
        entry("a"),
        entry("gone", { deleted: true }),
        entry("apart", { kept: true }),
        entry("against", { against: "x" }),
      ]);
      await parcels.putNote({ spaceId: space, hashes: [["old", "h"]], stamp: "old" });
      await guard.left(space);
      expect(await parcels.note()).toBeNull();
      const account = { accountId: "a", spaceId: space };
      await parcels.putParcel({
        phase: "waiting",
        madeAt: 1,
        source: account,
        target: null,
        items: [],
        achievementsSeen: [],
      });
      await guard.left(sessionOf("b").spaceId);
      expect(await parcels.note()).toBeNull();
      await guard.left(space);
      expect((await parcels.note())!.hashes).toEqual([["a", "h"]]);
    });
  });

  describe("which account was last synced", () => {
    test("a run that fails records nothing", async () => {
      const w = await mixed();
      w.storage.removeItem(LAST_SPACE_STORAGE_KEY);
      w.servers.a.down = true;
      await w.sync();
      await w.sync();
      expect(w.storage.getItem(LAST_SPACE_STORAGE_KEY)).toBeNull();
    });

    test("a replace that pulled and was undone leaves it naming the old account", async () => {
      const w = await mixed();
      await w.signOut();
      const creds = await accountCredentials(sessionOf("b"));
      await w.servers.b.foreignWrite(creds, "db:mc-decks:decks:theirs", { id: "theirs" }, 1000);
      const apply = w.local.apply.bind(w.local);
      vi.spyOn(w.local, "apply").mockImplementation(async (write, deleted) => {
        if (write.some((row) => row.key === "db:mc-decks:decks:theirs")) throw new Error("full");
        return apply(write, deleted);
      });
      await w.signIn("b", "replace");
      expect(w.storage.getItem(LAST_SPACE_STORAGE_KEY)).toBe(sessionOf("a").spaceId);
      // The pull going through but the replace never committing is no sync with B either.
      vi.restoreAllMocks();
      vi.spyOn(w.staging, "commit").mockRejectedValue(new Error("full"));
      vi.spyOn(w.staging, "clear").mockRejectedValueOnce(new Error("full"));
      await w.signIn("b", "replace");
      expect(w.storage.getItem(LAST_SPACE_STORAGE_KEY)).toBe(sessionOf("a").spaceId);
    });

    test("finishing a deletion that had started forgets it", async () => {
      const w = await mixed();
      const service = w.accountFor("a");
      await service.open();
      w.faults.deleting = true;
      await service.deleteAccount();
      expect(service.status().kind).toBe("deleting");
      w.faults.dead = true;
      await service.deleteAccount();
      expect(w.storage.getItem(LAST_SPACE_STORAGE_KEY)).toBeNull();
    });
  });

  describe("the other account loses what was moved there", () => {
    /** "Replace my account's data" with a file that holds none of `ids`' games. */
    const replaceWithout = (w: World, ...ids: string[]) =>
      w.app.sync.replaceSyncedSaves({
        plan: async (current) => ({
          write: [],
          deleted: current.map((r) => r.key).filter((key) => ids.some((id) => key.startsWith(`game:${id}:`))),
        }),
        finish: async () => undefined,
        otherPagesOpen: async () => false,
      });

    /** Delivered, still signed in to B. */
    const delivered = async () => {
      const w = await atB();
      await w.move.deliver();
      return w;
    };

    test("a replace of its data puts what it takes out back to waiting, and A keeps it", async () => {
      const w = await delivered();
      expect(await replaceWithout(w, "done")).toMatchObject({ ok: true });
      expect(await w.move.state()).toMatchObject({
        phase: "delivered",
        items: [{ id: "done", delivery: "waiting" }, { delivery: "delivered" }, { delivery: "delivered" }],
      });
      await w.signOut();
      await w.signIn("a");
      expect(await w.move.removeMoved()).toMatchObject({
        report: { removed: ["open"], kept: [{ id: "done", reason: "not-proven" }] },
      });
      expect(games(w)).toContain("done");
    });

    test("a replace that can't say so changes nothing", async () => {
      const w = await delivered();
      vi.spyOn(w.parcels, "putParcel").mockRejectedValueOnce(new Error("disk"));
      expect(await replaceWithout(w, "done")).toEqual({ ok: false, reason: "storage" });
      expect(games(w)).toContain("done");
      expect(await w.move.state()).toMatchObject({ items: [{ delivery: "delivered" }, {}, {}] });
    });

    test("a replace that keeps them leaves them delivered", async () => {
      const w = await delivered();
      await replaceWithout(w);
      expect(await w.move.state()).toMatchObject({ items: [{ delivery: "delivered" }, {}, {}] });
    });

    test("removing moved games from its Past games does the same, before they are deleted", async () => {
      const w = await delivered();
      let seen: unknown;
      await w.app.sync.whileSyncPaused(async () => void (seen = await w.move.state()), ["done", "open"]);
      expect(seen).toMatchObject({
        items: [{ delivery: "waiting" }, { delivery: "waiting" }, { kind: "deck", delivery: "delivered" }],
      });
    });

    test("a removal on A never drops the parcel's copy of something neither here nor proven there", async () => {
      const w = await delivered();
      await replaceWithout(w, "done");
      await w.signOut();
      await w.signIn("a");
      for (const key of [...w.local.values.keys()]) if (key.startsWith("game:done:")) w.local.values.delete(key);
      expect(await w.move.removeMoved()).toMatchObject({ ok: true, report: { removed: ["open"] } });
      const after = await w.move.state();
      expect(after).toMatchObject({
        phase: "delivered",
        onlyInParcel: 1,
        removable: 0,
        report: { removed: ["open"], kept: [{ id: "done", reason: "not-proven" }] },
        items: [{ id: "done", delivery: "waiting" }, { kind: "deck" }],
      });
    });
  });

  describe("what the app writes by itself", () => {
    test.each([
      "mc-achievements-seen",
      "mc-rank-seen",
      "mc-unlock-splash-seen",
      "mc-story-pages-seen",
      "mc-deck-list-last",
      "mc-shelf-folds-title",
      "mc-trophy-room-view",
    ])("%s changed after the sign-out does not stop the replace, and never reaches B", async (name) => {
      const w = await mixed();
      await w.move.start(SELECTION);
      await w.signOut();
      w.local.values.set(`ls:${name}`, "[]");
      expect((await w.signIn("b")).status).toBe("signed-in");
      expect(w.shown.code).toBeUndefined();
      expect(await w.holds("b", `ls:${name}`)).toBe(false);
    });
  });
});
