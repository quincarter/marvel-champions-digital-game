import { describe, expect, it } from "vitest";
import { boardLayout } from "../../table-layouts/board-layout.js";
import { type LayoutOptions, type PhoneTab, type Rect } from "../layout.js";
import { villainDockWidthFor, villainWideDockWidthFor } from "../villain-dock.js";
import { bareSpot } from "./bare-spot.js";
import { tableBox } from "./table-ground.js";

const panelsOf = (width: number, height: number, options: Partial<LayoutOptions> = {}): Rect[] =>
  Object.values(boardLayout({ x: 0, y: 0, width, height }, { playerCount: 2, ...options }).zones).flatMap((zone) =>
    zone ? [zone] : [],
  );

describe("the table's own ground", () => {
  it.each([
    [1440, 900],
    [1280, 800],
    [2560, 1440],
    [1024, 768],
  ])("stops short of a docked rail at %sx%s, and a mark stands inside it", (width, height) => {
    const viewport = { x: 0, y: 0, width, height };
    for (const dock of [villainDockWidthFor(width), villainWideDockWidthFor(width)]) {
      const panels = panelsOf(width, height, { villainDock: dock });
      const box = tableBox(viewport, panels);
      expect(box.x + box.width).toBeLessThanOrEqual(width - dock);
      expect(box.width).toBeGreaterThan((width - dock) * 0.9);
      // The row that once stood in the recap's column: anchored at the screen's middle, it stays left of the dock.
      const spot = bareSpot({ viewport: box, taken: [], panels: [] }, [{ width: 282, height: 58 }], {
        x: width / 2,
        y: 0,
      });
      expect(spot!.rect.x + spot!.rect.width).toBeLessThanOrEqual(width - dock);
    }
  });

  it.each([
    [1440, 900],
    [768, 1024],
    [1024, 768],
    [375, 667],
    [412, 924],
    [860, 360],
  ])("takes in every panel of the undocked table at %sx%s", (width, height) => {
    for (const activeTab of ["me", "threat", "enemies", "team"] satisfies PhoneTab[]) {
      const panels = panelsOf(width, height, { activeTab });
      const box = tableBox({ x: 0, y: 0, width, height }, panels);
      expect(box.width).toBeGreaterThan(width * 0.85);
      for (const panel of panels.filter((each) => each.width < width && each.height > 0)) {
        expect(panel.x).toBeGreaterThanOrEqual(box.x);
        expect(Math.min(width, panel.x + panel.width)).toBeLessThanOrEqual(box.x + box.width);
      }
    }
  });
});
