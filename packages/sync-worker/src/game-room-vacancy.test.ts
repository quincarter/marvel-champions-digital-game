/** Host succession, vacancy, grace, offers and collect mode (#884, docs/host-migration.md P7). */
import { describe, expect, it, vi } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomCodeHooks, type RoomSocket } from "./game-room.js";
import { ROOM_IDLE_MS, type Participant, type RoomBuild, type ServerMessage } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD: RoomBuild = { appVersion: "1.2.3", contentVersion: "c9" };
const GID = "g1";

class FakeSocket implements RoomSocket {
  readonly sent: ServerMessage[] = [];
  closed: { code: number | undefined; reason: string | undefined } | null = null;
  attachment: Participant | null = null;
  send(text: string) {
    this.sent.push(JSON.parse(text) as ServerMessage);
  }
  close(code?: number, reason?: string) {
    this.closed = { code, reason };
  }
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
  last<K extends string>(kind: K) {
    return this.of(kind).at(-1);
  }
  get id() {
    return this.attachment!.id;
  }
  get refusals() {
    return this.of("refused").map((m) => m.reason);
  }
}

/** Every `commands` frame carries a checksum at each count, as the client's harness does. */
const sums = (from: number, to: number): Record<string, string> =>
  Object.fromEntries(Array.from({ length: to - from }, (_, i) => [String(from + i + 1), `s${from + i + 1}`]));

const GRACE = 60_000;
const OFFER = 20_000;
const HOST_REATTACH = 30_000;
const LIMITS = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, roomPasswords: true };

/** A started lobby game: the host (s1), Ann (s2) and Bea (s3) seated, `count` commands held, Ann the co-host. */
async function table({
  hostMigration = true,
  count = 3,
  order = ["s2"],
  codeHooks,
}: { hostMigration?: boolean; count?: number; order?: string[]; codeHooks?: RoomCodeHooks } = {}) {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  const limits = { ...LIMITS, hostMigration };
  let room = new GameRoomLogic(storage, limits, () => clock.now, codeHooks);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: unknown) => room.message(s, JSON.stringify({ v: 1, ...(m as object) }));
  const join = async (name: string, extra: { token?: string; seatTokens?: string[]; roomTicket?: string } = {}) => {
    const s = new FakeSocket();
    await send(s, {
      ch: "room",
      kind: "hello",
      caps: ["watch", "chat", "seats", "succession", "room-password"],
      name,
      build: BUILD,
      ...(extra.token ? { token: extra.token } : {}),
      ...(extra.seatTokens ? { seatTokens: extra.seatTokens } : {}),
      ...(extra.roomTicket ? { roomTicket: extra.roomTicket } : {}),
    });
    return s;
  };
  const h = await join("Hosty", { token: TOKEN });
  await send(h, {
    ch: "room",
    kind: "lobby-set",
    settings: { askToSit: true, mods: [] },
    seats: ["s1", "s2", "s3"].map((id) => ({ id, label: `Hero ${id}` })),
  });
  await send(h, { ch: "room", kind: "seat-assign", seat: "s1", participant: h.id });
  const ann = await join("Ann");
  const bea = await join("Bea");
  await send(h, { ch: "room", kind: "seat-assign", seat: "s2", participant: ann.id });
  await send(h, { ch: "room", kind: "seat-assign", seat: "s3", participant: bea.id });
  await send(h, { ch: "room", kind: "host-order", slot: "t1", order });
  await send(h, { ch: "game", kind: "start", table: "t1", header: { h: 1 }, gid: GID });
  if (count > 0) {
    await send(h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 0,
      commands: Array.from({ length: count }, (_, i) => ({ n: i })),
      checksums: { "0": "s0", ...sums(0, count) },
    });
  }
  const header = () => storage.get<{ e: number }>("t1:header");
  const claim = async (s: FakeSocket, over: Record<string, unknown> = {}) =>
    send(s, {
      ch: "room",
      kind: "host-claim",
      slot: "t1",
      gen: 0,
      stamp: { gid: GID, epoch: (await header())!.e, count, sum: "s0" },
      mods: [],
      ...over,
    });
  const lobbyRow = () =>
    storage.get<{
      hosting?: Record<
        string,
        {
          gen: number;
          vacantAt?: number;
          offer?: { seat: string; until: number; collect?: boolean };
          tried?: { seat: string; why: string }[];
          reattachUntil?: number;
        }
      >;
    }>("lobby");
  const row = async () => (await lobbyRow())?.hosting?.t1;
  const dropHost = async () => room.close(h);
  const at = async (ms: number) => {
    clock.now += ms;
    return room.alarm(clock.now);
  };
  /** The room object is rebuilt over the same storage (a wake): memory gone, the given sockets still attached. */
  const wake = (...sockets: FakeSocket[]) => {
    room = new GameRoomLogic(storage, limits, () => clock.now, codeHooks);
    for (const s of sockets) room.restore(s);
  };
  return {
    storage,
    clock,
    send,
    join,
    h,
    ann,
    bea,
    claim,
    row,
    header,
    dropHost,
    at,
    wake,
    get room() {
      return room;
    },
    count,
  };
}

describe("host-state names the seat asked next", () => {
  it("carries the seat the offer is to, then none once the order and teammates are used up", async () => {
    const t = await table({ order: ["s3"] });
    await t.dropHost();
    expect(t.ann.last("host-state")).toMatchObject({ state: "vacant", nextSeat: "s3" });
    await t.at(GRACE);
    expect(t.bea.last("host-offer")).toMatchObject({ slot: "t1" });
    expect(t.ann.last("host-state")).toMatchObject({ state: "offered", nextSeat: "s3" });
    await t.at(OFFER);
    // s3 timed out; nobody is left to be asked, so no seat is named and the plain take-over line stands.
    expect(t.ann.last("host-state")).not.toHaveProperty("nextSeat");
  });
});

describe("vacancy and the grace", () => {
  it("marks the slot vacant when a live game's host leaves, arms the alarm for the end of the grace, and refuses a claim inside it", async () => {
    const t = await table();
    await t.dropHost();
    expect((await t.row())!.vacantAt).toBe(1_000);
    expect(t.bea.last("host-state")).toMatchObject({
      slot: "t1",
      state: "vacant",
      claimsIn: GRACE,
      successorsPending: true,
      nextSeat: "s2",
    });
    expect(await t.storage.getAlarm()).toBe(1_000 + GRACE);
    await t.claim(t.ann);
    expect(t.ann.refusals).toEqual(["host-present"]);
    expect(t.ann.of("host-token")).toEqual([]);
  });

  it("with hostMigration off nothing is marked, offered or armed differently", async () => {
    const t = await table({ hostMigration: false });
    const alarm = await t.storage.getAlarm();
    await t.dropHost();
    expect(await t.row()).toBeUndefined();
    expect(await t.storage.getAlarm()).toBe(alarm);
    expect(await t.at(GRACE)).toBe("rescheduled");
    expect(t.ann.of("host-offer")).toEqual([]);
  });

  it("the old host returning inside the grace resumes: the vacancy clears and no offer is ever made", async () => {
    const t = await table();
    await t.dropHost();
    await t.at(GRACE - 1);
    const back = await t.join("Hosty", { token: TOKEN });
    expect(back.last("welcome")!.you.role).toBe("host");
    // A stale vacantAt is left (a connected host overrides it, and clearing it would cost a write per flap).
    expect(back.last("host-state")).toMatchObject({ state: "present" });
    expect(back.last("host-state")).not.toHaveProperty("claimsIn");
    await t.at(10);
    expect(t.ann.of("host-offer")).toEqual([]);
    expect(await t.row()).not.toHaveProperty("offer");
  });

  it("the old host returning after an offer opened cancels it: the co-host's late claim is host-present", async () => {
    const t = await table();
    await t.dropHost();
    await t.at(GRACE);
    expect(t.ann.of("host-offer")).toHaveLength(1);
    await t.join("Hosty", { token: TOKEN });
    expect(await t.row()).not.toHaveProperty("offer");
    await t.claim(t.ann);
    expect(t.ann.refusals).toEqual(["host-present"]);
  });
});

describe("offers down the successor order", () => {
  it("offers the co-host at the end of the grace, and the co-host's claim commits", async () => {
    const t = await table();
    await t.dropHost();
    await t.at(GRACE);
    expect(t.ann.of("host-offer")).toEqual([expect.objectContaining({ slot: "t1", gen: 0, count: 3, gid: GID })]);
    expect(t.bea.of("host-offer")).toEqual([]);
    expect(t.bea.last("host-state")).toMatchObject({ state: "offered", offerUntil: 1_000 + GRACE + OFFER });
    await t.claim(t.ann);
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect(t.bea.last("host-changed")).toMatchObject({ gen: 1, hostSeat: "s2" });
    // Another seat cannot take it now: the slot is held by a host about to connect.
    await t.claim(t.bea, { gen: 1 });
    expect(t.bea.refusals).toEqual(["claimed"]);
  });

  it("an offer that runs out is recorded in tried and the next successor gets one; then the take-over is open", async () => {
    const t = await table({ order: ["s2", "s3"] });
    await t.dropHost();
    await t.at(GRACE);
    expect(t.bea.of("host-offer")).toEqual([]);
    await t.at(OFFER);
    expect((await t.row())!.tried).toEqual([{ seat: "s2", why: "timeout" }]);
    expect(t.bea.of("host-offer")).toHaveLength(1);
    await t.at(OFFER);
    expect((await t.row())!.tried!.map((x) => x.seat)).toEqual(["s2", "s3"]);
    expect(await t.row()).not.toHaveProperty("offer");
    expect(t.bea.last("host-state")).toMatchObject({ state: "vacant" });
    // Ann, who let her offer lapse, may still take over: the first claim wins.
    await t.claim(t.ann);
    expect(t.ann.of("host-token")).toHaveLength(1);
  });

  it("everyone declining leaves the slot vacant, and the alarm has nothing more to do", async () => {
    const t = await table({ order: ["s2", "s3"] });
    await t.dropHost();
    await t.at(GRACE);
    await t.send(t.ann, { ch: "room", kind: "host-decline", slot: "t1", gen: 0, why: "no-pack" });
    expect(t.bea.of("host-offer")).toHaveLength(1);
    await t.send(t.bea, { ch: "room", kind: "host-decline", slot: "t1", gen: 0, why: "wrong-build" });
    const row = await t.row();
    expect(row!.tried).toEqual([
      { seat: "s2", why: "no-pack" },
      { seat: "s3", why: "wrong-build" },
    ]);
    expect(row).not.toHaveProperty("offer");
    expect(t.ann.last("host-state")).toMatchObject({ state: "vacant", tried: row!.tried });
    expect(await t.at(OFFER)).toBe("rescheduled");
    expect(t.ann.of("host-offer")).toHaveLength(1);
    expect((await t.row())!.gen).toBe(0);
  });

  it("a co-host who is not connected is skipped at once: no offer, the take-over is open and the first claim wins", async () => {
    const t = await table();
    await t.room.close(t.ann);
    await t.dropHost();
    await t.at(GRACE);
    expect(await t.row()).not.toHaveProperty("offer");
    expect(t.bea.last("host-state")).toMatchObject({ state: "vacant" });
    await t.claim(t.bea);
    expect(t.bea.of("host-token")).toHaveLength(1);
  });

  it("without a co-host an ordinary seat may take over after the grace, not before", async () => {
    const t = await table({ order: [] });
    await t.dropHost();
    await t.claim(t.bea);
    expect(t.bea.refusals).toEqual(["host-present"]);
    await t.at(GRACE);
    await t.claim(t.bea);
    expect(t.bea.of("host-token")).toHaveLength(1);
  });

  it("a claim past an offer's deadline moves the order on before it is judged, even if the alarm lagged", async () => {
    const t = await table({ order: ["s2", "s3"] });
    await t.dropHost();
    await t.at(GRACE);
    t.clock.now += OFFER; // the alarm has not fired
    await t.claim(t.ann);
    expect(t.ann.refusals).toEqual(["not-eligible"]);
    expect(t.bea.of("host-offer")).toHaveLength(1);
    await t.claim(t.bea);
    expect(t.bea.of("host-token")).toHaveLength(1);
  });

  it("an offer lost with a dropped socket is sent again after the candidate's welcome", async () => {
    const t = await table();
    const seatToken = t.ann.of("seat-token").at(-1)!.token;
    await t.dropHost();
    await t.at(GRACE);
    expect(t.ann.of("host-offer")).toHaveLength(1);
    await t.room.close(t.ann);
    t.clock.now += 5_000;
    const back = await t.join("Ann", { seatTokens: [seatToken] });
    expect(back.of("host-offer")).toEqual([expect.objectContaining({ slot: "t1", gen: 0, count: 3 })]);
    await t.claim(back);
    expect(back.of("host-token")).toHaveLength(1);
    // Someone the offer is not addressed to hears none.
    const watcher = await t.join("Walt");
    expect(watcher.of("host-offer")).toEqual([]);
  });
});

describe("the hand-over's reattach window and a planned offer's end", () => {
  it("a new host that never says hello leaves the slot vacant again, its seat marked, with a new grace", async () => {
    const t = await table();
    await t.dropHost();
    await t.at(GRACE);
    await t.claim(t.ann);
    const reattach = (await t.row())!.reattachUntil!;
    expect(await t.storage.getAlarm()).toBeLessThanOrEqual(reattach);
    await t.at(30_000);
    const row = await t.row();
    expect(row).toMatchObject({ gen: 1, tried: [{ seat: "s2", why: "no-show" }] });
    expect(row!.vacantAt).toBe(t.clock.now);
    expect(row).not.toHaveProperty("reattachUntil");
    expect(t.bea.last("host-state")).toMatchObject({ state: "vacant" });
    await t.at(GRACE);
    await t.claim(t.bea, { gen: 1 });
    expect(t.bea.of("host-token")).toHaveLength(1);
  });

  it("the new host's hello clears the reattach window, so the alarm leaves it alone", async () => {
    const t = await table();
    await t.dropHost();
    await t.at(GRACE);
    await t.claim(t.ann);
    const token = t.ann.of("host-token")[0]!.token;
    const seatToken = t.ann.of("seat-token").at(-1)!.token;
    await t.join("Ann", { token, seatTokens: [seatToken] });
    expect(await t.row()).not.toHaveProperty("reattachUntil");
    await t.at(60_000);
    expect(await t.row()).toMatchObject({ gen: 1 });
    expect(await t.row()).not.toHaveProperty("vacantAt");
  });

  it("a locked room asks the revoked original host token for its password, and lets the new root token in without it", async () => {
    const t = await table();
    await t.room.adminSetPassword("pw");
    await t.dropHost();
    await t.at(GRACE);
    await t.claim(t.ann);
    const token = t.ann.of("host-token")[0]!.token;
    const seatToken = t.ann.of("seat-token").at(-1)!.token;
    // The hand-over's new root token is the host's: no password.
    const fresh = await t.join("Ann", { token, seatTokens: [seatToken] });
    expect(fresh.attachment).toMatchObject({ role: "host" });
    // The original token is revoked: whoever holds it is a stranger to the room and is asked.
    const revoked = await t.join("Hosty", { token: TOKEN });
    expect(revoked.attachment).toBeNull();
    expect(revoked.refusals).toEqual(["room-password"]);
    expect(
      (await t.join("Hosty", { token: TOKEN, roomTicket: (await t.room.door("pw", undefined)).body.ticket as string }))
        .attachment,
    ).toMatchObject({ role: "watcher" });
  });

  it("a planned offer that runs out ends: host-state is present again and the host is asked to resend", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    expect(t.bea.last("host-state")).toMatchObject({ state: "handing-over" });
    expect(await t.storage.getAlarm()).toBeLessThanOrEqual(1_000 + OFFER);
    const before = t.h.sent.length;
    await t.at(OFFER);
    expect(t.bea.last("host-state")).toMatchObject({ state: "present" });
    expect(await t.row()).not.toHaveProperty("offer");
    expect(t.h.sent.slice(before).map((m) => m.kind)).toContain("resend");
  });
});

describe("collect mode: a room that woke with an unverified tail", () => {
  it("gathers claims for the collect window, then the longest proven log wins", async () => {
    const t = await table({ count: 3 });
    await t.dropHost();
    t.wake(t.ann, t.bea);
    await t.at(GRACE);
    const offers = [t.ann, t.bea].map((s) => s.of("host-offer").at(-1));
    for (const o of offers) expect(o).toMatchObject({ collect: true, count: 3, room: { count: 3, checkpoint: 3 } });
    expect(t.bea.last("host-state")).toMatchObject({ state: "offered" });

    // Bea holds exactly the room's log; Ann holds a longer one and proves the room's checkpoint.
    await t.claim(t.bea, { stamp: { gid: GID, epoch: (await t.header())!.e, count: 3, sum: "s0" } });
    await t.claim(t.ann, {
      stamp: { gid: GID, epoch: (await t.header())!.e, count: 13, sum: "s10" },
      proof: { at: 3, sum: "s3" },
    });
    // Nothing commits inside the window.
    expect(t.ann.of("host-token")).toEqual([]);
    expect(t.bea.of("host-token")).toEqual([]);
    await t.at(3_000);
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect(t.bea.of("host-token")).toEqual([]);
    expect(t.bea.last("host-changed")).toMatchObject({ gen: 1, hostSeat: "s2" });
  });

  it("a winner holding more than the room recovered does not cut the followers' longer copies; a later takeover can still recover the longer log", async () => {
    const t = await table({ count: 3 });
    await t.dropHost();
    t.wake(t.ann, t.bea);
    await t.at(GRACE);
    const epoch = (await t.header())!.e;
    // Ann holds 13 commands to the room's 3 and wins; Bea holds the same 13 (she followed them live).
    await t.claim(t.ann, { stamp: { gid: GID, epoch, count: 13, sum: "s10" }, proof: { at: 3, sum: "s3" } });
    await t.claim(t.bea, { stamp: { gid: GID, epoch, count: 3, sum: "s0" } });
    await t.at(3_000);
    expect(t.ann.of("host-token")).toHaveLength(1);
    // The carrier names the claimed count, so a follower's tail beyond the room's 3 commands is not cut at the commit.
    expect(t.bea.last("rewind")).toMatchObject({ table: "t1", to: 13, floor: 3, epoch: epoch + 1 });
    expect(t.room.logLength("t1")).toBe(3);
    // Ann's import fails: she never connects as host. Once the reattach window runs out the slot is vacant again, and a
    // follower with the longer log can claim it against the new epoch.
    await t.at(HOST_REATTACH + 1);
    await t.at(GRACE);
    await t.at(3_000);
    const next = (await t.header())!.e;
    expect(next).toBe(epoch + 1);
    await t.claim(t.bea, {
      gen: 1,
      stamp: { gid: GID, epoch: next, count: 13, sum: "s10" },
      proof: { at: 3, sum: "s3" },
    });
    await t.at(3_000);
    expect(t.bea.of("host-token")).toHaveLength(1);
    expect(t.bea.last("host-changed")).toMatchObject({ hostSeat: "s3" });
  });

  it("a claimant who releases their seat during the window is dropped; the next valid claim wins", async () => {
    const t = await table({ count: 3 });
    await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { handover: false } });
    await t.dropHost();
    t.wake(t.ann, t.bea);
    await t.at(GRACE);
    const epoch = (await t.header())!.e;
    // Ann holds the longest proven log, Bea the room's own. Ann then leaves her seat but stays connected.
    await t.claim(t.ann, { stamp: { gid: GID, epoch, count: 13, sum: "s10" }, proof: { at: 3, sum: "s3" } });
    await t.claim(t.bea, { stamp: { gid: GID, epoch, count: 3, sum: "s0" } });
    await t.send(t.ann, { ch: "room", kind: "seat-release", seat: "s2" });
    await t.at(3_000);
    expect(t.ann.of("host-token")).toEqual([]);
    expect(t.bea.of("host-token")).toHaveLength(1);
    expect(t.bea.last("host-changed")).toMatchObject({ gen: 1, hostSeat: "s3" });
  });

  it("an unproven claim is dropped; equal logs fall to the successor order", async () => {
    const t = await table({ count: 3, order: ["s3", "s2"] });
    await t.dropHost();
    t.wake(t.ann, t.bea);
    await t.at(GRACE);
    const epoch = (await t.header())!.e;
    await t.claim(t.ann, { stamp: { gid: GID, epoch, count: 3, sum: "s0" } });
    await t.claim(t.bea, { stamp: { gid: GID, epoch, count: 3, sum: "s0" } });
    await t.at(3_000);
    expect(t.bea.of("host-token")).toHaveLength(1);
    expect(t.ann.of("host-token")).toEqual([]);
  });

  it("no claim in the window closes the offer, marks the offered seats and opens the take-over", async () => {
    const t = await table({ count: 3 });
    await t.dropHost();
    t.wake(t.ann, t.bea);
    await t.at(GRACE);
    await t.at(3_000);
    const row = await t.row();
    expect(row).not.toHaveProperty("offer");
    expect(row!.tried!.map((x) => x.why)).toEqual(["no-claim", "no-claim"]);
    expect(t.ann.last("host-state")).toMatchObject({ state: "vacant" });
    await t.claim(t.bea, { stamp: { gid: GID, epoch: (await t.header())!.e, count: 3, sum: "s0" } });
    expect(t.bea.of("host-token")).toHaveLength(1);
  });
});

/** Counts the puts that carry the lobby row. */
const countLobbyPuts = (storage: MemoryStorage): { readonly n: number } => {
  const counter = { n: 0 };
  const put = storage.put.bind(storage) as (...a: unknown[]) => Promise<void>;
  (storage as unknown as { put: unknown }).put = (...a: unknown[]) => {
    const [k] = a;
    if (k === "lobby" || (typeof k === "object" && k !== null && "lobby" in k)) counter.n += 1;
    return put(...a);
  };
  return counter;
};

describe("hosting wakes and flaps cost little (review of P7)", () => {
  const hooks = () => {
    const calls: number[] = [];
    const codeHooks: RoomCodeHooks = {
      refresh: async (_code, _id, at) => {
        calls.push(at);
      },
      release: async () => undefined,
    };
    return { calls, codeHooks };
  };

  it("an early hosting alarm does not refresh the room-code directory again", async () => {
    const { calls, codeHooks } = hooks();
    const t = await table({ order: ["s2", "s3"], codeHooks });
    await t.dropHost();
    await t.at(GRACE);
    expect(calls).toHaveLength(1);
    await t.at(OFFER);
    await t.at(OFFER);
    expect(await t.row()).not.toHaveProperty("offer");
    expect(calls).toHaveLength(1);
  });

  it("two seats that no-show in turn do not take the slot for ever: both stay marked and the take-over opens", async () => {
    const t = await table({ order: ["s2", "s3"] });
    await t.dropHost();
    await t.at(GRACE);
    await t.claim(t.ann);
    await t.at(HOST_REATTACH);
    expect((await t.row())!.tried).toEqual([{ seat: "s2", why: "no-show" }]);
    await t.at(GRACE);
    expect(t.bea.of("host-offer")).toHaveLength(1);
    await t.claim(t.bea, { gen: 1 });
    await t.at(HOST_REATTACH);
    expect((await t.row())!.tried).toEqual([
      { seat: "s2", why: "no-show" },
      { seat: "s3", why: "no-show" },
    ]);
    await t.at(GRACE);
    expect(t.ann.of("host-offer")).toHaveLength(1);
    expect(t.bea.of("host-offer")).toHaveLength(1);
    expect(await t.row()).not.toHaveProperty("offer");
    // The take-over is open to any seat that is there.
    await t.claim(t.ann, { gen: 2 });
    expect(t.ann.of("host-token")).toHaveLength(2);
  });

  it("one drop and return inside the grace costs at most one lobby write, and the leftover alarm writes nothing", async () => {
    const t = await table();
    const puts = countLobbyPuts(t.storage);
    await t.dropHost();
    await t.at(10_000);
    const back = await t.join("Hosty", { token: TOKEN });
    expect(back.last("welcome")!.you.role).toBe("host");
    expect(puts.n).toBeLessThanOrEqual(1);
    // The alarm set for the first drop's grace fires after the host is back.
    const rows = t.storage.rowsWritten;
    const lobbyPuts = puts.n;
    await t.at(GRACE);
    expect(t.storage.rowsWritten).toBe(rows);
    expect(puts.n).toBe(lobbyPuts);
    expect(await t.row()).not.toHaveProperty("offer");
  });

  it("a second drop overwrites the stale vacancy time and waits a new grace", async () => {
    const t = await table();
    await t.dropHost();
    await t.at(10_000);
    const back = await t.join("Hosty", { token: TOKEN });
    await t.at(1_000);
    await t.room.close(back);
    expect((await t.row())!.vacantAt).toBe(t.clock.now);
    await t.at(GRACE - 1);
    expect(t.ann.of("host-offer")).toEqual([]);
    await t.at(1);
    expect(t.ann.of("host-offer")).toHaveLength(1);
  });

  it("a stale vacancy over a room restart gets a fresh grace: the first guest back is offered nothing, the host resumes", async () => {
    const t = await table();
    const seatToken = t.ann.of("seat-token").at(-1)!.token;
    await t.dropHost();
    await t.at(5_000);
    await t.join("Hosty", { token: TOKEN });
    // An hour of play with no further lobby write, then the object resets: every socket drops, no close handler runs.
    t.clock.now += 3_600_000;
    t.wake();
    const stale = (await t.row())!.vacantAt!;
    expect(t.clock.now - stale).toBeGreaterThan(GRACE);
    const ann = await t.join("Ann", { seatTokens: [seatToken] });
    expect(ann.of("host-offer")).toEqual([]);
    expect(ann.last("host-state")).toMatchObject({ state: "vacant", claimsIn: GRACE });
    await t.at(GRACE - 1);
    expect(ann.of("host-offer")).toEqual([]);
    const back = await t.join("Hosty", { token: TOKEN });
    expect(back.last("welcome")!.you.role).toBe("host");
    expect(back.last("host-state")).toMatchObject({ state: "present" });
    await t.at(GRACE);
    expect(ann.of("host-offer")).toEqual([]);
    expect(await t.row()).not.toHaveProperty("offer");
  });

  it("a quiet room that hibernates and wakes again keeps its grace: the offer comes at the original deadline", async () => {
    const t = await table();
    await t.dropHost();
    // Each wake is a fresh object over the same storage with the sockets restored (the keepalive never wakes the room).
    t.wake(t.ann, t.bea);
    await t.at(30_000);
    expect((await t.row())!.vacantAt).toBe(1_000);
    t.wake(t.ann, t.bea);
    await t.at(30_000);
    expect((await t.row())!.vacantAt).toBe(1_000);
    expect(t.ann.of("host-offer").at(-1)).toMatchObject({ slot: "t1" });
  });

  it("a collect round whose save fails keeps the claims, and the retry ranks the same ones", async () => {
    const t = await table({ count: 3 });
    await t.dropHost();
    t.wake(t.ann, t.bea);
    await t.at(GRACE);
    const epoch = (await t.header())!.e;
    await t.claim(t.ann, { stamp: { gid: GID, epoch, count: 3, sum: "s0" } });
    const put = t.storage.put.bind(t.storage) as (...a: unknown[]) => Promise<void>;
    let failing = true;
    (t.storage as unknown as { put: unknown }).put = (...a: unknown[]) =>
      failing ? Promise.reject(new Error("storage down")) : put(...a);
    await t.at(3_000);
    expect(t.ann.of("host-token")).toEqual([]);
    expect(await t.row()).toHaveProperty("offer");
    failing = false;
    await t.at(1_000);
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect((await t.row())!.gen).toBe(1);
  });

  it("a co-host back after the grace is offered the slot on its hello, once, without anyone's claim", async () => {
    const t = await table();
    const seatToken = t.ann.of("seat-token").at(-1)!.token;
    await t.room.close(t.ann);
    await t.dropHost();
    await t.at(GRACE);
    expect(await t.row()).not.toHaveProperty("offer");
    const back = await t.join("Ann", { seatTokens: [seatToken] });
    expect(back.of("host-offer")).toEqual([expect.objectContaining({ slot: "t1", gen: 0 })]);
    expect(back.last("host-state")).toMatchObject({ state: "offered" });
  });

  it("the idle close still fires while a vacancy's offer is open", async () => {
    const t = await table();
    await t.dropHost();
    await t.at(GRACE);
    expect(await t.row()).toHaveProperty("offer");
    expect(await t.at(ROOM_IDLE_MS)).toBe("closed");
  });
});

describe("the hand-over commit fences the table before its first await (review of #1438)", () => {
  /** Makes WebCrypto's digest wait for `release()`, from the moment `arm()` is called. */
  function slowDigest() {
    const real = crypto.subtle.digest.bind(crypto.subtle);
    let armed = false;
    let release: () => void = () => undefined;
    let entered: () => void = () => undefined;
    const reached = new Promise<void>((resolve) => (entered = resolve));
    const spy = vi.spyOn(crypto.subtle, "digest").mockImplementation(async (...args: Parameters<typeof real>) => {
      if (!armed) return real(...args);
      armed = false;
      entered();
      await new Promise<void>((resolve) => (release = resolve));
      return real(...args);
    });
    return {
      arm: () => (armed = true),
      reached,
      release: () => release(),
      restore: () => spy.mockRestore(),
    };
  }
  const batch = (t: Awaited<ReturnType<typeof table>>, from: number) =>
    t.send(t.h, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from,
      commands: [{ n: from }],
      checksums: { [String(from + 1)]: `s${from + 1}` },
    });

  it("a hello with the original host token, judged valid before a hand-over commits, is asked for the password of a locked room in its own lobby turn", async () => {
    const t = await table();
    await t.room.adminSetPassword("pw");
    await t.dropHost();
    await t.at(GRACE);
    const slow = slowDigest();
    try {
      // The hand-over holds the lobby lock, paused before it changes the hosting row (the hash of the new token).
      slow.arm();
      const claiming = t.claim(t.ann);
      await slow.reached;
      // The hello is judged now: the row has no token of its own yet, so the original token still opens the slot. It then
      // waits for the lobby lock behind the hand-over.
      const hello = t.join("Hosty", { token: TOKEN });
      await new Promise((resolve) => setTimeout(resolve, 50));
      slow.release();
      await claiming;
      const revoked = await hello;
      // Judged again inside its turn, the token is revoked: no host, no replaced host, and the password is asked.
      expect(t.ann.of("host-token")).toHaveLength(1);
      expect(revoked.refusals).toEqual(["room-password"]);
      expect(revoked.attachment).toBeNull();
      expect(revoked.closed).toMatchObject({ code: 1008 });
      expect(t.ann.closed).toBeNull();
      // The new host's own hello (with its token) is the one that is welcomed as host afterwards.
      const token = t.ann.of("host-token")[0]!.token;
      const seatToken = t.ann.of("seat-token").at(-1)!.token;
      expect((await t.join("Ann", { token, seatTokens: [seatToken] })).attachment).toMatchObject({ role: "host" });
    } finally {
      slow.restore();
    }
  });

  it("an old-host batch that arrives while the hash is pending, past the offer's deadline, is refused: the token is for the log it was judged on", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    const slow = slowDigest();
    try {
      slow.arm();
      const claiming = t.claim(t.ann);
      await slow.reached;
      // The offer's deadline passes while the hash is pending.
      t.clock.now += OFFER + 1;
      await batch(t, 3);
      expect(t.h.refusals).toEqual(["handing-over"]);
      slow.release();
      await claiming;
      expect(t.ann.of("host-token")).toHaveLength(1);
      expect(t.bea.last("host-changed")).toMatchObject({ gen: 1, hostSeat: "s2" });
      // The commit's epoch carrier cuts to the judged log (3 commands), and the refused batch never entered it.
      expect(t.bea.last("rewind")).toMatchObject({ table: "t1", to: 3 });
    } finally {
      slow.restore();
    }
  });

  it("a former host's lobby and campaign messages that queued behind the commit are refused, and the new host's state is kept", async () => {
    const t = await table();
    const seats = ["s1", "s2", "s3"].map((id) => ({ id, label: `Hero ${id}` }));
    const campaign = { runId: "run-1", campaignId: "c", name: "Run", issue: "Issue 1", heroes: ["a", "b", "c"] };
    await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { askToSit: true, mods: [], campaign }, seats });
    expect(t.h.refusals).toEqual([]);
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    const slow = slowDigest();
    try {
      slow.arm();
      const claiming = t.claim(t.ann);
      await slow.reached;
      // Sent as the old host while the commit waits on its hash: each captured the host role before it queued.
      const queued = [
        t.send(t.h, { ch: "room", kind: "lobby-set", settings: { askToSit: false, mods: [], campaign }, seats }),
        t.send(t.h, { ch: "room", kind: "seat-assign", seat: "s3", participant: t.ann.id }),
        t.send(t.h, { ch: "room", kind: "campaign-copy", runId: "run-1", rev: 1, record: "old host" }),
        t.send(t.h, {
          ch: "room",
          kind: "campaign-between",
          runId: "run-1",
          rev: 1,
          step: "aftermath",
          prompts: [],
          proposals: [],
          locked: [],
          seats: [],
        }),
        t.send(t.h, { ch: "room", kind: "campaign-result", runId: "run-1", rev: 1, ref: 1, seat: "s2", to: t.bea.id }),
      ];
      slow.release();
      await claiming;
      await Promise.all(queued);
      expect(t.ann.of("host-token")).toHaveLength(1);
      expect(t.h.refusals).toEqual(["not-allowed", "not-allowed", "not-allowed", "not-allowed", "not-allowed"]);
      const stored = await t.storage.get<{ settings: { askToSit: boolean }; seats: { id: string; holder?: string }[] }>(
        "lobby",
      );
      expect(stored!.settings.askToSit).toBe(true);
      expect(stored!.seats.find((x) => x.id === "s3")!.holder).toBe(t.bea.id);
      expect(await t.storage.get("campaign")).toBeUndefined();
      expect(t.bea.of("campaign-copy")).toEqual([]);
      expect(t.bea.of("campaign-between")).toEqual([]);
      expect(t.bea.of("campaign-result")).toEqual([]);
      // The new host is the one that writes.
      const newHost = await t.join("Ann again", { token: t.ann.of("host-token")[0]!.token });
      await t.send(newHost, { ch: "room", kind: "campaign-copy", runId: "run-1", rev: 1, record: "new host" });
      expect(newHost.refusals).toEqual([]);
      expect(t.bea.last("campaign-copy")).toMatchObject({ record: "new host" });
    } finally {
      slow.restore();
    }
  });

  it("a request queued behind the commit is refused when its sender became the host meanwhile, and a demoted host's campaign-have is judged as a guest's", async () => {
    const t = await table();
    const seats = ["s1", "s2", "s3"].map((id) => ({ id, label: `Hero ${id}` }));
    const campaign = { runId: "run-1", campaignId: "c", name: "Run", issue: "Issue 1", heroes: ["a", "b", "c"] };
    await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { askToSit: true, mods: [], campaign }, seats });
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s3" });
    const slow = slowDigest();
    try {
      slow.arm();
      const claiming = t.claim(t.bea);
      await slow.reached;
      const stamp = { branch: "run-1", rev: 3, writeId: "w3", ancestry: [] };
      const queued = [
        t.send(t.ann, { ch: "room", kind: "campaign-answer", runId: "run-1", rev: 1, ref: 7, key: "k", picked: ["a"] }),
        t.send(t.h, { ch: "room", kind: "campaign-have", runId: "run-1", stamp }),
      ];
      // Ann is made the organizer while her request waits (the lobby turn is held by the commit).
      (t.room as unknown as { makeHost(id: string, table: undefined, organizer: boolean): void }).makeHost(
        t.ann.id,
        undefined,
        true,
      );
      slow.release();
      await claiming;
      await Promise.all(queued);
      expect(t.ann.of("refused")).toEqual([expect.objectContaining({ reason: "not-allowed", ref: 7 })]);
      // The demoted host still holds seat s1, so its stamp is accepted as a guest's, and its record keeps the new role
      // (the attachment is rewritten from the current record, not the one captured before the lock).
      expect(t.h.refusals).toEqual([]);
      expect(t.bea.last("campaign-have")).toMatchObject({ from: t.h.id });
      expect(t.h.attachment).toMatchObject({ role: "watcher", campaignHave: expect.anything() });
    } finally {
      slow.restore();
    }
  });

  it("room-close from a host demoted during the dispatch's awaits is refused and the room stays open", async () => {
    const t = await table();
    const internals = t.room as unknown as {
      loadLobby(): Promise<unknown>;
      makeHost(id: string, table: undefined, organizer: boolean): void;
    };
    const real = internals.loadLobby.bind(t.room);
    let open: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (open = resolve));
    const spy = vi.spyOn(internals, "loadLobby").mockImplementationOnce(async () => {
      await gate;
      return real();
    });
    try {
      const closing = t.send(t.h, { ch: "room", kind: "room-close" });
      internals.makeHost(t.h.id, undefined, false);
      open();
      await closing;
      expect(t.h.refusals).toEqual(["not-allowed"]);
      expect(t.bea.of("closed")).toEqual([]);
    } finally {
      spy.mockRestore();
    }
  });

  describe("the campaign copy a claim approved (review of #1438)", () => {
    const runId = "run-1";
    const bound = async () => {
      const t = await table();
      const seats = ["s1", "s2", "s3"].map((id) => ({ id, label: `Hero ${id}` }));
      const campaign = { runId, campaignId: "c", name: "Run", issue: "Issue 1", heroes: ["a", "b", "c"] };
      await t.send(t.h, { ch: "room", kind: "lobby-set", settings: { askToSit: true, mods: [], campaign }, seats });
      await t.send(t.h, { ch: "room", kind: "campaign-copy", runId, rev: 1, record: "{}" });
      await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
      return t;
    };
    const copy = (t: Awaited<ReturnType<typeof table>>, rev: number) =>
      t.send(t.h, { ch: "room", kind: "campaign-copy", runId, rev, record: "{}" });

    it("a claim approved at rev 1 is refused campaign-changed once the old host stored rev 2, and claims again at rev 2", async () => {
      const t = await bound();
      await copy(t, 2);
      await t.claim(t.ann, { campaign: { runId, rev: 1 } });
      expect(t.ann.refusals).toEqual(["campaign-changed"]);
      expect(t.ann.of("host-token")).toEqual([]);
      // The offer stands: the claimant claims the copy it now holds and gets the token.
      await t.claim(t.ann, { campaign: { runId, rev: 2 } });
      expect(t.ann.refusals).toEqual(["campaign-changed"]);
      expect(t.ann.of("host-token")).toHaveLength(1);
    });

    it("a matching rev gets the token", async () => {
      const t = await bound();
      await t.claim(t.ann, { campaign: { runId, rev: 1 } });
      expect(t.ann.refusals).toEqual([]);
      expect(t.ann.of("host-token")).toHaveLength(1);
    });

    it("a claim that carries no copy in a room that holds one is refused", async () => {
      const t = await bound();
      await t.claim(t.ann);
      expect(t.ann.refusals).toEqual(["campaign-changed"]);
      expect(t.ann.of("host-token")).toEqual([]);
    });

    it("a copy that changes during the hash is caught at the final judgement: refused, no token, the fence released", async () => {
      const t = await bound();
      const slow = slowDigest();
      try {
        slow.arm();
        const claiming = t.claim(t.ann, { campaign: { runId, rev: 1 } });
        await slow.reached;
        (t.room as unknown as { campaignCopy: unknown }).campaignCopy = { runId, rev: 2, record: "{}" };
        slow.release();
        await claiming;
        expect(t.ann.refusals).toEqual(["campaign-changed"]);
        expect(t.ann.of("host-token")).toEqual([]);
        expect((await t.row())!.gen).toBe(0);
        // The fence is down and the offer stands: the same claimant claims the copy the room holds now.
        await t.claim(t.ann, { campaign: { runId, rev: 2 } });
        expect(t.ann.of("host-token")).toHaveLength(1);
      } finally {
        slow.restore();
      }
    });

    it("the old host's rev 2 queued behind a claim that approved rev 1 lands after it and is refused: the host is demoted", async () => {
      const t = await bound();
      const slow = slowDigest();
      try {
        slow.arm();
        const claiming = t.claim(t.ann, { campaign: { runId, rev: 1 } });
        await slow.reached;
        const late = copy(t, 2);
        slow.release();
        await claiming;
        await late;
        expect(t.ann.of("host-token")).toHaveLength(1);
        expect(t.h.refusals).toEqual(["not-allowed"]);
      } finally {
        slow.restore();
      }
    });
  });

  it("a host that has just taken over can hand the table straight on, and the next seat claims it (#1445)", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    await t.claim(t.ann);
    const token = t.ann.of("host-token")[0]!.token;
    // The new host arrives on its token (which ends the reattach window) and, its run unable to promote, offers the table on.
    const host = await t.join("Ann again", { token });
    await t.send(host, { ch: "room", kind: "host-handoff", slot: "t1", to: "s3" });
    expect(host.refusals).toEqual([]);
    expect(t.bea.last("host-offer")).toMatchObject({ slot: "t1", gen: 1 });
    await t.claim(t.bea, { gen: 1 });
    expect(t.bea.refusals).toEqual([]);
    expect(t.bea.of("host-token")).toHaveLength(1);
  });

  it("a planned offer's seat that fails its final judgement ends the offer at once and thaws: the old host appends again", async () => {
    const t = await table();
    await t.send(t.h, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    const slow = slowDigest();
    try {
      slow.arm();
      const claiming = t.claim(t.ann);
      await slow.reached;
      // The claimant drops while the hash is pending.
      const leaving = t.room.close(t.ann); // queues behind the claim's lobby turn
      slow.release();
      await claiming;
      await leaving;
      expect(t.ann.of("host-token")).toEqual([]);
      const stored = (await t.row())!;
      expect(stored.gen).toBe(0);
      // No waiting out the deadline: the offer is gone and the host was asked to resend.
      expect(stored).not.toHaveProperty("offer");
      expect(t.h.of("resend").length).toBeGreaterThan(0);
      await batch(t, 3);
      expect(t.h.refusals).toEqual([]);
      expect(t.room.logLength("t1")).toBe(4);
    } finally {
      slow.restore();
    }
  });

  it("collect mode: the first ranked claim failing its final judgement leaves the next to win", async () => {
    const t = await table({ count: 3 });
    await t.dropHost();
    t.wake(t.ann, t.bea);
    await t.at(GRACE);
    const epoch = (await t.header())!.e;
    await t.claim(t.ann, { stamp: { gid: GID, epoch, count: 13, sum: "s10" }, proof: { at: 3, sum: "s3" } });
    await t.claim(t.bea, { stamp: { gid: GID, epoch, count: 3, sum: "s0" } });
    const slow = slowDigest();
    try {
      slow.arm();
      const ticking = t.at(3_000);
      await slow.reached;
      // Ann (ranked first) leaves while her hash is pending.
      const leaving = t.room.close(t.ann);
      slow.release();
      await ticking;
      await leaving;
      expect(t.ann.of("host-token")).toEqual([]);
      expect(t.bea.of("host-token")).toHaveLength(1);
      expect(t.bea.last("host-changed")).toMatchObject({ gen: 1, hostSeat: "s3" });
    } finally {
      slow.restore();
    }
  });
});

describe("the host's tail write fails as it leaves (review of #1438)", () => {
  /** Rejects the next put of a key containing each of `parts`, once; or every one while `down.on`. */
  function failOnce(t: Awaited<ReturnType<typeof table>>, ...parts: string[]) {
    const put = t.storage.put.bind(t.storage) as (...a: unknown[]) => Promise<void>;
    const left = [...parts];
    const down = { on: false };
    (t.storage as unknown as { put: unknown }).put = (...a: unknown[]) => {
      const key = typeof a[0] === "string" ? a[0] : Object.keys(a[0] as object).join(",");
      const at = left.findIndex((p) => key.includes(p));
      if (at >= 0) {
        if (!down.on) left.splice(at, 1);
        return Promise.reject(new Error("storage down"));
      }
      return put(...a);
    };
    return down;
  }
  const failAlways = (t: Awaited<ReturnType<typeof table>>, ...parts: string[]) => {
    const down = failOnce(t, ...parts);
    down.on = true;
    return down;
  };

  it("still marks the slot vacant: the co-host is offered the slot (not collect mode) and its claim commits", async () => {
    const t = await table({ count: 3 });
    failOnce(t, "tail");
    await t.dropHost();
    expect((await t.row())!.vacantAt).toBe(1_000);
    // The log is still in memory, so it is not unverified: an ordinary single-seat offer, not a collect round.
    await t.at(GRACE);
    const offer = t.ann.of("host-offer").at(-1)!;
    expect(offer).toMatchObject({ slot: "t1", count: 3 });
    expect(offer).not.toHaveProperty("collect");
    // The retry rewrote the tail meanwhile.
    expect(t.storage.map.has("t1:tail")).toBe(true);
    await t.claim(t.ann);
    expect(t.ann.of("host-token")).toHaveLength(1);
    expect(t.bea.last("host-changed")).toMatchObject({ gen: 1, hostSeat: "s2" });
  });

  it("when the vacancy's own write fails too, the alarm retries it with the time the host left", async () => {
    const t = await table({ count: 3 });
    failOnce(t, "tail", "lobby");
    await t.dropHost();
    expect((await t.row())!.vacantAt).toBeUndefined();
    expect(await t.storage.getAlarm()).toBeLessThanOrEqual(2_000);
    await t.at(1_000);
    expect((await t.row())!.vacantAt).toBe(1_000);
    await t.at(GRACE);
    expect(t.ann.of("host-offer").at(-1)).toMatchObject({ slot: "t1" });
  });

  it("a failing retry backs off (1 s, 2 s, 4 s ...), and stops once the old host is back", async () => {
    const t = await table({ count: 3 });
    const down = failAlways(t, "tail", "lobby");
    await t.dropHost();
    await t.at(1_000);
    expect(await t.storage.getAlarm()).toBe(t.clock.now + 2_000);
    await t.at(2_000);
    expect(await t.storage.getAlarm()).toBe(t.clock.now + 4_000);
    down.on = false;
    (t.storage as unknown as { put: unknown }).put = MemoryStoragePut(t);
    // The old host reconnects before the next retry: nothing is marked vacant afterwards.
    await t.join("Hosty", { token: TOKEN });
    await t.at(4_000);
    expect((await t.row())!.vacantAt).toBeUndefined();
    await t.at(60_000);
    expect((await t.row())!.vacantAt).toBeUndefined();
  });

  it("a room reset while the vacancy is still owed rebuilds it on the wake: the grace, then an offer", async () => {
    const t = await table({ count: 3 });
    failAlways(t, "tail", "lobby");
    await t.dropHost();
    expect((await t.row())!.vacantAt).toBeUndefined();
    // Evicted: memory is gone, storage is what the failed writes left. A new room over the same storage.
    (t.storage as unknown as { put: unknown }).put = MemoryStoragePut(t);
    t.wake(t.ann, t.bea);
    // The first load of the new lifetime finds the vacancy: stored once, and the alarm is armed for its grace.
    await t.join("Cara");
    expect((await t.row())!.vacantAt).toBe(t.clock.now);
    expect(await t.storage.getAlarm()).toBeLessThanOrEqual(t.clock.now + GRACE);
    await t.at(GRACE);
    expect(t.ann.of("host-offer").at(-1)).toMatchObject({ slot: "t1" });
  });

  it("two guests loading the lobby at once: the lost vacancy is adopted and stored by one put", async () => {
    const t = await table({ count: 3 });
    failAlways(t, "tail", "lobby");
    await t.dropHost();
    const real = MemoryStoragePut(t);
    t.wake(t.ann, t.bea);
    const lobbyPuts: unknown[] = [];
    (t.storage as unknown as { put: unknown }).put = (...a: unknown[]) => {
      if (a[0] === "lobby") lobbyPuts.push(a[1]);
      return (real as (...x: unknown[]) => Promise<void>)(...a);
    };
    await Promise.all([t.join("Cara"), t.join("Dee")]);
    expect(lobbyPuts).toHaveLength(1);
    expect((await t.row())!.vacantAt).toBe(t.clock.now);
  });

  it("a cold reset's restarted grace is stored, so the next wake reads it", async () => {
    const t = await table();
    await t.dropHost();
    t.clock.now += 20_000;
    t.wake(); // no sockets: a cold reset restarts the grace from now
    await t.join("Cara");
    expect((await t.row())!.vacantAt).toBe(21_000);
  });

  it("collect mode: a holder of two candidate seats is offered once", async () => {
    const t = await table({ count: 3 });
    await t.send(t.h, { ch: "room", kind: "seat-assign", seat: "s3", participant: t.ann.id });
    await t.dropHost();
    t.wake(t.ann, t.bea);
    await t.at(GRACE);
    expect(t.ann.of("host-offer")).toHaveLength(1);
  });
});

/** The storage's own `put`, for a test that broke it. */
function MemoryStoragePut(t: { storage: MemoryStorage }) {
  return MemoryStorage.prototype.put.bind(t.storage);
}
