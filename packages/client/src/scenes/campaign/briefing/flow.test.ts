// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { newBriefingState, type BriefingState } from "./context.js";
import { BriefingFlow } from "./flow.js";

const service = {
  compose: vi.fn(),
  discardAttempt: vi.fn(),
  launchConfig: vi.fn(() => {
    throw new Error("not needed");
  }),
};
const goToScreen = vi.fn();
vi.mock("../../../session.js", () => ({ campaignService: () => service, appSession: () => ({}) }));
vi.mock("../../../ui/transitions.js", () => ({ goToScreen: (...args: unknown[]) => goToScreen(...args) }));
vi.mock("../unfolded-game-route.js", () => ({ routeUnfoldedGame: async () => false }));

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
  const leave = vi.fn();
  const scene = { sys: { isActive: () => true } } as unknown as Phaser.Scene;
  const visit = new AbortController();
  const flow = new BriefingFlow(scene, state, redraw, leave, visit.signal);
  return { state, flow, redraw, leave, visit };
}

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};

beforeEach(() => {
  service.compose.mockReset();
  service.discardAttempt.mockReset();
  goToScreen.mockReset();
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
    // The offer is still there to answer, so there is nothing to retry.
    expect(state.composeFailed).toBe(false);
    service.compose.mockResolvedValueOnce({ kind: "done", record: record(true) });
    flow.answer(["b"]);
    await vi.waitFor(() => expect(state.record?.attempt).toBeTruthy());
    expect(state.startError).toBeNull();
  });
});

describe("a visit that ends", () => {
  it("does nothing when a delayed compose comes back after dispose", async () => {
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
    const { flow, leave, visit } = setup({ record: record(true) });
    const slow = deferred<void>();
    service.discardAttempt.mockReturnValueOnce(slow.promise);
    const editing = flow.editDecks(1);
    // Back, or a reopen on another run: this visit's flow is disposed.
    visit.abort();
    slow.resolve();
    await editing;
    expect(goToScreen).not.toHaveBeenCalled();
    expect(leave).not.toHaveBeenCalled();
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
});
