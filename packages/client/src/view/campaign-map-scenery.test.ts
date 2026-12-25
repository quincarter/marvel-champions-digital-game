import { describe, expect, it } from "vitest";
import { SM_MAP } from "../campaign/maps/sm.js";
import { mapLayoutOf } from "./campaign-map-layout.js";
import { groundsOf, randomOf, ridgeOf, skylineOf } from "./campaign-map-scenery.js";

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
