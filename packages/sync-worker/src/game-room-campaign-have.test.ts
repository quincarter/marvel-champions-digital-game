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

  it("tells everyone a have is gone when its sender leaves", async () => {
    const { withTable, have, room } = await setup();
    const { h, ann, watcher } = await withTable();
    await have(ann);
    await room.close(ann);
    for (const s of [h, watcher]) {
      expect(s.of("campaign-have").at(-1)).toEqual({
        v: 1,
        ch: "room",
        kind: "campaign-have",
        runId: "run-1",
        from: ann.attachment!.id,
        stamp: null,
        gone: true,
      });
    }
  });

  it("drops a have when its sender releases their last seat, but never the host's", async () => {
    const { withTable, have, join, send } = await setup();
    const { h, ann, watcher } = await withTable();
    await have(ann);
    await have(h);
    await send(ann, { ch: "room", kind: "seat-release", seat: "h1" });
    expect(watcher.of("campaign-have").at(-1)).toMatchObject({ from: ann.attachment!.id, stamp: null, gone: true });
    expect(ann.attachment!.campaignHave).toBeUndefined();
    const late = await join("Late");
    expect(late.of("campaign-have").map((m) => m.from)).toEqual([h.attachment!.id]);
    expect(late.of("campaign-have").some((m) => m.gone)).toBe(false);
    // The host holds no seat and keeps theirs.
    expect(h.attachment!.campaignHave).toBeDefined();
  });

  it("keeps a have through a wake in the socket attachment and replays it to a joiner", async () => {
    const { withTable, have, storage } = await setup();
    const { h, ann } = await withTable();
    await have(ann, { seatHint: "h1" });
    await have(h, { stamp: null });
    const limits = { maxParticipants: 25, maxMessageBytes: 64 * 1024, maxLogBytes: 8 * 1024 * 1024 };
    const woken = new GameRoomLogic(storage, limits, () => 1_000, undefined);
    woken.restore(h);
    woken.restore(ann);
    const late = new FakeSocket();
    await woken.message(
      late,
      JSON.stringify({ v: 1, ch: "room", kind: "hello", caps: ["watch", "chat", "seats"], name: "Late", build: BUILD }),
    );
    const kinds = late.sent.map((m) => m.kind);
    expect(kinds.indexOf("campaign-have")).toBeGreaterThan(kinds.indexOf("welcome"));
    expect(late.of("campaign-have")).toHaveLength(2);
    expect(late.of("campaign-have")).toContainEqual({
      v: 1,
      ch: "room",
      kind: "campaign-have",
      runId: "run-1",
      from: ann.attachment!.id,
      stamp,
      seatHint: "h1",
    });
    expect(late.of("campaign-have")).toContainEqual({
      v: 1,
      ch: "room",
      kind: "campaign-have",
      runId: "run-1",
      from: h.attachment!.id,
      stamp: null,
    });
    // The attachment's copy is the room's, never the roster's.
    expect(JSON.stringify(late.of("welcome").at(-1))).not.toContain("campaignHave");
    expect(JSON.stringify(h.sent.filter((m) => m.kind === "roster"))).not.toContain("campaignHave");
  });

  it("trims a long ancestry to fit the attachment, relays it whole, and keeps the attachment small", async () => {
    const { withTable, have } = await setup();
    const { h, ann } = await withTable();
    const ancestry = Array.from({ length: 32 }, (_, i) => ({ branch: `branch-${"x".repeat(40)}-${i}`, atRev: i }));
    const big = { ...stamp, ancestry };
    await have(ann, { stamp: big });
    expect(h.of("campaign-have").at(-1)!.stamp!.ancestry).toHaveLength(32);
    const kept = ann.attachment!.campaignHave!.stamp!.ancestry;
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.length).toBeLessThan(32);
    expect(kept).toEqual(ancestry.slice(0, kept.length));
    expect(new TextEncoder().encode(JSON.stringify(ann.attachment)).byteLength).toBeLessThanOrEqual(2048);
  });

  it("trims the ancestry before the recent writes, keeps the legacy flag, and relays the whole stamp", async () => {
    const { withTable, have } = await setup();
    const { h, ann } = await withTable();
    const uuid = "123e4567-e89b-42d3-a456-426614174000";
    const recent = Array.from({ length: 24 }, (_, i) => ({ rev: 1234 - i, id: "abcd1234" }));
    const ancestry = Array.from({ length: 32 }, (_, i) => ({ branch: uuid, atRev: 1000 + i, id: "abcd1234" }));
    const big = { branch: uuid, rev: 1234, writeId: uuid, recent, ancestry, legacy: true as const };
    await have(ann, { stamp: big });
    const relayed = h.of("campaign-have").at(-1)!.stamp!;
    expect(relayed.recent).toEqual(recent);
    expect(relayed.ancestry).toEqual(ancestry);
    expect(relayed.legacy).toBe(true);
    const kept = ann.attachment!.campaignHave!.stamp!;
    // The ancestry goes first: the whole recent list is still there when only some ancestry fits.
    expect(kept.recent).toEqual(recent);
    expect(kept.ancestry.length).toBeLessThan(32);
    expect(kept.legacy).toBe(true);
    expect(new TextEncoder().encode(JSON.stringify(ann.attachment)).byteLength).toBeLessThanOrEqual(1536);
  });

  it("relays the first hop's recent writes whole and drops them from the attachment before any ancestry entry", async () => {
    const { withTable, have } = await setup();
    const { h, ann } = await withTable();
    const uuid = "123e4567-e89b-42d3-a456-426614174000";
    const first = {
      branch: uuid,
      atRev: 1000,
      id: "abcd1234",
      recent: Array.from({ length: 8 }, (_, i) => ({ rev: 1000 - i, id: "abcd1234" })),
    };
    const rest = Array.from({ length: 4 }, (_, i) => ({ branch: uuid, atRev: 900 - i, id: "abcd1234" }));
    const recent = Array.from({ length: 24 }, (_, i) => ({ rev: 1234 - i, id: "abcd1234" }));
    await have(ann, { stamp: { branch: uuid, rev: 1234, writeId: uuid, recent, ancestry: [first, ...rest] } });
    expect(h.of("campaign-have").at(-1)!.stamp!.ancestry[0]).toEqual(first);
    const kept = ann.attachment!.campaignHave!.stamp!;
    expect(kept.ancestry.length).toBeGreaterThan(0);
    expect(kept.ancestry[0]).toEqual({ branch: uuid, atRev: 1000, id: "abcd1234" });
    expect(kept.recent).toEqual(recent);
    expect(new TextEncoder().encode(JSON.stringify(ann.attachment)).byteLength).toBeLessThanOrEqual(1536);
  });

  it("keeps every recent write in the attachment even for the longest branch, write id and short ids", async () => {
    const { withTable, have } = await setup();
    const { ann } = await withTable();
    const long = "x".repeat(80);
    const recent = Array.from({ length: 24 }, (_, i) => ({ rev: 100000 - i, id: "abcd1234abcd1234" }));
    const ancestry = Array.from({ length: 6 }, (_, i) => ({ branch: long, atRev: i, id: "abcd1234abcd1234" }));
    await have(ann, { stamp: { branch: long, rev: 100000, writeId: long, recent, ancestry } });
    const kept = ann.attachment!.campaignHave!.stamp!;
    // The ancestry is what gives way first: the whole recent list is kept and the attachment stays inside the budget.
    expect(kept.ancestry.length).toBeLessThan(6);
    expect(kept.recent).toEqual(recent);
    expect(new TextEncoder().encode(JSON.stringify(ann.attachment)).byteLength).toBeLessThanOrEqual(1536);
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
