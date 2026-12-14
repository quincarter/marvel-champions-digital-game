/**
 * The room's ready check (#1490): the host asks everyone seated whether they are ready. Advice only: its own storage
 * row, never the lobby row or revision, and nothing that starts or blocks a game.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameRoomLogic, LOBBY_ROOM_CAPS, sha256Hex, type RoomSocket } from "./game-room.js";
import {
  READY_CHECK_BURST,
  READY_CHECK_MS,
  READY_CHECK_REFILL_MS,
  type Participant,
  type RoomBuild,
  type RoomDeck,
  type ServerMessage,
} from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD: RoomBuild = { appVersion: "1.2.3", contentVersion: "c9" };
const LIMITS = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024 };
const CAPS = ["watch", "chat", "seats", "ready-check"];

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
    this.attachment = structuredClone(p);
  }
  clearParticipant() {
    this.attachment = null;
  }
  of<K extends string>(kind: K) {
    return this.sent.filter((m) => m.kind === kind) as Extract<ServerMessage, { kind: K }>[];
  }
  last<K extends string>(kind: K) {
    return this.of(kind).at(-1);
  }
  get id() {
    return this.attachment!.id;
  }
  get refusals() {
    return this.of("refused").map((m) => m.reason);
  }
  /** The newest ready check this socket was sent (`null` is a clear). */
  get check() {
    return this.last("ready-check")?.check;
  }
}

const deck = (name: string): RoomDeck => ({
  name,
  hero: "01001a",
  heroName: "Spider-Man",
  aspects: ["justice"],
  cards: [{ cardId: "01010", quantity: 3 }],
  mods: [],
});

interface Join {
  token?: string;
  seatTokens?: string[];
  caps?: string[];
}

/** A standard lobby room: Hosty (s1), Ann (s2), Bea (s3 and s4, multi-seat) and a spectator. */
async function lobby() {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  let room = new GameRoomLogic(storage, { ...LIMITS, hostMigration: true }, () => clock.now);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: object) => room.message(s, JSON.stringify({ v: 1, ch: "room", ...m }));
  const join = async (name: string, extra: Join = {}) => {
    const s = new FakeSocket();
    await send(s, {
      kind: "hello",
      caps: extra.caps ?? CAPS,
      name,
      build: BUILD,
      ...(extra.token ? { token: extra.token } : {}),
      ...(extra.seatTokens ? { seatTokens: extra.seatTokens } : {}),
    });
    return s;
  };
  const host = await join("Hosty", { token: TOKEN });
  await send(host, {
    kind: "lobby-set",
    settings: { multiSeat: true, askToSit: true, mods: [] },
    seats: ["s1", "s2", "s3", "s4"].map((id) => ({ id, label: `Hero ${id}` })),
  });
  const assign = (seat: string, to: FakeSocket) => send(host, { kind: "seat-assign", seat, participant: to.id });
  await assign("s1", host);
  const ann = await join("Ann");
  const bea = await join("Bea");
  const sam = await join("Sam");
  await assign("s2", ann);
  await assign("s3", bea);
  await assign("s4", bea);
  const everyone = [host, ann, bea, sam];
  const begin = () => send(host, { kind: "ready-check-start" });
  const answer = (s: FakeSocket, answer: "ready" | "not-yet", id = host.check?.id ?? 0) =>
    send(s, { kind: "ready-check-answer", id, answer });
  const row = () => storage.get<{ id: number; endsAt: number; ended?: string }>("ready");
  const lobbyRow = () => storage.get("lobby");
  return {
    storage,
    clock,
    send,
    join,
    host,
    ann,
    bea,
    sam,
    everyone,
    assign,
    begin,
    answer,
    row,
    lobbyRow,
    wake: (...sockets: FakeSocket[]) => {
      room = new GameRoomLogic(storage, { ...LIMITS, hostMigration: true }, () => clock.now);
      for (const s of sockets) room.restore(s);
    },
    get room() {
      return room;
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("the capability", () => {
  it("is advertised by a lobby room, and a hello that lists it marks the participant in the roster", async () => {
    expect(LOBBY_ROOM_CAPS).toContain("ready-check");
    const t = await lobby();
    expect(t.ann.last("welcome")!.caps).toContain("ready-check");
    const old = await t.join("Old", { caps: ["watch", "chat", "seats"] });
    const roster = t.host.last("roster")!.participants;
    expect(roster.find((p) => p.name === "Ann")!.readyCheck).toBe(true);
    expect(roster.find((p) => p.name === "Old")!.readyCheck).toBeUndefined();
    expect(old.attachment!.readyCheck).toBeUndefined();
    expect(t.ann.attachment!.readyCheck).toBe(true);
  });
});

describe("who may ask", () => {
  it("lets the host start; a guest and a spectator are refused and nothing is sent", async () => {
    const t = await lobby();
    await t.send(t.ann, { kind: "ready-check-start" });
    await t.send(t.sam, { kind: "ready-check-start" });
    expect(t.ann.refusals).toEqual(["not-allowed"]);
    expect(t.sam.refusals).toEqual(["not-allowed"]);
    expect(t.host.of("ready-check")).toHaveLength(0);
    await t.begin();
    expect(t.host.refusals).toEqual([]);
    for (const s of t.everyone)
      expect(s.check).toMatchObject({ id: 1, durationMs: READY_CHECK_MS, leftMs: READY_CHECK_MS });
    expect(t.host.check!.answers).toEqual({});
  });

  it("is refused in a room that is not a lobby room", async () => {
    const storage = new MemoryStorage();
    const room = new GameRoomLogic(storage, LIMITS, () => 1_000);
    await room.create(await sha256Hex(TOKEN), 1_000);
    const s = new FakeSocket();
    const say = (m: object) => room.message(s, JSON.stringify({ v: 1, ch: "room", ...m }));
    await say({ kind: "hello", caps: CAPS, token: TOKEN });
    await say({ kind: "ready-check-start" });
    expect(s.refusals).toEqual(["not-allowed"]);
    expect(s.of("ready-check")).toHaveLength(0);
  });

  it("is refused when nobody besides the host holds a seat", async () => {
    const t = await lobby();
    for (const [seat, who] of [
      ["s2", t.ann],
      ["s3", t.bea],
      ["s4", t.bea],
    ] as const) {
      await t.send(t.host, { kind: "seat-deny", seat, participant: who.id });
    }
    await t.begin();
    expect(t.host.refusals).toEqual(["out-of-order"]);
    expect(t.host.of("ready-check")).toHaveLength(0);
    expect(await t.row()).toBeUndefined();
  });

  it("is the Epic organizer only, not a table host", async () => {
    const storage = new MemoryStorage();
    const room = new GameRoomLogic(storage, LIMITS, () => 1_000);
    await room.create(await sha256Hex(TOKEN), 1_000, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
    const send = (s: RoomSocket, m: object) => room.message(s, JSON.stringify({ v: 1, ch: "room", ...m }));
    const join = async (name: string, extra: object = {}) => {
      const s = new FakeSocket();
      await send(s, { kind: "hello", caps: [...CAPS, "tables"], name, build: BUILD, ...extra });
      return s;
    };
    const org = await join("Org", { token: TOKEN });
    const al = await join("Al");
    const bo = await join("Bo");
    await send(org, {
      kind: "lobby-set",
      settings: { mode: "epic", playMode: "host", multiSeat: true, askToSit: true, mods: [] },
      tables: [
        { id: "t1", name: "One", pod: "pa" },
        { id: "t2", name: "Two", pod: "pb" },
      ],
      seats: [
        { id: "s1", label: "H1", table: "t1", player: "p1" },
        { id: "s2", label: "H2", table: "t2", player: "p1" },
      ],
    });
    await send(org, { kind: "seat-assign", seat: "s1", participant: al.id });
    await send(org, { kind: "seat-assign", seat: "s2", participant: bo.id });
    await send(org, {
      kind: "lobby-set",
      tables: [
        { id: "t1", name: "One", pod: "pa", host: al.id },
        { id: "t2", name: "Two", pod: "pb", host: bo.id },
      ],
    });
    expect(al.attachment!.role).toBe("host");
    await send(al, { kind: "ready-check-start" });
    expect(al.refusals).toEqual(["not-allowed"]);
    expect(org.of("ready-check")).toHaveLength(0);
    await send(org, { kind: "ready-check-start" });
    expect(org.refusals).toEqual([]);
    expect(org.last("ready-check")!.check).toMatchObject({ id: 1 });
    // A table host cannot cancel the organizer's check either.
    await send(al, { kind: "ready-check-cancel", id: 1 });
    expect(al.refusals).toEqual(["not-allowed", "not-allowed"]);
    expect(org.last("ready-check")!.check!.ended).toBeUndefined();
    // Nor does a table host starting their own table end the organizer's room-wide check.
    await send(al, { ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: "g1" });
    expect(al.of("started")).toHaveLength(1);
    expect(org.last("ready-check")!.check!.ended).toBeUndefined();
  });

  it("is limited to a burst, then one every refill; the limit is the room's, not a socket's", async () => {
    const t = await lobby();
    for (let i = 0; i < READY_CHECK_BURST; i++) await t.begin();
    expect(t.host.refusals).toEqual([]);
    await t.begin();
    expect(t.host.refusals).toEqual(["rate-limited"]);
    expect(t.host.check!.id).toBe(READY_CHECK_BURST);
    // The host reconnecting does not buy a fresh allowance.
    const again = await t.join("Hosty", { token: TOKEN });
    await t.send(again, { kind: "ready-check-start" });
    expect(again.refusals).toEqual(["rate-limited"]);
    t.clock.now += READY_CHECK_REFILL_MS;
    await t.send(again, { kind: "ready-check-start" });
    expect(again.refusals).toEqual(["rate-limited"]);
    expect(again.check!.id).toBe(READY_CHECK_BURST + 1);
  });

  it("replaces a running check with a new id and empty answers", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    expect(t.host.check!.answers).toEqual({ s2: "ready" });
    await t.begin();
    expect(t.host.check).toMatchObject({ id: 2, answers: {} });
    expect(t.ann.check).toMatchObject({ id: 2, answers: {} });
    // An answer to the replaced one is dropped without a word.
    await t.answer(t.ann, "ready", 1);
    expect(t.ann.refusals).toEqual([]);
    expect(t.host.check).toMatchObject({ id: 2, answers: {} });
  });
});

describe("answers", () => {
  it("are stored per seat, may change, and only a seat holder may give one", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "not-yet");
    expect(t.everyone[0]!.check!.answers).toEqual({ s2: "not-yet" });
    await t.answer(t.ann, "ready");
    expect(t.host.check!.answers).toEqual({ s2: "ready" });
    expect(t.bea.check!.answers).toEqual({ s2: "ready" });
    const sent = t.host.of("ready-check").length;
    await t.answer(t.sam, "ready");
    expect(t.sam.refusals).toEqual(["not-seated"]);
    expect(t.host.of("ready-check")).toHaveLength(sent);
  });

  it("from a person with several seats count for every seat they hold", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.bea, "not-yet");
    expect(t.host.check!.answers).toEqual({ s3: "not-yet", s4: "not-yet" });
  });

  it("ignore an id that is not the running check, and a check that ended", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready", 99);
    expect(t.host.check!.answers).toEqual({});
    expect(t.ann.refusals).toEqual([]);
    await t.send(t.host, { kind: "ready-check-cancel", id: 1 });
    const sent = t.host.of("ready-check").length;
    await t.answer(t.ann, "ready", 1);
    expect(t.host.of("ready-check")).toHaveLength(sent);
    expect(t.ann.refusals).toEqual([]);
  });

  it("are stored in the check's own row", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    const row = (await t.storage.get<{ answers: Record<string, { a: string }> }>("ready"))!;
    expect(row.answers.s2!.a).toBe("ready");
  });
});

describe("ending", () => {
  it("is early once everyone seated is ready, and the host counts as ready without answering", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    expect(t.host.check!.ended).toBeUndefined();
    await t.answer(t.bea, "ready");
    for (const s of t.everyone) expect(s.check).toMatchObject({ ended: "all-ready", leftMs: 0 });
    // Nothing else changes: the room has not started anything.
    expect(t.host.of("log")).toHaveLength(0);
  });

  it("does not count one Not yet as ready, and ends when that person changes their mind", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    await t.answer(t.bea, "not-yet");
    expect(t.host.check!.ended).toBeUndefined();
    await t.answer(t.bea, "ready");
    expect(t.host.check!.ended).toBe("all-ready");
  });

  it("does not ask spectators", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    await t.answer(t.bea, "ready");
    expect(t.sam.check!.ended).toBe("all-ready");
  });

  it("ends when a seat that was holding the check back is given up", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    await t.send(t.bea, { kind: "seat-release", seat: "s3" });
    expect(t.host.check!.ended).toBeUndefined();
    await t.send(t.bea, { kind: "seat-release", seat: "s4" });
    expect(t.host.check!.ended).toBe("all-ready");
  });

  it("is by the host cancelling the check it names, and no one else", async () => {
    const t = await lobby();
    await t.begin();
    await t.send(t.ann, { kind: "ready-check-cancel", id: 1 });
    expect(t.ann.refusals).toEqual(["not-allowed"]);
    await t.send(t.host, { kind: "ready-check-cancel", id: 7 });
    expect(t.host.check!.ended).toBeUndefined();
    await t.send(t.host, { kind: "ready-check-cancel", id: 1 });
    for (const s of t.everyone) expect(s.check).toMatchObject({ id: 1, ended: "cancelled", leftMs: 0 });
  });

  it("is by the host starting a game", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    await t.send(t.host, { ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: "g1" } as never);
    for (const s of t.everyone) expect(s.check!.ended).toBe("started");
  });

  it("does not ask a player who left their seat during a game (handover off), nor take their answer", async () => {
    const t = await lobby();
    await t.send(t.host, { kind: "lobby-set", settings: { handover: false } });
    await t.send(t.host, { ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: "g1" } as never);
    await t.send(t.ann, { kind: "seat-release", seat: "s2" });
    expect((t.host.last("lobby")!.seats as { id: string; left?: boolean }[]).find((s) => s.id === "s2")!.left).toBe(
      true,
    );
    await t.begin();
    await t.answer(t.ann, "not-yet");
    expect(t.ann.refusals).toContain("not-seated");
    await t.answer(t.bea, "ready");
    expect(t.host.check!.ended).toBe("all-ready");
  });

  it("asks a player who left mid-game again when they take the seat back, their old answer gone", async () => {
    const t = await lobby();
    await t.send(t.host, { kind: "lobby-set", settings: { handover: false } });
    await t.send(t.host, { ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: "g1" } as never);
    await t.begin();
    await t.answer(t.ann, "ready");
    await t.send(t.ann, { kind: "seat-release", seat: "s2" });
    await t.send(t.ann, { kind: "seat-request", seat: "s2" });
    expect(
      (t.host.last("lobby")!.seats as { id: string; left?: boolean }[]).find((s) => s.id === "s2")!.left,
    ).toBeUndefined();
    expect(t.host.check!.answers).toEqual({});
    await t.answer(t.bea, "ready");
    expect(t.host.check!.ended).toBeUndefined();
  });

  it("is not by a same-game repair: the host resending its game's start on a reconnect leaves a check running", async () => {
    const t = await lobby();
    await t.send(t.host, { ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: "g1" } as never);
    await t.send(t.host, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 0,
      commands: [{ n: 1 }],
      checksums: { "1": "s1" },
    } as never);
    await t.begin();
    await t.send(t.host, { ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: "g1" } as never);
    expect(t.host.refusals).toEqual([]);
    for (const s of t.everyone) expect(s.check!.ended).toBeUndefined();
  });

  it("is by the host role moving: the successor's claim ends it", async () => {
    const t = await lobby();
    await t.send(t.host, { kind: "host-order", slot: "t1", order: ["s2"] });
    await t.room.message(
      t.host,
      JSON.stringify({ v: 1, ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: "g1" }),
    );
    await t.room.message(
      t.host,
      JSON.stringify({
        v: 1,
        ch: "game",
        kind: "commands",
        table: "t1",
        from: 0,
        commands: [{ n: 0 }],
        checksums: { "0": "s0", "1": "s1" },
      }),
    );
    await t.begin();
    expect(t.host.check).toMatchObject({ id: 1 });
    expect(t.host.check!.ended).toBeUndefined();
    // A planned hand-over to Ann: until she claims, the host still asks.
    await t.send(t.host, { kind: "host-handoff", slot: "t1", to: "s2" });
    expect(t.bea.check!.ended).toBeUndefined();
    const row = (await t.storage.get<{ e: number }>("t1:header"))!;
    await t.send(t.ann, {
      kind: "host-claim",
      slot: "t1",
      gen: 0,
      stamp: { gid: "g1", epoch: row.e, count: 1, sum: "s0" },
      mods: [],
    });
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect(t.bea.check).toMatchObject({ id: 1, ended: "host-changed" });
  });

  it("is by the host role moving when the old host has already gone before the successor claims", async () => {
    const t = await lobby();
    await t.send(t.host, { kind: "host-order", slot: "t1", order: ["s2"] });
    await t.room.message(
      t.host,
      JSON.stringify({ v: 1, ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: "g1" }),
    );
    await t.room.message(
      t.host,
      JSON.stringify({
        v: 1,
        ch: "game",
        kind: "commands",
        table: "t1",
        from: 0,
        commands: [{ n: 0 }],
        checksums: { "0": "s0", "1": "s1" },
      }),
    );
    await t.begin();
    await t.send(t.host, { kind: "host-handoff", slot: "t1", to: "s2" });
    // The old host's socket is gone before Ann claims: no `makeHost` demotes it.
    await t.room.close(t.host);
    expect(t.bea.check!.ended).toBeUndefined();
    const row = (await t.storage.get<{ e: number }>("t1:header"))!;
    await t.send(t.ann, {
      kind: "host-claim",
      slot: "t1",
      gen: 0,
      stamp: { gid: "g1", epoch: row.e, count: 1, sum: "s0" },
      mods: [],
    });
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect(t.bea.check).toMatchObject({ id: 1, ended: "host-changed" });
  });

  it("is by time running out: the timer tells everyone, with no message to prompt it", async () => {
    vi.useFakeTimers();
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    vi.advanceTimersByTime(READY_CHECK_MS - 1);
    expect(t.host.check!.ended).toBeUndefined();
    t.clock.now += READY_CHECK_MS;
    vi.advanceTimersByTime(1);
    for (const s of t.everyone) expect(s.check).toMatchObject({ ended: "timeout", leftMs: 0 });
    expect((await t.row())!.ended).toBe("timeout");
  });

  it("is by time running out for a handler that arrives after the deadline (the timer may not have run)", async () => {
    const t = await lobby();
    await t.begin();
    t.clock.now += READY_CHECK_MS;
    await t.answer(t.ann, "ready");
    expect(t.host.check).toMatchObject({ ended: "timeout", answers: {} });
    // Counted as no answer, not as ready: a late press changes nothing.
    expect(t.ann.refusals).toEqual([]);
  });

  it("keeps ticking down for a room that slept, and a woken room past the deadline ends it", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    t.clock.now += 10_000;
    t.wake(...t.everyone);
    // Within the time: the answer and the deadline were stored.
    const late = await t.join("Late", { seatTokens: [] });
    expect(late.check).toMatchObject({ id: 1, leftMs: READY_CHECK_MS - 10_000, answers: { s2: "ready" } });
    t.clock.now += READY_CHECK_MS;
    t.wake(...t.everyone, late);
    await t.answer(t.bea, "ready");
    expect(t.host.check).toMatchObject({ id: 1, ended: "timeout" });
    expect((await t.row())!.ended).toBe("timeout");
  });

  it("keeps its id rising across checks and a wake", async () => {
    const t = await lobby();
    await t.begin();
    await t.send(t.host, { kind: "ready-check-cancel", id: 1 });
    t.wake(...t.everyone);
    t.clock.now += READY_CHECK_REFILL_MS;
    await t.begin();
    expect(t.host.check).toMatchObject({ id: 2, answers: {} });
    expect((await t.row())!.id).toBe(2);
  });

  it("is cleared with the room: closing it leaves no row behind", async () => {
    const t = await lobby();
    await t.begin();
    expect(await t.row()).toBeDefined();
    await t.send(t.host, { kind: "room-close" });
    expect(await t.row()).toBeUndefined();
  });
});

describe("who is back, who is new", () => {
  it("gives a joiner the running check with the time left now", async () => {
    const t = await lobby();
    await t.begin();
    t.clock.now += 12_000;
    const dee = await t.join("Dee");
    expect(dee.check).toMatchObject({ id: 1, leftMs: READY_CHECK_MS - 12_000 });
  });

  it("puts a reconnecting player back to Waiting, with the right time left, and asks them again", async () => {
    const t = await lobby();
    const token = t.ann.last("seat-token")!.token;
    await t.begin();
    await t.answer(t.ann, "ready");
    await t.room.close(t.ann);
    t.clock.now += 20_000;
    const back = await t.join("Ann", { seatTokens: [token] });
    expect(back.check).toMatchObject({ id: 1, leftMs: READY_CHECK_MS - 20_000, answers: {} });
    // Her old Ready no longer counts: Bea's Ready alone does not finish it, hers does.
    await t.answer(t.bea, "ready");
    expect(t.host.check!.ended).toBeUndefined();
    await t.answer(back, "ready");
    expect(t.host.check!.ended).toBe("all-ready");
  });

  it("drops the answer when the seat changes hands", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    await t.send(t.ann, { kind: "seat-release", seat: "s2" });
    const cy = await t.join("Cy");
    await t.assign("s2", cy);
    expect(t.host.check!.answers).toEqual({});
    expect(t.host.check!.ended).toBeUndefined();
    // The new holder is asked and must answer; Bea's Ready alone does not finish it.
    await t.answer(t.bea, "ready");
    expect(t.host.check!.ended).toBeUndefined();
    await t.answer(cy, "ready");
    expect(t.host.check!.ended).toBe("all-ready");
  });

  it("resets a seat to waiting when its holder changes deck", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.ann, "ready");
    await t.answer(t.bea, "ready");
    // Everyone ready would have ended it: ask again, then answer with a deck change in between.
    t.clock.now += READY_CHECK_REFILL_MS;
    await t.begin();
    await t.answer(t.ann, "ready");
    await t.send(t.ann, { kind: "seat-deck", seat: "s2", deck: deck("One") });
    expect(t.host.check!.answers).toEqual({});
    await t.answer(t.bea, "ready");
    expect(t.host.check!.ended).toBeUndefined();
    await t.answer(t.ann, "ready");
    expect(t.host.check!.ended).toBe("all-ready");
  });

  it("resets every seat of a person who changes the deck on one of them, so they no longer count as ready", async () => {
    const t = await lobby();
    await t.begin();
    await t.answer(t.bea, "ready");
    // Bea holds s3 and s4: a new deck on s4 sets her back to Waiting on both.
    await t.send(t.bea, { kind: "seat-deck", seat: "s4", deck: deck("Two") });
    expect(t.host.check!.answers).toEqual({});
    await t.answer(t.ann, "ready");
    expect(t.host.check!.ended).toBeUndefined();
    await t.answer(t.bea, "ready");
    expect(t.host.check!.ended).toBe("all-ready");
  });

  it("keeps a person on an older build out of the early finish: they cannot answer", async () => {
    const t = await lobby();
    const old = await t.join("Old", { caps: ["watch", "chat", "seats"] });
    await t.send(t.ann, { kind: "seat-release", seat: "s2" });
    await t.assign("s2", old);
    await t.begin();
    await t.answer(t.bea, "ready");
    expect(t.host.check!.ended).toBeUndefined();
    // Nothing they send changes that: the check just runs out.
    await t.answer(old, "ready");
    expect(t.host.check!.ended).toBeUndefined();
    t.clock.now += READY_CHECK_MS;
    await t.answer(t.bea, "ready");
    expect(t.host.check!.ended).toBe("timeout");
  });
});

describe("advice only", () => {
  it("writes nothing to the lobby row or its revision, and only to its own row", async () => {
    const t = await lobby();
    const before = structuredClone(await t.lobbyRow());
    const rev = t.host.last("lobby")!.rev;
    await t.begin();
    await t.answer(t.ann, "not-yet");
    await t.answer(t.ann, "ready");
    await t.send(t.host, { kind: "ready-check-cancel", id: 1 });
    expect(await t.lobbyRow()).toEqual(before);
    expect(t.host.last("lobby")!.rev).toBe(rev);
    expect(await t.row()).toMatchObject({ id: 1, ended: "cancelled" });
  });
});
