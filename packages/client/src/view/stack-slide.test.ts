import { describe, expect, it } from "vitest";
import { swipeEase, windowAt } from "./stack-slide.js";

describe("cards on the move", () => {
  it("eases out: most of the way is gone early, and it starts and ends exactly", () => {
    expect([swipeEase(-1), swipeEase(0), swipeEase(1), swipeEase(2)]).toEqual([0, 0, 1, 1]);
    expect(swipeEase(0.3)).toBeGreaterThan(0.6);
    expect(swipeEase(0.5)).toBeLessThan(swipeEase(0.8));
  });

  it("goes from one place to the other, place and size alike", () => {
    const from = { x: 0, y: 10, width: 100, height: 60 };
    const to = { x: 40, y: 30, width: 20, height: 100 };
    expect(windowAt(from, to, 0.5)).toEqual({ x: 20, y: 20, width: 60, height: 80 });
  });
});
