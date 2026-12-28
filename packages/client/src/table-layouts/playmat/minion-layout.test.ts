import { describe, expect, it } from "vitest";
import { boardLayout } from "../board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, useTableLayout } from "../index.js";
import { playmatLayout } from "./playmat-layout.js";
import { formFactorFor, rectsOverlap, type Rect } from "../../view/layout.js";
import { MINION_LAYOUTS, minionRects, type MinionLayout } from "../../view/minion-layout.js";

const TABLETS: readonly (readonly [number, number])[] = [
  [1024, 768],
  [768, 1024],
  [1180, 820],
  [820, 1180],
];
const COUNTS = [1, 3, 6, 9] as const;

/** The minions' zone as a real table gives it, at rest. */
function zoneAt(width: number, height: number): Rect {
  const standing = currentTableLayout();
  useTableLayout("playmat", playmatLayout());
  try {
    return boardLayout({ x: 0, y: 0, width, height }, { playerCount: 1 }).zones.enemies!;
  } finally {
    useTableLayout(DEFAULT_TABLE_LAYOUT_ID, standing);
  }
}

describe.each(TABLETS)("the minions on a %i by %i table", (width, height) => {
  const compact = formFactorFor(width, height) === "tabletPortrait";
  const box = zoneAt(width, height);
  const cases = MINION_LAYOUTS.flatMap((choice) => COUNTS.map((count) => [choice, count] as const));

  it.each(cases)("lies as %s with %i, every one inside the zone and none over another", (choice, count) => {
    const { slots } = minionRects(choice, box, count, { compact });
    expect(slots).toHaveLength(count);
    slots.forEach((slot, index) => {
      expect(slot.x).toBeGreaterThanOrEqual(box.x);
      expect(slot.y).toBeGreaterThanOrEqual(box.y);
      expect(slot.x + slot.width).toBeLessThanOrEqual(box.x + box.width + 0.5);
      expect(slot.y + slot.height).toBeLessThanOrEqual(box.y + box.height + 0.5);
      // Room for the health across it and the attack over its corner.
      expect(slot.width).toBeGreaterThanOrEqual(36);
      expect(slot.height).toBeGreaterThanOrEqual(44);
      for (const other of slots.slice(index + 1)) expect(rectsOverlap(slot, other)).toBe(false);
    });
  });
});

const modeOf = (choice: MinionLayout, count: number, box: Rect, compact: boolean) => {
  const { mode, whole } = minionRects(choice, box, count, { compact });
  return [mode, whole];
};

describe("the choices", () => {
  const wide: Rect = { x: 0, y: 0, width: 600, height: 280 };

  it("puts whole cards in a row on a wide table until they no longer fit, then in a grid", () => {
    expect(modeOf("auto", 4, wide, false)).toEqual(["row", true]);
    expect(modeOf("auto", 9, wide, false)).toEqual(["grid", true]);
    expect(modeOf("row", 4, wide, false)).toEqual(["row", true]);
    expect(modeOf("row", 9, wide, false)).toEqual(["grid", true]);
  });

  it("puts a grid of tiles on a compact table", () => {
    expect(modeOf("auto", 4, wide, true)).toEqual(["grid", false]);
    expect(modeOf("row", 4, wide, true)).toEqual(["row", false]);
  });

  it("keeps a grid when asked for one, and a stack when there is room for every strip", () => {
    expect(modeOf("grid", 4, wide, false)).toEqual(["grid", true]);
    expect(modeOf("stack", 6, wide, false)).toEqual(["stack", false]);
    expect(modeOf("stack", 30, wide, false)[0]).toBe("grid");
  });

  it("shrinks a row's cards no further than a readable width", () => {
    for (const count of COUNTS) {
      const found = minionRects("row", wide, count, { compact: false });
      if (found.mode === "row") expect(found.slots[0]!.width).toBeGreaterThanOrEqual(86);
    }
  });
});
