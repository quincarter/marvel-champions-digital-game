import { describe, expect, test } from "vitest";

import { ICON_ROOM, iconSpots, owedProse, type OwedResource } from "./owed-resources-text.js";

const owed: readonly OwedResource[] = [
  { type: "physical", count: 1 },
  { type: "mental", count: 2 },
];
const words = (entry: OwedResource): string => `${entry.count} ${entry.type}`;

describe("owedProse", () => {
  test("leaves room for an icon after each type and keeps count, word and room unbreakable", () => {
    const prose = owedProse(owed, words);
    expect(prose).toBe(`1\u00a0physical${ICON_ROOM}, 2\u00a0mental${ICON_ROOM}`);
    expect(prose.split(" ")).toHaveLength(2);
  });

  test("says nothing when nothing typed is owed", () => {
    expect(owedProse([], words)).toBe("");
  });
});

describe("iconSpots", () => {
  test("finds each room on the line the wrap put it, in order", () => {
    const [first, second] = owedProse(owed, words).split(" ");
    const lines = [`Still needs ${first}`, `${second}.`];
    expect(iconSpots(lines)).toEqual([
      { entry: 0, line: 0, start: lines[0]!.indexOf(ICON_ROOM) },
      { entry: 1, line: 1, start: lines[1]!.indexOf(ICON_ROOM) },
    ]);
  });

  test("finds two rooms on one line and none on a clamped one", () => {
    expect(iconSpots([`${owedProse(owed, words)}.`]).map((spot) => spot.entry)).toEqual([0, 1]);
    expect(iconSpots(["Still needs 1\u00a0physi…"])).toEqual([]);
  });
});
