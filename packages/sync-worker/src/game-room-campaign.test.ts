import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "./game-room.js";
import { MAX_LOG_BYTES, type Participant, type RoomBuild, type ServerMessage } from "./room-protocol.js";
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
  const host = () => join("Hosty", TOKEN);
  const lobbySet = (s: RoomSocket, patch: object) => send(s, { ch: "room", kind: "lobby-set", ...patch });
  const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, label: `Hero ${i + 1}` }));
  const copy = (s: RoomSocket, rev: number, record = `{"rev":${rev}}`, runId = campaign.runId) =>
    send(s, { ch: "room", kind: "campaign-copy", runId, rev, record });
  /** A host with a two-hero campaign set, and a guest. */
  const withCampaign = async () => {
    const h = await host();
    const g = await join();
    await lobbySet(h, { settings: { campaign }, seats: seats(2) });
    return { h, g };
  };
  return { storage, room, make, send, join, host, lobbySet, seats, copy, withCampaign };
}

describe("campaign settings", () => {
  it("accepts a campaign whose seat count equals its heroes and shows it to everyone", async () => {
    const { withCampaign } = await setup();
    const { h, g } = await withCampaign();
    expect(h.refusals).toEqual([]);
    for (const s of [h, g]) expect(s.last("lobby")!.settings.campaign).toEqual(campaign);
  });

  it("refuses a campaign whose strings or heroes are out of bounds", async () => {
    const { host, lobbySet, seats } = await setup();
    const h = await host();
    const bad = [
      { ...campaign, name: "x".repeat(81) },
      { ...campaign, runId: "" },
      { ...campaign, issue: "x".repeat(81) },
      { ...campaign, heroes: [] },
      { ...campaign, heroes: ["a", "b", "c", "d", "e"] },
      { ...campaign, heroes: ["x".repeat(81)] },
      { ...campaign, heroes: [3] },
      { ...campaign, finished: false },
      { ...campaign, finished: "yes" },
    ];
    for (const c of bad) await lobbySet(h, { settings: { campaign: c }, seats: seats(2) });
    expect(h.refusals).toEqual(bad.map(() => "bad-message"));
    expect(h.last("lobby")!.settings.campaign).toBeUndefined();
  });

  it("refuses seats that do not match the heroes, in both directions", async () => {
    const { withCampaign, lobbySet, seats } = await setup();
    const { h } = await withCampaign();
    await lobbySet(h, { seats: seats(3) });
    expect(h.refusals).toEqual(["campaign"]);
    const { host, lobbySet: set2, seats: seats2 } = await setup();
    const h2 = await host();
    await set2(h2, { settings: { campaign }, seats: seats2(1) });
    expect(h2.refusals).toEqual(["campaign"]);
    expect(h.last("lobby")!.seats).toHaveLength(2);
  });

  it("refuses a campaign on Epic and Competitive rooms", async () => {
    const { host, lobbySet, seats } = await setup();
    const h = await host();
    await lobbySet(h, { settings: { mode: "competitive", campaign }, seats: seats(2) });
    await lobbySet(h, {
      settings: { mode: "epic", campaign },
      seats: seats(2),
      tables: [
        { id: "t1", name: "A", pod: "p1" },
        { id: "t2", name: "B", pod: "p1" },
      ],
    });
    expect(h.refusals).toEqual(["campaign", "campaign"]);
  });

  it("keeps `finished` as the host set it, and a campaign with no issue is not finished", async () => {
    const { withCampaign, lobbySet } = await setup();
    const { h, g } = await withCampaign();
    const done = { ...campaign, finished: true as const };
    await lobbySet(h, { settings: { campaign: done } });
    expect(g.last("lobby")!.settings.campaign).toEqual(done);
    const { issue: _issue, finished: _finished, ...unknown } = done;
    await lobbySet(h, { settings: { campaign: unknown } });
    expect(g.last("lobby")!.settings.campaign).toEqual(unknown);
  });

  it("relays a result waiting to be recorded, and drops it once the host sends the summary without it (issue #1568)", async () => {
    const { withCampaign, lobbySet } = await setup();
    const { h, g } = await withCampaign();
    const pending = { ...campaign, toRecord: "win" as const };
    await lobbySet(h, { settings: { campaign: pending } });
    expect(g.last("lobby")!.settings.campaign).toEqual(pending);
    await lobbySet(h, { settings: { campaign } });
    expect(g.last("lobby")!.settings.campaign).toEqual(campaign);
  });

  it("refuses a result to record that is neither a win nor a loss", async () => {
    const { host, lobbySet, seats } = await setup();
    const h = await host();
    await lobbySet(h, { settings: { campaign: { ...campaign, toRecord: "draw" } }, seats: seats(2) });
    expect(h.refusals).toEqual(["bad-message"]);
  });

  it("keeps the campaign when a lobby-set omits it, and null clears it", async () => {
    const { withCampaign, lobbySet } = await setup();
    const { h, g } = await withCampaign();
    await lobbySet(h, { settings: { chat: false } });
    expect(g.last("lobby")!.settings.campaign).toEqual(campaign);
    await lobbySet(h, { settings: { campaign: null } });
    expect(g.last("lobby")!.settings.campaign).toBeUndefined();
  });
});

describe("campaign copy", () => {
  it("relays the host's copy to everyone and to a later joiner after welcome", async () => {
    const { withCampaign, copy, join } = await setup();
    const { h, g } = await withCampaign();
    await copy(h, 1, '{"run":"a"}');
    for (const s of [h, g]) {
      expect(s.last("campaign-copy")).toEqual({
        v: 1,
        ch: "room",
        kind: "campaign-copy",
        runId: "run-1",
        rev: 1,
        record: '{"run":"a"}',
      });
    }
    const late = await join("Late");
    const kinds = late.sent.map((m) => m.kind);
    expect(kinds.indexOf("campaign-copy")).toBeGreaterThan(kinds.indexOf("welcome"));
    expect(late.last("campaign-copy")).toMatchObject({ rev: 1, record: '{"run":"a"}' });
  });

  it("replaces on a higher rev and ignores a lower or equal one", async () => {
    const { withCampaign, copy, join } = await setup();
    const { h, g } = await withCampaign();
    await copy(h, 2, "two");
    await copy(h, 2, "again");
    await copy(h, 1, "old");
    expect(g.of("campaign-copy").map((m) => m.record)).toEqual(["two"]);
    await copy(h, 3, "three");
    expect((await join("Late")).last("campaign-copy")).toMatchObject({ rev: 3, record: "three" });
  });

  it("survives a room wake", async () => {
    const { withCampaign, copy, make, join } = await setup();
    const { h } = await withCampaign();
    await copy(h, 4, "four");
    const woken = make();
    const late = await join("Late", undefined, woken);
    expect(late.last("campaign-copy")).toMatchObject({ rev: 4, record: "four" });
  });

  it("refuses a copy from a guest, without a campaign set, or over the start cap", async () => {
    const { withCampaign, copy, host, join } = await setup();
    const none = await host();
    await copy(none, 1);
    expect(none.refusals).toEqual(["out-of-order"]);
    const { h, g } = await withCampaign();
    await copy(g, 1);
    expect(g.refusals).toEqual(["not-allowed"]);
    await copy(h, 1, "x".repeat(MAX_LOG_BYTES));
    expect(h.refusals).toContain("too-large");
    expect((await join("Late")).of("campaign-copy")).toHaveLength(0);
  });

  it("drops the copy when a lobby-set swaps the campaign for another run, and takes the new run's low revs", async () => {
    const { withCampaign, copy, lobbySet, join } = await setup();
    const { h, g } = await withCampaign();
    await copy(h, 40, "a");
    await lobbySet(h, { settings: { campaign: { ...campaign, runId: "run-2" } } });
    expect((await join("Late")).of("campaign-copy")).toHaveLength(0);
    await copy(h, 40, "stale-a");
    expect(h.refusals).toEqual(["out-of-order"]);
    await copy(h, 1, "b", "run-2");
    expect(g.last("campaign-copy")).toMatchObject({ runId: "run-2", rev: 1, record: "b" });
    expect((await join("Later")).last("campaign-copy")).toMatchObject({ runId: "run-2", record: "b" });
  });

  it("does not acknowledge or keep a copy whose write failed, and takes the same revision again", async () => {
    const { withCampaign, copy, storage, join } = await setup();
    const { h, g } = await withCampaign();
    const put = storage.put.bind(storage) as (key: unknown, value?: unknown) => Promise<void>;
    let failing = true;
    (storage as { put: unknown }).put = (key: unknown, value?: unknown) =>
      failing ? Promise.reject(new Error("storage down")) : put(key, value);
    await copy(h, 1, "one");
    expect(h.of("campaign-copy")).toHaveLength(0);
    expect(g.of("campaign-copy")).toHaveLength(0);
    expect((await join("Late")).of("campaign-copy")).toHaveLength(0);
    failing = false;
    await copy(h, 1, "one");
    for (const s of [h, g]) expect(s.last("campaign-copy")).toMatchObject({ rev: 1, record: "one" });
    expect((await join("Later")).last("campaign-copy")).toMatchObject({ rev: 1, record: "one" });
  });

  it("refuses a burst of copies past the rate limit", async () => {
    const { withCampaign, copy } = await setup();
    const { h } = await withCampaign();
    for (let rev = 1; rev <= 6; rev++) await copy(h, rev);
    expect(h.refusals).toEqual(["rate-limited", "rate-limited"]);
  });

  it("refuses an empty issue", async () => {
    const { host, lobbySet, seats } = await setup();
    const h = await host();
    await lobbySet(h, { settings: { campaign: { ...campaign, issue: "" } }, seats: seats(2) });
    expect(h.refusals).toEqual(["bad-message"]);
  });

  it("drops the copy when the campaign is cleared, and a re-set campaign starts empty", async () => {
    const { withCampaign, copy, lobbySet, join } = await setup();
    const { h } = await withCampaign();
    await copy(h, 5, "five");
    await lobbySet(h, { settings: { campaign: null } });
    expect((await join("Late")).of("campaign-copy")).toHaveLength(0);
    await lobbySet(h, { settings: { campaign } });
    expect((await join("Later")).of("campaign-copy")).toHaveLength(0);
    await copy(h, 1, "fresh");
    expect((await join("Latest")).last("campaign-copy")).toMatchObject({ rev: 1, record: "fresh" });
  });
});
