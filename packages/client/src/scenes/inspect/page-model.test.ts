import { describe, expect, test } from "vitest";
import type { InspectContext } from "./context.js";
import { backOf, hintOf, stackedOf, stepperOf } from "./page-model.js";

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

describe("hintOf's words between the arrows (#1498)", () => {
  test("a touch names the swipe too; a mouse and keyboard only say how to close, the arrows being buttons", () => {
    expect(hintOf(ctx()).lead).toMatch(/^swipe for the previous or next card .* close$/i);
    expect(hintOf(ctx({ touchWording: false })).lead).toBe("Click outside the card to close");
  });

  test("a single card, or one outside the list it steps, has no swipe words", () => {
    expect(hintOf(ctx({ siblingCount: 1 })).lead).toBe("Tap outside the card to close");
    expect(hintOf(ctx({ siblingIndex: -1, touchWording: false })).lead).toBe("Click outside the card to close");
  });
});

describe("the way back (#1679)", () => {
  test("names the card Back returns to, or just says Back when it has none", () => {
    expect(backOf(ctx({ back: { name: "Cloak" } }))?.label).toBe("Back to Cloak");
    expect(backOf(ctx({ back: { name: null } }))?.label).toBe("Back");
    expect(backOf(ctx())).toBeNull();
  });

  test("a controller's hint says B goes back, not that it closes", () => {
    const pad = { padWording: true, glyphs: { close: null, side: null, hint: {} as never } };
    expect(hintOf(ctx(pad)).close).toBe("to close");
    expect(hintOf(ctx({ ...pad, back: { name: "Cloak" } })).close).toBe("to go back");
  });
});

describe("the picture's size on a phone's sheet", () => {
  test("a press swaps large and small, whichever the settings start with", () => {
    expect(stackedOf({ stacked: false, toggled: false })).toBe(false);
    expect(stackedOf({ stacked: false, toggled: true })).toBe(true);
    expect(stackedOf({ stacked: true, toggled: false })).toBe(true);
    expect(stackedOf({ stacked: true, toggled: true })).toBe(false);
  });
});
