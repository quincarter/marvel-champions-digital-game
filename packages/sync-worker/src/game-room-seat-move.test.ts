/** Moving a seat to another device (#886, docs/seat-moves.md): the claim code, the seat key, and the races. */
import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import { withHostSeatMoved, withSeatAtHost } from "./game-room-hosting.js";
import {
  SEAT_CODE_PATTERN,
  SEAT_CODE_TTL_MS,
  parseClientMessage,
  type Participant,
  type RoomBuild,
  type RoomDevice,
  type ServerMessage,
} from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD: RoomBuild = { appVersion: "1.2.3", contentVersion: "c9" };
/** Ann's key for this room: the same on each of her devices. */
const ANN = "a".repeat(43);
const BEA = "b".repeat(43);
const PHONE: RoomDevice = { platform: "android", form: "phone" };

class FakeSocket implements RoomSocket {
  readonly sent: ServerMessage[] = [];
  closed = false;
  attachment: Participant | null = null;
  send(text: string) {
    this.sent.push(JSON.parse(text) as ServerMessage);
  }
  close() {
    this.closed = true;
  }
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
}

interface Join {
  token?: string;
  build?: RoomBuild;
  seatTokens?: string[];
  seatKey?: string;
  seatCode?: string;
  device?: RoomDevice;
}

async function table({
  maxParticipants = 25,
  settings = {},
  seats = [{ id: "s1" }, { id: "s2" }, { id: "s3" }],
  start = true,
}: {
  maxParticipants?: number;
  settings?: Record<string, unknown>;
  seats?: Record<string, unknown>[];
  start?: boolean;
} = {}) {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  const limits = { maxParticipants, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, hostMigration: true };
  const room = new GameRoomLogic(storage, limits, () => clock.now);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const at = { room };
  const send = (s: RoomSocket, m: object) => at.room.message(s, JSON.stringify({ v: 1, ch: "room", ...m }));
  const join = async (name: string, extra: Join = {}) => {
    const s = new FakeSocket();
    await send(s, { kind: "hello", caps: ["watch", "chat", "seats"], name, build: BUILD, ...extra });
    return s;
  };
  const host = await join("Hosty", { token: TOKEN });
  await send(host, { kind: "lobby-set", settings: { askToSit: true, ...settings }, seats });
  const assign = (seat: string, to: FakeSocket) => send(host, { kind: "seat-assign", seat, participant: to.id });
  await assign("s1", host);
  const ann = await join("Ann", { seatKey: ANN, device: PHONE });
  await assign("s2", ann);
  const game = { ch: "game", table: "t1" };
  if (start) {
    await send(host, { ...game, kind: "start", header: { h: 1 }, gid: "g1" });
    await send(host, { ...game, kind: "commands", from: 0, commands: [{ n: 0 }], checksums: { "0": "a", "1": "b" } });
  }
  const code = async (s: FakeSocket) => {
    await send(s, { kind: "seat-code-request" });
    return s.last("seat-code")!.code;
  };
  let claims = 0;
  const claim = (s: FakeSocket, by: object) =>
    send(s, { kind: "seat-claim", rid: 7, token: String(++claims).padStart(43, "t"), ...by });
  const holder = (seat: string) => host.last("lobby")!.seats.find((x) => x.id === seat)!.holder;
  const propose = (s: FakeSocket) => send(s, { ...game, kind: "propose", command: { n: 1 }, base: 1, pid: 1 });
  const refusal = (s: FakeSocket) => s.last("refused");
  return { storage, clock, at, limits, send, join, host, assign, ann, code, claim, holder, propose, refusal };
}

describe("by claim code", () => {
  it("moves the seat mid-game: the new device plays, the old one only watches, and its token is spent", async () => {
    const t = await table();
    const oldToken = t.ann.last("seat-token")!.token;
    const rev = t.host.last("lobby")!.rev;
    const pc = await t.join("Ann");
    const code = await t.code(t.ann);
    expect(code).toMatch(SEAT_CODE_PATTERN);
    // Typed the way people type: lower case, grouped.
    await t.claim(pc, { code: `${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase() });

    expect(t.holder("s2")).toBe(pc.id);
    expect(pc.last("seat-token")).toMatchObject({ seat: "s2" });
    expect(pc.last("seat-token")!.token).not.toBe(oldToken);
    expect(t.ann.last("seat-moved")).toMatchObject({ seats: ["s2"] });
    // A reconnect to everyone else: what a start judged still stands.
    expect(t.host.last("lobby")!.rev).toBe(rev);

    await t.propose(pc);
    expect(t.host.last("proposal")).toMatchObject({ from: pc.id, seats: ["s2"], pid: 1 });
    const proposals = t.host.of("proposal").length;
    await t.propose(t.ann);
    expect(t.refusal(t.ann)).toMatchObject({ reason: "not-seated" });
    expect(t.host.of("proposal")).toHaveLength(proposals);

    // The old token opens nothing after a reconnect; the new one does.
    const back = await t.join("Ann", { seatTokens: [oldToken] });
    expect(t.holder("s2")).toBe(pc.id);
    const again = await t.join("Ann", { seatTokens: [pc.last("seat-token")!.token] });
    expect(t.holder("s2")).toBe(again.id);
    expect(back.of("seat-token")).toHaveLength(0);
  });

  it("is good once, and a newer code replaces it", async () => {
    const t = await table();
    const [pc, other] = [await t.join("Ann"), await t.join("Eve")];
    const first = await t.code(t.ann);
    const second = await t.code(t.ann);
    await t.claim(other, { code: first });
    expect(t.refusal(other)).toMatchObject({ reason: "bad-code", rid: 7 });
    await t.claim(pc, { code: second });
    expect(t.holder("s2")).toBe(pc.id);
    await t.claim(other, { code: second });
    expect(t.refusal(other)).toMatchObject({ reason: "bad-code" });
    expect(t.holder("s2")).toBe(pc.id);
  });

  it("runs out after five minutes", async () => {
    const t = await table();
    const pc = await t.join("Ann");
    const code = await t.code(t.ann);
    expect(t.ann.last("seat-code")!.ttlMs).toBe(SEAT_CODE_TTL_MS);
    t.clock.now += SEAT_CODE_TTL_MS;
    await t.claim(pc, { code });
    expect(t.refusal(pc)).toMatchObject({ reason: "bad-code" });
    expect(t.holder("s2")).toBe(t.ann.id);
  });

  it("dies with the seat: a released and re-given seat is not opened by the old holder's code", async () => {
    const t = await table({ start: false });
    const [bea, pc] = [await t.join("Bea"), await t.join("Ann")];
    const code = await t.code(t.ann);
    await t.send(t.ann, { kind: "seat-release", seat: "s2" });
    await t.assign("s2", bea);
    await t.claim(pc, { code });
    expect(t.refusal(pc)).toMatchObject({ reason: "bad-code" });
    expect(t.holder("s2")).toBe(bea.id);
  });

  it("moves a seat whose device has gone, from a room that slept since", async () => {
    const t = await table();
    const pc = await t.join("Ann");
    const code = await t.code(t.ann);
    await t.at.room.close(t.ann);
    t.at.room = new GameRoomLogic(t.storage, t.limits, () => t.clock.now);
    for (const s of [t.host, pc]) t.at.room.restore(s);
    await t.claim(pc, { code });
    expect(t.holder("s2")).toBe(pc.id);
  });

  it("limits guesses per device and for the room, and codes per holder", async () => {
    const t = await table();
    const eve = await t.join("Eve");
    for (let i = 0; i < 5; i++) await t.claim(eve, { code: "222222" });
    expect(eve.of("refused").map((m) => m.reason)).toEqual(Array(5).fill("bad-code"));
    const code = await t.code(t.ann);
    await t.claim(eve, { code });
    expect(t.refusal(eve)).toMatchObject({ reason: "rate-limited" });
    expect(t.holder("s2")).toBe(t.ann.id);
    // Reconnecting gives a fresh allowance of one's own, not of the room's.
    for (let n = 0; n < 12; n++) {
      const again = await t.join("Eve");
      for (let i = 0; i < 5; i++) await t.claim(again, { code: "222222" });
    }
    const last = await t.join("Eve");
    await t.claim(last, { code });
    expect(t.refusal(last)).toMatchObject({ reason: "rate-limited" });

    await t.code(t.ann);
    await t.code(t.ann);
    await t.send(t.ann, { kind: "seat-code-request", rid: 3 });
    expect(t.refusal(t.ann)).toMatchObject({ reason: "rate-limited", rid: 3 });
  });

  it("is only for a seat holder, and only they are told it", async () => {
    const t = await table();
    const pc = await t.join("Ann");
    await t.send(pc, { kind: "seat-code-request" });
    expect(t.refusal(pc)).toMatchObject({ reason: "not-seated" });
    await t.code(t.ann);
    expect(t.host.of("seat-code")).toHaveLength(0);
    expect(pc.of("seat-code")).toHaveLength(0);
  });
});

describe("by seat key", () => {
  it("tells the player's other device, which takes the seat; then the first can take it back", async () => {
    const t = await table();
    const pc = await t.join("Ann", { seatKey: ANN });
    expect(pc.last("seat-elsewhere")).toMatchObject({ seats: [{ seat: "s2" }], device: PHONE });
    expect(t.holder("s2")).toBe(t.ann.id);
    await t.claim(pc, { seats: pc.last("seat-elsewhere")!.seats });
    expect(t.holder("s2")).toBe(pc.id);
    expect(pc.last("seat-elsewhere")!.seats).toEqual([]);
    expect(t.ann.last("seat-elsewhere")).toMatchObject({ seats: [{ seat: "s2" }] });

    await t.claim(t.ann, { seats: t.ann.last("seat-elsewhere")!.seats });
    expect(t.holder("s2")).toBe(t.ann.id);
    await t.propose(t.ann);
    expect(t.host.last("proposal")).toMatchObject({ from: t.ann.id });
    expect(pc.last("seat-moved")).toMatchObject({ seats: ["s2"], device: PHONE });
  });

  it("lets one of two racing devices win and tells the other", async () => {
    const t = await table();
    const [pc, tablet] = [await t.join("Ann", { seatKey: ANN }), await t.join("Ann", { seatKey: ANN })];
    const { seats } = pc.last("seat-elsewhere")!;
    await Promise.all([t.claim(pc, { seats }), t.claim(tablet, { seats })]);
    expect(t.holder("s2")).toBe(pc.id);
    expect(t.refusal(tablet)).toMatchObject({ reason: "claimed", rid: 7 });
    expect(tablet.of("seat-token")).toHaveLength(0);
    // It is told where the seat is now, so it can still ask for it.
    await t.claim(tablet, { seats: tablet.last("seat-elsewhere")!.seats });
    expect(t.holder("s2")).toBe(tablet.id);
  });

  it("shows and gives nothing to another player, a watcher without a key, or a made-up list", async () => {
    const t = await table();
    const [bea, plain] = [await t.join("Bea", { seatKey: BEA }), await t.join("Cal")];
    expect(bea.last("seat-elsewhere")!.seats).toEqual([]);
    expect(plain.of("seat-elsewhere")).toHaveLength(0);
    for (const s of [bea, plain]) {
      await t.claim(s, { seats: [{ seat: "s2", gen: 1 }] });
      expect(t.refusal(s)).toMatchObject({ reason: "claimed" });
    }
    expect(t.holder("s2")).toBe(t.ann.id);
  });

  it("never shows a key, its hash, a generation or a code to anyone", async () => {
    const t = await table();
    const pc = await t.join("Ann", { seatKey: ANN });
    await t.code(t.ann);
    const ident = await sha256Hex(ANN);
    for (const s of [t.host, t.ann, pc]) {
      const text = JSON.stringify(s.sent);
      expect(text).not.toContain(ANN);
      expect(text).not.toContain(ident);
      expect(text).not.toMatch(/seatIdent|moveCode/);
    }
    for (const seat of t.host.last("lobby")!.seats) expect(Object.keys(seat)).not.toContain("gen");
    // What the room keeps is the hash, never the key.
    expect(JSON.stringify([...t.storage.map])).not.toContain(ANN);
    expect(JSON.stringify([...t.storage.map])).toContain(ident);
  });

  it("learns the key of a holder who signed in since, on their next reconnect", async () => {
    const t = await table();
    const bea = await t.join("Bea");
    await t.assign("s3", bea);
    const token = bea.last("seat-token")!.token;
    await t.at.room.close(bea);
    const back = await t.join("Bea", { seatTokens: [token], seatKey: BEA });
    expect(back.of("seat-elsewhere")).toHaveLength(0);
    const phone = await t.join("Bea", { seatKey: BEA });
    expect(phone.last("seat-elsewhere")).toMatchObject({ seats: [{ seat: "s3" }] });
  });

  it("stays reachable from the first device after a code moved the seat to one that is not signed in", async () => {
    const t = await table();
    const pc = await t.join("Ann");
    await t.claim(pc, { code: await t.code(t.ann) });
    await t.claim(t.ann, { seats: t.ann.last("seat-elsewhere")!.seats });
    expect(t.holder("s2")).toBe(t.ann.id);
  });

  it("lets the player's other device into a full room, and nobody else", async () => {
    const t = await table({ maxParticipants: 3 });
    await t.join("Cal");
    expect((await t.join("Dee")).last("refused")).toMatchObject({ reason: "full" });
    expect((await t.join("Bea", { seatKey: BEA })).last("refused")).toMatchObject({ reason: "full" });
    const pc = await t.join("Ann", { seatKey: ANN });
    await t.claim(pc, { seats: pc.last("seat-elsewhere")!.seats });
    expect(t.holder("s2")).toBe(pc.id);
  });
});

describe("a claim whose answer is lost", () => {
  const token = "k".repeat(43);
  it.each(["code", "key"])("leaves the seat with the claimant, who has its token already (by %s)", async (by) => {
    const t = await table({ settings: { multiSeat: true } });
    await t.assign("s3", t.ann);
    const pc = await t.join("Ann", by === "key" ? { seatKey: ANN } : {});
    const proof = by === "key" ? { seats: pc.last("seat-elsewhere")!.seats } : { code: await t.code(t.ann) };
    // The socket dies under the answer: the room has stored the move, and nothing it sends arrives.
    pc.send = () => {
      throw new Error("closed");
    };
    await t.claim(pc, { ...proof, token });
    await t.at.room.close(pc);
    const back = await t.join("Ann", { seatTokens: [token] });
    expect(t.holder("s2")).toBe(back.id);
    expect(t.holder("s3")).toBe(back.id);
    await t.propose(back);
    expect(t.host.last("proposal")).toMatchObject({ from: back.id });
  });
});

describe("a full room", () => {
  it("lets in the device with the claim code, and one that lost the answer", async () => {
    const t = await table({ maxParticipants: 3 });
    await t.join("Cal");
    const code = await t.code(t.ann);
    for (const seatCode of ["222222", "nonsense", undefined])
      expect((await t.join("Eve", seatCode ? { seatCode } : {})).last("refused")).toMatchObject({ reason: "full" });
    const pc = await t.join("Ann", { seatCode: `${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase() });
    expect(pc.of("refused")).toHaveLength(0);
    const token = "k".repeat(43);
    await t.claim(pc, { code, token });
    expect(t.holder("s2")).toBe(pc.id);
    await t.at.room.close(pc);
    await t.join("Dee");
    const back = await t.join("Ann", { seatTokens: [token] });
    expect(t.holder("s2")).toBe(back.id);
    // Spent: it opens the room to nobody else.
    expect((await t.join("Eve", { seatCode: code })).last("refused")).toMatchObject({ reason: "full" });
  });

  it("counts a code tried at the door as a guess", async () => {
    const t = await table({ maxParticipants: 3 });
    await t.join("Cal");
    const code = await t.code(t.ann);
    for (let i = 0; i < 60; i++) await t.join("Eve", { seatCode: "222222" });
    expect((await t.join("Ann", { seatCode: code })).last("refused")).toMatchObject({ reason: "full" });
  });
});

describe("one player on two devices that may not be one", () => {
  it("never joins the seats of opposing teams on a third device", async () => {
    const t = await table({
      settings: { mode: "competitive", multiSeat: true },
      seats: [{ id: "s1" }, { id: "s2" }, { id: "s3" }, { id: "s4" }],
      start: false,
    });
    const tablet = await t.join("Ann", { seatKey: ANN });
    await t.assign("s3", tablet);
    await t.send(t.host, { kind: "team-set", seat: "s2", team: "registration" });
    await t.send(t.host, { kind: "team-set", seat: "s3", team: "resistance" });
    const pc = await t.join("Ann", { seatKey: ANN });
    expect(pc.last("seat-elsewhere")!.seats).toEqual([]);
    const gens = [
      { seat: "s2", gen: 1 },
      { seat: "s3", gen: 1 },
    ];
    await t.claim(pc, { seats: gens });
    expect(t.refusal(pc)).toMatchObject({ reason: "other-team", rid: 7 });
    expect([t.holder("s2"), t.holder("s3")]).toEqual([t.ann.id, tablet.id]);
    // Their tokens still open them.
    const back = await t.join("Ann", { seatTokens: [tablet.last("seat-token")!.token] });
    expect(t.holder("s3")).toBe(back.id);
  });

  it("never joins the seats of two Epic tables on a third device", async () => {
    const t = await table({ start: false });
    await t.send(t.host, { kind: "seat-release", seat: "s1" });
    await t.send(t.ann, { kind: "seat-release", seat: "s2" });
    await t.send(t.host, {
      kind: "lobby-set",
      settings: { mode: "epic", playMode: "host", multiSeat: true, askToSit: true, mods: [] },
      tables: [
        { id: "t1", name: "One", pod: "pa" },
        { id: "t2", name: "Two", pod: "pb" },
      ],
      seats: [
        { id: "a1", label: "H1", table: "t1", player: "p1" },
        { id: "b1", label: "H2", table: "t2", player: "p1" },
      ],
    });
    expect(t.refusal(t.host)?.reason).toBeUndefined();
    const tablet = await t.join("Ann", { seatKey: ANN });
    await t.assign("a1", t.ann);
    await t.assign("b1", tablet);
    const pc = await t.join("Ann", { seatKey: ANN });
    expect(pc.last("seat-elsewhere")!.seats).toEqual([]);
    await t.claim(pc, {
      seats: [
        { seat: "a1", gen: 1 },
        { seat: "b1", gen: 1 },
      ],
    });
    expect(t.refusal(pc)).toMatchObject({ reason: "other-table" });
    expect([t.holder("a1"), t.holder("b1")]).toEqual([t.ann.id, tablet.id]);
  });
});

describe("what stays, and what is refused", () => {
  it("keeps the deck, the shown hand and a host's take-over", async () => {
    const t = await table({ start: false });
    const deck = { name: "D", hero: "h", heroName: "H", aspects: [], cards: [{ cardId: "c", quantity: 1 }], mods: [] };
    await t.send(t.ann, { kind: "seat-deck", seat: "s2", deck });
    await t.send(t.ann, { kind: "seat-show-hand", seat: "s2", on: true });
    const pc = await t.join("Ann");
    const code = await t.code(t.ann);
    await t.at.room.close(t.ann);
    await t.send(t.host, { kind: "take-over", seat: "s2" });
    await t.claim(pc, { code });
    expect(t.host.last("lobby")!.seats.find((s) => s.id === "s2")).toMatchObject({
      holder: pc.id,
      deck: { hero: "h" },
      showsHand: true,
      takenOver: true,
    });
  });

  it("moves every seat the device holds, or none", async () => {
    const t = await table({ settings: { multiSeat: true } });
    await t.assign("s3", t.ann);
    const pc = await t.join("Ann", { seatKey: ANN });
    const { seats } = pc.last("seat-elsewhere")!;
    expect(seats.map((s) => s.seat)).toEqual(["s2", "s3"]);
    await t.claim(pc, { seats: [seats[0]] });
    expect(t.refusal(pc)).toMatchObject({ reason: "claimed" });
    await t.claim(pc, { seats });
    expect([t.holder("s2"), t.holder("s3")]).toEqual([pc.id, pc.id]);
    expect(pc.of("seat-token").map((m) => m.seat)).toEqual(["s2", "s3"]);
  });

  it("refuses another build and a device already seated, and the seat stays put", async () => {
    const t = await table();
    const old = await t.join("Ann", { build: { appVersion: "0.9", contentVersion: "c1" } });
    const bea = await t.join("Bea");
    await t.assign("s3", bea);
    const code = await t.code(t.ann);
    await t.claim(old, { code });
    expect(t.refusal(old)).toMatchObject({ reason: "build-mismatch", rid: 7 });
    await t.claim(bea, { code });
    expect(t.refusal(bea)).toMatchObject({ reason: "multi-seat" });
    expect(t.holder("s2")).toBe(t.ann.id);
    // A refusal does not spend the code.
    const pc = await t.join("Ann");
    await t.claim(pc, { code });
    expect(t.holder("s2")).toBe(pc.id);
  });

  it("changes nothing when the save fails, and the same code works on the next try", async () => {
    const t = await table();
    const pc = await t.join("Ann");
    const code = await t.code(t.ann);
    const put = t.storage.put.bind(t.storage) as (...a: unknown[]) => Promise<void>;
    (t.storage as { put: unknown }).put = () => Promise.reject(new Error("down"));
    await t.claim(pc, { code });
    expect(t.refusal(pc)).toMatchObject({ reason: "not-saved", rid: 7 });
    expect(pc.of("seat-token")).toHaveLength(0);
    expect(t.ann.of("seat-moved")).toHaveLength(0);
    (t.storage as { put: unknown }).put = put;
    await t.propose(t.ann);
    expect(t.host.last("proposal")).toMatchObject({ from: t.ann.id });
    await t.claim(pc, { code });
    expect(t.holder("s2")).toBe(pc.id);
  });

  it("waits while the seat is being offered the table", async () => {
    const t = await table();
    const pc = await t.join("Ann", { seatKey: ANN });
    await t.send(t.host, { kind: "host-handoff", slot: "t1", to: "s2" });
    expect(t.ann.last("host-offer")).toBeDefined();
    await t.claim(pc, { seats: pc.last("seat-elsewhere")!.seats });
    expect(t.refusal(pc)).toMatchObject({ reason: "handing-over" });
    expect(t.holder("s2")).toBe(t.ann.id);
  });

  it("moves the host's own hero and leaves the hosting where it is", async () => {
    const t = await table();
    const pc = await t.join("Hosty");
    await t.claim(pc, { code: await t.code(t.host) });
    expect(t.holder("s1")).toBe(pc.id);
    expect(t.host.last("roster")!.participants.find((p) => p.id === t.host.id)).toMatchObject({ role: "host" });
    await t.propose(pc);
    expect(t.host.last("proposal")).toMatchObject({ from: pc.id, seats: ["s1"] });
  });

  it("costs one row for a code and one for a claim", async () => {
    const t = await table();
    const pc = await t.join("Ann");
    const before = t.storage.rowsWritten;
    const code = await t.code(t.ann);
    expect(t.storage.rowsWritten - before).toBe(1);
    await t.claim(pc, { code });
    expect(t.storage.rowsWritten - before).toBe(2);
  });
});

describe("found in review", () => {
  /** Every later put waits for `release`, or fails. */
  const holdPuts = (t: Awaited<ReturnType<typeof table>>) => {
    const put = t.storage.put.bind(t.storage) as (...a: unknown[]) => Promise<void>;
    let open!: (ok: boolean) => void;
    const gate = new Promise<boolean>((resolve) => (open = resolve));
    (t.storage as { put: unknown }).put = async (...a: unknown[]) => {
      if (!(await gate)) throw new Error("down");
      return put(...a);
    };
    return (ok: boolean) => {
      (t.storage as { put: unknown }).put = put;
      open(ok);
    };
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

  it("limits how often seats move, so two devices cannot pass one back and forth forever", async () => {
    const t = await table();
    const pc = await t.join("Ann", { seatKey: ANN });
    const before = t.storage.rowsWritten;
    for (let i = 0; i < 30; i++) {
      const to = i % 2 === 0 ? pc : t.ann;
      await t.claim(to, { seats: to.last("seat-elsewhere")!.seats });
      t.clock.now += 1_000;
    }
    expect(t.storage.rowsWritten - before).toBeLessThanOrEqual(12);
  });

  it("never tells a reconnecting holder that its own seat is on another device", async () => {
    const t = await table();
    const token = t.ann.last("seat-token")!.token;
    const bea = await t.join("Bea");
    const release = holdPuts(t);
    const assigning = t.assign("s3", bea);
    await settle();
    const back = new FakeSocket();
    const joining = t.send(back, {
      kind: "hello",
      caps: ["watch", "seats"],
      name: "Ann",
      build: BUILD,
      seatKey: ANN,
      seatTokens: [token],
    });
    await settle();
    release(true);
    await Promise.all([assigning, joining]);
    expect(t.holder("s2")).toBe(back.id);
    expect(back.of("seat-elsewhere").filter((m) => m.seats.length > 0)).toEqual([]);
  });

  it("takes the right code while others flood the room with wrong ones", async () => {
    const t = await table();
    for (let n = 0; n < 13; n++) {
      const eve = await t.join("Eve");
      // Nothing to guess yet, then nothing shaped like a code: none of it spends the room's share.
      for (let i = 0; i < 5; i++) await t.claim(eve, { code: n % 2 === 0 ? "222222" : "x" });
    }
    const code = await t.code(t.ann);
    const pc = await t.join("Ann");
    await t.claim(pc, { code });
    expect(t.holder("s2")).toBe(pc.id);
  });

  it("tells the room when the host's seat stops being the host's", async () => {
    const t = await table();
    await t.send(t.host, { kind: "host-order", slot: "t1", order: ["s2"] });
    expect(t.ann.last("host-state")).toMatchObject({ hostSeat: "s1" });
    const pc = await t.join("Hosty");
    await t.claim(pc, { code: await t.code(t.host) });
    expect(t.ann.last("host-state")!.hostSeat).toBeUndefined();
  });

  it("announces nothing of a claim that could not be saved", async () => {
    const t = await table();
    const watcher = await t.join("Eve");
    const pc = await t.join("Ann", { seatKey: ANN });
    const { seats } = pc.last("seat-elsewhere")!;
    const release = holdPuts(t);
    const claiming = t.claim(pc, { seats });
    await settle();
    const leaving = t.at.room.close(watcher);
    await settle();
    release(false);
    await Promise.all([claiming, leaving]);
    expect(t.refusal(pc)).toMatchObject({ reason: "not-saved" });
    expect(t.ann.of("seat-elsewhere").filter((m) => m.seats.length > 0)).toEqual([]);
    expect(pc.last("seat-elsewhere")!.seats).toEqual(seats);
  });

  it("offers a Competitive host's teammate the table first, after the host's hero moved", async () => {
    const t = await table({
      start: false,
      settings: { mode: "competitive" },
      seats: [{ id: "s1" }, { id: "s2" }, { id: "s3" }, { id: "s4" }],
    });
    for (const [seat, team] of [
      ["s1", "registration"],
      ["s2", "resistance"],
      ["s3", "registration"],
      ["s4", "resistance"],
    ])
      await t.send(t.host, { kind: "team-set", seat, team });
    expect(t.host.last("lobby")!.seats.map((s) => s.team)).toEqual([
      "registration",
      "resistance",
      "registration",
      "resistance",
    ]);
    const pc = await t.join("Hosty");
    await t.claim(pc, { code: await t.code(t.host) });
    expect(t.holder("s1")).toBe(pc.id);
    expect(t.ann.last("host-state")).toMatchObject({ slot: "t1", order: ["s1", "s3"] });
  });

  it("offers neither seat of two people on one identity where a device may hold one", async () => {
    const t = await table();
    const other = await t.join("Amy", { seatKey: ANN });
    await t.assign("s3", other);
    const third = await t.join("Ann", { seatKey: ANN });
    expect(third.last("seat-elsewhere")!.seats).toEqual([]);
  });
});

describe("the host's seat in the hosting row", () => {
  const facts = [
    { id: "a", table: "t1", connected: true, team: "registration" as const },
    { id: "b", table: "t1", connected: true, team: "resistance" as const },
    { id: "c", table: "t1", connected: true, team: "registration" as const },
  ];
  it("is an ordinary seat once it moved", () => {
    const hosting = { t1: { gen: 2, hostSeat: "a", order: ["b"] } };
    expect(withHostSeatMoved(hosting, "t1", "b", facts)).toBe(hosting);
    const plain = facts.map(({ team: _team, ...f }) => f);
    expect(withHostSeatMoved(hosting, "t1", "a", plain)).toEqual({ t1: { gen: 2, order: ["b"] } });
  });
  it("keeps a Competitive host's own team first", () => {
    expect(withHostSeatMoved({ t1: { gen: 0, hostSeat: "a" } }, "t1", "a", facts)).toEqual({
      t1: { gen: 0, order: ["a", "c"] },
    });
  });
});

describe("a host's seat that comes back to it", () => {
  it("is not its own successor", () => {
    const hosting = { t1: { gen: 1, order: ["a", "c"] } };
    expect(withSeatAtHost(hosting, "t1", "a")).toEqual({ t1: { gen: 1, order: ["c"] } });
    expect(withSeatAtHost({ t1: { gen: 1, order: ["a"] } }, "t1", "a")).toEqual({ t1: { gen: 1 } });
    expect(withSeatAtHost(hosting, "t1", "b")).toBe(hosting);
  });
});

describe("the messages", () => {
  const parse = (m: object) => parseClientMessage(JSON.stringify({ v: 1, ch: "room", token: "t".repeat(43), ...m }));
  it("takes a claim by exactly one proof", () => {
    expect(parse({ kind: "seat-claim", code: "ABC234" })).not.toBeNull();
    expect(parse({ kind: "seat-claim", seats: [{ seat: "s1", gen: 0 }] })).not.toBeNull();
    expect(parse({ kind: "seat-claim" })).toBeNull();
    expect(parse({ kind: "seat-claim", code: "ABC234", seats: [{ seat: "s1", gen: 0 }] })).toBeNull();
    expect(parse({ kind: "seat-claim", seats: [] })).toBeNull();
    expect(parse({ kind: "seat-claim", seats: [{ seat: "s1", gen: -1 }] })).toBeNull();
    const twice = [
      { seat: "s1", gen: 0 },
      { seat: "s1", gen: 1 },
    ];
    expect(parse({ kind: "seat-claim", seats: twice })).toBeNull();
    expect(parse({ kind: "seat-claim", code: "x".repeat(33) })).toBeNull();
  });
  it("takes a claim only with the secret its seats will open by", () => {
    expect(parse({ kind: "seat-claim", code: "ABC234", token: undefined })).toBeNull();
    expect(parse({ kind: "seat-claim", code: "ABC234", token: "short" })).toBeNull();
  });
  it("takes a hello with a well-formed seat key only", () => {
    expect(parse({ kind: "hello", caps: [], seatKey: ANN })).not.toBeNull();
    expect(parse({ kind: "hello", caps: [], seatKey: "short" })).toBeNull();
  });
});
