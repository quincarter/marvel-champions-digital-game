/** A listed room whose host changes stops being listed under the old host's account (#1598, #884). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listPassVerifier } from "./durable-objects.js";
import { GameRoomLogic, sha256Hex, type RoomDirectoryHooks, type RoomSocket } from "./game-room.js";
import { LIVE_PUBLISH_MIN_MS, type LiveRoomEntry, type Participant, type ServerMessage } from "./room-protocol.js";
import { makeServerPass } from "./server-pass.js";
import { LISTING_SERVER_ID, SERVER_PASS_CLOCK_SLACK_MS, SERVER_PASS_TTL_MS } from "./server-pass-protocol.js";
import { MemoryStorage, makeEnv } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD = { appVersion: "1.2.3", contentVersion: "c9" };
const GID = "g1";
const START = 1_000_000;
const GRACE = 60_000;
const env = makeEnv({ ACCOUNT_KEY_SECRET: "s".repeat(40) });

class FakeSocket implements RoomSocket {
  readonly sent: ServerMessage[] = [];
  attachment: Participant | null = null;
  send(text: string) {
    this.sent.push(JSON.parse(text) as ServerMessage);
  }
  close() {}
  getParticipant() {
    return this.attachment;
  }
  setParticipant(p: Participant) {
    this.attachment = p;
  }
  clearParticipant() {
    this.attachment = null;
  }
  of<K extends string>(kind: K) {
    return this.sent.filter((m) => m.kind === kind) as Extract<ServerMessage, { kind: K }>[];
  }
  get refusals() {
    return this.of("refused").map((m) => m.reason as string);
  }
}

/** A pass of the real service; `id` is the pass's own id (a different byte fill is a different id). */
const passFor = async (over: { fill?: number; space?: string } = {}) =>
  (await makeServerPass(
    env,
    { server: LISTING_SERVER_ID, spaceId: over.space ?? "a1".repeat(16), via: "account" },
    START,
    (n) => new Uint8Array(n).fill(over.fill ?? 7),
  ))!.pass;

async function setup() {
  const storage = new MemoryStorage();
  const clock = { now: START };
  const entries: Omit<LiveRoomEntry, "updatedAt">[] = [];
  const removed: string[] = [];
  const hooks: RoomDirectoryHooks = {
    upsert: async (entry) => void entries.push(entry),
    remove: async (code) => void removed.push(code),
  };
  const limits = {
    maxParticipants: 25,
    maxMessageBytes: 64 * 1024,
    maxLogBytes: 8 * 1024 * 1024,
    hostMigration: true,
    verifyListPass: listPassVerifier(env),
  };
  const room = new GameRoomLogic(storage, limits, () => clock.now, undefined, hooks);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: unknown) => room.message(s, JSON.stringify({ v: 1, ...(m as object) }));
  const join = async (name: string, token?: string) => {
    const s = new FakeSocket();
    await send(s, {
      ch: "room",
      kind: "hello",
      caps: ["watch", "chat", "seats", "succession"],
      name,
      build: BUILD,
      ...(token ? { token } : {}),
    });
    return s;
  };
  const h = await join("Hosty", TOKEN);
  await send(h, {
    ch: "room",
    kind: "lobby-set",
    settings: { askToSit: true, mods: [], listed: true },
    seats: ["s1", "s2"].map((id) => ({ id, label: `Hero ${id}` })),
    listPass: await passFor(),
  });
  await send(h, { ch: "room", kind: "seat-assign", seat: "s1", participant: h.attachment!.id });
  const ann = await join("Ann");
  await send(h, { ch: "room", kind: "seat-assign", seat: "s2", participant: ann.attachment!.id });
  await send(h, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
  await send(h, { ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: GID });
  await send(h, {
    ch: "game",
    kind: "commands",
    table: "t1",
    from: 0,
    commands: [{ n: 0 }],
    checksums: { "0": "s0", "1": "s1" },
  });
  const claim = async (s: FakeSocket) =>
    send(s, {
      ch: "room",
      kind: "host-claim",
      slot: "t1",
      gen: 0,
      stamp: { gid: GID, epoch: (await storage.get<{ e: number }>("t1:header"))!.e, count: 1, sum: "s0" },
      mods: [],
    });
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(LIVE_PUBLISH_MIN_MS);
    await vi.advanceTimersByTimeAsync(0);
  };
  const listing = () => storage.get<{ by?: string; gen?: number }>("listing");
  const lobby = () => storage.get<{ settings: { listed?: boolean } }>("lobby");
  return { room, storage, clock, entries, removed, h, ann, send, join, claim, settle, listing, lobby };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("a listing's host and a host change", () => {
  it("is saved with the lobby, in one write", async () => {
    const t = await setup();
    expect((await t.lobby())!.settings.listed).toBe(true);
    expect((await t.listing())!.by).toMatch(/^[A-Za-z0-9_-]{20}$/);
  });

  it("a planned hand-over drops the old host's listing, and the new host lists again with their own pass", async () => {
    const t = await setup();
    await t.settle();
    expect(t.entries.at(-1)?.hostId).toBeDefined();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.claim(t.ann);
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect((await t.lobby())!.settings.listed).toBe(false);
    expect(await t.listing()).not.toHaveProperty("by");
    // Everyone is told, and the directory is owed a removal.
    expect(t.h.of("lobby").at(-1)).toMatchObject({ settings: { listed: false } });
    await t.settle();
    expect(t.removed).toEqual(["K7M2PQ"]);
    // The new host lists again: a pass is needed, and then the listing carries their account.
    const host = await t.join("Ann again", t.ann.of("host-token")[0]!.token);
    await t.send(host, { ch: "room", kind: "lobby-set", settings: { listed: true } });
    expect(host.refusals).toEqual(["list-needs-account"]);
    await t.send(host, {
      ch: "room",
      kind: "lobby-set",
      settings: { listed: true },
      listPass: await passFor({ fill: 9, space: "b2".repeat(16) }),
    });
    await t.settle();
    expect(host.refusals).toEqual(["list-needs-account"]);
    expect(t.entries.at(-1)?.hostId).toBeDefined();
    expect(t.entries.at(-1)?.hostId).not.toBe(t.entries[0]?.hostId);
  });

  it("a succession after the host drops does the same", async () => {
    const t = await setup();
    await t.settle();
    await t.room.close(t.h);
    t.clock.now += GRACE;
    await t.room.alarm(t.clock.now);
    await t.claim(t.ann);
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect((await t.lobby())!.settings.listed).toBe(false);
    expect(await t.listing()).not.toHaveProperty("by");
    await t.settle();
    expect(t.removed).toEqual(["K7M2PQ"]);
  });
});

describe("a lobby save does not rewrite the meta row", () => {
  it("keeps a meta write that lands while the lobby put waits, and stores the listing's host in its own row", async () => {
    const t = await setup();
    await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { listed: false } });
    // The lobby's multi-row put (lobby + listing + accepted pass ids) is held back while a host message stamps the meta.
    let reached!: () => void;
    const atPut = new Promise<void>((resolve) => (reached = resolve));
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const lobbyPuts: string[][] = [];
    const put = t.storage.put.bind(t.storage) as (entries: unknown, value?: unknown) => Promise<void>;
    (t.storage as unknown as { put: (entries: unknown, value?: unknown) => Promise<void> }).put = async (
      entries,
      value,
    ) => {
      if (typeof entries === "object" && entries !== null && "lobby" in entries) {
        lobbyPuts.push(Object.keys(entries));
        reached();
        await gate;
      }
      return put(entries, value);
    };
    const saving = t.send(t.h, {
      ch: "room",
      kind: "lobby-set",
      settings: { listed: true },
      listPass: await passFor({ fill: 3 }),
    });
    await atPut;
    t.clock.now += 2 * 60 * 60 * 1000;
    await t.send(t.h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 1,
      commands: [{ n: 1 }],
      checksums: { "2": "s2" },
    });
    release();
    await saving;
    expect(lobbyPuts).toHaveLength(1);
    expect(lobbyPuts[0]).not.toContain("meta");
    expect(lobbyPuts[0]).toContain("listing");
    const stored = await t.storage.get<{ lastHostAt?: number }>("meta");
    expect(stored!.lastHostAt).toBe(t.clock.now);
    expect((await t.listing())!.by).toMatch(/^[A-Za-z0-9_-]{20}$/);
    expect((await t.lobby())!.settings.listed).toBe(true);
  });
});

describe("a listing pass works once per room", () => {
  it("refuses a pass that was used, until it is no good anyway, and keeps the ids across a wake", async () => {
    const t = await setup();
    const pass = await passFor();
    // Turn listing off and on again with the pass the room already took.
    await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { listed: false } });
    await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { listed: true }, listPass: pass });
    expect(t.h.refusals).toEqual(["list-needs-account"]);
    // A fresh pass (another id) is fine.
    await t.send(t.h, {
      ch: "room",
      kind: "lobby-set",
      settings: { listed: true },
      listPass: await passFor({ fill: 3 }),
    });
    expect(t.h.refusals).toEqual(["list-needs-account"]);
    expect((await t.lobby())!.settings.listed).toBe(true);
    // The ids are stored, so a woken room still knows them.
    const woken = new GameRoomLogic(
      t.storage,
      {
        maxParticipants: 25,
        maxMessageBytes: 64 * 1024,
        maxLogBytes: 8 * 1024 * 1024,
        hostMigration: true,
        verifyListPass: listPassVerifier(env),
      },
      () => t.clock.now,
    );
    woken.restore(t.h);
    await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { listed: false } });
    await woken.message(
      t.h,
      JSON.stringify({ v: 1, ch: "room", kind: "lobby-set", settings: { listed: true }, listPass: pass }),
    );
    expect(t.h.refusals).toEqual(["list-needs-account", "list-needs-account"]);
  });

  it("forgets an id once it could not pass any more", async () => {
    const t = await setup();
    const ids = () => t.storage.get<Record<string, number>>("listPasses");
    expect(Object.keys((await ids())!)).toHaveLength(1);
    t.clock.now = START + SERVER_PASS_TTL_MS + SERVER_PASS_CLOCK_SLACK_MS + 1;
    await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { listed: false } });
    // A new listing with a pass made now prunes the old id.
    const later = (await makeServerPass(
      env,
      { server: LISTING_SERVER_ID, spaceId: "a1".repeat(16), via: "account" },
      t.clock.now,
      (n) => new Uint8Array(n).fill(5),
    ))!.pass;
    await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { listed: true }, listPass: later });
    expect(t.h.refusals).toEqual([]);
    expect(Object.keys((await ids())!)).toHaveLength(1);
  });
});
