/** The Epic organizer's slot: a planned hand-off only, a pause when it is lost (#884, docs/host-migration.md 2.11, answer 3A). */
import { describe, expect, it, vi } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import {
  HOST_GRACE_MS,
  HOST_OFFER_MS,
  HOST_REATTACH_MS,
  LOG_HANDOFF_BURST,
  MAX_LOG_HANDOFF_PARTS,
  type Participant,
  type RoomBuild,
  type ServerMessage,
} from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD: RoomBuild = { appVersion: "1.2.3", contentVersion: "c9" };
const LIMITS = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024, hostMigration: true };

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
  /** Pod frames of a kind. */
  pods(kind: string) {
    return this.sent.filter((m) => m.ch === "pod" && m.kind === kind);
  }
}

/**
 * An Epic room with two started tables. t1: seat s1 (Al, hosts it, or the organizer does when `orgHostsT1`) and s2 (Amy).
 * t2: seat s3 (Bo, hosts it) and s4 (Bea). Bit (s5, t2) is a pure guest. Everyone is on the same build.
 */
async function epic({
  orgHostsT1 = false,
  flag = true,
  handover = true,
}: { orgHostsT1?: boolean; flag?: boolean; handover?: boolean } = {}) {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  const limits = { ...LIMITS, hostMigration: flag };
  const room = new GameRoomLogic(storage, limits, () => clock.now);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: unknown) => room.message(s, JSON.stringify({ v: 1, ...(m as object) }));
  const join = async (name: string, opts: Record<string, unknown> = {}) => {
    const s = new FakeSocket();
    await send(s, {
      ch: "room",
      kind: "hello",
      caps: ["watch", "chat", "seats", "play", "tables", "succession"],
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
    settings: {
      mode: "epic",
      playMode: "host",
      multiSeat: true,
      askToSit: true,
      mods: [],
      ...(handover ? {} : { handover: false }),
    },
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
  await send(org, {
    ch: "room",
    kind: "lobby-set",
    tables: [
      { id: "t1", name: "One", pod: "pa", host: orgHostsT1 ? org.id : al.id },
      { id: "t2", name: "Two", pod: "pb", host: bo.id },
    ],
  });
  const tokens = {
    t1: al.last("table-host-token")?.token ?? "",
    t2: bo.last("table-host-token")!.token,
  };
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
      commands: [{ n: 0 }, { n: 1 }, { n: 2 }],
      checksums: { "0": "s0" },
    });
  }
  const lobbyRow = () =>
    storage.get<{
      hosting?: Record<string, { gen: number; tokenHash?: string; offer?: { seat: string; until: number } }>;
      organizerTable?: string;
      tables?: { id: string; host?: string; hostTokenHash?: string }[];
    }>("lobby");
  const at = async (ms: number) => {
    clock.now += ms;
    return room.alarm(clock.now);
  };
  const handoff = (to: string) => send(org, { ch: "room", kind: "host-handoff", slot: "@organizer", to });
  /** The old organizer sends its record in `n` parts. */
  const parts = async (gen: number, n: number) => {
    for (let part = 0; part < n; part++)
      await send(org, { ch: "pod", kind: "log-handoff", gen, snap: "sn", part, parts: n, data: `chunk${part}` });
  };
  const claim = (s: FakeSocket, over: Record<string, unknown> = {}) =>
    send(s, {
      ch: "room",
      kind: "host-claim",
      slot: "@organizer",
      gen: 0,
      stamp: { gid: "@pod", epoch: 0, count: 0, sum: "-" },
      mods: [],
      ...over,
    });
  /** A table host's pod event. */
  const podEvent = (s: FakeSocket, table: string, seq: number) =>
    send(s, { ch: "pod", kind: "event", table, seq, event: { type: "x", seq } });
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
    lobbyRow,
    at,
    handoff,
    parts,
    claim,
    podEvent,
    drop: (s: FakeSocket) => room.close(s),
  };
}

const send = (t: Awaited<ReturnType<typeof epic>>, extra: Record<string, unknown>) =>
  t.send(t.org, { ch: "room", kind: "host-handoff", slot: "@organizer", to: "s5", ...extra });

describe("a planned organizer hand-off", () => {
  it("to a table host: the pod freezes, the record reaches only the claimant, and the commit moves the role and its table", async () => {
    const t = await epic({ orgHostsT1: true });
    // Before: the pod relays a table host's event to the organizer (Bo hosts t2; Org hosts t1).
    await t.podEvent(t.bo, "t2", 1);
    expect(t.org.pods("event")).toHaveLength(1);

    await t.handoff("s3");
    expect(t.org.refusals).toEqual([]);
    expect(t.bo.last("host-offer")).toMatchObject({ slot: "@organizer", gen: 0 });
    expect(t.bea.of("host-offer")).toEqual([]);
    expect(t.bea.last("host-state")).toMatchObject({ slot: "@organizer", state: "handing-over" });
    // The freeze: a table's pod event is refused (it stays in its outbox) and the organizer sees none of it.
    await t.podEvent(t.bo, "t2", 2);
    expect(t.bo.refusals).toEqual(["handing-over"]);
    expect(t.org.pods("event")).toHaveLength(1);
    // The organizer's own table is untouched by the pod freeze.
    await t.send(t.org, { ch: "game", kind: "commands", table: "t1", from: 3, commands: [{ n: 3 }], checksums: {} });
    expect(t.org.refusals).toEqual([]);
    expect(t.room.logLength("t1")).toBe(4);

    // A claim before the whole record was relayed is refused and leaves the offer.
    for (const part of [0, 2]) {
      await t.send(t.org, { ch: "pod", kind: "log-handoff", gen: 0, snap: "sn", part, parts: 3, data: "x" });
    }
    await t.claim(t.bo);
    expect(t.bo.refusals).toEqual(["handing-over", "out-of-order"]);
    // The record goes to the claimant only, never to anyone else.
    expect(t.bo.pods("log-handoff")).toHaveLength(2);
    for (const s of [t.al, t.amy, t.bea, t.bit]) expect(s.pods("log-handoff")).toEqual([]);
  });

  it("tells a newly promoted organizer how many the room keeps out", async () => {
    const t = await epic({ orgHostsT1: true });
    const guest = await t.join("Guest", { deviceKey: "g".repeat(22) });
    await t.send(t.org, { ch: "room", kind: "participant-remove", participant: guest.id, block: true });
    expect(t.org.refusals).toEqual([]);
    expect(t.org.last("blocked")).toMatchObject({ count: 1 });
    await t.handoff("s3");
    await t.parts(0, 1);
    await t.claim(t.bo);
    // The successor never arrives: the role goes back to the old organizer in place, who is told the count again.
    const told = t.org.of("blocked").length;
    await t.at(HOST_REATTACH_MS + 1000);
    expect(t.org.attachment).toMatchObject({ organizer: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(t.org.of("blocked").length).toBe(told + 1);
    expect(t.org.last("blocked")).toMatchObject({ count: 1 });
  });

  it("commits atomically: new hash, gen + 1, the old token revoked, the old organizer keeps its own table", async () => {
    const t = await epic({ orgHostsT1: true });
    await t.handoff("s3");
    await t.send(t.org, { ch: "pod", kind: "log-handoff", gen: 0, snap: "sn", part: 0, parts: 2, data: "a" });
    await t.send(t.org, { ch: "pod", kind: "log-handoff", gen: 0, snap: "sn", part: 1, parts: 2, data: "b" });
    const t1Log = t.room.logLength("t1");
    await t.claim(t.bo);
    expect(t.bo.refusals).toEqual([]);
    const tokenMsg = t.bo.last("host-token")!;
    expect(tokenMsg).toMatchObject({ slot: "@organizer", gen: 1 });
    expect(t.bo.of("host-changed").at(-1)).toMatchObject({ slot: "@organizer", gen: 1, host: t.bo.id, hostSeat: "s3" });

    const lobby = (await t.lobbyRow())!;
    expect(lobby.hosting!["@organizer"]).toMatchObject({ gen: 1, tokenHash: await sha256Hex(tokenMsg.token) });
    // The claimant's table is now the organizer's own; the old organizer's table has a table host token of its own.
    expect(lobby.organizerTable).toBe("t2");
    expect(lobby.tables!.find((x) => x.id === "t2")).not.toHaveProperty("hostTokenHash");
    const t1 = lobby.tables!.find((x) => x.id === "t1")!;
    expect(t1.host).toBe(t.org.id);
    const oldTableToken = t.org.last("table-host-token")!;
    expect(oldTableToken).toMatchObject({ table: "t1" });
    expect(t1.hostTokenHash).toBe(await sha256Hex(oldTableToken.token));
    expect(t.org.attachment).toEqual(expect.objectContaining({ role: "host", table: "t1" }));
    expect(t.org.attachment).not.toHaveProperty("organizer");
    expect(t.room.logLength("t1")).toBe(t1Log);

    // The old organizer token no longer opens anything: it comes back as a plain participant.
    const back = await t.join("Org", { token: TOKEN });
    expect(back.attachment).toMatchObject({ role: "watcher" });
    expect(await sha256Hex(TOKEN)).not.toBe(lobby.hosting!["@organizer"]!.tokenHash);

    // The new organizer arrives on its token: it hosts t2 as the organizer, and Bo's old table connection gives way.
    const arrived = await t.join("Bo", { token: tokenMsg.token });
    expect(arrived.attachment).toMatchObject({ role: "host", organizer: true, table: "t2" });
    expect(t.bo.closed).toBe(4000);
    expect(arrived.last("host-state")).toMatchObject({ slot: "@organizer", state: "present", gen: 1 });
    // Pod traffic flows to the new organizer; the old organizer's table (now a table host) reaches it too.
    await t.podEvent(t.org, "t1", 1);
    expect(arrived.pods("event")).toHaveLength(1);
  });

  it("to a pure guest: the guest becomes the organizer with no table, the old organizer is a guest, tables play on", async () => {
    const t = await epic();
    const bitSeat = "s5";
    await t.handoff(bitSeat);
    expect(t.bit.last("host-offer")).toMatchObject({ slot: "@organizer" });
    await t.parts(0, 2);
    await t.claim(t.bit);
    expect(t.bit.refusals).toEqual([]);
    const token = t.bit.last("host-token")!.token;
    const lobby = (await t.lobbyRow())!;
    expect(lobby).not.toHaveProperty("organizerTable");
    expect(t.org.attachment).toMatchObject({ role: "watcher" });
    expect(t.org.of("table-host-token")).toEqual([]);
    // Both tables keep their hosts and logs.
    expect(t.al.attachment).toMatchObject({ role: "host", table: "t1" });
    expect(t.bo.attachment).toMatchObject({ role: "host", table: "t2" });
    await t.send(t.bo, { ch: "game", kind: "commands", table: "t2", from: 3, commands: [{ n: 3 }], checksums: {} });
    expect(t.bo.refusals).toEqual([]);
    expect(t.room.logLength("t2")).toBe(4);
    const arrived = await t.join("Bit", { token });
    expect(arrived.attachment).toMatchObject({ role: "host", organizer: true });
    expect(arrived.attachment).not.toHaveProperty("table");
    // No pod event was lost or doubled across the hand-off: events before the freeze reached the old organizer, those
    // refused during it stayed with their table, and those after reach the new organizer, once each.
    await t.podEvent(t.bo, "t2", 1);
    expect(arrived.pods("event")).toHaveLength(1);
    expect(t.org.pods("event")).toEqual([]);
  });

  it("refuses a claim that is not on the open offer, from a watcher, or a hand-off to a seat that cannot host", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.parts(0, 1);
    await t.claim(t.bea);
    expect(t.bea.refusals).toEqual(["not-eligible"]);
    await t.claim(t.bit, { gen: 7 });
    expect(t.bit.refusals).toEqual(["claimed"]);
    // A non-organizer cannot start one.
    await t.send(t.al, { ch: "room", kind: "host-handoff", slot: "@organizer", to: "s5" });
    expect(t.al.refusals).toEqual(["not-allowed"]);
    // The organizer's own seat, or nobody's, is no candidate.
    const t2 = await epic();
    await t2.send(t2.org, { ch: "room", kind: "seat-request", seat: "s1" });
    await t2.handoff("nobody");
    expect(t2.org.refusals.at(-1)).toBe("no-such-seat");
  });

  it("an offered player who leaves their seat during the transfer gets no organizer token", async () => {
    const t = await epic({ handover: false });
    await t.handoff("s5");
    await t.parts(0, 2);
    // Handover off: releasing a seat mid-game marks it left, but the player stays its holder, and connected.
    await t.send(t.bit, { ch: "room", kind: "seat-release", seat: "s5" });
    await t.claim(t.bit);
    expect(t.bit.refusals).toEqual(["not-eligible"]);
    expect(t.bit.of("host-token")).toEqual([]);
    expect(t.org.attachment).toMatchObject({ organizer: true });
  });

  it("a seat that changes hands mid transfer: neither the ineligible nor the incomplete recipient gets the token", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.send(t.org, { ch: "pod", kind: "log-handoff", gen: 0, snap: "sn", part: 0, parts: 2, data: "a" });
    // Bit gives the seat up (handover on: it is freed) and another device takes it before the second part.
    await t.send(t.bit, { ch: "room", kind: "seat-release", seat: "s5" });
    const next = await t.join("Next");
    await t.send(t.org, { ch: "room", kind: "seat-assign", seat: "s5", participant: next.id });
    await t.send(t.org, { ch: "pod", kind: "log-handoff", gen: 0, snap: "sn", part: 1, parts: 2, data: "b" });
    // Both parts were relayed, but never both to the same recipient.
    await t.claim(next);
    await t.claim(t.bit);
    expect(next.refusals).toEqual(["out-of-order"]);
    expect(t.bit.refusals).toEqual(["not-eligible"]);
    expect(next.of("host-token")).toEqual([]);
    expect(t.bit.of("host-token")).toEqual([]);
    expect(t.org.attachment).toMatchObject({ organizer: true });
  });

  it("a declined offer thaws the pod at once", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.podEvent(t.bo, "t2", 1);
    expect(t.bo.refusals).toEqual(["handing-over"]);
    await t.send(t.bit, { ch: "room", kind: "host-decline", slot: "@organizer", gen: 0, why: "unsupported" });
    expect(t.org.last("host-state")).toMatchObject({ slot: "@organizer", state: "present" });
    await t.podEvent(t.bo, "t2", 1);
    expect(t.org.pods("event")).toHaveLength(1);
  });

  it("an offer that expires thaws the pod and refuses a late claim", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.parts(0, 1);
    await t.at(HOST_OFFER_MS + 1);
    expect(t.org.last("host-state")).toMatchObject({ slot: "@organizer", state: "present" });
    expect((await t.lobbyRow())!.hosting!["@organizer"]).not.toHaveProperty("offer");
    await t.podEvent(t.bo, "t2", 1);
    expect(t.org.pods("event")).toHaveLength(1);
    await t.claim(t.bit);
    expect(t.bit.refusals).toEqual(["host-present"]);
    expect((await t.lobbyRow())!.hosting!["@organizer"]).toMatchObject({ gen: 0 });
  });

  it("an expired offer is judged expired by the claim even before the alarm fires", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.parts(0, 1);
    t.clock.now += HOST_OFFER_MS + 1;
    await t.claim(t.bit);
    expect(t.bit.refusals).toEqual(["host-present"]);
    expect(t.org.last("host-state")).toMatchObject({ state: "present" });
  });

  it("the organizer dropping mid-hand-off cannot be committed: the claim ends the offer", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.parts(0, 1);
    await t.drop(t.org);
    await t.claim(t.bit);
    expect(t.bit.refusals).toEqual(["not-eligible"]);
    expect((await t.lobbyRow())!.hosting!["@organizer"]).not.toHaveProperty("offer");
  });
});

describe("an organizer hand-off whose successor never arrives (answer 3A)", () => {
  it("gives the role back to the old organizer when it is still here: a fresh token, its table back, gen + 1", async () => {
    const t = await epic({ orgHostsT1: true });
    await t.handoff("s3");
    await t.parts(0, 2);
    await t.claim(t.bo);
    const successorToken = t.bo.last("host-token")!.token;
    expect((await t.lobbyRow())!.organizerTable).toBe("t2");
    // Inside the window nothing is undone.
    await t.at(HOST_REATTACH_MS - 1000);
    expect(t.org.of("host-token")).toEqual([]);
    // The successor never says hello; the window runs out.
    await t.at(2000);
    const back = t.org.last("host-token")!;
    expect(back).toMatchObject({ slot: "@organizer", gen: 2 });
    expect(back.token).not.toBe(successorToken);
    expect(t.org.of("host-changed").at(-1)).toMatchObject({ slot: "@organizer", gen: 2, host: t.org.id });
    const lobby = (await t.lobbyRow())!;
    expect(lobby.hosting!["@organizer"]).toMatchObject({ gen: 2, tokenHash: await sha256Hex(back.token) });
    expect(lobby.hosting!["@organizer"]).not.toHaveProperty("reattachUntil");
    expect(lobby.hosting!["@organizer"]).not.toHaveProperty("prior");
    // The tables are as they were: t1 the organizer's own, t2 Bo's table again with a token of its own.
    expect(lobby.organizerTable).toBe("t1");
    expect(lobby.tables!.find((x) => x.id === "t1")).not.toHaveProperty("hostTokenHash");
    const t2 = lobby.tables!.find((x) => x.id === "t2")!;
    expect(t2.host).toBe(t.bo.id);
    const tableToken = t.bo.last("table-host-token")!;
    expect(tableToken).toMatchObject({ table: "t2" });
    expect(t2.hostTokenHash).toBe(await sha256Hex(tableToken.token));
    expect(t.org.attachment).toMatchObject({ role: "host", organizer: true, table: "t1" });
    // The old organizer resumes on its fresh token; the successor's token no longer opens the slot.
    const stale = await t.join("Bo", { token: successorToken });
    expect(stale.attachment).toMatchObject({ role: "watcher" });
    const resumed = await t.join("Org", { token: back.token });
    expect(resumed.attachment).toMatchObject({ role: "host", organizer: true, table: "t1" });
    expect(resumed.last("host-state")).toMatchObject({ slot: "@organizer", state: "present", gen: 2 });
    // Nothing is left to wake the room for.
    expect(await t.storage.getAlarm()).toBeGreaterThan(t.clock.now + 1000);
  });

  it("leaves the pod paused when the old organizer is gone too", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.parts(0, 1);
    await t.claim(t.bit);
    const successorToken = t.bit.last("host-token")!.token;
    await t.drop(t.org);
    await t.at(HOST_REATTACH_MS + 1);
    for (const s of [t.al, t.amy, t.bo, t.bea, t.bit]) expect(s.of("host-token").length).toBe(s === t.bit ? 1 : 0);
    const row = (await t.lobbyRow())!.hosting!["@organizer"]!;
    expect(row).toMatchObject({ gen: 1 });
    expect(row).not.toHaveProperty("reattachUntil");
    expect(t.bea.last("host-state")).toMatchObject({ slot: "@organizer", state: "vacant", gen: 1 });
    expect(await t.at(HOST_GRACE_MS * 5)).toBe("rescheduled");
    for (const s of [t.al, t.amy, t.bo, t.bea]) expect(s.of("host-offer")).toEqual([]);
    expect(t.bit.of("host-offer")).toHaveLength(1);
    // The successor's token still opens the slot should it come later.
    const late = await t.join("Bit", { token: successorToken });
    expect(late.attachment).toMatchObject({ role: "host", organizer: true });
    expect(late.last("host-state")).toMatchObject({ slot: "@organizer", state: "present" });
  });

  it("does nothing when the successor arrives in time", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.parts(0, 1);
    await t.claim(t.bit);
    const arrived = await t.join("Bit", { token: t.bit.last("host-token")!.token });
    await t.at(HOST_REATTACH_MS + 1);
    expect(t.org.of("host-token")).toEqual([]);
    expect(arrived.attachment).toMatchObject({ role: "host", organizer: true });
    expect((await t.lobbyRow())!.hosting!["@organizer"]).toMatchObject({ gen: 1 });
  });
});

describe("the organizer's log parts", () => {
  it("have a rate bucket of their own: a burst of them does not touch the pod's events, and a refused part can be sent again", async () => {
    const t = await epic();
    await t.handoff("s5");
    const n = LOG_HANDOFF_BURST + 3;
    expect(n).toBeLessThanOrEqual(MAX_LOG_HANDOFF_PARTS);
    await t.parts(0, n);
    // The burst was relayed, the rest refused `rate-limited`; the pod's own bucket is untouched.
    expect(t.org.refusals).toEqual(["rate-limited", "rate-limited", "rate-limited"]);
    expect(t.bit.pods("log-handoff")).toHaveLength(LOG_HANDOFF_BURST);
    await t.podEvent(t.bo, "t2", 1);
    expect(t.bo.refusals).toEqual(["handing-over"]);
    // After the bucket refills the refused parts are sent again; the record is whole once every part was relayed.
    t.clock.now += 3000;
    for (let part = LOG_HANDOFF_BURST; part < n; part++) {
      await t.send(t.org, { ch: "pod", kind: "log-handoff", gen: 0, snap: "sn", part, parts: n, data: "x" });
    }
    expect(t.org.refusals).toHaveLength(3);
    expect(t.bit.pods("log-handoff")).toHaveLength(n);
    await t.claim(t.bit);
    expect(t.bit.refusals).toEqual([]);
  });

  it("start over when the snapshot changes: parts of two snapshots never complete a claim", async () => {
    const t = await epic();
    await t.handoff("s5");
    const part = (snap: string, p: number) =>
      t.send(t.org, { ch: "pod", kind: "log-handoff", gen: 0, snap, part: p, parts: 2, data: `${snap}${p}` });
    await part("a", 0);
    await part("b", 1);
    await t.claim(t.bit);
    expect(t.bit.refusals).toEqual(["out-of-order"]);
    // Only once the other half of the same snapshot arrives is the record whole.
    await part("b", 0);
    await t.claim(t.bit);
    expect(t.bit.refusals).toEqual(["out-of-order"]);
    expect((await t.lobbyRow())!.hosting!["@organizer"]).toMatchObject({ gen: 1 });
  });

  it("an oversized record is refused before any offer, and the pod never freezes", async () => {
    const t = await epic();
    await send(t, { parts: MAX_LOG_HANDOFF_PARTS + 1 });
    expect(t.org.refusals).toEqual(["too-large"]);
    expect(t.bit.of("host-offer")).toEqual([]);
    expect((await t.lobbyRow())!.hosting?.["@organizer"]).toBeUndefined();
    await t.podEvent(t.bo, "t2", 1);
    expect(t.bo.refusals).toEqual([]);
    await send(t, { parts: MAX_LOG_HANDOFF_PARTS });
    expect(t.org.refusals).toEqual(["too-large"]);
    expect(t.bit.last("host-offer")).toMatchObject({ slot: "@organizer" });
  });

  it("a successor that reconnects mid-transfer is offered again and the organizer is told to send the record once more", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.parts(0, 3);
    const seatToken = t.bit.of("seat-token").at(-1)!.token;
    await t.drop(t.bit);
    // The record was relayed to a socket that is gone: parts now find no holder.
    await t.parts(0, 1);
    expect(t.org.refusals).toEqual(["no-such-participant"]);
    const heard = t.org.of("host-state").length;
    const back = await t.join("Bit", { seatTokens: [seatToken] });
    expect(back.last("host-offer")).toMatchObject({ slot: "@organizer", gen: 0 });
    // The organizer is told the slot's state again, which makes it send the whole record, and the room's count starts over.
    expect(t.org.of("host-state").length).toBe(heard + 1);
    await t.claim(back);
    expect(back.refusals).toEqual(["out-of-order"]);
    await t.parts(0, 3);
    await t.claim(back);
    // The second claim was judged on a whole record: it was committed.
    expect(back.refusals).toEqual(["out-of-order"]);
    expect(back.last("host-token")).toMatchObject({ slot: "@organizer", gen: 1 });
    expect(back.pods("log-handoff")).toHaveLength(3);
  });
});

describe("an unplanned organizer loss", () => {
  it("opens no offer and no claim: the pod pauses, the tables play on, the organizer's return resumes it", async () => {
    const t = await epic();
    await t.drop(t.org);
    // Everyone is told the pod waits: vacant, with no claims opening.
    const state = t.bit.last("host-state")!;
    expect(state).toMatchObject({ slot: "@organizer", state: "vacant", gen: 0 });
    expect(state).not.toHaveProperty("claimsIn");
    await t.at(HOST_GRACE_MS * 5);
    for (const s of [t.al, t.amy, t.bo, t.bea, t.bit]) expect(s.of("host-offer")).toEqual([]);
    await t.claim(t.bit);
    expect(t.bit.refusals).toEqual(["not-eligible"]);
    await t.send(t.bit, { ch: "room", kind: "host-handoff", slot: "@organizer", to: "s5" });
    expect(t.bit.refusals).toEqual(["not-eligible", "not-allowed"]);
    // A late joiner is told the pod is paused.
    const late = await t.join("Late");
    expect(late.of("host-state").filter((m) => m.slot === "@organizer")).toEqual([
      expect.objectContaining({ state: "vacant" }),
    ]);
    // The tables keep their own games.
    await t.send(t.bo, { ch: "game", kind: "commands", table: "t2", from: 3, commands: [{ n: 3 }], checksums: {} });
    await t.send(t.al, { ch: "game", kind: "commands", table: "t1", from: 3, commands: [{ n: 3 }], checksums: {} });
    expect(t.room.logLength("t2")).toBe(4);
    expect(t.room.logLength("t1")).toBe(4);
    // No organizer to relay to: a pod event is refused softly and stays in its table's outbox.
    await t.podEvent(t.bo, "t2", 1);
    expect(t.bo.refusals).toEqual(["no-such-participant"]);
    // The organizer comes back on its own token: the pod resumes, nothing changed in the lobby row.
    const back = await t.join("Org", { token: TOKEN });
    expect(back.attachment).toMatchObject({ role: "host", organizer: true });
    expect(t.bit.last("host-state")).toMatchObject({ slot: "@organizer", state: "present" });
    await t.podEvent(t.bo, "t2", 1);
    expect(back.pods("event")).toHaveLength(1);
    expect((await t.lobbyRow())!.hosting?.["@organizer"]).toBeUndefined();
  });

  it("a lobby-stage organizer drop says nothing about the pod (no game is live)", async () => {
    const storage = new MemoryStorage();
    const room = new GameRoomLogic(storage, LIMITS, () => 1_000);
    await room.create(await sha256Hex(TOKEN), 1_000, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
    const s = new FakeSocket();
    const g = new FakeSocket();
    for (const [sock, extra] of [
      [s, { token: TOKEN }],
      [g, {}],
    ] as const) {
      await room.message(
        sock,
        JSON.stringify({
          v: 1,
          ch: "room",
          kind: "hello",
          caps: ["watch", "succession"],
          name: "N",
          build: BUILD,
          ...extra,
        }),
      );
    }
    await room.close(s);
    expect(g.of("host-state")).toEqual([]);
  });
});

describe("hostMigration off", () => {
  it("changes nothing: a hand-off, a claim and a log part are refused and the lobby row is untouched", async () => {
    const t = await epic({ flag: false });
    const before = JSON.stringify(await t.lobbyRow());
    await t.handoff("s5");
    await t.claim(t.bit);
    await t.parts(0, 1);
    expect(t.org.refusals).toEqual(["not-allowed", "not-allowed"]);
    expect(t.bit.refusals).toEqual(["not-allowed"]);
    expect(JSON.stringify(await t.lobbyRow())).toBe(before);
    // Pod traffic is exactly as before, and a drop of the organizer says nothing new.
    await t.podEvent(t.bo, "t2", 1);
    expect(t.org.pods("event")).toHaveLength(1);
    await t.drop(t.org);
    expect(t.bit.of("host-state")).toEqual([]);
  });
});

describe("write counts", () => {
  it("a hand-off is one lobby row for the offer and one for the commit; relaying the record and a drop write nothing", async () => {
    const t = await epic({ orgHostsT1: true });
    const keys: string[] = [];
    const put = t.storage.put.bind(t.storage);
    t.storage.put = ((...args: Parameters<typeof put>) => {
      const [first] = args;
      if (typeof first === "string") keys.push(first);
      else keys.push(...Object.keys(first));
      return (put as (...a: unknown[]) => Promise<void>)(...args);
    }) as typeof t.storage.put;
    await t.handoff("s3");
    await t.parts(0, 5);
    await t.podEvent(t.bea, "t2", 1);
    await t.claim(t.bo);
    expect(t.bo.refusals).toEqual([]);
    expect(keys).toEqual(["lobby", "lobby"]);
    // An unplanned drop afterwards (the new organizer has not arrived): no write, derived from the connection.
    keys.length = 0;
    const arrived = await t.join("Bo", { token: t.bo.last("host-token")!.token });
    keys.length = 0;
    await t.drop(arrived);
    expect(keys.filter((k) => k === "lobby")).toEqual([]);
  });
});

describe("the organizer commit fences the pod before its first await (review of #1438)", () => {
  it("a pod message that arrives while the hash is pending, past the offer's deadline, is refused", async () => {
    const t = await epic();
    await t.handoff("s5");
    await t.parts(0, 2);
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
    try {
      armed = true;
      const claiming = t.claim(t.bit);
      await reached;
      t.clock.now += HOST_OFFER_MS + 1;
      await t.podEvent(t.bo, "t2", 5);
      expect(t.bo.refusals).toEqual(["handing-over"]);
      release();
      await claiming;
      // The offer ran out while the hash was pending: judged at the put, the claim is refused and no token goes out.
      expect(t.bit.refusals).toEqual(["not-eligible"]);
      expect(t.bit.of("host-token")).toEqual([]);
      expect(t.org.attachment).toMatchObject({ organizer: true });
    } finally {
      spy.mockRestore();
    }
  });
});
