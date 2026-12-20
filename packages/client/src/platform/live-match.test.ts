import { liveMatchQuery, type LiveMatchAsk } from "@mc/sync-worker/room-directory-protocol";
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { describe, expect, it, vi } from "vitest";
import { NOTHING_HIDDEN, type LiveHidden } from "./live-hidden.js";
import { fetchLiveMatch, matchCandidates, type MatchDeps } from "./live-match.js";

const ask: LiveMatchAsk = {
  scenario: "rhino",
  difficulty: "expert",
  kind: null,
  lang: "en",
  build: { appVersion: "1.0", contentVersion: "c1" },
};

const entry = (code: string, over: Partial<LiveRoomEntry> = {}): LiveRoomEntry => ({
  code,
  host: "Ann",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 5,
  ...over,
});

describe("fetchLiveMatch", () => {
  it("asks /rooms/live/match with the query and reads the rooms", async () => {
    const fetchFn = vi.fn(async () => Response.json({ rooms: [entry("AAAAAA")] }));
    expect((await fetchLiveMatch("https://sync.test", ask, fetchFn)).map((e) => e.code)).toEqual(["AAAAAA"]);
    expect(fetchFn).toHaveBeenCalledWith(
      `https://sync.test/rooms/live/match?${liveMatchQuery(ask)}`,
      expect.anything(),
    );
  });

  it("is quietly empty with no server, an error status, a failed fetch or a bad body", async () => {
    expect(await fetchLiveMatch(null, ask, vi.fn())).toEqual([]);
    for (const status of [400, 429, 503])
      expect(await fetchLiveMatch("https://sync.test", ask, async () => new Response(null, { status }))).toEqual([]);
    expect(
      await fetchLiveMatch("https://sync.test", ask, async () => {
        throw new Error("offline");
      }),
    ).toEqual([]);
    expect(await fetchLiveMatch("https://sync.test", ask, async () => new Response("nope"))).toEqual([]);
  });
});

const deps = (
  answers: Record<string, LiveRoomEntry[]>,
  hidden: LiveHidden = NOTHING_HIDDEN,
  servers: MatchDeps["servers"] = () => [{ server: undefined, url: "https://a.test" }],
): MatchDeps => ({
  servers,
  fetchRooms: async (url) => answers[url ?? ""] ?? [],
  hidden: () => hidden,
});

describe("matchCandidates", () => {
  it("drops campaign rooms and rooms the player hid, keeping the server's order", async () => {
    const hidden: LiveHidden = { rooms: new Set(["official:HIDDEN"]), hosts: new Map(), serverHost: "" };
    const rooms = await matchCandidates(
      ask,
      deps(
        {
          "https://a.test": [
            entry("FULL12", { seatsTaken: 3, seatsTotal: 4 }),
            entry("CAMPGN", { campaign: true }),
            entry("HIDDEN"),
            entry("EMPTY1", { seatsTaken: 0, seatsTotal: 4 }),
          ],
        },
        hidden,
      ),
    );
    expect(rooms.map((r) => r.code)).toEqual(["FULL12", "EMPTY1"]);
  });

  it("asks each server to leave out the rooms and hosts the player hid there, capped", async () => {
    const hidden: LiveHidden = {
      rooms: new Set([
        ...Array.from({ length: 60 }, (_, i) => `official:R${i}`),
        "home.test:HOME12",
        "official:OFFIC1",
      ]),
      hosts: new Map([
        ["old", { hostId: "old", name: "A", at: 1 }],
        ["new", { hostId: "new", name: "B", at: 2 }],
      ]),
      serverHost: "home.test",
    };
    const asks: Record<string, LiveMatchAsk> = {};
    const d: MatchDeps = {
      servers: () => [
        { server: "official", url: "https://a.test" },
        { server: "custom", url: "https://b.test" },
      ],
      fetchRooms: async (url, sent) => {
        asks[url ?? ""] = sent;
        return [];
      },
      hidden: () => hidden,
    };
    await matchCandidates(ask, d);
    expect(asks["https://a.test"]!.skipCodes).toHaveLength(50);
    expect(asks["https://a.test"]!.skipCodes).toContain("OFFIC1");
    expect(asks["https://a.test"]!.skipHosts).toEqual(["new", "old"]);
    expect(asks["https://b.test"]!.skipCodes).toEqual(["HOME12"]);
    expect(asks["https://b.test"]!.skipHosts).toBeUndefined();
  });

  it("mixes two servers fullest first and says where each room is", async () => {
    const rooms = await matchCandidates(
      ask,
      deps(
        {
          "https://a.test": [entry("OFFIC1", { seatsTaken: 1, seatsTotal: 4 })],
          "https://b.test": [entry("HOME12", { seatsTaken: 3, seatsTotal: 4 })],
        },
        NOTHING_HIDDEN,
        () => [
          { server: "official", url: "https://a.test" },
          { server: "custom", url: "https://b.test" },
        ],
      ),
    );
    expect(rooms.map((r) => [r.code, r.server])).toEqual([
      ["HOME12", "custom"],
      ["OFFIC1", "official"],
    ]);
  });
});
