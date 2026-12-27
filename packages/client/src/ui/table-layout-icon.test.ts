import type Phaser from "phaser";
import { describe, expect, it } from "vitest";
import { surface } from "../tokens.js";
import { schemeColor } from "../view/color-scheme.js";
import { drawTableLayoutIcon, TABLE_LAYOUT_ICON } from "./table-layout-icon.js";

function drawn(cx: number, cy: number) {
  const fills: number[] = [];
  const rects: number[][] = [];
  const graphics = {
    fillStyle: (color: number) => fills.push(color),
    fillRect: (...rect: number[]) => rects.push(rect),
  };
  drawTableLayoutIcon(graphics as unknown as Phaser.GameObjects.Graphics, cx, cy, surface.paper.hex);
  return { fills, rects };
}

describe("drawTableLayoutIcon", () => {
  it("stays bright on its ink button in light and dark mode", () => {
    const { fills } = drawn(100, 50);
    expect(fills.length).toBeGreaterThan(0);
    for (const fill of fills)
      for (const scheme of ["light", "dark"] as const)
        expect(schemeColor(fill, "fill", scheme)).toBe(surface.paperOnInk.hex);
  });

  it("keeps to whole pixels inside its size when the button's middle falls between two", () => {
    const { rects } = drawn(100.5, 50.25);
    const [left, top] = [Math.min(...rects.map((r) => r[0]!)), Math.min(...rects.map((r) => r[1]!))];
    for (const [x, y, width, height] of rects as [number, number, number, number][]) {
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      expect(x + width - left).toBeLessThanOrEqual(TABLE_LAYOUT_ICON.width);
      expect(y + height - top).toBeLessThanOrEqual(TABLE_LAYOUT_ICON.height);
    }
  });
});
