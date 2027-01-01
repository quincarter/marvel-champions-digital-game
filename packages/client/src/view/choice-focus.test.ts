import { describe, expect, test } from "vitest";
import type { PendingChoice } from "@mc/engine";
import {
  canConfirmChoice,
  canDeclineChoice,
  cardChoiceDisplayOrder,
  choiceFocusKey,
  choiceFocusOrder,
  initialChoiceSelection,
  sameChoiceTarget,
  firstPickTarget,
  openingFocus,
} from "./choice-focus.js";
import { stepFocus } from "./focus.js";

const options = ["a", "b", "c", "d"].map((optionId) => ({
  optionId,
  label: optionId,
  ref: { kind: "none" },
})) as unknown as PendingChoice["options"];

describe("choice sheet Confirm", () => {
  const one = options.slice(0, 1);

  test("a lone option starts selected, so Confirm means 'yes, this one'", () => {
    expect(initialChoiceSelection({ options: one, maxSelections: 1 })).toEqual(["a"]);
    expect(initialChoiceSelection({ options, maxSelections: 1 })).toEqual([]);
    expect(initialChoiceSelection({ options: one, maxSelections: 0 })).toEqual([]);
  });

  test("a lone interrupt that would undo a cost being paid starts unpicked", () => {
    expect(initialChoiceSelection({ options: one, minSelections: 0, maxSelections: 1 }, true)).toEqual([]);
    expect(initialChoiceSelection({ options: one, minSelections: 0, maxSelections: 1 }, false)).toEqual(["a"]);
  });

  test("a discard never starts with an optional card picked; only a forced, choiceless amount does", () => {
    const discard = { kind: "discardDownToHandSize", handSize: 4 } as const;
    // One card in hand, hand size 4: nothing is owed, so the lone card is not preselected.
    expect(initialChoiceSelection({ options: one, minSelections: 0, maxSelections: 1, prompt: discard })).toEqual([]);
    // Four cards, one owed: a choice among them, nothing preselected.
    expect(initialChoiceSelection({ options, minSelections: 1, maxSelections: 4, prompt: discard })).toEqual([]);
    // Every card must go: no choice at all, so the whole hand starts picked.
    expect(initialChoiceSelection({ options: one, minSelections: 1, maxSelections: 1, prompt: discard })).toEqual([
      "a",
    ]);
    // Paying is optional as well.
    const pay = { kind: "payForAbility", instanceId: "i", abilityId: "a", cost: 1 } as never;
    expect(initialChoiceSelection({ options: one, minSelections: 0, maxSelections: 1, prompt: pay })).toEqual([]);
  });

  test("with Decline on the sheet, Confirm needs a pick — it is never a second Decline", () => {
    expect(canConfirmChoice({ options: one, minSelections: 0, maxSelections: 1 }, 0)).toBe(false);
    expect(canConfirmChoice({ options: one, minSelections: 0, maxSelections: 1 }, 1)).toBe(true);
    expect(canConfirmChoice({ options, minSelections: 2, maxSelections: 3 }, 1)).toBe(false);
    expect(canConfirmChoice({ options, minSelections: 2, maxSelections: 3 }, 2)).toBe(true);
  });

  test("a payment with nothing to pick still has Decline, its only way forward (issue #654)", () => {
    const pay = { kind: "payForAbility", instanceId: "i", abilityId: "a", cost: 0 } as never;
    expect(canDeclineChoice({ minSelections: 0, maxSelections: 0, prompt: pay })).toBe(true);
    // Any other sheet with nothing to pick is acknowledge-only: "Done", no Decline.
    expect(canDeclineChoice({ minSelections: 0, maxSelections: 0 })).toBe(false);
  });
});

describe("choice sheet focus", () => {
  test("a card choice is walked in the order it is drawn: picks first, in pick order, then the stack", () => {
    expect(cardChoiceDisplayOrder(options, [])).toEqual(["a", "b", "c", "d"]);
    expect(cardChoiceDisplayOrder(options, ["c", "a"])).toEqual(["c", "a", "b", "d"]);
  });

  test("a stale pick the engine no longer offers is not a stop", () => {
    expect(cardChoiceDisplayOrder(options, ["gone", "b"])).toEqual(["b", "a", "c", "d"]);
  });

  test("the options, then Confirm, then Decline only when declining is legal", () => {
    expect(choiceFocusOrder(["a", "b"], false).map(choiceFocusKey)).toEqual(["option:a", "option:b", "confirm"]);
    expect(choiceFocusOrder(["a"], true).map(choiceFocusKey)).toEqual(["option:a", "confirm", "decline"]);
  });

  test("focus on a card survives it moving between rows", () => {
    const before = choiceFocusOrder(cardChoiceDisplayOrder(options, []), false);
    const focused = before[2]!; // "c"
    const after = choiceFocusOrder(cardChoiceDisplayOrder(options, ["c"]), false);
    // Picking "c" lifts it to the front, but the ring stays on "c".
    expect(after.findIndex((target) => sameChoiceTarget(target, focused))).toBe(0);
  });

  test("the guide strip's own targets (§3.10, §7 accessibility fix) key and compare like every other target", () => {
    expect(choiceFocusKey({ kind: "guideSkip" })).toBe("guideSkip");
    expect(choiceFocusKey({ kind: "guideStop" })).toBe("guideStop");
    expect(choiceFocusKey({ kind: "guidePrimary" })).toBe("guidePrimary");
    expect(sameChoiceTarget({ kind: "guideSkip" }, { kind: "guideSkip" })).toBe(true);
    expect(sameChoiceTarget({ kind: "guideSkip" }, { kind: "guideStop" })).toBe(false);
    expect(sameChoiceTarget({ kind: "guideSkip" }, { kind: "confirm" })).toBe(false);
  });

  test("the route wraps both ways, shared with the board's stepper", () => {
    const route = choiceFocusOrder(["a", "b"], true);
    expect(stepFocus(route, route.length - 1, 1)).toBe(0);
    expect(stepFocus(route, 0, -1)).toBe(route.length - 1);
    expect(stepFocus(route, -1, 1)).toBe(0);
  });
});

test("a pad's first A lands on a card not picked yet", () => {
  const route = choiceFocusOrder(["a", "b"], false);
  expect(firstPickTarget(route, ["a"])).toEqual({ kind: "option", optionId: "b" });
  expect(firstPickTarget(route, ["a", "b"])).toEqual({ kind: "option", optionId: "a" });
});

describe("where a controller's ring stands as a question opens on the table", () => {
  const route = choiceFocusOrder(["a", "b"], true);
  const answers = ["a", "b"];

  test("on Confirm once it can be pressed, else on the first answer not picked", () => {
    expect(openingFocus(route, ["a"], true, answers)).toEqual({ kind: "confirm" });
    expect(openingFocus(route, [], false, answers)).toEqual({ kind: "option", optionId: "a" });
    expect(openingFocus(route, ["a"], false, answers)).toEqual({ kind: "option", optionId: "b" });
  });

  test("never on the asking card, which only opens it, though the one answer starts picked", () => {
    const held = [{ kind: "option", optionId: "held" } as const, { kind: "option", optionId: "a" } as const];
    expect(openingFocus(held, ["a"], true, ["a"])).toEqual({ kind: "option", optionId: "a" });
    expect(openingFocus(held, [], false, ["a"])).toEqual({ kind: "option", optionId: "a" });
  });

  test("never on a Confirm the question does not draw, and on whatever there is with no answers", () => {
    const direct = route.filter((target) => target.kind !== "confirm");
    expect(openingFocus(direct, [], true, answers)).toEqual({ kind: "option", optionId: "a" });
    expect(openingFocus([{ kind: "decline" }], [], false, answers)).toEqual({ kind: "decline" });
    expect(openingFocus([], [], true, answers)).toBeNull();
  });
});
