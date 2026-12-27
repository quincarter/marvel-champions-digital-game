import { describe, expect, it } from "vitest";
import { formFactorFor, rectsOverlap, type LayoutOptions, type Rect } from "../../view/layout.js";
import { isPlayed, LAYOUT_CASES } from "../layout-cases.js";
import type { PlacedZones } from "../table-layout.js";
import { tallZones, wideZones } from "./playmat-zones.js";

const SCREENS: readonly (readonly [string, number, number])[] = [
  ["desktop", 1440, 900],
  ["wide desktop", 3440, 1440],
  ["short desktop", 1280, 720],
  ["tablet sideways", 1180, 820],
  ["small tablet sideways", 1024, 768],
  ["tablet upright", 820, 1180],
  ["small tablet upright", 768, 1024],
];

function placed(
  width: number,
  height: number,
  options: LayoutOptions,
): { readonly at: PlacedZones; readonly area: Rect } {
  const viewport: Rect = { x: 0, y: 0, width, height };
  const formFactor = formFactorFor(width, height);
  const left = options.guideRail?.width ?? 0;
  const area: Rect = { ...viewport, x: left, width: width - left - (options.villainDock ?? 0) };
  const { activeTab: _tab, ...rest } = options;
  const place = formFactor === "tabletPortrait" ? tallZones : wideZones;
  return { at: place({ formFactor, viewport, area, options: rest }), area };
}

describe.each(SCREENS)("the cards on the two mats: %s", (_name, width, height) => {
  const formFactor = formFactorFor(width, height);
  const cases = Object.entries(LAYOUT_CASES).filter(([, options]) => isPlayed(formFactor, options));

  it.each(cases)("lays no zone over another or off the table: %s", (_case, options) => {
    const { at, area } = placed(width, height, options);
    const { chrome: _chrome, hand, actionBar, ...table } = at.zones;
    const onTable = Object.entries(table).filter((zone): zone is [string, Rect] => zone[1] !== null);
    for (const group of [
      onTable,
      [
        ["hand", hand],
        ["actionBar", actionBar],
        ["basics", at.basics!],
      ] as const,
    ]) {
      group.forEach(([name, rect], index) => {
        expect(rect.width, name).toBeGreaterThan(30);
        expect(rect.x, name).toBeGreaterThanOrEqual(area.x);
        expect(rect.x + rect.width, name).toBeLessThanOrEqual(area.x + area.width);
        for (const [other, against] of group.slice(index + 1))
          expect(rectsOverlap(rect, against), `${name} over ${other}`).toBe(false);
      });
    }
    for (const [name, rect] of onTable)
      expect(rect.y + rect.height - at.tableWindow.y, name).toBeLessThanOrEqual(at.contentHeight);
  });
});
