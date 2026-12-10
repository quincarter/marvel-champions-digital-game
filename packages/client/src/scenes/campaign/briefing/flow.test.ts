// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { t } from "../../../i18n/translate.js";
import { briefingBusy, newBriefingState, type BriefingState } from "./context.js";
import { BriefingFlow } from "./flow.js";

const service = {
  compose: vi.fn(),
  discardAttempt: vi.fn(),
  load: vi.fn(),
  discardStaleAttempt: vi.fn(),
  definitionFor: vi.fn(),
  setIssueModes: vi.fn(),
  launchConfig: vi.fn(() => ({ scenarioId: "rhino" })),
};
const store = {
  listSaves: vi.fn(async () => []),
  resume: vi.fn(),
  start: vi.fn(),
  state: { status: "ready" } as Record<string, unknown>,
};
const goToScreen = vi.fn();
let playing: () => unknown = () => null;
vi.mock("../../../campaign/unfolded-game.js", () => ({ gameInProgressOf: () => playing() }));
const routeUnfolded = vi.fn(
  async (..._args: unknown[]): Promise<{ kind: string; gameId?: string; error?: string }> => ({ kind: "none" }),
);
vi.mock("../../../session.js", () => ({
  campaignService: () => service,
  appSession: () => ({ store, music: null }),
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (...args: unknown[]) => goToScreen(...args),
}));
let boundRun: string | null = null;
vi.mock("../../../campaign/room-binding.js", () => ({ roomBoundRunId: () => boundRun }));
const startInRoom = vi.fn();
vi.mock("../../../platform/campaign-room.js", () => ({
  startCampaignIssue: (...args: unknown[]) => startInRoom(...args),
}));
vi.mock("../unfolded-game-route.js", () => ({
  routeUnfoldedGame: (...args: unknown[]) => (routeUnfolded as (...a: unknown[]) => Promise<{ kind: string }>)(...args),
}));

const attempt = { nodeId: "n1", steps: [] };
const record = (withAttempt: boolean) =>
  ({
    id: "run",
    campaignId: "mut_gen",
    seats: [{ seatNumber: 1 }, { seatNumber: 2 }],
    attempt: withAttempt ? attempt : null,
  }) as never;

function setup(over: Partial<BriefingState> = {}) {
  const state: BriefingState = { ...newBriefingState({ runId: "run" }, false), record: record(false), ...over };
  const redraw = vi.fn();
  const scene = { sys: { isActive: () => true } } as unknown as Phaser.Scene;
  const visit = new AbortController();
  const navigate = vi.fn(async (go: () => boolean | void | Promise<boolean | void>) => (await go()) !== false);
  const load = async <T>(_key: string, run: (signal: AbortSignal) => Promise<T>) => {
    try {
      return { status: "ok" as const, value: await run(visit.signal) };
    } catch (error) {
      return { status: "error" as const, error };
    }
  };
  const flow = new BriefingFlow(scene, state, { signal: visit.signal, draw: redraw, navigate, load });
  return { state, flow, redraw, visit, navigate };
}

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

beforeEach(() => {
  for (const fn of Object.values(service)) fn.mockReset();
  service.launchConfig.mockReturnValue({ scenarioId: "rhino" });
  store.listSaves.mockReset().mockResolvedValue([]);
  store.resume.mockReset().mockResolvedValue(true);
  store.start.mockReset().mockResolvedValue(true);
  store.state = { status: "ready" };
  goToScreen.mockReset();
  routeUnfolded.mockReset().mockResolvedValue({ kind: "none" });
  playing = () => null;
  boundRun = null;
  startInRoom.mockReset();
});

describe("composing the issue", () => {
  it("a rejected compose recovers with an error and Try again, and a retry composes", async () => {
    const { state, flow } = setup();
    service.compose.mockRejectedValueOnce(new Error("storage failed"));
    await flow.compose();
    expect(state.composing).toBe(false);
    expect(state.composeFailed).toBe(true);
    expect(state.startError).toContain("storage failed");
    service.compose.mockResolvedValueOnce({ kind: "done", record: record(true) });
    flow.retry();
    await vi.waitFor(() => expect(state.record?.attempt).toBeTruthy());
    expect(state.composeFailed).toBe(false);
    expect(state.startError).toBeNull();
    expect(state.composing).toBe(false);
  });

  it("a rejected compose after an answer puts the offer and the earlier answers back", async () => {
    const pending = { instructionId: "i", slot: "s", seatNumber: null, options: ["a", "b"] } as never;
    const { state, flow } = setup({ pending, answers: [] });
    service.compose.mockRejectedValueOnce(new Error("engine failed"));
    flow.answer(["a"]);
    await vi.waitFor(() => expect(state.startError).not.toBeNull());
    expect(state.pending).toBe(pending);
    expect(state.answers).toEqual([]);
    expect(state.composeFailed).toBe(false);
    service.compose.mockResolvedValueOnce({ kind: "done", record: record(true) });
    flow.answer(["b"]);
    await vi.waitFor(() => expect(state.record?.attempt).toBeTruthy());
    expect(state.startError).toBeNull();
  });
});

describe("loading the run", () => {
  it("a failed load shows an error state with Try again, and a retry loads", async () => {
    const { state, flow, redraw } = setup({ record: null });
    service.load.mockRejectedValueOnce(new Error("storage unavailable"));
    await flow.load();
    expect(state.record).toBeNull();
    expect(state.loadError).toContain("storage unavailable");
    expect(redraw).toHaveBeenCalled();
    // Try again: the run is not there yet, so this loads it (not the issue's compose).
    service.load.mockResolvedValueOnce(null);
    service.discardStaleAttempt.mockResolvedValue(null);
    flow.retry();
    await vi.waitFor(() => expect(service.load).toHaveBeenCalledTimes(2));
    expect(state.loadError).toBeNull();
  });

  it("hands the unfolded-game route the visit's guard, and does not go on once the visit ended", async () => {
    const { flow, visit } = setup({ record: null });
    service.load.mockResolvedValueOnce(record(true));
    routeUnfolded.mockImplementationOnce(async (_scene: unknown, _record: unknown, guard: unknown) => {
      visit.abort();
      expect((guard as { alive: () => boolean }).alive()).toBe(false);
      return { kind: "none" };
    });
    await flow.load();
    expect(service.discardStaleAttempt).not.toHaveBeenCalled();
  });
});

describe("redirecting away from a run that is gone or finished", () => {
  it("a refused hand-over from a missing run shows a recoverable error with Try again, not a blank loading page", async () => {
    const { state, flow, redraw } = setup({ record: null });
    service.load.mockResolvedValue(null);
    service.discardStaleAttempt.mockResolvedValue(null);
    goToScreen.mockReturnValueOnce(false);
    await flow.load();
    expect(state.record).toBeNull();
    expect(state.loadError).not.toBeNull();
    expect(redraw).toHaveBeenCalled();
    // Try again loads again, and the redirect now goes through.
    flow.retry();
    await vi.waitFor(() => expect(goToScreen).toHaveBeenCalledTimes(2));
    expect(state.loadError).toBeNull();
  });

  it("a refused hand-over from a finished run shows the same recoverable error", async () => {
    const { state, flow } = setup({ record: null });
    service.load.mockResolvedValue({ id: "run", campaignId: "mut_gen", position: { nextNodeId: null }, seats: [] });
    service.discardStaleAttempt.mockImplementation(async (r: unknown) => r);
    service.definitionFor.mockReturnValue({ graph: { nodes: [], kind: "linear" }, logFields: [] });
    goToScreen.mockReturnValueOnce(false);
    await flow.load();
    expect(state.loadError).not.toBeNull();
    expect(state.record).toBeNull();
  });
});

describe("a finished game waiting to be folded in", () => {
  it("a refused Aftermath hand-over shows a recoverable error and never offers the mission again; Try again re-asks only the hand-over", async () => {
    const { state, flow, redraw } = setup({ record: null });
    service.load.mockResolvedValue(record(true));
    routeUnfolded.mockResolvedValueOnce({ kind: "refused", gameId: "g", error: "chunk" });
    await flow.load();
    expect(state.loadError).not.toBeNull();
    expect(state.record).toBeNull();
    expect(redraw).toHaveBeenCalled();
    // Nothing was discarded, restarted, composed or started.
    expect(service.discardStaleAttempt).not.toHaveBeenCalled();
    expect(service.discardAttempt).not.toHaveBeenCalled();
    expect(service.compose).not.toHaveBeenCalled();
    expect(store.start).not.toHaveBeenCalled();
    // Try again: the route is asked again and this time it hands over.
    routeUnfolded.mockResolvedValueOnce({ kind: "routed" });
    flow.retry();
    await vi.waitFor(() => expect(routeUnfolded).toHaveBeenCalledTimes(2));
    expect(state.loadError).toBeNull();
    expect(service.discardStaleAttempt).not.toHaveBeenCalled();
    expect(store.start).not.toHaveBeenCalled();
  });
});

describe("a visit that ends", () => {
  it("does nothing when a delayed compose comes back after the visit ended", async () => {
    const { state, flow, redraw, visit } = setup();
    const late = deferred<unknown>();
    service.compose.mockReturnValueOnce(late.promise);
    const composing = flow.compose();
    visit.abort();
    redraw.mockClear();
    late.resolve({ kind: "done", record: record(true) });
    await composing;
    expect(state.record?.attempt).toBeNull();
    expect(redraw).not.toHaveBeenCalled();
    expect(goToScreen).not.toHaveBeenCalled();
  });
});

describe("editing a deck", () => {
  it("only navigates: the Briefing discards nothing, and the answers ride in the route payload", async () => {
    const { state, flow } = setup({ record: record(true) });
    await flow.editDecks(1);
    expect(service.discardAttempt).not.toHaveBeenCalled();
    expect(goToScreen).toHaveBeenCalledTimes(1);
    const payload = goToScreen.mock.calls[0]!.slice(1) as [
      string,
      { runId: string; seatNumber: number; returnTo: { data: { answers?: unknown[]; openerReadNodeId?: string } } },
    ];
    expect(payload[1].runId).toBe("run");
    expect(payload[1].seatNumber).toBe(1);
    expect(payload[1].returnTo.data.answers?.length).toBeGreaterThan(0);
    expect(payload[1].returnTo.data.openerReadNodeId).toBe("n1");
    // The record on the page is untouched: it still holds the composed attempt.
    expect(state.record?.attempt).toBeTruthy();
  });

  it("serializes: two presses navigate once, and Open waits", async () => {
    const { state, flow } = setup({ record: record(true) });
    const first = flow.editDecks(1);
    const second = flow.editDecks(1);
    expect(state.editing).toBe(true);
    await second;
    await flow.openIssue();
    await first;
    expect(goToScreen).toHaveBeenCalledTimes(1);
    expect(state.starting).toBe(false);
  });

  it("a refused hand-over gives the page back with its composed attempt, ready to Open or Edit again", async () => {
    const { state, flow } = setup({ record: record(true) });
    goToScreen.mockReturnValueOnce(false);
    await flow.editDecks(1);
    expect(state.editing).toBe(false);
    expect(state.record?.attempt).toBeTruthy();
    expect(service.discardAttempt).not.toHaveBeenCalled();
    await flow.editDecks(1);
    expect(goToScreen).toHaveBeenCalledTimes(2);
  });
});

describe("opening the issue", () => {
  const ready = () => setup({ record: record(true) });

  it("a rejection at any step shows its message and leaves Open usable, never permanently busy", async () => {
    for (const [label, arrange] of [
      ["listSaves", () => store.listSaves.mockRejectedValueOnce(new Error("saves down"))],
      [
        "resume",
        () => {
          playing = () => ({ id: "g" });
          store.resume.mockRejectedValueOnce(new Error("resume failed"));
        },
      ],
      [
        "launchConfig",
        () =>
          service.launchConfig.mockImplementationOnce(() => {
            throw new Error("no config");
          }),
      ],
      ["start", () => store.start.mockRejectedValueOnce(new Error("start failed"))],
    ] as const) {
      store.listSaves.mockReset().mockResolvedValue([]);
      playing = () => null;
      const { state, flow } = ready();
      arrange();
      await flow.openIssue();
      expect(state.starting, label).toBe(false);
      expect(state.startError, label).not.toBeNull();
      // Retry: Open is pressable again.
      store.start.mockResolvedValueOnce(true);
      store.state = { status: "ready" };
      playing = () => null;
      await flow.openIssue();
      expect(state.startError, `${label} retry`).toBeNull();
    }
  });

  it("checks the visit right after the saves, before it resumes or starts anything", async () => {
    const { flow, visit } = ready();
    const saves = deferred<never[]>();
    store.listSaves.mockReturnValueOnce(saves.promise);
    const opening = flow.openIssue();
    visit.abort();
    saves.resolve([]);
    await opening;
    expect(store.resume).not.toHaveBeenCalled();
    expect(store.start).not.toHaveBeenCalled();
    expect(goToScreen).not.toHaveBeenCalled();
  });

  it("a game that failed to start leaves the page usable with the error", async () => {
    const { state, flow } = ready();
    store.start.mockImplementationOnce(async () => {
      store.state = { status: "failed", error: "No such deck" };
      return true;
    });
    await flow.openIssue();
    expect(state.starting).toBe(false);
    expect(state.startError).toBe("No such deck");
  });

  it("is busy, so the controller's B and the page take no input, from the press until the game is made", async () => {
    const { state, flow } = ready();
    const start = deferred<boolean>();
    store.start.mockReturnValueOnce(start.promise);
    const opening = flow.openIssue();
    await vi.waitFor(() => expect(store.start).toHaveBeenCalled());
    expect(briefingBusy(state)).toBe(true);
    start.resolve(true);
    await opening;
  });

  it("a start or resume superseded while the page stays open gives Open back and goes nowhere (#1106 review)", async () => {
    for (const label of ["start", "resume"] as const) {
      goToScreen.mockReset();
      playing = () => (label === "resume" ? { id: "g" } : null);
      const { state, flow } = ready();
      // A newer open took the session first: another request's game is on it, playing, and this open opened nothing.
      store[label].mockImplementationOnce(async () => {
        store.state = { status: "playing", game: { step: { phase: "player" } } };
        return false;
      });
      await flow.openIssue();
      expect(goToScreen, label).not.toHaveBeenCalled();
      expect(store.start, label).toHaveBeenCalledTimes(label === "start" ? 1 : 0);
      expect(state.starting, label).toBe(false);
      expect(state.startError, label).toBeNull();
      store.start.mockClear();
    }
  });
  it("a refused hand-over to the table gives the screen back with an error", async () => {
    const { state, flow } = ready();
    goToScreen.mockReturnValueOnce(false);
    await flow.openIssue();
    expect(state.starting).toBe(false);
    expect(state.startError).not.toBeNull();
  });
});

describe("changing a mode", () => {
  const withAttempt = () =>
    setup({
      record: {
        id: "run",
        campaignId: "mut_gen",
        seats: [],
        attempt: { nodeId: "n1", steps: [] },
        issueModes: {},
      } as never,
    });

  it("a rejected save leaves the answers and the opener node untouched, and a retry adds them once", async () => {
    const { state, flow } = withAttempt();
    service.setIssueModes.mockRejectedValueOnce(new Error("save failed"));
    await flow.setIssueMode("expert:on");
    expect(state.answers).toEqual([]);
    expect(state.data.openerReadNodeId).toBeUndefined();
    expect(state.toggling).toBe(false);
    expect(state.startError).toContain("save failed");
    // The retry succeeds: the attempt's own answers are carried once.
    service.setIssueModes.mockResolvedValueOnce({ ...(state.record as object), attempt: null });
    service.compose.mockResolvedValue({ kind: "done", record: record(true) });
    await flow.setIssueMode("expert:on");
    await vi.waitFor(() => expect(service.compose).toHaveBeenCalled());
    expect((service.compose.mock.calls[0] as unknown[])[1]).toHaveLength(1);
    expect(state.data.openerReadNodeId).toBe("n1");
  });
});

describe("the controller", () => {
  it("is blocked while a game is made, a deck attempt discarded or a mode saved, and free otherwise", () => {
    const free = newBriefingState({ runId: "run" }, false);
    expect(briefingBusy(free)).toBe(false);
    for (const over of [{ starting: true }, { editing: true }, { toggling: true }] as const) {
      expect(briefingBusy({ ...free, ...over })).toBe(true);
    }
  });
});

describe("opening the issue in a room bound to the run", () => {
  const ready = () => setup({ record: record(true) });

  it("starts through the room instead of the offline start, and goes to the deal", async () => {
    boundRun = "run";
    startInRoom.mockResolvedValue({ ok: true, resumed: false });
    const { state, flow } = ready();
    await flow.openIssue();
    expect(startInRoom).toHaveBeenCalledTimes(1);
    expect(store.start).not.toHaveBeenCalled();
    expect(store.listSaves).not.toHaveBeenCalled();
    expect(goToScreen).toHaveBeenCalledWith(expect.anything(), "SetupDeal", undefined);
    expect(state.startError).toBeNull();
  });

  it("shows the room's block reason and leaves Open usable", async () => {
    boundRun = "run";
    startInRoom.mockResolvedValue({ ok: false, reason: "unfilled", seatIds: ["h2"] });
    const { state, flow } = ready();
    await flow.openIssue();
    expect(state.startError).toBe("every hero needs a player before the issue opens");
    expect(state.starting).toBe(false);
    expect(goToScreen).not.toHaveBeenCalled();
  });

  it("shows the room's own words when it is not ready", async () => {
    boundRun = "run";
    startInRoom.mockResolvedValue({ ok: false, reason: "not-ready", words: { key: "room.start.notConnected" } });
    const { state, flow } = ready();
    await flow.openIssue();
    expect(state.startError).toBe(t("room.start.notConnected"));
    expect(state.starting).toBe(false);
  });

  it("a superseded open shows nothing and gives Open back", async () => {
    boundRun = "run";
    startInRoom.mockResolvedValue({ ok: false, reason: "superseded" });
    const { state, flow } = ready();
    await flow.openIssue();
    expect(state.startError).toBeNull();
    expect(state.starting).toBe(false);
  });

  it("a room bound to another run leaves this run's start offline", async () => {
    boundRun = "other";
    const { flow } = ready();
    await flow.openIssue();
    expect(startInRoom).not.toHaveBeenCalled();
    expect(store.start).toHaveBeenCalledTimes(1);
  });
});
