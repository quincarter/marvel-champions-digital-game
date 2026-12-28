import { expect, test } from "vitest";
import { burstPose, buttonsPose, OPENING_TURN } from "./opening-turn.js";

test("the round's stamp lands large, holds and goes in 1350 ms", () => {
  expect(burstPose(0)).toEqual({ scale: 0.3, angle: -10, alpha: 0 });
  expect(burstPose(216)).toEqual({ scale: 1.08, angle: -3, alpha: 1 });
  expect(burstPose(1000)!.alpha).toBe(1);
  expect(burstPose(1349)!.scale).toBeCloseTo(1.25, 2);
  expect(burstPose(OPENING_TURN.burst)).toBeNull();
});

test("the buttons wait below, then come up over 320 ms as the stamp leaves", () => {
  expect(buttonsPose(0)).toEqual({ dy: 40, alpha: 0 });
  expect(buttonsPose(OPENING_TURN.buttonsAt)).toEqual({ dy: 40, alpha: 0 });
  expect(buttonsPose(OPENING_TURN.total)).toEqual({ dy: 0, alpha: 1 });
  expect(OPENING_TURN.total - OPENING_TURN.buttonsAt).toBe(OPENING_TURN.buttons);
});
