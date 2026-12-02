/** The Aftermath's comic framing: the camera fills the stage, a `show` region or reduced motion contains the panel. */
import { describe, expect, it } from "vitest";
import type { ComicReaderStepView } from "../../../view/comic-reader-model.js";
import { beatKeyOf, cssTransformOf, lerpTransform, stageFramingOf } from "./comic-framing.js";

const step = (panel: { x: number; y: number; w: number; h: number }, extra: Partial<ComicReaderStepView> = {}) =>
  ({
    page: { file: "01-p1", width: 1500, height: 1000, beats: [] },
    panel,
    pan: null,
    caption: null,
    lines: [],
    sfx: null,
    pageLabel: "",
    beatLabel: "",
    counterLabel: "",
    credit: null,
    ...extra,
  }) as ComicReaderStepView;

const source = { width: 1500, height: 1000 };

describe("the Aftermath comic's framing", () => {
  it("fills the whole stage with the page, never leaving a margin, when the camera runs", () => {
    const framing = stageFramingOf(
      step({ x: 100, y: 100, w: 600, h: 400 }),
      { width: 900, height: 450 },
      source,
      false,
    );
    expect(framing.mode).toBe("camera");
    expect(framing.window).toEqual({ x: 0, y: 0, width: 900, height: 450 });
    // The picture always covers the stage: its top-left is at or above/left of it, its far corner at or beyond.
    for (const at of [framing.start, framing.end]) {
      expect(at.x).toBeLessThanOrEqual(0);
      expect(at.y).toBeLessThanOrEqual(0);
      expect(at.x + source.width * at.scale).toBeGreaterThanOrEqual(900 - 0.5);
      expect(at.y + source.height * at.scale).toBeGreaterThanOrEqual(450 - 0.5);
    }
  });

  it("pans a panel that overflows the stage from its start to its far end, and holds one that fits", () => {
    const tall = stageFramingOf(step({ x: 0, y: 0, w: 1500, h: 1000 }), { width: 900, height: 450 }, source, false);
    expect(tall.moves).toBe(true);
    expect(tall.start.y).toBeCloseTo(0);
    expect(tall.end.y).toBeCloseTo(-150);
    const fits = stageFramingOf(step({ x: 0, y: 0, w: 900, h: 450 }), { width: 900, height: 450 }, source, false);
    expect(fits.moves).toBe(false);
    expect(fits.end).toEqual(fits.start);
  });

  it("contains the whole panel, letterboxed and still, under reduced motion", () => {
    const framing = stageFramingOf(step({ x: 200, y: 100, w: 400, h: 400 }), { width: 900, height: 450 }, source, true);
    expect(framing.mode).toBe("contain");
    expect(framing.moves).toBe(false);
    expect(framing.window.width).toBeCloseTo(450);
    expect(framing.window.height).toBeCloseTo(450);
    expect(framing.window.x).toBeCloseTo(225);
    expect(framing.start.scale).toBeCloseTo(450 / 400);
  });

  it("draws a beat's own show region contained on a stage tall enough, and keeps the camera on a very wide one", () => {
    const withShow = step({ x: 0, y: 0, w: 1500, h: 1000 }, { show: { x: 200, y: 100, w: 400, h: 300 } });
    expect(stageFramingOf(withShow, { width: 900, height: 450 }, source, false).mode).toBe("contain");
    expect(stageFramingOf(withShow, { width: 900, height: 200 }, source, false).mode).toBe("camera");
  });

  it("names a beat by its page and panel, and writes a transform for the picture", () => {
    expect(beatKeyOf(step({ x: 1, y: 2, w: 3, h: 4 }))).toBe("01-p1:1,2,3,4");
    expect(cssTransformOf({ x: -10, y: -20, scale: 1.5 })).toBe("translate(-10px, -20px) scale(1.5)");
    expect(lerpTransform({ x: 0, y: 0, scale: 1 }, { x: -100, y: -50, scale: 2 }, 0.5)).toEqual({
      x: -50,
      y: -25,
      scale: 1.5,
    });
  });
});
