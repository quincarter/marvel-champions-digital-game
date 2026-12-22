/**
 * "Move to another account" (issue #1159): two accounts on one device, end to end, through the real account, sync and
 * move services over an in-memory Worker and save store.
 */
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test, vi } from "vitest";
import { exportSaveData, importSaveData } from "../save-data/save-data.js";
import { SAVED_DATABASES } from "../save-data/databases.js";
import { retainedGameOf } from "../progression/retained-progress.js";
import { AccountService } from "../sync/account/account-service.js";
import { accountCredentials, loadAccountSession } from "../sync/account/account-session.js";
import type { ClerkPort } from "../sync/account/clerk-port.js";
import { FakeLocal, FakeServer, FakeState } from "../sync/sync-fakes.js";
import { recordKeyOf, sealRecord } from "../sync/sync-records.js";
import { MemoryReplaceStaging } from "../sync/sync-replace-staging.js";
import { SyncService, type LinkLocks } from "../sync/sync-service.js";
import { AccountMoveService } from "./account-move.js";
import { moveGuard, notingWhatIsLeft } from "./move-guard.js";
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

async function world() {
  const local = new FakeLocal();
  const storage = new DeviceStorage(local);
  const state = new FakeState();
  const parcels = new MemoryParcelStore();
  const staging = new MemoryReplaceStaging();
  const servers = { a: new FakeServer(), b: new FakeServer(), c: new FakeServer() };
  const of = (c: { spaceId: string }) => servers[{ "1": "a", "2": "b", "3": "c" }[c.spaceId[0]!] as Who];
  const faults = { retain: false };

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
              maxBytes: 1,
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
      state: notingWhatIsLeft(state, parcels, storage),
      move: moveGuard(parcels, state),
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
        return new Response(null, { status: 204 });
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
  const shown: { accountEmpty?: boolean } = {};

  const signIn = async (who: Who, choice: "merge" | "replace" | typeof NOT_ANSWERED = NOT_ANSWERED) => {
    const service = accountFor(who);
    await service.open();
    await service.emailStart("me@example.com");
    await service.emailVerify("123456");
    const status = service.status();
    const asked = status.kind === "existing-saves";
    if (status.kind === "existing-saves") shown.accountEmpty = status.accountEmpty === true;
    if (asked && choice !== NOT_ANSWERED) await service.resolveExistingSaves(choice);
    await sync();
    return { asked, status: service.status().kind };
  };

  const signOut = async () => {
    await accountFor("a").signOut(true);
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
    signIn,
    shown,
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
    expect(await w.move.state()).toMatchObject({ phase: "waiting" });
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

  test("a change made on A after the parcel and never synced is not lost by signing in to B", async () => {
    const w = await mixed();
    await w.move.start(SELECTION);
    w.servers.a.down = true;
    await w.game("stays", { count: 100 });
    await w.signOut();
    await w.signIn("b");
    expect(games(w)).toEqual(["stays"]);
    expect(w.local.gameCommands("stays")).toHaveLength(100);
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
});
