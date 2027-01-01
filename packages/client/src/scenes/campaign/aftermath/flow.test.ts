import { beforeEach, describe, expect, it, vi } from "vitest";

const load = vi.fn();
const fold = vi.fn();
const save = vi.fn();
const resume = vi.fn();
const listSaves = vi.fn();
const refreshUnlocks = vi.fn();
const storeState: { game: unknown; config: unknown; adjusted: boolean } = {
  game: { outcome: { result: "loss" } },
  config: {},
  adjusted: false,
};
vi.mock("../../../session.js", () => ({
  campaignService: () => ({ load, fold }),
  appSession: () => ({ store: { state: storeState, save, resume, listSaves } }),
}));
vi.mock("../../../progression/progression.js", () => ({ refreshUnlocks: () => refreshUnlocks() }));
vi.mock("./recap.js", () => ({ aftermathRecapOf: () => [] }));
vi.mock("../../../campaign/unfolded-game.js", () => ({
  isAttemptGame: () => true,
  unfoldedGameOf: () => ({ id: "g1" }),
}));
vi.mock("../../../campaign/story.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../campaign/story.js")>()),
  issueStoryFor: () => null,
  storyFor: () => null,
}));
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
  for (const fn of [load, fold, save, resume, listSaves, refreshUnlocks]) fn.mockReset();
  refreshUnlocks.mockResolvedValue(true);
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

describe("Aftermath room seam", () => {
  const wonRecord = {
    id: "r",
    attempt: { nodeId: "n1" },
    seats: [{ seatNumber: 1, identityCardId: "h1" }],
    history: [],
    status: "active",
  };
  const question = {
    instructionId: "i1",
    slot: "s1",
    seatNumber: 1,
    text: "Pick",
    citation: "MC10 p. 1",
    chooser: "eachSeat",
    options: ["a", "b"],
    count: 1,
    optional: false,
  };

  it("reports the open question, takes a room answer into the fold, then reports the edit step", async () => {
    storeState.game = { outcome: { result: "win" } };
    load.mockResolvedValue(wonRecord);
    fold.mockImplementation(async (_record, _saved, answers: unknown[]) =>
      answers.length === 0
        ? { kind: "pending", choice: question }
        : { kind: "done", record: { ...wonRecord, attempt: null, revision: 3 } },
    );
    const { state, flow } = setup(vi.fn().mockResolvedValue(true));
    const session = flow.betweenSession();
    const views: unknown[] = [];
    session.onChange((view) => views.push([view.step, view.pending?.slot ?? null]));
    await flow.load();
    expect(views).toEqual([["aftermath", "s1"]]);
    expect(session.runId).toBe("r");
    // Not the open question, or not an offered pick: refused, the fold untouched.
    expect(await session.answer({ instructionId: "i1", slot: "other", seatNumber: 1, picked: ["a"] })).toBe(false);
    expect(await session.answer({ instructionId: "i1", slot: "s1", seatNumber: 1, picked: ["zzz"] })).toBe(false);
    expect(fold).toHaveBeenCalledTimes(1);
    const answer = { instructionId: "i1", slot: "s1", seatNumber: 1, picked: ["a"] };
    expect(await session.answer(answer)).toBe(true);
    expect(fold.mock.calls.at(-1)![2]).toEqual([answer]);
    expect(views.at(-1)).toEqual(["edit", null]);
    expect(session.view().record).toMatchObject({ revision: 3 });
    expect(state.phase).toBe("summary");
    // Nothing is open any more.
    expect(await session.answer(answer)).toBe(false);
    flow.finishBetween();
    expect(views.at(-1)).toEqual(["done", null]);
    storeState.game = { outcome: { result: "loss" } };
  });

  it("reads what the win opened once the issue is folded, not while a reward is still being picked", async () => {
    storeState.game = { outcome: { result: "win" } };
    load.mockResolvedValue(wonRecord);
    fold.mockResolvedValueOnce({ kind: "pending", choice: question });
    const { state, flow } = setup(vi.fn().mockResolvedValue(true));
    await flow.load();
    expect(state.phase).toBe("group");
    expect(refreshUnlocks).not.toHaveBeenCalled();
    fold.mockResolvedValueOnce({ kind: "done", record: { ...wonRecord, attempt: null } });
    await flow.load();
    expect(state.phase).toBe("summary");
    expect(refreshUnlocks).toHaveBeenCalledTimes(1);
  });

  it("refuses a room answer when the fold fails, keeps the question open and takes the same answer on a retry", async () => {
    storeState.game = { outcome: { result: "win" } };
    load.mockResolvedValue(wonRecord);
    let broken = true;
    fold.mockImplementation(async (_record, _saved, answers: unknown[]) => {
      if (answers.length === 0) return { kind: "pending", choice: question };
      if (broken) throw new Error("disk full");
      return { kind: "done", record: { ...wonRecord, attempt: null, revision: 3 } };
    });
    const { state, flow } = setup(vi.fn().mockResolvedValue(true));
    const session = flow.betweenSession();
    const views: unknown[] = [];
    session.onChange((view) => views.push([view.step, view.pending?.slot ?? null]));
    await flow.load();
    const answer = { instructionId: "i1", slot: "s1", seatNumber: 1, picked: ["a"] };
    expect(await session.answer(answer)).toBe(false);
    expect(session.answerRefusal?.()).toBe("aftermath.room.foldFailed");
    // The question is back, nothing of the answer is kept, and the host's page is not left on an error screen.
    expect(views.at(-1)).toEqual(["aftermath", "s1"]);
    expect(state.answers).toEqual([]);
    expect(state.phase).toBe("group");
    expect(state.busy).toBe(false);
    broken = false;
    expect(await session.answer(answer)).toBe(true);
    expect(session.answerRefusal?.()).toBeNull();
    expect(views.at(-1)).toEqual(["edit", null]);
    storeState.game = { outcome: { result: "loss" } };
  });

  it("puts the question back before a failed room answer returns, so a listener sees the open question and the refusal together", async () => {
    storeState.game = { outcome: { result: "win" } };
    load.mockResolvedValue(wonRecord);
    fold.mockImplementation(async (_record, _saved, answers: unknown[]) => {
      if (answers.length === 0) return { kind: "pending", choice: question };
      throw new Error("disk full");
    });
    const { flow } = setup(vi.fn().mockResolvedValue(true));
    const session = flow.betweenSession();
    await flow.load();
    const seen: unknown[] = [];
    let returned = false;
    session.onChange((view) => seen.push([returned, view.pending?.slot ?? null, session.answerRefusal?.() ?? null]));
    const answer = { instructionId: "i1", slot: "s1", seatNumber: 1, picked: ["a"] };
    expect(await session.answer(answer)).toBe(false);
    returned = true;
    // The restored view reached listeners while the answer was still in flight, with the refusal already set.
    expect(seen.at(-1)).toEqual([false, "s1", "aftermath.room.foldFailed"]);
    storeState.game = { outcome: { result: "loss" } };
  });

  it("reports a failed fold's reason only for that answer: a later refusal for another cause carries none", async () => {
    storeState.game = { outcome: { result: "win" } };
    load.mockResolvedValue(wonRecord);
    fold.mockImplementation(async (_record, _saved, answers: unknown[]) => {
      if (answers.length === 0) return { kind: "pending", choice: question };
      throw new Error("disk full");
    });
    const { flow } = setup(vi.fn().mockResolvedValue(true));
    const session = flow.betweenSession();
    await flow.load();
    const answer = { instructionId: "i1", slot: "s1", seatNumber: 1, picked: ["a"] };
    expect(await session.answer(answer)).toBe(false);
    expect(session.answerRefusal?.()).toBe("aftermath.room.foldFailed");
    // The next answer is for a question that is not the open one: refused, and the old reason is not held over.
    expect(await session.answer({ ...answer, slot: "other" })).toBe(false);
    expect(session.answerRefusal?.()).toBeNull();
    storeState.game = { outcome: { result: "loss" } };
  });
});
