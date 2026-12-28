import { expect, it } from "vitest";
import { hopOffset, REFUSAL, refusalWords } from "./card-refusal.js";

it("hops 18 px up and back in 320 ms", () => {
  expect(hopOffset(0)).toBe(0);
  expect(hopOffset(REFUSAL.hopMs * REFUSAL.top)).toBeCloseTo(-REFUSAL.rise, 0);
  expect(hopOffset(REFUSAL.hopMs)).toBe(0);
  expect(hopOffset(200)).toBeLessThan(0);
});

it("words the engine's reason as a sentence, and names the card that bars an attack", () => {
  expect(refusalWords("you are in the wrong form", null, null)).toBe("You are in the wrong form.");
  expect(refusalWords("No target.", null, null)).toBe("No target.");
  expect(refusalWords("anything", "no target", "Guard Dog")).toContain("Guard Dog");
});
