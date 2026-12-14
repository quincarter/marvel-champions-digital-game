import { describe, expect, test } from "vitest";
import type { InspectContext } from "./context.js";
import { hintOf, stepperOf } from "./page-model.js";

const ctx = (over: Partial<InspectContext> = {}): InspectContext =>
  ({
    siblingCount: 5,
    siblingIndex: 1,
    stepped: { direction: 1, turn: 3 },
    touchWording: true,
    reducedMotion: false,
    padWording: false,
    glyphs: { close: null, side: null, hint: null },
    ...over,
  }) as InspectContext;

describe("stepperOf (#1498)", () => {
  test("says where the card stands, counting from 1, and carries the last step for its slide", () => {
    const stepper = stepperOf(ctx());
    expect(stepper?.position).toBe("Card 2 of 5");
    expect(stepper).toMatchObject({ entered: 1, turn: 3, motion: true });
  });

  test("names the swipe only after a touch", () => {
    expect(stepperOf(ctx())?.swipeHint).toMatch(/swipe/i);
    expect(stepperOf(ctx({ touchWording: false }))?.swipeHint).toBeNull();
  });

  test("the slide is off under reduced motion", () => {
    expect(stepperOf(ctx({ reducedMotion: true }))?.motion).toBe(false);
  });

  test("no stepper for a single card, or for a card that is not one of the list (a linked card's chip)", () => {
    expect(stepperOf(ctx({ siblingCount: 1, siblingIndex: 0 }))).toBeNull();
    expect(stepperOf(ctx({ siblingCount: 0, siblingIndex: -1 }))).toBeNull();
    expect(stepperOf(ctx({ siblingIndex: -1 }))).toBeNull();
  });
});

describe("hintOf's stepper words (#1498)", () => {
  test("a touch names the swipe, the keyboard keeps the arrows", () => {
    expect(hintOf(ctx()).lead).toMatch(/^swipe for the previous or next card/);
    expect(hintOf(ctx({ touchWording: false })).lead).toMatch(/^◂ previous card · next ▸/);
  });

  test("a single card has no stepper words at all", () => {
    expect(hintOf(ctx({ siblingCount: 1 })).lead).toBe("click anywhere to dismiss");
  });

  test("a card that left the hand under the sheet no longer says to swipe", () => {
    expect(hintOf(ctx({ siblingIndex: -1 })).lead).toBe("click anywhere to dismiss");
  });
});
