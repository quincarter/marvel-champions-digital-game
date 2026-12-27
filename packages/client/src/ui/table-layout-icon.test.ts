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

  it("sits in the middle of its button, on whole pixels, even when that middle falls between two", () => {
    const { rects } = drawn(100.5, 50.25);
    expect(rects.flat().every(Number.isInteger)).toBe(true);
    const bounds = {
      left: Math.min(...rects.map((r) => r[0]!)),
      top: Math.min(...rects.map((r) => r[1]!)),
      right: Math.max(...rects.map((r) => r[0]! + r[2]!)),
      bottom: Math.max(...rects.map((r) => r[1]! + r[3]!)),
    };
    expect(bounds.right - bounds.left).toBe(TABLE_LAYOUT_ICON.width);
    expect(bounds.bottom - bounds.top).toBe(TABLE_LAYOUT_ICON.height);
    expect(Math.abs((bounds.left + bounds.right) / 2 - 100.5)).toBeLessThan(1);
    expect(Math.abs((bounds.top + bounds.bottom) / 2 - 50.25)).toBeLessThan(1);
  });
});
