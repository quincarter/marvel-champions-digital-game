import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import { type Participant, type RoomBuild, type ServerMessage } from "./room-protocol.js";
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
  get refusals() {
    return this.of("refused").map((m) => m.reason);
  }
}

const campaign = {
  runId: "run-1",
  campaignId: "rise-of-red-skull",
  name: "Red Skull run",
  issue: "Issue 1",
  heroes: ["spider-man", "captain-marvel"],
};
const stamp = { branch: "run-1", rev: 3, writeId: "w3", ancestry: [] };

async function setup() {
  const storage = new MemoryStorage();
  const clock = { now: 1_000 };
  const limits = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024 };
  const room = new GameRoomLogic(storage, limits, () => clock.now, undefined);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: unknown) => room.message(s, JSON.stringify({ v: 1, ...(m as object) }));
  const join = async (name = "Ann", token?: string) => {
    const s = new FakeSocket();
    await send(s, {
      ch: "room",
      kind: "hello",
      caps: ["watch", "chat", "seats"],
      name,
      build: BUILD,
      ...(token ? { token } : {}),
    });
    return s;
  };
  const have = (s: RoomSocket, extra: object = {}) =>
    send(s, { ch: "room", kind: "campaign-have", runId: campaign.runId, stamp, ...extra });
  const seats = [
    { id: "h1", label: "Hero 1" },
    { id: "h2", label: "Hero 2" },
  ];
  const withTable = async () => {
    const h = await join("Hosty", TOKEN);
    const ann = await join("Ann");
    const watcher = await join("Watcher");
    await send(h, { ch: "room", kind: "lobby-set", settings: { campaign }, seats });
    await send(ann, { ch: "room", kind: "seat-request", seat: "h1" });
    await send(h, { ch: "room", kind: "seat-assign", seat: "h1", participant: ann.attachment!.id });
    return { h, ann, watcher };
  };
  return { storage, room, send, join, have, withTable, clock, seats };
}

describe("campaign-have", () => {
  it("stamps from, relays to everyone and replays every kept one to a joiner after welcome", async () => {
    const { withTable, have, join } = await setup();
    const { h, ann, watcher } = await withTable();
    await have(ann, { seatHint: "h1", from: "forged" });
    await have(h, { stamp: null });
    for (const s of [h, ann, watcher]) {
      expect(s.of("campaign-have")[0]).toEqual({
        v: 1,
        ch: "room",
        kind: "campaign-have",
        runId: "run-1",
        from: ann.attachment!.id,
        stamp,
        seatHint: "h1",
      });
      expect(s.of("campaign-have")[1]).toMatchObject({ from: h.attachment!.id, stamp: null });
    }
    const late = await join("Late");
    const kinds = late.sent.map((m) => m.kind);
    expect(kinds.indexOf("campaign-have")).toBeGreaterThan(kinds.indexOf("welcome"));
    expect(late.of("campaign-have").map((m) => m.from)).toEqual([ann.attachment!.id, h.attachment!.id]);
  });

  it("keeps only the latest per participant", async () => {
    const { withTable, have, join } = await setup();
    const { ann } = await withTable();
    await have(ann);
    await have(ann, { stamp: { ...stamp, rev: 4, writeId: "w4" } });
    const late = await join("Late");
    expect(late.of("campaign-have")).toHaveLength(1);
    expect(late.of("campaign-have")[0]!.stamp?.rev).toBe(4);
  });

  it("refuses a watcher, another run, and a room with no campaign", async () => {
    const { withTable, have, join, send, seats } = await setup();
    const { h, ann, watcher } = await withTable();
    await have(watcher);
    expect(watcher.refusals).toEqual(["not-allowed"]);
    await have(ann, { runId: "other" });
    expect(ann.refusals).toEqual(["campaign"]);
    const late = await join("Late");
    expect(late.of("campaign-have")).toHaveLength(0);
    await send(h, { ch: "room", kind: "lobby-set", settings: { campaign: null }, seats });
    await have(h);
    expect(h.refusals).toEqual(["out-of-order"]);
  });

  it("rate limits a burst of 4, then one every 2 seconds", async () => {
    const { withTable, have, clock } = await setup();
    const { ann } = await withTable();
    for (let i = 0; i < 5; i++) await have(ann);
    expect(ann.refusals).toEqual(["rate-limited"]);
    clock.now += 2_000;
    await have(ann);
    expect(ann.refusals).toEqual(["rate-limited"]);
    expect(ann.of("campaign-have")).toHaveLength(5);
  });

  it("forgets a participant's have when they leave", async () => {
    const { withTable, have, join, room } = await setup();
    const { ann } = await withTable();
    await have(ann);
    await room.close(ann);
    expect((await join("Late")).of("campaign-have")).toHaveLength(0);
  });

  it("forgets every have when the campaign is cleared or swapped for another run", async () => {
    const { withTable, have, join, send, seats } = await setup();
    const { h, ann } = await withTable();
    await have(ann);
    await send(h, { ch: "room", kind: "lobby-set", settings: { campaign: { ...campaign, runId: "run-2" } }, seats });
    expect((await join("Late")).of("campaign-have")).toHaveLength(0);
    await send(h, { ch: "room", kind: "lobby-set", settings: { campaign: { ...campaign, runId: "run-1" } }, seats });
    expect((await join("Later")).of("campaign-have")).toHaveLength(0);
  });

  it("writes no storage row", async () => {
    const { withTable, have, storage } = await setup();
    const { ann } = await withTable();
    const puts: unknown[] = [];
    const put = storage.put.bind(storage) as (...a: unknown[]) => Promise<void>;
    (storage as unknown as { put: (...a: unknown[]) => Promise<void> }).put = async (...a) => {
      puts.push(a[0]);
      return put(...a);
    };
    await have(ann);
    expect(ann.of("campaign-have")).toHaveLength(1);
    expect(puts).toEqual([]);
  });
});
