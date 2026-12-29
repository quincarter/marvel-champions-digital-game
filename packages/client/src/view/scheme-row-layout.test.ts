import { describe, expect, test } from "vitest";
import type { Rect } from "./layout.js";
import { LARGE_TEXT_MIN_WIDTH } from "./scheme-list-layout.js";
import { focusSliceAcross, SCHEME_ACROSS_MAX_HEIGHT, schemeRowAcross } from "./scheme-row-layout.js";

const row = (width: number, height = 100): Rect => ({ x: 300, y: 60, width, height });
const rightOf = (slot: Rect): number => slot.x + slot.width;

describe("schemeRowAcross", () => {
  test("main first and wider, centred, no scroll when they fit", () => {
    const area = row(780);
    const { slots, scrolls } = schemeRowAcross(area, { mains: 1, sides: 1 });
    const [main, side] = slots as [Rect, Rect];
    expect(scrolls).toBe(false);
    expect(main.width / side.width).toBeCloseTo(1.6, 1);
    expect(side.x).toBeGreaterThan(rightOf(main));
    expect(main.x - area.x).toBeCloseTo(rightOf(area) - rightOf(side), -0.5);
  });

  test("a main scheme is 1.4 to 2 times a side scheme and never wider than the row, at every width", () => {
    for (let width = 160; width <= 1500; width += 20) {
      for (const large of [false, true]) {
        const { slots } = schemeRowAcross(row(width, 160), { mains: 1, sides: 3, large });
        const ratio = slots[0]!.width / slots[1]!.width;
        expect(ratio).toBeGreaterThanOrEqual(1.39);
        expect(ratio).toBeLessThanOrEqual(2);
        expect(slots[0]!.width).toBeLessThanOrEqual(width);
      }
    }
  });

  test("too many schemes scroll from the left edge, at a readable width", () => {
    const area = row(700);
    const { slots, scrolls } = schemeRowAcross(area, { mains: 1, sides: 4 });
    expect(scrolls).toBe(true);
    expect(slots[0]!.x).toBe(area.x);
    expect(slots[1]!.width).toBeGreaterThanOrEqual(200);
    expect(rightOf(slots[4]!)).toBeGreaterThan(rightOf(area));
  });

  test("two main schemes are alike, ahead of the sides", () => {
    const { slots } = schemeRowAcross(row(1500), { mains: 2, sides: 1 });
    expect(slots[0]!.width).toBe(slots[1]!.width);
    expect(slots[2]!.width).toBeLessThan(slots[1]!.width);
  });

  test("a slot is never taller than the card reads well at", () => {
    expect(schemeRowAcross(row(800, 400), { mains: 1, sides: 0 }).slots[0]!.height).toBe(SCHEME_ACROSS_MAX_HEIGHT);
    expect(schemeRowAcross(row(800, 92), { mains: 1, sides: 0 }).slots[0]!.height).toBe(92);
  });

  test("Large schemes widens the slots for the whole card beside its text", () => {
    const usual = schemeRowAcross(row(1500, 180), { mains: 1, sides: 1 });
    const large = schemeRowAcross(row(1500, 180), { mains: 1, sides: 1, large: true });
    expect(usual.shape).toBeNull();
    expect(large.shape!.mode).toBe("beside");
    expect(large.slots[1]!.width - large.shape!.cardWidth - 22).toBeGreaterThanOrEqual(LARGE_TEXT_MIN_WIDTH);
    expect(large.slots[1]!.width).toBeGreaterThan(usual.slots[1]!.width);
  });

  test("Large schemes in a row too narrow for a card keeps the usual row", () => {
    expect(schemeRowAcross(row(320, 180), { mains: 1, sides: 1, large: true }).shape).toBeNull();
  });
});

describe("focusSliceAcross", () => {
  const area = row(500);
  const slot = (x: number): Rect => ({ x, y: 60, width: 200, height: 100 });

  test("a slot in view is its visible part", () => {
    expect(focusSliceAcross(slot(700), 0, area)).toEqual({ x: 700, y: 60, width: 100, height: 100 });
  });

  test("a slot out of view is a strip past its edge, in row order", () => {
    const next = focusSliceAcross(slot(900), 0, area);
    const after = focusSliceAcross(slot(1110), 0, area);
    expect(next.x).toBeGreaterThanOrEqual(rightOf(area));
    expect(after.x).toBeGreaterThan(next.x);
    expect(rightOf(focusSliceAcross(slot(300), 400, area))).toBeLessThanOrEqual(area.x);
  });
});
