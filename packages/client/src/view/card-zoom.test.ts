import { describe, expect, it } from "vitest";
import { carryOf, onlyMoved, plateIn, shapeAt, startShape, type CardShape } from "./card-zoom.js";
import type { Rect } from "./layout.js";

/** A strip of the art: its window shows a narrow cut of a scan that lies far past it. */
const strip: CardShape = {
  window: { x: 100, y: 0, width: 50, height: 250 },
  art: { x: -40, y: -60, width: 360, height: 504 },
  turn: 0,
};
const whole: CardShape = {
  window: { x: 0, y: 0, width: 180, height: 252 },
  art: { x: 0, y: 0, width: 180, height: 252 },
  turn: 0,
};
const covers = (art: Rect, window: Rect): boolean =>
  art.x <= window.x + 0.01 &&
  art.y <= window.y + 0.01 &&
  art.x + art.width >= window.x + window.width - 0.01 &&
  art.y + art.height >= window.y + window.height - 0.01;

describe("a card that zooms", () => {
  it("fills its window with one unstretched picture all the way from the cut to the whole card", () => {
    let wider = 0;
    for (let share = 0; share <= 1; share += 0.05) {
      const { window, art } = shapeAt(strip, whole, share);
      expect(covers(art!, window)).toBe(true);
      expect(art!.width / art!.height).toBeCloseTo(360 / 504);
      expect(window.width).toBeGreaterThan(wider);
      wider = window.width;
    }
    expect(shapeAt(strip, whole, 1)).toEqual(whole);
  });

  it("comes out of a badge, which shows no picture, with its own already filling it", () => {
    const badge: CardShape = { window: { x: 300, y: 90, width: 40, height: 30 }, art: null, turn: 0 };
    const from = startShape(badge, whole);
    expect(covers(from.art!, badge.window)).toBe(true);
    expect(from.art!.width / from.art!.height).toBeCloseTo(180 / 252);
  });

  it("tells a card that only goes elsewhere from one whose picture is cut another way", () => {
    const there = (by: number): CardShape => ({
      ...strip,
      window: { ...strip.window, x: strip.window.x + by },
      art: { ...strip.art!, x: strip.art!.x + by },
    });
    expect(onlyMoved(strip, there(70))).toBe(true);
    expect(onlyMoved(strip, { ...there(70), art: strip.art })).toBe(false);
    expect(onlyMoved(strip, whole)).toBe(false);
  });

  it("carries what is drawn on the whole card with the print under it", () => {
    const half: CardShape = {
      ...whole,
      window: { x: 500, y: 0, width: 90, height: 126 },
      art: { x: 500, y: 0, width: 90, height: 126 },
    };
    expect(carryOf(whole, half)).toEqual({ scale: 0.5, from: { x: 90, y: 126 }, to: { x: 545, y: 63 } });
  });

  it("stretches a bar along the foot with its card, and keeps a badge's size in its corner", () => {
    const bar = { x: 0, y: 232, width: 180, height: 20 };
    expect(plateIn(bar, whole.window, strip.window)).toEqual({ x: 100, y: 230, width: 50, height: 20 });
    const badge = { x: 150, y: 4, width: 26, height: 16 };
    expect(plateIn(badge, whole.window, strip.window)).toEqual({ x: 120, y: 4, width: 26, height: 16 });
  });
});
