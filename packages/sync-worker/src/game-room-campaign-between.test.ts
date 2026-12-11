import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import { MAX_CAMPAIGN_BETWEEN_BYTES, type Participant, type RoomBuild, type ServerMessage } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);
const BUILD: RoomBuild = { appVersion: "1.2.3", contentVersion: "c9" };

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
  last<K extends string>(kind: K) {
    return this.of(kind).at(-1);
  }
  get refusals() {
    return this.of("refused").map((m) => m.reason);
  }
}

const deck = { identity: "spider-man", name: "Web", cards: [{ id: "01001", count: 1 }] };

const campaign = {
  runId: "run-1",
  campaignId: "rise-of-red-skull",
  name: "Red Skull run",
  issue: "Issue 1",
  heroes: ["spider-man", "captain-marvel"],
};

async function setup() {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  const limits = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024 };
  const make = () => new GameRoomLogic(storage, limits, () => clock.now, undefined);
  const room = make();
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: unknown, r = room) => r.message(s, JSON.stringify({ v: 1, ...(m as object) }));
  const join = async (name = "Ann", token?: string, r = room) => {
    const s = new FakeSocket();
    await send(
      s,
      { ch: "room", kind: "hello", caps: ["watch", "chat", "seats"], name, build: BUILD, ...(token ? { token } : {}) },
      r,
    );
    return s;
  };
  const lobbySet = (s: RoomSocket, patch: object) => send(s, { ch: "room", kind: "lobby-set", ...patch });
  const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `h${i + 1}`, label: `Hero ${i + 1}` }));
  const between = (s: RoomSocket, rev: number, extra: object = {}, runId = campaign.runId) =>
    send(s, {
      ch: "room",
      kind: "campaign-between",
      runId,
      rev,
      step: "aftermath",
      prompts: [],
      proposals: [],
      locked: [],
      seats: [],
      ...extra,
    });
  const request = (s: RoomSocket, kind: string, extra: object = {}) =>
    send(s, { ch: "room", kind, runId: campaign.runId, rev: 1, ref: 7, ...extra });
  const answer = (s: RoomSocket, extra: object = {}) =>
    request(s, "campaign-answer", { key: "reward:1", picked: ["a"], ...extra });
  /** A host with a two-hero campaign, and guests Ann (seat h1) and Bo (seat h2). */
  const withTable = async () => {
    const h = await join("Hosty", TOKEN);
    const ann = await join("Ann");
    const bo = await join("Bo");
    await lobbySet(h, { settings: { campaign }, seats: seats(2) });
    await send(ann, { ch: "room", kind: "seat-request", seat: "h1" });
    await send(bo, { ch: "room", kind: "seat-request", seat: "h2" });
    await send(h, { ch: "room", kind: "seat-assign", seat: "h1", participant: ann.attachment!.id });
    await send(h, { ch: "room", kind: "seat-assign", seat: "h2", participant: bo.attachment!.id });
    return { h, ann, bo };
  };
  return { storage, room, make, send, join, lobbySet, seats, between, request, answer, withTable, clock };
}

describe("campaign-between", () => {
  it("relays to everyone and to a later joiner after welcome", async () => {
    const { withTable, between, join } = await setup();
    const { h, ann, bo } = await withTable();
    expect(ann.attachment).not.toBeNull();
    await between(h, 2, { step: "edit", prompts: [{ seat: "h1", key: "k" }], locked: ["g1"] });
    for (const s of [h, ann, bo]) {
      expect(s.last("campaign-between")).toEqual({
        v: 1,
        ch: "room",
        kind: "campaign-between",
        runId: "run-1",
        rev: 2,
        step: "edit",
        prompts: [{ seat: "h1", key: "k" }],
        proposals: [],
        locked: ["g1"],
        seats: [],
      });
    }
    const late = await join("Late");
    const kinds = late.sent.map((m) => m.kind);
    expect(kinds.indexOf("campaign-between")).toBeGreaterThan(kinds.indexOf("welcome"));
  });

  it("writes its row before it relays, and replaces within a rev but not with a lower one", async () => {
    const { withTable, between, storage, join } = await setup();
    const { h, bo } = await withTable();
    const order: string[] = [];
    const put = storage.put.bind(storage) as (...a: unknown[]) => Promise<void>;
    (storage as unknown as { put: (...a: unknown[]) => Promise<void> }).put = async (...a) => {
      if (a[0] === "campaign-between") order.push(`put:${bo.of("campaign-between").length}`);
      return put(...a);
    };
    await between(h, 2, { proposals: [1] });
    expect(order).toEqual(["put:0"]);
    await between(h, 2, { proposals: [1, 2] });
    await between(h, 1, { proposals: [9] });
    expect(bo.of("campaign-between").map((m) => m.proposals)).toEqual([[1], [1, 2]]);
    expect((await join("Late")).last("campaign-between")).toMatchObject({ rev: 2, proposals: [1, 2] });
  });

  it("ignores an equal rev whose seq is older than the kept one (a stopped driver's resend), when both carry one", async () => {
    const { withTable, between, join } = await setup();
    const { h, bo } = await withTable();
    await between(h, 3, { seq: 9, proposals: ["new driver"] });
    await between(h, 3, { seq: 4, step: "done", proposals: ["old driver"] });
    expect(bo.of("campaign-between").map((m) => m.proposals)).toEqual([["new driver"]]);
    expect((await join("Late")).last("campaign-between")).toMatchObject({ rev: 3, seq: 9, proposals: ["new driver"] });
    // An equal or higher seq still replaces, and a send with no seq on either side keeps the old rule (equal rev replaces).
    await between(h, 3, { seq: 9, proposals: ["new driver"] });
    await between(h, 3, { proposals: ["no seq"] });
    expect(bo.of("campaign-between").map((m) => m.proposals)).toEqual([["new driver"], ["new driver"], ["no seq"]]);
  });

  it("tells a sender below the kept seq what the room keeps, to it alone, so it can number above it", async () => {
    const { withTable, between } = await setup();
    const { h, ann } = await withTable();
    // A new driver on another device or after a clock rollback (its numbers started low), or a stopped driver's late resend.
    await between(h, 3, { seq: 900, proposals: ["kept"] });
    const heard = ann.of("campaign-between").length;
    await between(h, 3, { seq: 5, proposals: ["below"] });
    expect(h.last("campaign-between")).toMatchObject({ rev: 3, seq: 900, proposals: ["kept"] });
    expect(ann.of("campaign-between")).toHaveLength(heard);
    // Above the kept number it is accepted at once, and the same number again (a retry) is stored and echoed again.
    await between(h, 3, { seq: 901, proposals: ["new"] });
    await between(h, 3, { seq: 901, proposals: ["new"] });
    expect(
      h
        .of("campaign-between")
        .slice(-2)
        .map((m) => m.seq),
    ).toEqual([901, 901]);
    expect(ann.last("campaign-between")).toMatchObject({ seq: 901, proposals: ["new"] });
  });

  it("an equal seq with other content (two tabs numbering alike) is bounced, and the kept state stays", async () => {
    const { withTable, between, join } = await setup();
    const { h, ann } = await withTable();
    // Tab B stored its open state as 41; tab A's stopped `done`, also numbered 41, arrives later.
    await between(h, 3, { seq: 41, step: "aftermath", proposals: ["tab B"] });
    const heard = ann.of("campaign-between").length;
    await between(h, 3, { seq: 41, step: "done", proposals: ["tab A"] });
    expect(h.last("campaign-between")).toMatchObject({ seq: 41, step: "aftermath", proposals: ["tab B"] });
    expect(ann.of("campaign-between")).toHaveLength(heard);
    expect((await join("Late")).last("campaign-between")).toMatchObject({ step: "aftermath", proposals: ["tab B"] });
  });

  it("a newer driver that numbers above the kept seq is accepted at once, and the old driver's done retry never overtakes it", async () => {
    const { withTable, between, join } = await setup();
    const { h } = await withTable();
    await between(h, 3, { seq: 10, step: "edit", proposals: ["old driver"] });
    // The new driver's first publish (same rev, the clock gave it the same millisecond or ran backwards: it numbered above the kept seq).
    await between(h, 3, { seq: 11, step: "aftermath", proposals: ["new driver"] });
    // The old driver's `done` retry keeps its own number.
    await between(h, 3, { seq: 10, step: "done", proposals: ["old done"] });
    expect((await join("Late")).last("campaign-between")).toMatchObject({
      rev: 3,
      seq: 11,
      step: "aftermath",
      proposals: ["new driver"],
    });
  });

  it("echoes the host's seq, and leaves it out when the host sent none", async () => {
    const { withTable, between } = await setup();
    const { h, ann } = await withTable();
    await between(h, 1, { seq: 41 });
    expect(h.last("campaign-between")).toMatchObject({ rev: 1, seq: 41 });
    expect(ann.last("campaign-between")).toMatchObject({ seq: 41 });
    await between(h, 1);
    expect(h.last("campaign-between")).not.toHaveProperty("seq");
    await between(h, 2, { seq: -1 });
    expect(h.refusals).toEqual(["bad-message"]);
  });

  it("a failed write means no relay and no echo, keeps the old state, and the same rev is accepted later", async () => {
    const { withTable, between, storage, join } = await setup();
    const { h, ann } = await withTable();
    await between(h, 1, { proposals: ["old"], seq: 1 });
    const put = storage.put.bind(storage) as (...a: unknown[]) => Promise<void>;
    let failing = true;
    (storage as unknown as { put: (...a: unknown[]) => Promise<void> }).put = async (...a) => {
      if (failing && a[0] === "campaign-between") throw new Error("storage down");
      return put(...a);
    };
    await between(h, 2, { proposals: ["new"], seq: 2 });
    expect(h.of("campaign-between").map((m) => m.seq)).toEqual([1]);
    expect(ann.of("campaign-between").map((m) => m.seq)).toEqual([1]);
    expect(h.refusals).toEqual([]);
    // The kept state is still the old one for a joiner.
    expect((await join("Late")).last("campaign-between")).toMatchObject({ rev: 1, proposals: ["old"] });
    failing = false;
    await between(h, 2, { proposals: ["new"], seq: 2 });
    expect(h.last("campaign-between")).toMatchObject({ rev: 2, seq: 2, proposals: ["new"] });
    expect(ann.last("campaign-between")).toMatchObject({ rev: 2, seq: 2 });
    expect((await join("Later")).last("campaign-between")).toMatchObject({ rev: 2, proposals: ["new"] });
  });

  it("survives a room wake", async () => {
    const { withTable, between, make, join } = await setup();
    const { h } = await withTable();
    await between(h, 4, { step: "briefing" });
    const late = await join("Late", undefined, make());
    expect(late.last("campaign-between")).toMatchObject({ rev: 4, step: "briefing" });
  });

  it("refuses a guest, a run the lobby does not name, an oversize state and a burst", async () => {
    const { withTable, between, join, clock } = await setup();
    const { h, ann } = await withTable();
    await between(ann, 1);
    expect(ann.refusals).toEqual(["not-allowed"]);
    await between(h, 1, {}, "run-9");
    expect(h.refusals).toEqual(["out-of-order"]);
    await between(h, 1, { prompts: ["x".repeat(MAX_CAMPAIGN_BETWEEN_BYTES)] });
    expect(h.refusals).toEqual(["out-of-order", "bad-message"]);
    expect((await join("Late")).of("campaign-between")).toHaveLength(0);
    for (let i = 0; i < 9; i++) await between(h, 1, { proposals: [i] });
    expect(h.refusals.filter((r) => r === "rate-limited")).toEqual(["rate-limited"]);
    clock.now += 1_000;
    await between(h, 1, { proposals: ["again"] });
    expect(h.refusals.filter((r) => r === "rate-limited")).toHaveLength(1);
  });

  it("drops with the campaign, and when the run changes", async () => {
    const { withTable, between, lobbySet, join } = await setup();
    const { h } = await withTable();
    await between(h, 3);
    await lobbySet(h, { settings: { campaign: { ...campaign, runId: "run-2" } } });
    expect((await join("A")).of("campaign-between")).toHaveLength(0);
    await between(h, 1, {}, "run-2");
    expect((await join("B")).last("campaign-between")).toMatchObject({ runId: "run-2", rev: 1 });
    await lobbySet(h, { settings: { campaign: null } });
    expect((await join("C")).of("campaign-between")).toHaveLength(0);
  });
});

describe("campaign requests", () => {
  it("relays an answer to the host only, with the seat stamped from the sender", async () => {
    const { withTable, answer } = await setup();
    const { h, ann, bo } = await withTable();
    await answer(ann);
    expect(h.last("campaign-answer")).toEqual({
      v: 1,
      ch: "room",
      kind: "campaign-answer",
      runId: "run-1",
      rev: 1,
      ref: 7,
      seat: "h1",
      from: ann.attachment!.id,
      key: "reward:1",
      picked: ["a"],
    });
    expect(bo.of("campaign-answer")).toHaveLength(0);
    expect(ann.of("campaign-answer")).toHaveLength(0);
    await answer(bo, { seat: "h2" });
    expect(h.last("campaign-answer")).toMatchObject({ seat: "h2" });
  });

  it("drops a request for a seat the sender does not hold", async () => {
    const { withTable, answer, request } = await setup();
    const { h, ann } = await withTable();
    await answer(ann, { seat: "h2" });
    await request(ann, "campaign-edit", { edit: "deck", payload: {}, seat: "h2" });
    await request(ann, "campaign-mark", { proposalKey: "p", mark: "fine", seat: "nope" });
    expect(ann.refusals).toEqual(["campaign", "campaign", "campaign"]);
    expect(h.of("campaign-answer")).toHaveLength(0);
    expect(h.of("campaign-edit")).toHaveLength(0);
    expect(h.of("campaign-mark")).toHaveLength(0);
  });

  it("a refused request carries its own ref, so its sender can tell which one", async () => {
    const { withTable, answer, request } = await setup();
    const { h, ann } = await withTable();
    await answer(ann, { seat: "h2", ref: 11 });
    await request(ann, "campaign-mark", { runId: "other", proposalKey: "p", mark: "wait", ref: 12 });
    await answer(h, { ref: 13 });
    expect(ann.of("refused").map((m) => [m.reason, m.ref])).toEqual([
      ["campaign", 11],
      ["out-of-order", 12],
    ]);
    expect(h.of("refused").map((m) => [m.reason, m.ref])).toEqual([["not-allowed", 13]]);
    for (let i = 0; i < 11; i++) await request(ann, "campaign-mark", { proposalKey: "p", mark: "fine", ref: 20 + i });
    const limited = ann.of("refused").filter((m) => m.reason === "rate-limited");
    expect(limited).toHaveLength(1);
    expect(Number.isInteger(limited[0]!.ref)).toBe(true);
  });

  it("refuses a watcher without a seat, the host, and a run the lobby does not name", async () => {
    const { withTable, answer, join, request } = await setup();
    const { h, ann } = await withTable();
    const watcher = await join("Watcher");
    await answer(watcher);
    expect(watcher.refusals).toEqual(["campaign"]);
    await answer(h);
    expect(h.refusals).toEqual(["not-allowed"]);
    await request(ann, "campaign-mark", { runId: "other", proposalKey: "p", mark: "wait" });
    expect(ann.refusals).toEqual(["out-of-order"]);
  });

  it("relays edits and marks, and rate limits a flood", async () => {
    const { withTable, request, clock } = await setup();
    const { h, ann } = await withTable();
    await request(ann, "campaign-edit", { edit: "switch", payload: deck });
    await request(ann, "campaign-mark", { proposalKey: "p1", mark: "wait" });
    expect(h.last("campaign-edit")).toMatchObject({ seat: "h1", edit: "switch", payload: deck });
    expect(h.last("campaign-mark")).toMatchObject({ seat: "h1", proposalKey: "p1", mark: "wait" });
    for (let i = 0; i < 9; i++) await request(ann, "campaign-mark", { proposalKey: "p", mark: "fine" });
    expect(ann.refusals).toEqual(["rate-limited"]);
    clock.now += 2_000;
    await request(ann, "campaign-mark", { proposalKey: "p", mark: "fine" });
    expect(ann.refusals).toEqual(["rate-limited"]);
  });
});

describe("campaign-result", () => {
  const result = (to: string, extra: object = {}) => ({
    ch: "room",
    kind: "campaign-result",
    runId: "run-1",
    rev: 1,
    ref: 7,
    seat: "h2",
    to,
    ...extra,
  });

  it("goes to the requester only", async () => {
    const { withTable, send } = await setup();
    const { h, ann, bo } = await withTable();
    await send(h, result(bo.attachment!.id, { refused: "stale", reason: "Newer revision" }));
    expect(bo.last("campaign-result")).toMatchObject({
      seat: "h2",
      ref: 7,
      to: bo.attachment!.id,
      refused: "stale",
      reason: "Newer revision",
    });
    expect(ann.of("campaign-result")).toHaveLength(0);
    expect(h.of("campaign-result")).toHaveLength(0);
  });

  it("refuses a guest's result, an unknown seat and another run", async () => {
    const { withTable, send } = await setup();
    const { h, ann, bo } = await withTable();
    await send(ann, result(bo.attachment!.id));
    expect(ann.refusals).toEqual(["not-allowed"]);
    await send(h, result(bo.attachment!.id, { seat: "h9" }));
    await send(h, result(bo.attachment!.id, { runId: "other" }));
    expect(h.refusals).toEqual(["no-such-seat", "out-of-order"]);
    expect(bo.of("campaign-result")).toHaveLength(0);
  });

  it("is dropped quietly when the requester is gone", async () => {
    const { withTable, send } = await setup();
    const { h, ann, bo } = await withTable();
    const gone = bo.attachment!.id;
    await send(bo, { ch: "room", kind: "seat-release", seat: "h2" });
    await send(h, result("no-such-participant"));
    await send(h, result(gone));
    expect(h.refusals).toEqual([]);
    expect(ann.of("campaign-result")).toHaveLength(0);
  });

  it("refuses a result without a requester", async () => {
    const { withTable, send } = await setup();
    const { h } = await withTable();
    await send(h, { ...result("x"), to: undefined });
    expect(h.refusals).toEqual(["bad-message"]);
  });

  it("after a seat transfer with overlapping refs, A's result never reaches B and B's request is unaffected", async () => {
    const { withTable, send, answer } = await setup();
    const { h, ann, bo } = await withTable();
    // Ann (h1) asks with ref 1; the host then hands h1 to Bo, who also asks (ref 1, from its own tracker).
    await answer(ann, { ref: 1 });
    const fromAnn = h.last("campaign-answer")!;
    expect(fromAnn.from).toBe(ann.attachment!.id);
    await send(ann, { ch: "room", kind: "seat-release", seat: "h1" });
    await send(bo, { ch: "room", kind: "seat-release", seat: "h2" });
    await send(bo, { ch: "room", kind: "seat-request", seat: "h1" });
    await send(h, { ch: "room", kind: "seat-assign", seat: "h1", participant: bo.attachment!.id });
    await answer(bo, { ref: 1, seat: "h1" });
    const fromBo = h.last("campaign-answer")!;
    expect(fromBo.from).toBe(bo.attachment!.id);
    // The host answers Ann's request: it goes to Ann alone, even though Bo holds h1 now.
    await send(h, result(fromAnn.from, { seat: "h1", ref: 1, refused: "stale", reason: "late" }));
    expect(ann.of("campaign-result")).toHaveLength(1);
    expect(bo.of("campaign-result")).toHaveLength(0);
    await send(h, result(fromBo.from, { seat: "h1", ref: 1 }));
    expect(bo.of("campaign-result")).toHaveLength(1);
    expect(bo.last("campaign-result")).toMatchObject({ ref: 1, seat: "h1", to: bo.attachment!.id });
    expect(ann.of("campaign-result")).toHaveLength(1);
  });
});

describe("campaign-between seats and limits", () => {
  it("keeps and relays the seats list, at most one per hero", async () => {
    const { withTable, between, join } = await setup();
    const { h, ann } = await withTable();
    const seats = [
      { seatNumber: 1, status: "deciding" },
      { seatNumber: 2, status: "done" },
    ];
    await between(h, 1, { seats });
    expect(ann.last("campaign-between")!.seats).toEqual(seats);
    expect((await join("Late")).last("campaign-between")!.seats).toEqual(seats);
    await between(h, 2, { seats: [1, 2, 3, 4, 5] });
    expect(h.refusals).toEqual(["bad-message"]);
    await between(h, 2, { seats: undefined });
    expect(h.refusals).toEqual(["bad-message", "bad-message"]);
  });

  it("accepts 64 entries per list and a freeze edit without a payload", async () => {
    const { withTable, between, request } = await setup();
    const { h, ann } = await withTable();
    const many = Array.from({ length: 64 }, (_, i) => ({ i }));
    await between(h, 1, { prompts: many, proposals: many, locked: many });
    await between(h, 1, { prompts: [...many, 1] });
    expect(h.refusals).toEqual(["bad-message"]);
    await request(ann, "campaign-edit", { edit: "freeze" });
    expect(h.last("campaign-edit")).toEqual({
      v: 1,
      ch: "room",
      kind: "campaign-edit",
      runId: "run-1",
      rev: 1,
      ref: 7,
      seat: "h1",
      from: ann.attachment!.id,
      edit: "freeze",
    });
  });
});
