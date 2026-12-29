import { describe, expect, it } from "vitest";
import { tableViewFit } from "./table-view-fit.js";

const SIZES: readonly (readonly [string, number, number])[] = [
  ["iPhone SE", 375, 667],
  ["iPhone SE in its browser", 375, 553],
  ["phone sharing its screen with another app", 412, 430],
  ["Pixel 10", 412, 924],
  ["tablet upright", 820, 1180],
  ["tablet sideways", 1180, 820],
  ["phone sideways", 860, 360],
  ["desktop", 1440, 900],
  ["wide desktop", 2560, 1080],
];

describe("where Table view's panel and the smaller table stand", () => {
  it.each(SIZES)("shows the whole table clear of the panel and inside the screen: %s", (_name, width, height) => {
    const { panel, panelRect, table } = tableViewFit(width, height);
    const right = table.x + width * table.scale;
    const bottom = table.y + height * table.scale;
    expect(table.x).toBeGreaterThanOrEqual(0);
    expect(table.y).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(panel === "side" ? panelRect.x : width);
    expect(bottom).toBeLessThanOrEqual(panel === "side" ? height : panelRect.y);
    expect(panelRect.x + panelRect.width).toBe(width);
    expect(panelRect.y + panelRect.height).toBe(height);
  });

  it("keeps the table big enough to tell one layout from another", () => {
    for (const [, width, height] of SIZES) expect(tableViewFit(width, height).table.scale).toBeGreaterThan(0.3);
  });

  it("puts the panel at the side of a wide screen and at the foot of a tall one", () => {
    expect(SIZES.map(([, width, height]) => tableViewFit(width, height).panel)).toEqual([
      "sheet",
      "sheet",
      "sheet",
      "sheet",
      "sheet",
      "side",
      "side",
      "side",
      "side",
    ]);
  });
});
