import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { holdSoleTargetAnswer } from "./sole-target-answer.js";

/** The gate the Board and the setup screen share: what it leaves to the sheet, and the room's answer it passes on. */
const note = vi.hoisted(() => vi.fn<() => string | null>(() => null));
vi.mock("./choice-tile-notes.js", () => ({ attackTargetNoteOf: note }));
const { TableAnswerer } = await import("./table-answer.js");

const target = {
  choiceId: "c1",
  playerId: "p1",
  prompt: { kind: "chooseTarget", slot: "target", abilityId: null },
  minSelections: 1,
  maxSelections: 1,
  options: [{ optionId: "minion" }],
  ordered: false,
  authority: "player",
} as unknown as PendingChoice;
const talk = {
  ...target,
  prompt: { kind: "chooseOption" },
  options: [{ optionId: "no" }, { optionId: "yes" }],
} as unknown as PendingChoice;

const deps = {} as EngineDeps;
const situation = { leaving: false, replay: false, villainPhaseOpen: false, local: true };

function table(choice: PendingChoice, known: string | null = null) {
  const game = { pendingChoice: choice } as unknown as GameState;
  const resolveChoice = vi.fn(async () => true);
  const store = { state: { game, inFlight: false }, resolveChoice };
  const ask = vi.fn(() => known);
  const answerer = new TableAnswerer(() => undefined, ask);
  const answer = (version = 1, local = true) =>
    answerer.answer({ game, gameId: "g1", version }, { ...situation, local }, deps, store);
  return { answer, answerer, ask, resolveChoice };
}

describe("TableAnswerer", () => {
  beforeEach(() => note.mockReset().mockReturnValue(null));
  afterEach(() => holdSoleTargetAnswer(null));

  test("a pick with one candidate is sent", () => {
    const { answer, resolveChoice } = table(target);
    expect(answer()).toBe("sent");
    expect(resolveChoice).toHaveBeenCalledWith(["minion"]);
  });

  test("an attack that left an enemy out for a reason is asked, and the reason is worked out once a version (#1236)", () => {
    note.mockReturnValue("Rhino can't be attacked");
    const { answer, answerer, resolveChoice } = table(target);
    expect([answer(), answer()]).toEqual(["manual", "manual"]);
    expect(note).toHaveBeenCalledTimes(1);
    answer(2);
    expect(note).toHaveBeenCalledTimes(2);
    answerer.clear();
    answer(2);
    expect(note).toHaveBeenCalledTimes(3);
    expect(resolveChoice).not.toHaveBeenCalled();
  });

  test("a dev jump's hold leaves the pick to the sheet", () => {
    holdSoleTargetAnswer("g1");
    expect(table(target).answer()).toBe("manual");
  });

  test("the answer the room knows is sent, asked for with whose choice it is", () => {
    const { answer, ask, resolveChoice } = table(talk, "yes");
    expect(answer()).toBe("sent");
    expect(ask).toHaveBeenCalledWith(talk, true);
    expect(resolveChoice).toHaveBeenCalledWith(["yes"]);
    expect(table(talk, "yes").answer(1, false)).toBe("manual");
  });
});
