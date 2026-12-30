import { expect, it } from "vitest";
import { stackedPileSlots } from "./loose-piles.js";
import { smallPileSlots } from "./small-piles.js";

const place = { x: 10, y: 20, width: 147, height: 167 };

it("stands a deck and its discard side by side, as high as their place", () => {
  expect(smallPileSlots(place, 2)).toEqual([
    { ...place, width: 71.5 },
    { ...place, x: 85.5, width: 71.5 },
  ]);
});

it("has a scenario's own decks in twos, where one row would be too narrow to read", () => {
  const slots = smallPileSlots(place, 4);
  expect(new Set(slots.map(({ x }) => x)).size).toBe(2);
  expect(new Set(slots.map(({ y }) => y)).size).toBe(2);
});

it.each([
  ["a narrow column", { ...place, width: 60 }],
  ["a phone's low row", { ...place, height: 40 }],
])("leaves %s as every small table has it", (_name, rect) => {
  for (const count of [1, 2, 4]) expect(smallPileSlots(rect, count)).toEqual(stackedPileSlots(rect, count));
});
