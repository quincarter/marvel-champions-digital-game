import { describe, expect, it } from "vitest";
import { MOTION_STEP_CAP_MS, MotionClock } from "./motion-clock.js";

describe("the clock a card's motion runs on", () => {
  it("starts at 0 on its first frame, however late that comes", () => {
    const clock = new MotionClock();
    expect(clock.tick(5000)).toBe(0);
    expect(clock.tick(5016)).toBe(16);
  });

  it("moves by at most the cap in one frame, and reads as the wall clock under it", () => {
    const clock = new MotionClock();
    clock.tick(0);
    expect(clock.tick(400)).toBe(MOTION_STEP_CAP_MS);
    expect(clock.tick(433)).toBe(MOTION_STEP_CAP_MS + 33);
    expect(clock.at).toBe(MOTION_STEP_CAP_MS + 33);
  });

  it("is the wall clock with no cap and a start given", () => {
    const clock = new MotionClock(Number.POSITIVE_INFINITY, 100);
    expect(clock.tick(900)).toBe(800);
  });
});
