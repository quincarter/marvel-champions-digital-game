import { describe, expect, test, vi } from "vitest";
import type { SessionConfig } from "../engine/host.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import {
  boundCampaignRunOf,
  campaignStartWords,
  hostCampaignRunWith,
  missingCampaignMods,
  startCampaignIssueWith,
  type CampaignIssueStartDeps,
  type CampaignRoomView,
  type HostCampaignDeps,
} from "./campaign-room-host.js";

const record = (extra: Record<string, unknown> = {}): CampaignRecord =>
  ({
    id: "run-1",
    campaignId: "rise",
    name: "Rise",
    seats: [
      { seatNumber: 1, identityCardId: "a" },
      { seatNumber: 2, identityCardId: "b" },
    ],
    attempt: { nodeId: "n1" },
    ...extra,
  }) as unknown as CampaignRecord;

const view = (over: Partial<CampaignRoomView> = {}): CampaignRoomView => ({
  role: "host",
  connection: "connected",
  seats: [
    { id: "h1", holder: "u1" },
    { id: "h2", holder: "u2" },
  ],
  refusalSeq: null,
  roomId: "room-1",
  rev: 4,
  boundRunId: null,
  ...over,
});

describe("missingCampaignMods", () => {
  test("a mod is missing unless the same id is loaded at the same version", () => {
    const needed = [
      { id: "a", version: "1" },
      { id: "b", version: "2" },
    ];
    expect(missingCampaignMods(needed, [{ id: "a", version: "1" }])).toEqual([{ id: "b", version: "2" }]);
    expect(
      missingCampaignMods(needed, [
        { id: "a", version: "1" },
        { id: "b", version: "3" },
      ]),
    ).toEqual([{ id: "b", version: "2" }]);
    expect(missingCampaignMods([], [])).toEqual([]);
  });
});

describe("hostCampaignRunWith", () => {
  function deps(over: Partial<HostCampaignDeps> = {}, room: () => CampaignRoomView = () => view()) {
    const setLobby = vi.fn();
    const made: HostCampaignDeps = {
      room,
      load: async () => record(),
      heroName: (id) => `Hero ${id}`,
      issueName: () => "Issue One",
      installed: () => [],
      setLobby,
      settled: async () => true,
      ...over,
    };
    return { made, setLobby };
  }

  test("only the host binds a run", async () => {
    const { made, setLobby } = deps({}, () => view({ role: "guest" }));
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: false, reason: "not-host" });
    expect(setLobby).not.toHaveBeenCalled();
  });

  test("a room that is not connected is a lobby failure", async () => {
    const { made } = deps({}, () => view({ connection: "connecting" }));
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: false, reason: "lobby" });
  });

  test("a run that is gone is no-run", async () => {
    const { made, setLobby } = deps({ load: async () => null });
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: false, reason: "no-run" });
    expect(setLobby).not.toHaveBeenCalled();
  });

  test("a mod the run carries that is not loaded here is refused before the lobby changes", async () => {
    const { made, setLobby } = deps({
      load: async () => record({ houseRulePacks: [{ id: "hr", version: "1.0.0" }] }),
    });
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: false, reason: "mods" });
    expect(setLobby).not.toHaveBeenCalled();
  });

  test("binds the summary, the heroes as seats and the run's mods in one change, not kept for the next room", async () => {
    const { made, setLobby } = deps(
      {
        load: async () => record({ houseRulePacks: [{ id: "hr", version: "1.0.0" }] }),
        installed: () => [{ id: "hr", version: "1.0.0" }],
      },
      () => view({ boundRunId: "run-1" }),
    );
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: true });
    expect(setLobby).toHaveBeenCalledTimes(1);
    expect(setLobby).toHaveBeenCalledWith({
      settings: {
        campaign: {
          runId: "run-1",
          campaignId: "rise",
          name: "Rise",
          issue: "Issue One",
          heroes: ["Hero a", "Hero b"],
        },
        mods: [{ id: "hr", version: "1.0.0" }],
      },
      seats: [
        { id: "h1", label: "Hero a", player: "p1" },
        { id: "h2", label: "Hero b", player: "p2" },
      ],
      keep: false,
    });
  });

  test("a room that answers with a refusal, or not at all, is a lobby failure", async () => {
    const refused = deps({ settled: async () => true }, () => view({ refusalSeq: 3 }));
    expect(await hostCampaignRunWith(refused.made, "run-1")).toEqual({ ok: false, reason: "lobby" });
    const silent = deps({ settled: async () => false });
    expect(await hostCampaignRunWith(silent.made, "run-1")).toEqual({ ok: false, reason: "lobby" });
  });
});

describe("startCampaignIssueWith", () => {
  const config = { scenarioId: "rhino" } as unknown as SessionConfig;
  function deps(over: Partial<CampaignIssueStartDeps> = {}) {
    const start = vi.fn(async (_config: SessionConfig) => true);
    const resume = vi.fn(async (_id: string, _signal?: AbortSignal) => true);
    const retire = vi.fn(async (_id: string) => undefined);
    const mapSeats = vi.fn(async (rev: number): Promise<number | null> => rev);
    const made: CampaignIssueStartDeps = {
      room: () => view(),
      ready: () => null,
      mapSeats,
      launchConfig: () => config,
      attemptGames: async () => [],
      retire,
      resume,
      start,
      storeState: () => ({ status: "ready" }),
      ...over,
    };
    return { made, start, resume, retire, mapSeats };
  }

  test("the start checks come first and nothing starts when one fails", async () => {
    const guest = deps({ room: () => view({ role: "guest" }) });
    expect(await startCampaignIssueWith(guest.made, record())).toEqual({ ok: false, reason: "not-host" });
    const noIssue = deps();
    expect(await startCampaignIssueWith(noIssue.made, record({ attempt: null }))).toEqual({
      ok: false,
      reason: "no-issue",
    });
    const open = deps({
      room: () =>
        view({
          seats: [
            { id: "h1", holder: "u1" },
            { id: "h2", holder: null },
          ],
        }),
    });
    expect(await startCampaignIssueWith(open.made, record())).toEqual({
      ok: false,
      reason: "unfilled",
      seatIds: ["h2"],
    });
    const changed = deps({ room: () => view({ seats: [{ id: "s1", holder: "u1" }] }) });
    expect(await startCampaignIssueWith(changed.made, record())).toEqual({ ok: false, reason: "seats-changed" });
    for (const d of [guest, noIssue, open, changed]) expect(d.start).not.toHaveBeenCalled();
  });

  test("a room that is not ready (reconnecting, a holder away, a build mismatch) refuses with the room's words", async () => {
    const words = { key: "room.start.notConnected" as const };
    const d = deps({ ready: () => words });
    expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: false, reason: "not-ready", words });
    expect(d.start).not.toHaveBeenCalled();
    expect(d.retire).not.toHaveBeenCalled();
  });

  test("starts the run's launch config as the room's game at the mapped lobby revision", async () => {
    const { made, start, mapSeats } = deps({ mapSeats: vi.fn(async (rev: number) => rev + 1) });
    expect(await startCampaignIssueWith(made, record())).toEqual({ ok: true, resumed: false });
    expect(start).toHaveBeenCalledWith({ ...config, roomLobbyRev: 5 });
    expect(mapSeats).not.toHaveBeenCalled();
  });

  test("a lobby that moved on while the seats were mapped starts nothing", async () => {
    const { made, start } = deps({ mapSeats: vi.fn(async () => null) });
    expect(await startCampaignIssueWith(made, record())).toEqual({ ok: false, reason: "lobby-changed" });
    expect(start).not.toHaveBeenCalled();
  });

  test("picks up this room's own game of the issue and retires every other game of it", async () => {
    const { made, start, resume, retire } = deps({
      attemptGames: async () => [
        { id: "offline", room: null },
        { id: "mine", room: "room-1" },
        { id: "older-room", room: "room-0" },
      ],
    });
    const signal = new AbortController().signal;
    expect(await startCampaignIssueWith(made, record(), { signal })).toEqual({ ok: true, resumed: true });
    expect(resume).toHaveBeenCalledWith("mine", signal);
    expect(retire.mock.calls.map((call) => call[0])).toEqual(["offline", "older-room"]);
    expect(start).not.toHaveBeenCalled();
  });

  test("an offline game of the issue is retired before the room deals it anew", async () => {
    const { made, start, resume, retire } = deps({ attemptGames: async () => [{ id: "offline", room: null }] });
    expect(await startCampaignIssueWith(made, record())).toEqual({ ok: true, resumed: false });
    expect(retire).toHaveBeenCalledWith("offline");
    expect(resume).not.toHaveBeenCalled();
    expect(start).toHaveBeenCalledTimes(1);
  });

  test("a resume that fails to open starts the issue; a resume that lost the session is superseded", async () => {
    let status = "failed";
    const failed = deps({ attemptGames: async () => [{ id: "mine", room: "room-1" }], storeState: () => ({ status }) });
    failed.start.mockImplementation(async () => {
      status = "ready";
      return true;
    });
    expect(await startCampaignIssueWith(failed.made, record())).toEqual({ ok: true, resumed: false });
    const lost = deps({
      attemptGames: async () => [{ id: "mine", room: "room-1" }],
      resume: vi.fn(async () => false),
    });
    expect(await startCampaignIssueWith(lost.made, record())).toEqual({ ok: false, reason: "superseded" });
  });

  test("Same hands deals the issue again on the seed and neither resumes nor retires", async () => {
    const { made, start, resume, retire } = deps({ attemptGames: async () => [{ id: "mine", room: "room-1" }] });
    await startCampaignIssueWith(made, record(), { replaySeed: 7 });
    expect(resume).not.toHaveBeenCalled();
    expect(retire).not.toHaveBeenCalled();
    expect(start).toHaveBeenCalledWith({ ...config, seed: 7, roomLobbyRev: 4 });
  });

  test("a start that lost the session is superseded; a failed start carries the store's reason", async () => {
    const lost = deps({ start: vi.fn(async () => false) });
    expect(await startCampaignIssueWith(lost.made, record())).toEqual({ ok: false, reason: "superseded" });
    const failed = deps({ storeState: () => ({ status: "failed", error: "boom", illegalDecks: 1 }) });
    expect(await startCampaignIssueWith(failed.made, record())).toEqual({
      ok: false,
      reason: "start-failed",
      error: "boom",
      illegalDeck: true,
    });
  });
});

describe("campaignStartWords", () => {
  test("names words for every failure and none for a superseded open", () => {
    expect(campaignStartWords({ ok: false, reason: "not-host" })).toEqual({ key: "briefing.room.notHost" });
    expect(campaignStartWords({ ok: false, reason: "no-issue" })).toEqual({ key: "briefing.room.noIssue" });
    expect(campaignStartWords({ ok: false, reason: "seats-changed" })).toEqual({ key: "briefing.room.seatsChanged" });
    expect(campaignStartWords({ ok: false, reason: "unfilled", seatIds: ["h2"] })).toEqual({
      key: "briefing.room.unfilled",
    });
    expect(campaignStartWords({ ok: false, reason: "lobby-changed" })).toEqual({ key: "briefing.room.lobbyChanged" });
    expect(campaignStartWords({ ok: false, reason: "not-ready", words: { key: "room.start.notConnected" } })).toEqual({
      key: "room.start.notConnected",
    });
    expect(campaignStartWords({ ok: false, reason: "start-failed", error: null, illegalDeck: true })).toEqual({
      key: "briefing.error.illegalDeck",
    });
    expect(campaignStartWords({ ok: false, reason: "start-failed", error: "x", illegalDeck: false })).toEqual({
      key: "briefing.error.setup",
    });
    expect(campaignStartWords({ ok: false, reason: "superseded" })).toBeNull();
  });
});

describe("boundCampaignRunOf", () => {
  const room = (role: string, connection: string) => ({ role, connection, settings: { campaign: { runId: "run-1" } } });
  test("the host's connected or reconnecting room is bound to its run", () => {
    expect(boundCampaignRunOf(room("host", "connected"))).toBe("run-1");
    expect(boundCampaignRunOf(room("host", "reconnecting"))).toBe("run-1");
  });
  test("an ended or idle room, a guest and a plain lobby bind nothing", () => {
    expect(boundCampaignRunOf(room("host", "ended"))).toBeNull();
    expect(boundCampaignRunOf(room("host", "idle"))).toBeNull();
    expect(boundCampaignRunOf(room("guest", "connected"))).toBeNull();
    expect(boundCampaignRunOf({ role: "host", connection: "connected", settings: {} })).toBeNull();
    expect(boundCampaignRunOf({ role: "host", connection: "connected", settings: null })).toBeNull();
  });
  test("an ended room's Aftermath goes on to the opener", async () => {
    const { leavesToRoomLobby } = await import("../view/campaign-aftermath-model.js");
    expect(leavesToRoomLobby(boundCampaignRunOf(room("host", "ended")), "run-1", "active")).toBe(false);
    expect(leavesToRoomLobby(boundCampaignRunOf(room("host", "connected")), "run-1", "active")).toBe(true);
  });
});
