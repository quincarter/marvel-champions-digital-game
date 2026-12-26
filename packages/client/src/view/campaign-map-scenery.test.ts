import { describe, expect, it } from "vitest";
import { MTS_MAP } from "../campaign/maps/mts.js";
import { SM_MAP } from "../campaign/maps/sm.js";
import { mapLayoutOf } from "./campaign-map-layout.js";
import { framesOf, groundsOf, panelsOf, randomOf, ridgeOf, skylineOf } from "./campaign-map-scenery.js";

describe.each([
  [1440, 772],
  [375, 398],
])("the ground at %ix%i", (width, height) => {
  const layout = mapLayoutOf({ width, height }, SM_MAP.start, SM_MAP.places, 0, 2);
  const grounds = groundsOf(layout);

  it("covers the stage from side to side, with no gap between places", () => {
    expect(grounds).toHaveLength(layout.nodes.length);
    expect([grounds[0]!.left, grounds.at(-1)!.right, grounds.at(-1)!.base]).toEqual([0, layout.width, layout.height]);
    grounds.slice(1).forEach((ground, index) => {
      const before = grounds[index]!;
      if (layout.shape === "wide") expect(ground.left).toBeLessThan(before.right);
      // On a tall map each strip is filled down behind the ones after it.
      else expect([before.foot, ground.top > before.top]).toEqual([layout.height, true]);
    });
  });

  it("puts each place's picture where the portholes leave it to be seen", () => {
    framesOf(layout).forEach((frame, index) => {
      const node = layout.nodes[index]!;
      expect(frame.floor).toBeGreaterThan(frame.from);
      if (layout.shape === "wide") return expect([frame.x, frame.y, frame.r]).toEqual([node.x, node.y, node.r]);
      // One strip under another, its picture's middle outside every porthole.
      expect(frame.from).toBe(framesOf(layout)[index - 1]?.floor ?? 0);
      for (const { x, y, r } of layout.nodes) expect(Math.hypot(frame.x - x, frame.y - y)).toBeGreaterThan(r);
    });
  });

  it("draws the same shapes on every visit, inside their ground", () => {
    for (const ground of grounds) {
      const draw = () => JSON.stringify([ridgeOf(ground, 1, 3, randomOf(5)), skylineOf(ground, 1, 50, randomOf(5))]);
      expect(draw()).toBe(draw());
      expect(draw()).not.toMatch(/NaN|Infinity|null/);
      for (const roof of skylineOf(ground, 1, 50, randomOf(5)).roofs) {
        expect(roof.y).toBeGreaterThanOrEqual(ground.top);
        expect(roof.y).toBeLessThan(ground.base);
      }
    }
  });
});

describe.each([
  [1440, 692],
  [1024, 560],
  [924, 330],
  [768, 740],
  [412, 660],
  [375, 398],
])("the comic page at %ix%i", (width, height) => {
  const layout = mapLayoutOf({ width, height }, MTS_MAP.start, MTS_MAP.places, 0, 2);
  const panels = panelsOf(layout);
  const cornersOf = (shape: string) =>
    [...shape.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);

  it("fills the stage, each panel starting where the one before it ends", () => {
    const corners = panels.map((panel) => cornersOf(panel.shape));
    for (const shape of corners) expect(shape).toHaveLength(4);
    expect(corners[0]![0]).toEqual([0, 0]);
    expect(corners.at(-1)![2]).toEqual([layout.width, layout.height]);
    corners.slice(1).forEach((shape, index) => {
      const before = corners[index]!;
      // Clockwise from the top left: the far edge of one is the near edge of the next.
      if (layout.shape === "wide") expect([shape[0], shape[3]]).toEqual([before[1], before[2]]);
      else expect([shape[0], shape[1]]).toEqual([before[3], before[2]]);
    });
  });

  it("has no panel that crosses itself, and room for a picture in each", () => {
    for (const { shape, x, y, unit, node } of panels) {
      const [a, b, c, d] = cornersOf(shape) as [number[], number[], number[], number[]];
      if (layout.shape === "wide") expect(Math.min(b[0]! - a[0]!, c[0]! - d[0]!)).toBeGreaterThan(0);
      else expect(Math.min(d[1]! - a[1]!, c[1]! - b[1]!)).toBeGreaterThan(0);
      // The picture (about 3 by 3.4 units) is bigger than the smallest drawable, and a wide map's clears its porthole.
      expect(unit).toBeGreaterThan(8);
      if (layout.shape === "wide") {
        expect(Math.abs(y - node.y)).toBeGreaterThanOrEqual(node.r + 1.7 * unit);
        expect(x - 1.5 * unit).toBeGreaterThanOrEqual(Math.max(a[0]!, d[0]!));
        expect(x + 1.5 * unit).toBeLessThanOrEqual(Math.min(b[0]!, c[0]!));
      }
    }
  });
});
