import { describe, expect, test } from "vitest";
import { setupPanelParts, setupPanelRect } from "./setup-table-places.js";
import type { Rect } from "./layout.js";

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("setup's panel on a phone", () => {
  const inside = (a: Rect, b: Rect): boolean =>
    a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;

  test.each([
    [375, 667, 70],
    [412, 924, 70],
    [667, 375, 70],
    [956, 440, 70],
  ])("at %ix%i it is a short strip along the bottom until the mulligan asks", (width, height, tallest) => {
    const viewport = { x: 0, y: 0, width, height };
    for (const others of [0, 3]) {
      for (const asking of [false, true]) {
        const panel = setupPanelRect(viewport, others, asking);
        expect(panel).toMatchObject({ x: 0, width });
        expect(panel.y + panel.height).toBe(height);
        if (!asking && others === 0) expect(panel.height).toBeLessThanOrEqual(tallest);
        const parts = setupPanelParts(panel, viewport, others, 2, asking);
        const drawn = [parts.title, parts.words, ...parts.links, ...(parts.seats ? [parts.seats] : [])];
        const all = asking ? [...drawn, parts.commit] : drawn;
        for (const rect of all) expect(inside(rect, panel)).toBe(true);
        all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
      }
    }
  });
});

test.each([
  [1440, 900, { x: 390, y: 734, width: 660, height: 150 }],
  [820, 1180, { x: 80, y: 1014, width: 660, height: 150 }],
  [1280, 560, { x: 310, y: 394, width: 660, height: 150 }],
])("at %ix%i, a tablet or a desktop window, the panel is the same box as ever", (width, height, box) => {
  const viewport = { x: 0, y: 0, width, height };
  for (const asking of [false, true]) expect(setupPanelRect(viewport, 0, asking)).toEqual(box);
  const parts = setupPanelParts(box, viewport, 0, 2, true);
  expect(parts.title).toMatchObject({ x: box.x + 16, y: box.y + 24, width: 660 - 32 - 2 * (148 + 6) });
  expect(parts.links).toEqual([
    { x: box.x + 660 - 12 - 302, y: box.y + 24, width: 148, height: 32 },
    { x: box.x + 660 - 12 - 148, y: box.y + 24, width: 148, height: 32 },
  ]);
  expect(parts.commit).toEqual({ x: box.x + 16, y: box.y + 98, width: 628, height: 40 });
});
