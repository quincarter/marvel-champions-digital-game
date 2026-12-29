import { describe, expect, it } from "vitest";
import type { EnvironmentGoal } from "./environment-goal.js";
import { goalCount, goalOutcomeWords } from "./goal-words.js";

const goal = (over: Partial<EnvironmentGoal>): EnvironmentGoal => ({
  name: "chime",
  count: 2,
  max: 3,
  outcome: "flip",
  ...over,
});
const said = (over: Partial<EnvironmentGoal>): string => {
  const { number, rest, word } = goalCount(goal(over));
  return `${number}${rest} ${word}`;
};

describe("a goal tile's words", () => {
  it("counts up in the plural, and down to what is left", () => {
    expect(said({})).toBe("2 / 3 chimes");
    expect(said({ down: true })).toBe("2 chimes left");
    expect(said({ name: "lock", count: 1, down: true })).toBe("1 lock left");
    expect(said({ name: "damage", count: 4, max: 9 })).toBe("4 / 9 damage");
    expect(goalCount(goal({ down: true }), true)).toEqual({ number: "2", rest: "", word: "left", keepWord: true });
  });

  it("says what happens there, and nothing where there is no short word", () => {
    expect(goalOutcomeWords(goal({ outcome: "loss", max: 4 }))).toBe("Lose at 4");
    expect(goalOutcomeWords(goal({ down: true }))).toBe("Flips at 0");
    expect(goalOutcomeWords(goal({ outcome: "win", max: 10 }))).toBe("Win at 10");
    expect(goalOutcomeWords(goal({ outcome: null }))).toBeNull();
  });
});
