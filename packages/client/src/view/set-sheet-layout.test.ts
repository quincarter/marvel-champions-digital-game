import { describe, expect, test } from "vitest";
import { hit } from "../tokens.js";
import { rectsOverlap, type Rect } from "./layout.js";
import { setSheetLayout } from "./set-sheet-layout.js";

const inside = (r: Rect, outer: Rect): boolean =>
  r.x >= outer.x - 0.01 &&
  r.y >= outer.y - 0.01 &&
  r.x + r.width <= outer.x + outer.width + 0.01 &&
  r.y + r.height <= outer.y + outer.height + 0.01;

describe("setSheetLayout", () => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    test(`${size.width}x${size.height}: panel inside the viewport, cards in the body, the pick button a primary target`, () => {
      const l = setSheetLayout(size, 9);
      expect(inside(l.panel, { x: 0, y: 0, ...size })).toBe(true);
      for (const r of [l.header, l.close, l.body, l.footer, l.action]) expect(inside(r, l.panel)).toBe(true);
      expect(rectsOverlap(l.body, l.footer)).toBe(false);
      expect(rectsOverlap(l.body, l.header)).toBe(false);
      expect(l.action.height).toBeGreaterThanOrEqual(hit.primary);
      expect(l.close.height).toBeGreaterThanOrEqual(hit.target);
      expect(l.cells).toHaveLength(9);
      for (const c of l.cells) {
        expect(c.x).toBeGreaterThanOrEqual(l.body.x - 0.01);
        expect(c.x + c.width).toBeLessThanOrEqual(l.body.x + l.body.width + 0.01);
      }
      expect(l.columns).toBeGreaterThanOrEqual(2);
      expect(l.contentHeight).toBeGreaterThan(0);
    });
  }

  test("an empty set has no content", () => {
    expect(setSheetLayout({ width: 390, height: 844 }, 0).contentHeight).toBe(0);
  });
});
