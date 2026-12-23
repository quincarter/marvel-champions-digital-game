import { describe, expect, test, vi } from "vitest";
import type { SessionConfig } from "../engine/host.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { RoomAdmission } from "./campaign-admission.js";
import { campaignSeatsOf, lobbyCampaignOf } from "./campaign-room.js";
import {
  boundCampaignRunOf,
  campaignStartWords,
  createLobbyReconciler,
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
    position: { nextNodeId: "n2", resolved: {} },
    status: "active",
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
  campaign: null,
  mods: [],
  modsAllowed: null,
  mode: "standard",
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
      choiceLabel: "chosen in the Briefing",
      installed: () => [],
      hostable: () => true,
      setLobby,
      settled: async () => true,
      ...over,
    };
    return { made, setLobby };
  }

  test("a run this build cannot host (an incompatible copy) is never bound", async () => {
    const { made, setLobby } = deps({ hostable: () => false });
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: false, reason: "no-run" });
    expect(setLobby).not.toHaveBeenCalled();
  });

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

  test("a copy sync kept against the player's own run in the cloud is refused before the lobby changes", async () => {
    const { made, setLobby } = deps({
      load: async () =>
        record({ online: { role: "copy", runId: "run-1", cloudRun: "held" } } as Partial<CampaignRecord>),
    });
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: false, reason: "cloud-run" });
    expect(setLobby).not.toHaveBeenCalled();
  });

  test("a mod the run carries that is not loaded here is refused before the lobby changes", async () => {
    const { made, setLobby } = deps({
      load: async () => record({ houseRulePacks: [{ id: "hr", version: "1.0.0" }] }),
    });
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: false, reason: "mods" });
    expect(setLobby).not.toHaveBeenCalled();
  });

  test("a mod the server does not let rooms use is refused before the lobby changes, unless the room has it (#1454)", async () => {
    const mod = { id: "hr", version: "1.0.0" };
    const run = { load: async () => record({ houseRulePacks: [mod] }), installed: () => [mod] };
    const refused = deps(run, () => view({ modsAllowed: ["other"] }));
    expect(await hostCampaignRunWith(refused.made, "run-1")).toEqual({ ok: false, reason: "server-mods" });
    expect(refused.setLobby).not.toHaveBeenCalled();
    for (const room of [view({ modsAllowed: ["hr"] }), view({ modsAllowed: [], mods: [mod] })]) {
      const { made, setLobby } = deps(run, () => room);
      // The made-up room never shows the change, so what counts is that it was asked for.
      await hostCampaignRunWith(made, "run-1");
      expect(setLobby).toHaveBeenCalled();
    }
  });

  test("a bound run whose summary differs only in the result to record does not wait for the room (issue #1568)", async () => {
    // A room server older than `toRecord` drops it, so the change brings no new revision to wait for.
    const heroName = (id: string) => `Hero ${id}`;
    const shown = lobbyCampaignOf(record(), { heroName, issueName: () => "Issue One", choiceLabel: "chosen" });
    const seats = campaignSeatsOf(record(), heroName).map((seat) => ({ ...seat, holder: null }));
    const settled = vi.fn(async () => false);
    const { made, setLobby } = deps({ settled, toRecord: () => "win" }, () =>
      view({ boundRunId: "run-1", campaign: shown, seats: seats as unknown as CampaignRoomView["seats"] }),
    );
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: true });
    expect(setLobby).toHaveBeenCalledTimes(1);
    expect(setLobby.mock.calls[0]![0]).toMatchObject({ settings: { campaign: { ...shown, toRecord: "win" } } });
    expect(setLobby.mock.calls[0]![0].seats).toBeUndefined();
    expect(settled).not.toHaveBeenCalled();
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
      ifRev: 4,
      keep: false,
    });
  });

  test("a lobby that already shows the run as it is sends nothing", async () => {
    const shown = view({
      boundRunId: "run-1",
      campaign: { runId: "run-1", campaignId: "rise", name: "Rise", issue: "Issue One", heroes: ["Hero a", "Hero b"] },
      seats: [
        { id: "h1", holder: "u1", label: "Hero a" },
        { id: "h2", holder: "u2", label: "Hero b" },
      ],
    });
    const { made, setLobby } = deps({}, () => shown);
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: true });
    expect(setLobby).not.toHaveBeenCalled();
  });

  test("a host who left for another room while the run loaded changes neither room and sees a lobby failure", async () => {
    let current = view();
    let release!: () => void;
    const loading = new Promise<void>((resolve) => (release = resolve));
    const { made, setLobby } = deps(
      {
        load: async () => {
          await loading;
          return record();
        },
      },
      () => current,
    );
    const pending = hostCampaignRunWith(made, "run-1");
    current = view({ roomId: "room-2" });
    release();
    expect(await pending).toEqual({ ok: false, reason: "lobby" });
    expect(setLobby).not.toHaveBeenCalled();
  });

  test("a room that dropped or was handed over while the run loaded is not written either", async () => {
    for (const next of [{ connection: "reconnecting" }, { role: "guest" as const }]) {
      let current = view();
      const { made, setLobby } = deps(
        {
          load: async () => {
            current = view(next);
            return record();
          },
        },
        () => current,
      );
      expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: false, reason: "lobby" });
      expect(setLobby).not.toHaveBeenCalled();
    }
  });

  test("a newer pick supersedes an older one still loading; only the newer one binds", async () => {
    const releases: (() => void)[] = [];
    const { made, setLobby } = deps({
      load: (id) =>
        new Promise((resolve) => {
          releases.push(() => resolve(record({ id })));
        }),
      settled: async () => true,
    });
    const first = hostCampaignRunWith(made, "run-1");
    const second = hostCampaignRunWith(made, "run-2");
    releases[0]!();
    expect(await first).toEqual({ ok: false, reason: "superseded" });
    expect(setLobby).not.toHaveBeenCalled();
    releases[1]!();
    await second;
    expect(setLobby).toHaveBeenCalledTimes(1);
    expect(setLobby.mock.calls[0]![0].settings.campaign.runId).toBe("run-2");
  });

  test("the acknowledgement only counts for the room the pick was made in", async () => {
    let current = view();
    const { made } = deps(
      {
        settled: async (done) => {
          // Another room names the same run and has moved on: that is not this pick's answer.
          expect(done(view({ roomId: "room-2", boundRunId: "run-1", rev: 9 }))).toBe(false);
          expect(done(view({ boundRunId: "run-1", rev: 5 }))).toBe(true);
          expect(done(view({ boundRunId: "run-1", rev: 4 }))).toBe(false);
          current = view({ boundRunId: "run-1", rev: 5 });
          return true;
        },
      },
      () => current,
    );
    expect(await hostCampaignRunWith(made, "run-1")).toEqual({ ok: true });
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
      watchAdmission: () => async () => "accepted",
      gidOf: async (id) => `gid-${id}`,
      storeState: () => ({ status: "ready", gameId: "new-game", liveGid: "gid-new-game" }),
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
    expect(start).toHaveBeenCalledWith({ ...config, roomLobbyRev: 5 }, undefined);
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

  describe("an existing offline game of the issue is kept until the replacement has started", () => {
    const offline = [{ id: "offline", room: null }];

    test("a lobby that moved on while the seats were mapped", async () => {
      const d = deps({ attemptGames: async () => offline, mapSeats: vi.fn(async () => null) });
      expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: false, reason: "lobby-changed" });
      expect(d.retire).not.toHaveBeenCalled();
      expect(d.start).not.toHaveBeenCalled();
    });

    test("a start the engine refused", async () => {
      const d = deps({
        attemptGames: async () => offline,
        storeState: () => ({ status: "failed", error: "bad deck" }),
      });
      expect((await startCampaignIssueWith(d.made, record())).ok).toBe(false);
      expect(d.retire).not.toHaveBeenCalled();
    });

    test("a start the room refuses retires only the new game's own save; one it never confirms retires nothing", async () => {
      const refused = deps({ attemptGames: async () => offline, watchAdmission: () => async () => "refused" });
      expect(await startCampaignIssueWith(refused.made, record())).toEqual({ ok: false, reason: "lobby-changed" });
      expect(refused.start).toHaveBeenCalledTimes(1);
      expect(refused.retire.mock.calls.map((call) => call[0])).toEqual(["new-game"]);
      const silent = deps({ attemptGames: async () => offline, watchAdmission: () => async () => "timeout" });
      expect(await startCampaignIssueWith(silent.made, record())).toEqual({ ok: false, reason: "not-confirmed" });
      expect(silent.retire).not.toHaveBeenCalled();
    });

    test("a start the room admits retires the older games, and the watch begins before the start", async () => {
      const order: string[] = [];
      const d = deps({
        attemptGames: async () => offline,
        watchAdmission: () => {
          order.push("watch");
          return async () => "accepted";
        },
        start: vi.fn(async () => {
          order.push("start");
          return true;
        }),
      });
      expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: true, resumed: false });
      expect(order).toEqual(["watch", "start"]);
      expect(d.retire).toHaveBeenCalled();
    });

    test("the room's own game whose publisher gave up is replaced; it and the others go once the new game is admitted", async () => {
      const own = [...offline, { id: "mine", room: "room-1" }];
      const answers: (string | null)[] = [];
      let first = true;
      const d = deps({
        attemptGames: async () => own,
        watchNotAdmitted: () => (gid) => gid === "gid-mine",
        watchAdmission: () => async (gid) => {
          answers.push(gid);
          if (!first) return "accepted";
          first = false;
          return "timeout";
        },
      });
      expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: true, resumed: false });
      expect(d.resume).toHaveBeenCalledWith("mine", undefined);
      expect(d.start).toHaveBeenCalledTimes(1);
      expect(d.retire.mock.calls.map((call) => call[0])).toEqual(["mine", "offline"]);
      expect(answers).toEqual(["gid-mine", "gid-new-game"]);
      const admitted = deps({ attemptGames: async () => own });
      expect(await startCampaignIssueWith(admitted.made, record())).toEqual({ ok: true, resumed: true });
      expect(admitted.start).not.toHaveBeenCalled();
      expect(admitted.retire.mock.calls.map((call) => call[0])).toEqual(["offline"]);
    });

    test("a resume that times out leaves the save intact and asks for another Open; its id appearing late is accepted", async () => {
      const own = [...offline, { id: "mine", room: "room-1" }];
      const silent = deps({ attemptGames: async () => own, watchAdmission: () => async () => "timeout" });
      expect(await startCampaignIssueWith(silent.made, record())).toEqual({ ok: false, reason: "not-confirmed" });
      expect(silent.start).not.toHaveBeenCalled();
      expect(silent.mapSeats).not.toHaveBeenCalled();
      expect(silent.retire).not.toHaveBeenCalled();
      // The next Open finds the Worker took it after all.
      const late = deps({ attemptGames: async () => own });
      expect(await startCampaignIssueWith(late.made, record())).toEqual({ ok: true, resumed: true });
      expect(late.retire.mock.calls.map((call) => call[0])).toEqual(["offline"]);
    });

    test("a refusal during a resume, or a plain start the Worker admits after the wait, keeps the save", async () => {
      const own = [{ id: "mine", room: "room-1" }];
      // An unrelated refusal (a lobby action, a transient not-saved) says nothing of a resume that sends no start.
      const refused = deps({ attemptGames: async () => own, watchAdmission: () => async () => "refused" });
      expect(await startCampaignIssueWith(refused.made, record())).toEqual({ ok: false, reason: "not-confirmed" });
      expect(refused.start).not.toHaveBeenCalled();
      expect(refused.retire).not.toHaveBeenCalled();
      // The publisher sent a plain start and the Worker is slow: no give-up was said, so nothing is replaced.
      const slow = deps({
        attemptGames: async () => own,
        watchAdmission: () => async () => "timeout",
        watchNotAdmitted: () => () => false,
      });
      expect(await startCampaignIssueWith(slow.made, record())).toEqual({ ok: false, reason: "not-confirmed" });
      expect(slow.retire).not.toHaveBeenCalled();
      // A give-up said for another game's id does not count either.
      const other = deps({
        attemptGames: async () => own,
        watchAdmission: () => async () => "timeout",
        watchNotAdmitted: () => (gid) => gid === "gid-other",
      });
      expect((await startCampaignIssueWith(other.made, record())).ok).toBe(false);
      expect(other.retire).not.toHaveBeenCalled();
    });

    test("a reload into an empty room, whose publisher gave up, deals anew at once and retires the old save after admission", async () => {
      const retired: string[] = [];
      let admitted = false;
      const d = deps({
        attemptGames: async () => [{ id: "mine", room: "room-1" }],
        watchNotAdmitted: () => () => true,
        retire: vi.fn(async (id: string) => {
          retired.push(`${id}:${admitted}`);
        }),
        watchAdmission: () => async (gid) => {
          if (gid === "gid-mine") return "timeout";
          admitted = true;
          return "accepted";
        },
      });
      expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: true, resumed: false });
      expect(retired).toEqual(["mine:true"]);
    });

    test("a resume whose publisher gave up, then a replacement that fails, is refused, times out, is superseded or cannot be mapped, keeps the old game", async () => {
      const own = [{ id: "mine", room: "room-1" }];
      const gaveUp = { watchNotAdmitted: () => () => true };
      const answers = (second: RoomAdmission) => {
        let first = true;
        return () => async () => {
          if (first) {
            first = false;
            return "timeout" as const;
          }
          return second;
        };
      };
      const failed = deps({
        ...gaveUp,
        attemptGames: async () => own,
        watchAdmission: answers("accepted"),
        storeState: (() => {
          let calls = 0;
          return () => (++calls < 2 ? { status: "ready" } : { status: "failed", error: "bad deck" });
        })(),
      });
      expect((await startCampaignIssueWith(failed.made, record())).ok).toBe(false);
      expect(failed.retire).not.toHaveBeenCalled();
      const refusedAgain = deps({
        ...gaveUp,
        attemptGames: async () => own,
        watchAdmission: answers("refused"),
      });
      expect(await startCampaignIssueWith(refusedAgain.made, record())).toEqual({ ok: false, reason: "lobby-changed" });
      expect(refusedAgain.retire.mock.calls.map((call) => call[0])).toEqual(["new-game"]);
      const timedOut = deps({
        ...gaveUp,
        attemptGames: async () => own,
        watchAdmission: answers("timeout"),
      });
      expect(await startCampaignIssueWith(timedOut.made, record())).toEqual({ ok: false, reason: "not-confirmed" });
      expect(timedOut.retire).not.toHaveBeenCalled();
      const gone = deps({
        ...gaveUp,
        attemptGames: async () => own,
        watchAdmission: answers("aborted"),
      });
      expect(await startCampaignIssueWith(gone.made, record())).toEqual({ ok: false, reason: "superseded" });
      expect(gone.retire).not.toHaveBeenCalled();
      const mapping = deps({
        ...gaveUp,
        attemptGames: async () => own,
        watchAdmission: answers("accepted"),
        mapSeats: vi.fn(async () => null),
      });
      expect(await startCampaignIssueWith(mapping.made, record())).toEqual({ ok: false, reason: "lobby-changed" });
      expect(mapping.retire).not.toHaveBeenCalled();
    });

    test("a game with no save is waited for under the publisher's own id and retires no older save; an open that ends retires nothing", async () => {
      const asked: (string | null)[] = [];
      const unsaved = deps({
        attemptGames: async () => offline,
        storeState: () => ({ status: "ready", gameId: null, liveGid: "g-nonce" }),
        watchAdmission: () => async (gid) => {
          asked.push(gid);
          return "accepted";
        },
      });
      expect(await startCampaignIssueWith(unsaved.made, record())).toEqual({ ok: true, resumed: false });
      expect(asked).toEqual(["g-nonce"]);
      expect(unsaved.retire).not.toHaveBeenCalled();
      // No identity at all: nothing can be matched, so nothing is accepted on a guess.
      const blind = deps({
        attemptGames: async () => offline,
        storeState: () => ({ status: "ready", gameId: null }),
        watchAdmission: () => async (gid) => (gid === null ? "timeout" : "accepted"),
      });
      expect(await startCampaignIssueWith(blind.made, record())).toEqual({ ok: false, reason: "not-confirmed" });
      expect(blind.retire).not.toHaveBeenCalled();
      const aborted = deps({ attemptGames: async () => offline, watchAdmission: () => async () => "aborted" });
      expect(await startCampaignIssueWith(aborted.made, record())).toEqual({ ok: false, reason: "superseded" });
      expect(aborted.retire).not.toHaveBeenCalled();
    });

    test("a start that lost the session to a newer open", async () => {
      const d = deps({ attemptGames: async () => offline, start: vi.fn(async () => false) });
      expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: false, reason: "superseded" });
      expect(d.retire).not.toHaveBeenCalled();
    });

    test("a start that throws", async () => {
      const d = deps({
        attemptGames: async () => offline,
        start: vi.fn(async () => {
          throw new Error("no config");
        }),
      });
      await expect(startCampaignIssueWith(d.made, record())).rejects.toThrow("no config");
      expect(d.retire).not.toHaveBeenCalled();
    });

    test("a visit that ends while the games are listed starts and maps nothing", async () => {
      const visit = new AbortController();
      const d = deps({
        attemptGames: async () => {
          visit.abort();
          return offline;
        },
      });
      expect(await startCampaignIssueWith(d.made, record(), { signal: visit.signal })).toEqual({
        ok: false,
        reason: "superseded",
      });
      expect(d.mapSeats).not.toHaveBeenCalled();
      expect(d.start).not.toHaveBeenCalled();
      expect(d.retire).not.toHaveBeenCalled();
    });

    test("a visit that ends while the seats are mapped starts nothing", async () => {
      const visit = new AbortController();
      const d = deps({
        attemptGames: async () => offline,
        mapSeats: vi.fn(async (rev: number) => {
          visit.abort();
          return rev;
        }),
      });
      expect((await startCampaignIssueWith(d.made, record(), { signal: visit.signal })).ok).toBe(false);
      expect(d.start).not.toHaveBeenCalled();
      expect(d.retire).not.toHaveBeenCalled();
    });

    test("a visit that ends during the start retires nothing, and the start was given its signal", async () => {
      const visit = new AbortController();
      const d = deps({
        attemptGames: async () => offline,
        start: vi.fn(async (_config: SessionConfig, _signal?: AbortSignal) => {
          visit.abort();
          return true;
        }),
      });
      expect(await startCampaignIssueWith(d.made, record(), { signal: visit.signal })).toEqual({
        ok: false,
        reason: "superseded",
      });
      expect(d.made.start).toHaveBeenCalledWith(expect.anything(), visit.signal);
      expect(d.retire).not.toHaveBeenCalled();
    });

    test("a visit that ends while this room's own game resumes retires nothing", async () => {
      const visit = new AbortController();
      const d = deps({
        attemptGames: async () => [...offline, { id: "mine", room: "room-1" }],
        resume: vi.fn(async () => {
          visit.abort();
          return true;
        }),
      });
      expect((await startCampaignIssueWith(d.made, record(), { signal: visit.signal })).ok).toBe(false);
      expect(d.retire).not.toHaveBeenCalled();
    });
  });

  test("a resume that fails to open starts the issue; a resume that lost the session is superseded", async () => {
    let status = "failed";
    const failed = deps({
      attemptGames: async () => [{ id: "mine", room: "room-1" }],
      storeState: () => ({ status, gameId: "new-game" }),
    });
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
    expect(start).toHaveBeenCalledWith({ ...config, seed: 7, roomLobbyRev: 4 }, undefined);
  });

  describe("a room switch or a rebound run while the start waits is superseded and retires nothing", () => {
    const offline = [{ id: "offline", room: null }];
    const own = [...offline, { id: "mine", room: "room-1" }];
    // One mutable view the fakes change from inside their awaits.
    function switching() {
      let current = view();
      return {
        room: () => current,
        change: {
          room: () => void (current = view({ roomId: "room-2" })),
          run: () => void (current = view({ boundRunId: "run-2" })),
        },
      };
    }
    for (const how of ["room", "run"] as const) {
      test(`${how} changes while the games load`, async () => {
        const s = switching();
        const d = deps({
          room: s.room,
          attemptGames: async () => {
            s.change[how]();
            return offline;
          },
        });
        expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: false, reason: "superseded" });
        expect(d.mapSeats).not.toHaveBeenCalled();
        expect(d.start).not.toHaveBeenCalled();
        expect(d.retire).not.toHaveBeenCalled();
      });

      test(`${how} changes while this room's own game resumes`, async () => {
        const s = switching();
        const d = deps({
          room: s.room,
          attemptGames: async () => own,
          resume: vi.fn(async () => {
            s.change[how]();
            return true;
          }),
        });
        expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: false, reason: "superseded" });
        expect(d.start).not.toHaveBeenCalled();
        expect(d.retire).not.toHaveBeenCalled();
      });

      test(`${how} changes while the seats are mapped`, async () => {
        const s = switching();
        const d = deps({
          room: s.room,
          attemptGames: async () => offline,
          mapSeats: vi.fn(async (rev: number) => {
            s.change[how]();
            return rev;
          }),
        });
        expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: false, reason: "superseded" });
        expect(d.start).not.toHaveBeenCalled();
        expect(d.retire).not.toHaveBeenCalled();
      });

      test(`${how} changes during the start, and the waiter was handed the room the start was made in`, async () => {
        const s = switching();
        const asked: (string | null)[] = [];
        const d = deps({
          room: s.room,
          attemptGames: async () => offline,
          start: vi.fn(async () => {
            s.change[how]();
            return true;
          }),
          watchAdmission: (roomId) => {
            asked.push(roomId);
            return async () => "accepted";
          },
        });
        expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: false, reason: "superseded" });
        expect(asked).toEqual(["room-1"]);
        expect(d.retire).not.toHaveBeenCalled();
      });

      test(`${how} changes during the admission wait, even when the Worker then accepts or refuses`, async () => {
        for (const answer of ["accepted", "refused"] as const) {
          const s = switching();
          const d = deps({
            room: s.room,
            attemptGames: async () => offline,
            watchAdmission: () => async () => {
              s.change[how]();
              return answer;
            },
          });
          expect(await startCampaignIssueWith(d.made, record())).toEqual({ ok: false, reason: "superseded" });
          expect(d.retire).not.toHaveBeenCalled();
        }
      });
    }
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

describe("createLobbyReconciler", () => {
  const names = {
    heroName: (id: string) => `Hero ${id}`,
    issueName: (_record: unknown, nodeId: string) => `Issue ${nodeId}`,
    choiceLabel: "chosen in the Briefing",
  };
  function rig() {
    let room = view({ boundRunId: "run-1" });
    let latest: CampaignRecord | null = null;
    const setLobby = vi.fn();
    const reconciler = createLobbyReconciler({ room: () => room, latest: () => latest, names, setLobby });
    return {
      reconciler,
      setLobby,
      setRoom: (next: Partial<CampaignRoomView>) => (room = { ...room, ...next }),
      write: (next: CampaignRecord) => (latest = next),
    };
  }

  test("a write while disconnected reaches the lobby on reconnect with no further write", () => {
    const r = rig();
    r.setRoom({ connection: "reconnecting" });
    r.write(record());
    r.reconciler.reconcile();
    expect(r.setLobby).not.toHaveBeenCalled();
    r.setRoom({ connection: "connected" });
    r.reconciler.reset();
    r.reconciler.reconcile();
    expect(r.setLobby).toHaveBeenCalledTimes(1);
    const change = r.setLobby.mock.calls[0]![0];
    expect(change.ifRev).toBe(4);
    expect(change.settings.campaign.issue).toBe("Issue n1");
    expect(change.seats.map((seat: { label: string }) => seat.label)).toEqual(["Hero a", "Hero b"]);
  });

  test("a mod the server doesn't allow is left out, so the rest of the run still reaches the lobby", () => {
    const r = rig();
    const pack = (id: string) => ({ id, version: "1.0.0" });
    r.setRoom({ modsAllowed: ["ok"], mods: [pack("had")] });
    r.write(record({ heroPacks: [pack("ok"), pack("had"), pack("banned")] } as unknown as Partial<CampaignRecord>));
    r.reconciler.reconcile();
    const { settings } = r.setLobby.mock.calls[0]![0];
    expect(settings.campaign.issue).toBe("Issue n1");
    expect(settings.mods).toEqual([pack("ok"), pack("had")]);
  });

  test("tries again without a mod the server stopped allowing, though the lobby has no new revision", () => {
    const r = rig();
    const mod = { id: "banned", version: "1.0.0" };
    r.write(record({ heroPacks: [mod] }));
    r.reconciler.reconcile();
    expect(r.setLobby.mock.calls[0]![0].settings.mods).toEqual([mod]);
    r.setRoom({ modsAllowed: [] });
    r.reconciler.reconcile();
    expect(r.setLobby).toHaveBeenCalledTimes(2);
    expect(r.setLobby.mock.calls[1]![0].settings).not.toHaveProperty("mods");
    r.setRoom({ modsAllowed: ["unrelated"] });
    r.reconciler.reconcile();
    expect(r.setLobby, "the same change is not sent twice").toHaveBeenCalledTimes(2);
  });

  test("sends once per lobby revision, again when the room moves or the socket comes back", () => {
    const r = rig();
    r.write(record());
    r.reconciler.reconcile();
    r.reconciler.reconcile();
    expect(r.setLobby).toHaveBeenCalledTimes(1);
    r.reconciler.reset();
    r.reconciler.reconcile();
    expect(r.setLobby).toHaveBeenCalledTimes(2);
    r.setRoom({ rev: 5 });
    r.reconciler.reconcile();
    expect(r.setLobby).toHaveBeenCalledTimes(3);
    expect(r.setLobby.mock.calls[2]![0].ifRev).toBe(5);
  });

  test("does nothing for another room's run, a guest, or a lobby that already shows the run", () => {
    const r = rig();
    r.write(record({ id: "other" }));
    r.reconciler.reconcile();
    r.setRoom({ role: "guest" });
    r.write(record());
    r.reconciler.reconcile();
    expect(r.setLobby).not.toHaveBeenCalled();
  });

  test("a changed hero or carried pack is sent with the summary", () => {
    const r = rig();
    r.write(record({ houseRulePacks: [{ id: "hr", version: "1.0.0" }] }));
    r.reconciler.reconcile();
    expect(r.setLobby.mock.calls[0]![0].settings.mods).toEqual([{ id: "hr", version: "1.0.0" }]);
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
    expect(campaignStartWords({ ok: false, reason: "not-confirmed" })).toEqual({ key: "briefing.room.notConfirmed" });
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
