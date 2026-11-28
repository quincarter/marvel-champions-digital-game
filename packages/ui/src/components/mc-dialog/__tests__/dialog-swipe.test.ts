import { describe, expect, it } from "vitest";
import { swipeOutcome } from "../dialog-swipe";

describe("swipeOutcome", () => {
  it("dismisses past a quarter of the box's height", () => {
    expect(swipeOutcome({ dy: 100, boxHeight: 400, velocity: 0 })).toBe("dismiss");
    expect(swipeOutcome({ dy: 99, boxHeight: 400, velocity: 0 })).toBe("snap");
  });
  it("dismisses a fast flick past the minimum distance, and springs back a short one", () => {
    expect(swipeOutcome({ dy: 30, boxHeight: 400, velocity: 0.8 })).toBe("dismiss");
    expect(swipeOutcome({ dy: 10, boxHeight: 400, velocity: 0.8 })).toBe("snap");
  });
  it("springs back an upward drag", () => {
    expect(swipeOutcome({ dy: -50, boxHeight: 400, velocity: 2 })).toBe("snap");
  });
});
