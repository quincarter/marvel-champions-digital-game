import { beforeEach, describe, expect, it, vi } from "vitest";

const load = vi.fn();
const fold = vi.fn();
const save = vi.fn();
const resume = vi.fn();
const listSaves = vi.fn();
const storeState: { game: unknown; config: unknown; adjusted: boolean } = {
  game: { outcome: { result: "loss" } },
  config: {},
  adjusted: false,
};
vi.mock("../../../session.js", () => ({
  campaignService: () => ({ load, fold }),
  appSession: () => ({ store: { state: storeState, save, resume, listSaves } }),
}));
vi.mock("../../../campaign/unfolded-game.js", () => ({
  isAttemptGame: () => true,
  unfoldedGameOf: () => ({ id: "g1" }),
}));
vi.mock("../../../campaign/story.js", () => ({ issueStoryFor: () => null, storyFor: () => null }));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));
vi.mock("../../../view/hero-names.js", () => ({ cardDisplayName: () => "Hero" }));
vi.mock("../../../i18n/translate.js", () => ({ t: (key: string) => key }));

import { AftermathFlow, type AftermathFlowHost } from "./flow.js";
import { newAftermathState, type AftermathState } from "./state.js";

const search = { reset: vi.fn(), close: vi.fn() } as never;

const current: { control: AbortController | null } = { control: null };

function setup(
  go: AftermathFlowHost["go"],
  aborted = { value: false },
): { state: AftermathState; flow: AftermathFlow } {
  const state = newAftermathState({ runId: "r" }, search);
  const flow = new AftermathFlow(state, () => undefined, {
    // A visit-scoped load: the work runs, and its answer counts only while the visit is open.
    load: async (_key, run) => {
      const control = new AbortController();
      current.control = control;
      try {
        const value = await run(control.signal);
        return aborted.value ? { status: "stale" } : { status: "ok", value };
      } catch (error) {
        return aborted.value ? { status: "stale" } : { status: "error", error };
      }
    },
    go,
  });
  return { state, flow };
}

const lostRecord = { id: "r", attempt: { nodeId: "n1" }, seats: [], history: [{ nodeId: "n1" }], status: "active" };

beforeEach(() => {
  for (const fn of [load, fold, save, resume, listSaves]) fn.mockReset();
  load.mockResolvedValue(lostRecord);
  save.mockResolvedValue({ id: "saved" });
  listSaves.mockResolvedValue([]);
  fold.mockResolvedValue({ kind: "done", record: { ...lostRecord, attempt: null } });
});

describe("Aftermath fold", () => {
  it("commits a loss once: a refused hand-over to Rewind leaves Retry that only asks the hand-over again", async () => {
    const go = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { state, flow } = setup(go);
    await flow.load();
    expect(fold).toHaveBeenCalledTimes(1);
    expect(state.phase).toBe("error");
    // The completed record is adopted, not the stale pre-fold one.
    expect(state.record?.attempt).toBeNull();
    expect(state.exit?.key).toBe("CampaignRewind");
    await flow.retry();
    expect(fold, "retry never folds the committed result a second time").toHaveBeenCalledTimes(1);
    expect(go).toHaveBeenCalledTimes(2);
  });

  it("changes nothing shared once its visit has ended: no resume, save or fold after an aborted load", async () => {
    storeState.game = null;
    const aborted = { value: false };
    load.mockImplementation(async () => {
      aborted.value = true;
      current.control?.abort();
      return lostRecord;
    });
    listSaves.mockResolvedValue([{ id: "g1" }]);
    const { flow } = setup(vi.fn().mockResolvedValue(true), aborted);
    await flow.load();
    // The visit ends while the load is out: the work stops at its next check, before it touches the shared store.
    expect(resume).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(fold).not.toHaveBeenCalled();
    storeState.game = { outcome: { result: "loss" } };
  });

  it("a resume superseded while the page stays open scores nothing and shows Try again (#1106 review)", async () => {
    storeState.game = null;
    listSaves.mockResolvedValue([{ id: "g1" }]);
    // A newer open took the session first: another request's finished game is on it, and this resume opened nothing.
    resume.mockImplementation(async () => {
      storeState.game = { outcome: { result: "loss" } };
      return false;
    });
    const go = vi.fn().mockResolvedValue(true);
    const { state, flow } = setup(go);
    await flow.load();
    expect(save).not.toHaveBeenCalled();
    expect(fold).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
    expect(state.phase).toBe("error");
    expect(state.busy).toBe(false);
  });
});
