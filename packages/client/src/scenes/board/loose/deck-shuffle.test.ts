import { expect, test } from "vitest";
import { SHUFFLE_MS, shuffledBackAt } from "./deck-shuffle.js";

test("the deck parts in two packets and is whole again at the end", () => {
  const all = (ms: number) => Array.from({ length: 8 }, (_, index) => shuffledBackAt(index, ms));
  for (const { dx, dy, angle } of [...all(0), ...all(SHUFFLE_MS)]) {
    expect(dx).toBeCloseTo(0);
    expect(dy).toBeCloseTo(0);
    expect(angle).toBeCloseTo(0);
  }
  const split = all(200).map(({ dx }) => Math.sign(dx));
  expect(split).toEqual([-1, 1, -1, 1, -1, 1, -1, 1]);
  // They fall back one by one, the first before the last has moved.
  const falling = all(390);
  expect(Math.abs(falling[0]!.dx)).toBeLessThan(Math.abs(falling[7]!.dx));
});
