// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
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
const routeUnfolded = vi.fn(async (..._args: unknown[]) => false);
vi.mock("../../../session.js", () => ({
  campaignService: () => service,
  appSession: () => ({ store, music: null }),
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (...args: unknown[]) => goToScreen(...args),
}));
vi.mock("../unfolded-game-route.js", () => ({
  routeUnfoldedGame: (...args: unknown[]) => (routeUnfolded as (...a: unknown[]) => Promise<boolean>)(...args),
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
  store.resume.mockReset();
  store.start.mockReset();
  store.state = { status: "ready" };
  goToScreen.mockReset();
  routeUnfolded.mockReset().mockResolvedValue(false);
  playing = () => null;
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
      return false;
    });
    await flow.load();
    expect(service.discardStaleAttempt).not.toHaveBeenCalled();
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

  it("does not navigate to the deck editor when the visit ended while the attempt was being discarded", async () => {
    const { flow, navigate, visit } = setup({ record: record(true) });
    const slow = deferred<void>();
    service.discardAttempt.mockReturnValueOnce(slow.promise);
    const editing = flow.editDecks(1);
    visit.abort();
    slow.resolve();
    await editing;
    expect(goToScreen).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("editing a deck", () => {
  it("serializes: two presses discard the attempt once, and Open waits", async () => {
    const { state, flow } = setup({ record: record(true) });
    const slow = deferred<void>();
    service.discardAttempt.mockReturnValueOnce(slow.promise);
    const first = flow.editDecks(1);
    const second = flow.editDecks(1);
    expect(state.editing).toBe(true);
    await second;
    await flow.openIssue();
    slow.resolve();
    await first;
    expect(service.discardAttempt).toHaveBeenCalledTimes(1);
    expect(goToScreen).toHaveBeenCalledTimes(1);
    expect(state.starting).toBe(false);
  });

  it("a rejected discard reports the error and unlocks the page", async () => {
    const { state, flow } = setup({ record: record(true) });
    service.discardAttempt.mockRejectedValueOnce(new Error("disk full"));
    await flow.editDecks(1);
    expect(state.editing).toBe(false);
    expect(state.startError).toContain("disk full");
    expect(goToScreen).not.toHaveBeenCalled();
  });

  it("a refused hand-over after the attempt was discarded installs the stored record and composes the kept answers again", async () => {
    const { state, flow } = setup({ record: record(true) });
    const stored = {
      id: "run",
      campaignId: "mut_gen",
      seats: [{ seatNumber: 1 }],
      position: { nextNodeId: null },
      attempt: undefined,
    } as never;
    service.discardAttempt.mockResolvedValueOnce(stored);
    service.compose.mockResolvedValue({ kind: "done", record: record(true) });
    goToScreen.mockReturnValueOnce(false);
    await flow.editDecks(1);
    // The screen no longer holds the discarded attempt: the stored record is installed, and the issue composes again with the
    // calls it had already answered, so Open never launches from the stale snapshot.
    expect(state.editing).toBe(false);
    await vi.waitFor(() => expect(service.compose).toHaveBeenCalled());
    expect(service.compose.mock.calls[0]![0]).toBe(stored);
    expect((service.compose.mock.calls[0]![1] as unknown[]).length).toBeGreaterThan(0);
    await vi.waitFor(() => expect(state.record?.attempt).toBeTruthy());
    // Editing again works, and discards the new attempt once.
    service.discardAttempt.mockResolvedValueOnce(stored);
    await flow.editDecks(1);
    expect(service.discardAttempt).toHaveBeenCalledTimes(2);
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
      store.start.mockResolvedValueOnce(undefined);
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
    });
    await flow.openIssue();
    expect(state.starting).toBe(false);
    expect(state.startError).toBe("No such deck");
  });

  it("is busy, so the controller's B and the page take no input, from the press until the game is made", async () => {
    const { state, flow } = ready();
    const start = deferred<void>();
    store.start.mockReturnValueOnce(start.promise);
    const opening = flow.openIssue();
    await vi.waitFor(() => expect(store.start).toHaveBeenCalled());
    expect(briefingBusy(state)).toBe(true);
    start.resolve();
    await opening;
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
