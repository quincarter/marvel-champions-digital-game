/** Host succession per Epic table: each table is a slot of its own (#884, docs/host-migration.md P13). */
import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import { HOST_REATTACH_MS, type Participant, type RoomBuild, type ServerMessage } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD: RoomBuild = { appVersion: "1.2.3", contentVersion: "c9" };
const GRACE = 60_000;
const OFFER = 20_000;
const LIMITS = {
  maxParticipants: 25,
  maxMessageBytes: 64 * 1024,
  maxLogBytes: 8 * 1024 * 1024,
  hostMigration: true,
  roomPasswords: true,
};

class FakeSocket implements RoomSocket {
  readonly sent: ServerMessage[] = [];
  attachment: Participant | null = null;
  closed: number | undefined;
  send(text: string) {
    this.sent.push(JSON.parse(text) as ServerMessage);
  }
  close(code?: number) {
    this.closed = code;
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
  /** Game frames of a kind for one table. */
  games(kind: string, table: string) {
    return this.sent.filter((m) => m.ch === "game" && m.kind === kind && (m as { table?: string }).table === table);
  }
}

type Row = { gen: number; vacantAt?: number; offer?: { seat: string; until: number }; reattachUntil?: number };

/**
 * An Epic room with two started tables. t1: seats s1 (host Al) and s2 (co-host Amy). t2: seats s3 (host Bo), s4 (co-host
 * Bea) and s5 (Bit, no order). The organizer hosts no table. Both tables hold 3 commands.
 */
async function epic({ orderT2 = ["s4"], orgHostsT1 = false }: { orderT2?: string[]; orgHostsT1?: boolean } = {}) {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  const room = new GameRoomLogic(storage, LIMITS, () => clock.now);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: unknown) => room.message(s, JSON.stringify({ v: 1, ...(m as object) }));
  const join = async (name: string, opts: Record<string, unknown> = {}) => {
    const s = new FakeSocket();
    await send(s, {
      ch: "room",
      kind: "hello",
      caps: ["watch", "chat", "seats", "play", "tables", "succession", "room-password"],
      name,
      build: BUILD,
      ...opts,
    });
    return s;
  };
  const org = await join("Org", { token: TOKEN });
  const al = await join("Al");
  const amy = await join("Amy");
  const bo = await join("Bo");
  const bea = await join("Bea");
  const bit = await join("Bit");
  await send(org, {
    ch: "room",
    kind: "lobby-set",
    settings: { mode: "epic", playMode: "host", multiSeat: true, askToSit: true, mods: [] },
    tables: [
      { id: "t1", name: "One", pod: "pa" },
      { id: "t2", name: "Two", pod: "pb" },
    ],
    seats: [
      { id: "s1", label: "H1", table: "t1", player: "p1" },
      { id: "s2", label: "H2", table: "t1", player: "p2" },
      { id: "s3", label: "H3", table: "t2", player: "p1" },
      { id: "s4", label: "H4", table: "t2", player: "p2" },
      { id: "s5", label: "H5", table: "t2", player: "p3" },
    ],
  });
  const seatOf: [string, FakeSocket][] = [
    ["s1", al],
    ["s2", amy],
    ["s3", bo],
    ["s4", bea],
    ["s5", bit],
  ];
  for (const [seat, s] of seatOf) await send(org, { ch: "room", kind: "seat-assign", seat, participant: s.id });
  const tables = (host: Record<string, string>) => [
    { id: "t1", name: "One", pod: "pa", host: host.t1 },
    { id: "t2", name: "Two", pod: "pb", host: host.t2 },
  ];
  await send(org, { ch: "room", kind: "lobby-set", tables: tables({ t1: orgHostsT1 ? org.id : al.id, t2: bo.id }) });
  const tokens = { t1: al.last("table-host-token")?.token ?? "", t2: bo.last("table-host-token")!.token };
  if (!orgHostsT1) await send(al, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
  await send(bo, { ch: "room", kind: "host-order", slot: "t2", order: orderT2 });
  const COUNT = 3;
  for (const [id, host, gid] of [
    ["t1", orgHostsT1 ? org : al, "g1"],
    ["t2", bo, "g2"],
  ] as const) {
    await send(host, { ch: "game", kind: "start", table: id, header: { h: id }, gid });
    await send(host, {
      ch: "game",
      kind: "commands",
      table: id,
      from: 0,
      commands: Array.from({ length: COUNT }, (_, i) => ({ n: i })),
      checksums: { "0": "s0" },
    });
  }
  const gids: Record<string, string> = { t1: "g1", t2: "g2" };
  const header = (t: string) => storage.get<{ e: number }>(`${t}:header`);
  const claim = async (s: FakeSocket, slot: string, over: Record<string, unknown> = {}) =>
    send(s, {
      ch: "room",
      kind: "host-claim",
      slot,
      gen: 0,
      stamp: { gid: gids[slot], epoch: (await header(slot))!.e, count: COUNT, sum: "s0" },
      mods: [],
      ...over,
    });
  const lobbyRow = () =>
    storage.get<{ hosting?: Record<string, Row>; tables?: { id: string; host?: string; hostTokenHash?: string }[] }>(
      "lobby",
    );
  const row = async (slot: string) => (await lobbyRow())?.hosting?.[slot];
  const at = async (ms: number) => {
    clock.now += ms;
    return room.alarm(clock.now);
  };
  return {
    storage,
    clock,
    room,
    send,
    join,
    org,
    al,
    amy,
    bo,
    bea,
    bit,
    tokens,
    header,
    claim,
    lobbyRow,
    row,
    at,
    drop: (s: FakeSocket) => room.close(s),
  };
}

describe("a table's host drops and its co-host takes over while the other table plays on", () => {
  it("table 2's co-host is offered at the end of the grace and commits; table 1 is never touched", async () => {
    const t = await epic();
    const e2 = (await t.header("t2"))!.e;
    const t1Hash = (await t.lobbyRow())!.tables!.find((x) => x.id === "t1")!.hostTokenHash;
    const oldHash = (await t.lobbyRow())!.tables!.find((x) => x.id === "t2")!.hostTokenHash;
    const t1Header = await t.header("t1");
    await t.drop(t.bo);
    expect((await t.row("t2"))!.vacantAt).toBe(1_000);
    expect(await t.row("t1")).not.toHaveProperty("vacantAt");
    expect(t.amy.last("host-state")).toMatchObject({ slot: "t2", state: "vacant" });
    // Inside the grace nobody may take table 2 over.
    await t.claim(t.bea, "t2");
    expect(t.bea.refusals).toEqual(["host-present"]);

    await t.at(GRACE);
    expect(t.bea.of("host-offer")).toEqual([expect.objectContaining({ slot: "t2", gid: "g2", count: 3 })]);
    expect(t.amy.of("host-offer")).toEqual([]);
    expect(t.bit.of("host-offer")).toEqual([]);

    // Table 1's host keeps playing through all of it.
    await t.send(t.al, {
      ch: "game",
      kind: "commands",
      table: "t1",
      from: 3,
      commands: [{ n: 3 }],
      checksums: {},
    });
    expect(t.room.logLength("t1")).toBe(4);

    await t.claim(t.bea, "t2");
    expect(t.bea.refusals).toEqual(["host-present"]); // the only refusal is the one inside the grace
    const token = t.bea.last("host-token")!;
    expect(token).toMatchObject({ slot: "t2", gen: 1 });
    expect(t.bea.last("table-host-token")).toMatchObject({ table: "t2", token: token.token });
    for (const s of [t.al, t.amy, t.bit, t.org]) expect(s.of("table-host-token")).toHaveLength(s === t.al ? 1 : 0);
    expect(t.org.last("host-changed")).toMatchObject({ slot: "t2", gen: 1, hostSeat: "s4" });
    // The claimant is promoted in place (as an assigned table host is) and the old host is a plain participant again.
    expect(t.bea.attachment).toMatchObject({ role: "host", table: "t2" });
    expect(t.org.last("roster")!.participants.find((p) => p.id === t.bea.id)).toMatchObject({
      role: "host",
      table: "t2",
    });
    expect(t.org.last("lobby")!.tables!.find((x) => x.id === "t2")!.host).toBe(t.bea.id);

    // Only table 2's row, header and token changed.
    expect((await t.header("t2"))!.e).toBe(e2 + 1);
    expect(await t.header("t1")).toEqual(t1Header);
    const after = (await t.lobbyRow())!;
    expect(after.tables!.find((x) => x.id === "t1")!.hostTokenHash).toBe(t1Hash);
    expect(after.tables!.find((x) => x.id === "t2")!.hostTokenHash).not.toBe(oldHash);
    expect(after.hosting!.t1).not.toHaveProperty("reattachUntil");
    expect(after.hosting!.t1!.gen).toBe(0);
    expect(t.room.logLength("t2")).toBe(3);

    // The epoch frame names table 2 only, and table 1's host is still the same participant.
    expect(t.org.games("rewind", "t2")).toHaveLength(1);
    expect(t.org.games("rewind", "t1")).toHaveLength(0);
    expect(t.al.attachment).toMatchObject({ role: "host", table: "t1" });

    // The new host's session says hello with the table token, and is table 2's host.
    const host = await t.join("Bea", { tableTokens: [token.token] });
    expect(host.attachment).toMatchObject({ role: "host", table: "t2" });
    expect(host.last("host-state")).toMatchObject({ slot: "t2", state: "present", gen: 1 });
    expect((await t.row("t2"))!).not.toHaveProperty("reattachUntil");
    await t.send(host, { ch: "game", kind: "commands", table: "t2", from: 3, commands: [{ n: 3 }], checksums: {} });
    expect(t.room.logLength("t2")).toBe(4);
    // A table host cannot write the other table.
    await t.send(host, { ch: "game", kind: "commands", table: "t1", from: 4, commands: [{ n: 9 }], checksums: {} });
    expect(t.room.logLength("t1")).toBe(4);

    // The old host's token no longer opens the table.
    const old = await t.join("Bo", { tableTokens: [t.tokens.t2] });
    expect(old.attachment).toMatchObject({ role: "watcher" });
  });

  it("a locked room lets a table's host in with its table token, and asks the old token's bearer for the password", async () => {
    const t = await epic();
    expect(await t.room.adminSetPassword("pw")).toBe(true);
    // The Epic table host's token opens its table without the password (nothing else it holds does).
    await t.drop(t.bo);
    const back = await t.join("Bo", { tableTokens: [t.tokens.t2] });
    expect(back.attachment).toMatchObject({ role: "host", table: "t2" });
    // After a hand-over the revoked token holds no place: it is asked, and a stranger without it is turned away.
    await t.drop(back);
    await t.at(GRACE);
    await t.claim(t.bea, "t2");
    const old = await t.join("Bo", { tableTokens: [t.tokens.t2] });
    expect(old.attachment).toBeNull();
    expect(old.refusals).toEqual(["room-password"]);
    expect(
      (
        await t.join("Bo", {
          tableTokens: [t.tokens.t2],
          roomTicket: (await t.room.door("pw", undefined)).body.ticket as string,
        })
      ).attachment,
    ).toMatchObject({
      role: "watcher",
    });
  });

  it("the old table host returning inside the grace resumes; no offer is made", async () => {
    const t = await epic();
    await t.drop(t.bo);
    await t.at(GRACE - 1);
    const back = await t.join("Bo", { tableTokens: [t.tokens.t2] });
    expect(back.attachment).toMatchObject({ role: "host", table: "t2" });
    await t.at(10);
    expect(t.bea.of("host-offer")).toEqual([]);
    expect(await t.row("t2")).not.toHaveProperty("offer");
  });

  it("a co-host that is not connected is skipped; a seat at the table may then take over", async () => {
    const t = await epic();
    await t.drop(t.bea);
    await t.drop(t.bo);
    await t.at(GRACE);
    expect(await t.row("t2")).not.toHaveProperty("offer");
    expect(t.bit.last("host-state")).toMatchObject({ slot: "t2", state: "vacant" });
    await t.claim(t.bit, "t2");
    expect(t.bit.last("host-token")).toMatchObject({ slot: "t2", gen: 1 });
  });

  it("with hostMigration off nothing is marked, offered or armed", async () => {
    const storage = new MemoryStorage();
    const room = new GameRoomLogic(storage, { ...LIMITS, hostMigration: false }, () => 1_000);
    await room.create(await sha256Hex(TOKEN), 1_000, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
    const send = (s: RoomSocket, m: unknown) => room.message(s, JSON.stringify({ v: 1, ...(m as object) }));
    const org = new FakeSocket();
    await send(org, { ch: "room", kind: "hello", caps: [], name: "Org", build: BUILD, token: TOKEN });
    const bo = new FakeSocket();
    await send(bo, { ch: "room", kind: "hello", caps: [], name: "Bo", build: BUILD });
    await send(org, {
      ch: "room",
      kind: "lobby-set",
      settings: { mode: "epic", playMode: "host", multiSeat: true },
      tables: [
        { id: "t1", name: "One", pod: "pa" },
        { id: "t2", name: "Two", pod: "pb" },
      ],
      seats: [
        { id: "s1", label: "H1", table: "t1", player: "p1" },
        { id: "s3", label: "H3", table: "t2", player: "p1" },
      ],
    });
    await send(org, { ch: "room", kind: "seat-assign", seat: "s3", participant: bo.id });
    await send(org, {
      ch: "room",
      kind: "lobby-set",
      tables: [
        { id: "t1", name: "One", pod: "pa" },
        { id: "t2", name: "Two", pod: "pb", host: bo.id },
      ],
    });
    await send(bo, { ch: "game", kind: "start", table: "t2", header: { h: 2 }, gid: "g2" });
    const alarm = await storage.getAlarm();
    await room.close(bo);
    expect((await storage.get<{ hosting?: unknown }>("lobby"))!.hosting).toBeUndefined();
    expect(await storage.getAlarm()).toBe(alarm);
    await send(org, {
      ch: "room",
      kind: "host-claim",
      slot: "t2",
      gen: 0,
      stamp: { gid: "g2", epoch: 0, count: 0, sum: "s0" },
      mods: [],
    });
    expect(org.refusals).toEqual(["not-allowed"]);
  });
});

describe("tables are independent slots", () => {
  it("two tables vacant at once each run their own grace and offer, and commit on their own gen", async () => {
    const t = await epic();
    const e1 = (await t.header("t1"))!.e;
    const e2 = (await t.header("t2"))!.e;
    await t.drop(t.al);
    t.clock.now += 10_000;
    await t.drop(t.bo);
    expect((await t.row("t1"))!.vacantAt).toBe(1_000);
    expect((await t.row("t2"))!.vacantAt).toBe(11_000);
    // The first deadline is table 1's grace.
    expect(await t.storage.getAlarm()).toBe(1_000 + GRACE);

    await t.at(GRACE - 10_000); // t1's grace is over, t2's is not
    expect(t.amy.of("host-offer")).toEqual([expect.objectContaining({ slot: "t1" })]);
    expect(t.bea.of("host-offer")).toEqual([]);
    expect(await t.row("t2")).not.toHaveProperty("offer");
    // The alarm now waits for the nearer of table 1's offer and table 2's grace.
    expect(await t.storage.getAlarm()).toBe(11_000 + GRACE);

    await t.at(10_000); // t2's grace is over
    expect(t.bea.of("host-offer")).toEqual([expect.objectContaining({ slot: "t2" })]);

    // Both claim; each commits once on its own table.
    await t.claim(t.bea, "t2");
    await t.claim(t.amy, "t1");
    expect(t.amy.last("host-token")).toMatchObject({ slot: "t1", gen: 1 });
    expect(t.bea.last("host-token")).toMatchObject({ slot: "t2", gen: 1 });
    expect((await t.header("t1"))!.e).toBe(e1 + 1);
    expect((await t.header("t2"))!.e).toBe(e2 + 1);
    expect(t.org.of("host-changed").map((m) => [m.slot, m.gen, m.hostSeat])).toEqual([
      ["t2", 1, "s4"],
      ["t1", 1, "s2"],
    ]);
    // Neither claimant's token opens the other's table.
    const wrong = await t.join("Amy", { tableTokens: [t.bea.last("host-token")!.token] });
    expect(wrong.attachment).toMatchObject({ role: "host", table: "t2" });
    const right = await t.join("Amy2", { tableTokens: [t.amy.last("host-token")!.token] });
    expect(right.attachment).toMatchObject({ role: "host", table: "t1" });
  });

  it("the alarm deadline is the earliest across tables, and moves to the next once the first is handled", async () => {
    const t = await epic();
    await t.drop(t.bo);
    expect(await t.storage.getAlarm()).toBe(1_000 + GRACE);
    t.clock.now += 5_000;
    await t.drop(t.al);
    // A later drop does not push the earlier deadline out.
    expect(await t.storage.getAlarm()).toBe(1_000 + GRACE);
    await t.at(GRACE - 5_000);
    // Table 2's offer ends at +OFFER; table 1's grace ends 5 s after table 2's started offering.
    expect(await t.storage.getAlarm()).toBe(1_000 + GRACE + 5_000);
    await t.at(5_000);
    expect(await t.storage.getAlarm()).toBe(1_000 + GRACE + OFFER);
    expect(t.amy.of("host-offer")).toHaveLength(1);
    expect(t.bea.of("host-offer")).toHaveLength(1);
  });

  it("a claim from a seat at another table is refused not-eligible, whoever holds it", async () => {
    const t = await epic();
    const e2 = (await t.header("t2"))!.e;
    await t.drop(t.bo);
    await t.at(GRACE);
    // Amy sits at t1 (whose host is present); Bit sits at t2 but the co-host is offered first.
    await t.claim(t.amy, "t2");
    expect(t.amy.refusals).toEqual(["not-eligible"]);
    // Al hosts t1 and may not take t2 as well (one device, one slot).
    await t.claim(t.al, "t2");
    expect(t.al.refusals).toEqual(["not-eligible"]);
    // A seat at t2 that is not the offered one is refused while the offer is open.
    await t.claim(t.bit, "t2");
    expect(t.bit.refusals).toEqual(["not-eligible"]);
    expect(t.bea.of("host-token")).toEqual([]);
    expect(await t.row("t2")).toMatchObject({ gen: 0, offer: { seat: "s4" } });
    expect((await t.header("t2"))!.e).toBe(e2);
    // And a table that is not hosted vacant refuses a claim from outside it too.
    await t.claim(t.bea, "t1");
    expect(t.bea.refusals).toEqual(["not-eligible"]);
  });

  it("a host-order may only list seats at its own table", async () => {
    const t = await epic();
    await t.send(t.bo, { ch: "room", kind: "host-order", slot: "t2", order: ["s2"] });
    expect(t.bo.refusals).toEqual(["no-such-seat"]);
    await t.send(t.bo, { ch: "room", kind: "host-order", slot: "t1", order: ["s2"] });
    expect(t.bo.refusals).toEqual(["no-such-seat", "not-allowed"]);
  });

  it("a planned hand-off freezes only its own table", async () => {
    const t = await epic();
    await t.send(t.bo, { ch: "room", kind: "host-handoff", slot: "t2", to: "s4" });
    expect(t.bea.last("host-offer")).toMatchObject({ slot: "t2" });
    await t.send(t.bo, { ch: "game", kind: "commands", table: "t2", from: 3, commands: [{ n: 3 }], checksums: {} });
    expect(t.bo.refusals).toEqual(["handing-over"]);
    await t.send(t.al, { ch: "game", kind: "commands", table: "t1", from: 3, commands: [{ n: 3 }], checksums: {} });
    expect(t.al.refusals).toEqual([]);
    expect(t.room.logLength("t1")).toBe(4);
    await t.claim(t.bea, "t2");
    expect(t.bea.last("host-token")).toMatchObject({ slot: "t2", gen: 1 });
    expect(t.bo.attachment).toMatchObject({ role: "watcher" });
    expect(t.al.attachment).toMatchObject({ role: "host", table: "t1" });
  });
});

describe("write counts", () => {
  it("a drop, the offer, the claim and the arrival cost one lobby row each, plus the header once; no other table's row", async () => {
    const t = await epic();
    const keys: string[] = [];
    const put = t.storage.put.bind(t.storage);
    t.storage.put = ((...args: Parameters<typeof put>) => {
      const [first] = args;
      if (typeof first === "string") keys.push(first);
      else keys.push(...Object.keys(first));
      return (put as (...a: unknown[]) => Promise<void>)(...args);
    }) as typeof t.storage.put;
    const rows = t.storage.rowsWritten;
    await t.drop(t.bo);
    await t.at(GRACE);
    await t.claim(t.bea, "t2");
    expect(t.bea.attachment).toMatchObject({ role: "host", table: "t2" });
    // The claimant says its game is built: that ends the reattach window, so the alarm after it has nothing to settle.
    await t.send(t.bea, { ch: "room", kind: "host-ready", slot: "t2" });
    await t.at(60_000);
    // vacant mark, offer, hand-over (lobby + t2 header, atomic), ready: four lobby rows and one header; the tail row the
    // departing host's close stored is the only other.
    expect(keys.filter((k) => k === "lobby")).toHaveLength(4);
    expect(keys.filter((k) => k === "t2:header")).toHaveLength(1);
    expect(keys.filter((k) => k.startsWith("t1:"))).toEqual([]);
    expect(t.storage.rowsWritten - rows).toBeLessThanOrEqual(6);
  });

  it("a host that flaps inside the grace writes the vacancy once per drop and nothing for table 1", async () => {
    const t = await epic();
    const rows = t.storage.rowsWritten;
    await t.drop(t.bo);
    const back = await t.join("Bo", { tableTokens: [t.tokens.t2] });
    expect(back.attachment).toMatchObject({ role: "host", table: "t2" });
    // vacant mark + the arrival's host record + the table's tail on the close: a handful, none for table 1.
    expect(t.storage.rowsWritten - rows).toBeLessThanOrEqual(4);
    expect(await t.row("t1")).toEqual({ gen: 0, hostSeat: "s1", order: ["s2"] });
  });
});

describe("a claimant that never hosts, and the organizer's own table", () => {
  /** The room after table 2's host dropped and its co-host Bea claimed the table (promoted in place, not yet ready). */
  async function claimed(over: { orgHostsT1?: boolean } = {}) {
    const t = await epic(over);
    await t.drop(t.bo);
    await t.at(GRACE);
    await t.claim(t.bea, "t2");
    expect(t.bea.attachment).toMatchObject({ role: "host", table: "t2" });
    expect((await t.row("t2"))!.reattachUntil).toBeDefined();
    return t;
  }

  it("a connected claimant that never says ready is demoted when the window ends, and the slot reopens", async () => {
    const t = await claimed();
    const token = t.bea.last("table-host-token")!.token;
    // The window is still open halfway: nothing changes, however often the alarm runs.
    await t.at(HOST_REATTACH_MS / 2);
    expect(t.bea.attachment).toMatchObject({ role: "host", table: "t2" });
    await t.at(HOST_REATTACH_MS / 2);
    expect(t.bea.attachment).toMatchObject({ role: "watcher" });
    const row = (await t.row("t2"))!;
    expect(row).not.toHaveProperty("reattachUntil");
    expect(row.vacantAt).toBe(t.clock.now);
    expect(row).toMatchObject({ gen: 1, tried: [{ seat: "s4", why: "no-show" }] });
    const stored = (await t.lobbyRow())!.tables!.find((x) => x.id === "t2")!;
    expect(stored.host).toBeUndefined();
    expect(stored.hostTokenHash).toBeUndefined();
    expect(t.org.last("lobby")!.tables!.find((x) => x.id === "t2")!.host).toBeUndefined();
    expect(t.org.last("host-state")).toMatchObject({ slot: "t2", state: "vacant" });
    // Its token opens nothing, and the old host's does not either.
    expect((await t.join("Bea", { tableTokens: [token] })).attachment).toMatchObject({ role: "watcher" });
    expect((await t.join("Bo", { tableTokens: [t.tokens.t2] })).attachment).toMatchObject({ role: "watcher" });
    // Bea is not offered the table again (its one offer was the first); once the grace is over another seat may take it.
    await t.at(GRACE);
    expect(t.bea.of("host-offer")).toHaveLength(1);
    await t.claim(t.bit, "t2", { gen: 1 });
    expect(t.bit.last("host-token")).toMatchObject({ slot: "t2", gen: 2 });
  });

  it("a claimant that says ready keeps the table, and the window is gone", async () => {
    const t = await claimed();
    await t.send(t.bea, { ch: "room", kind: "host-ready", slot: "t2" });
    expect(t.bea.refusals).toEqual([]);
    expect(await t.row("t2")).not.toHaveProperty("reattachUntil");
    await t.at(HOST_REATTACH_MS * 2);
    expect(t.bea.attachment).toMatchObject({ role: "host", table: "t2" });
    expect(await t.row("t2")).not.toHaveProperty("tried");
  });

  it("only the table's own host may say ready", async () => {
    const t = await claimed();
    await t.send(t.bit, { ch: "room", kind: "host-ready", slot: "t2" });
    await t.send(t.bea, { ch: "room", kind: "host-ready", slot: "t1" });
    expect(t.bit.refusals).toEqual(["not-allowed"]);
    expect(t.bea.refusals).toEqual(["not-allowed"]);
    expect((await t.row("t2"))!.reattachUntil).toBeDefined();
  });

  it("a claimant that gives the table back (its import failed) reopens the slot at once", async () => {
    const t = await claimed();
    const token = t.bea.last("table-host-token")!.token;
    await t.send(t.bea, { ch: "room", kind: "host-decline", slot: "t2", gen: 1, why: "unsupported" });
    expect(t.bea.refusals).toEqual([]);
    expect(t.bea.attachment).toMatchObject({ role: "watcher" });
    const row = (await t.row("t2"))!;
    expect(row).not.toHaveProperty("reattachUntil");
    expect(row).toMatchObject({ tried: [{ seat: "s4", why: "unsupported" }] });
    expect(row.vacantAt).toBeDefined();
    expect((await t.join("Bea", { tableTokens: [token] })).attachment).toMatchObject({ role: "watcher" });
    // A stale generation is still refused as claimed.
    await t.send(t.bit, { ch: "room", kind: "host-decline", slot: "t2", gen: 0 });
    expect(t.bit.refusals).toEqual(["claimed"]);
  });

  it("with hostMigration off, host-ready is refused like the other host messages", async () => {
    const t = await epic();
    const off = new GameRoomLogic(new MemoryStorage(), { ...LIMITS, hostMigration: false }, () => 1_000);
    await off.create(await sha256Hex(TOKEN), 1_000, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
    const s = new FakeSocket();
    await off.message(
      s,
      JSON.stringify({ v: 1, ch: "room", kind: "hello", caps: ["watch"], name: "X", build: BUILD, token: TOKEN }),
    );
    await off.message(s, JSON.stringify({ v: 1, ch: "room", kind: "host-ready", slot: "t2" }));
    expect(s.refusals).toEqual(["not-allowed"]);
    expect(t.bea.refusals).toEqual([]);
  });

  it("the organizer dropping leaves its own table with no vacancy and no offer", async () => {
    const t = await epic({ orgHostsT1: true });
    expect((await t.lobbyRow())!.hosting).not.toHaveProperty("@organizer");
    await t.drop(t.org);
    await t.at(GRACE * 3);
    const row = await t.row("t1");
    expect(row ?? {}).not.toHaveProperty("vacantAt");
    expect(row ?? {}).not.toHaveProperty("offer");
    for (const s of [t.al, t.amy]) expect(s.of("host-offer")).toEqual([]);
    expect(t.amy.of("host-state").filter((m) => m.slot === "t1" && m.state === "vacant")).toEqual([]);
  });

  it("a claim or a hand-off naming the organizer's own table is refused not-eligible", async () => {
    const t = await epic({ orgHostsT1: true });
    await t.claim(t.amy, "t1");
    expect(t.amy.refusals).toEqual(["not-eligible"]);
    await t.send(t.org, { ch: "room", kind: "host-handoff", slot: "t1", to: "s2" });
    expect(t.org.refusals).toEqual(["not-eligible"]);
    expect(t.amy.of("host-offer")).toEqual([]);
    expect(t.org.attachment).toMatchObject({ role: "host", organizer: true });
  });
});
