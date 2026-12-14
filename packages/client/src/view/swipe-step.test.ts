import { describe, expect, test } from "vitest";
import { SWIPE_FLICK_MIN_PX, SWIPE_STEP_MIN_PX, swipeAxisOf, swipeStepOf } from "./swipe-step.js";

describe("swipeAxisOf (#1498)", () => {
  test("a wobble inside the tap slop decides nothing yet", () => {
    expect(swipeAxisOf(6, 5)).toBeNull();
  });

  test("a mostly sideways move locks sideways, either way", () => {
    expect(swipeAxisOf(-30, 8)).toBe("horizontal");
    expect(swipeAxisOf(30, -12)).toBe("horizontal");
  });

  test("a mostly vertical move (scrolling the card text) locks vertical", () => {
    expect(swipeAxisOf(8, 40)).toBe("vertical");
  });

  test("a diagonal move is a scroll, not a step", () => {
    expect(swipeAxisOf(20, 20)).toBe("vertical");
  });
});

describe("swipeStepOf (#1498)", () => {
  test("a long swipe to the left shows the next card, to the right the previous one", () => {
    expect(swipeStepOf(-SWIPE_STEP_MIN_PX, 800)).toBe(1);
    expect(swipeStepOf(SWIPE_STEP_MIN_PX, 800)).toBe(-1);
  });

  test("a short, slow drag springs back", () => {
    expect(swipeStepOf(-(SWIPE_STEP_MIN_PX - 1), 800)).toBe(0);
  });

  test("a short, fast flick steps", () => {
    expect(swipeStepOf(-SWIPE_FLICK_MIN_PX, 40)).toBe(1);
  });

  test("a flick too short to be more than a jitter does not", () => {
    expect(swipeStepOf(-(SWIPE_FLICK_MIN_PX - 1), 10)).toBe(0);
  });
});
