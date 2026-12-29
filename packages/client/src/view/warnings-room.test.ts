import { describe, expect, it } from "vitest";
import { lossCalloutLayout } from "./loss-callout.js";
import { millStripLayout } from "./mill-reveal.js";
import { peekTopClear } from "./peek-banner.js";
import { warningsRoom } from "./warnings-room.js";

const screen = { x: 0, y: 0, width: 1440, height: 900 };

describe("the warning strips' place", () => {
  it("is under the title bar across the screen when a layout names none", () => {
    expect(warningsRoom(undefined, screen, screen)).toEqual({ area: screen, topClear: peekTopClear(screen) });
  });

  it("is the rect a layout names, for every strip", () => {
    const between = { x: 420, y: 300, width: 600, height: 200 };
    const { area, topClear } = warningsRoom(between, screen, screen);
    for (const panel of [
      millStripLayout(area, topClear, 3, 1, false).panel,
      lossCalloutLayout(area, topClear, 2, 1, false).panel,
    ]) {
      expect(panel.y).toBe(between.y);
      expect(panel.x).toBeGreaterThanOrEqual(between.x);
      expect(panel.x + panel.width).toBeLessThanOrEqual(between.x + between.width);
    }
  });
});
