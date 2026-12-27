import { describe, expect, test } from "vitest";
import { mulliganPlaces, setupPanelParts, setupPanelRect } from "./setup-table-places.js";
import type { Rect } from "./layout.js";

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("the hand held up for a mulligan", () => {
  const sizes = [
    [1440, 900],
    [1180, 820],
    [820, 1180],
  ] as const;

  test.each(sizes)("at %ix%i every card is on screen, clear of the others and the panel", (width, height) => {
    for (const count of [1, 4, 6, 8, 12]) {
      const hero = { x: 40, y: height * 0.45, width: 180, height: 250 };
      const piles = { x: width - 140, y: height * 0.45, width: 100, height: 250 };
      const { cards, panel } = mulliganPlaces({
        viewport: { x: 0, y: 0, width, height },
        hero,
        piles,
        count,
        others: 3,
      });
      expect(cards).toHaveLength(count);
      const all = [...cards, panel];
      for (const rect of all) {
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width);
        expect(rect.y + rect.height).toBeLessThanOrEqual(height);
      }
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
      if (count <= 6) expect(cards[0]!.width).toBeGreaterThanOrEqual(90);
    }
  });

  test.each(sizes)("at %ix%i the hand grows with the Card size setting", (width, height) => {
    // The hero's card is larger too, which used to squeeze the hand beside it.
    const at = (cardScale: number) =>
      mulliganPlaces({
        viewport: { x: 0, y: 0, width, height },
        hero: { x: 40, y: height * 0.45, width: 210 * cardScale, height: 290 * cardScale },
        piles: { x: width - 380, y: height * 0.45, width: 100, height: 290 },
        count: 6,
        others: 3,
        cardScale,
      });
    const [standard, large, xlarge] = [1, 1.25, 1.5].map(at);
    expect(large!.cards[0]!.width).toBeGreaterThan(standard!.cards[0]!.width);
    expect(xlarge!.cards[0]!.width).toBeGreaterThanOrEqual(large!.cards[0]!.width);
    for (const card of xlarge!.cards) {
      expect(card.x).toBeGreaterThanOrEqual(0);
      expect(card.x + card.width).toBeLessThanOrEqual(width);
      expect(overlaps(card, xlarge!.panel)).toBe(false);
    }
  });
});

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

  test.each([
    [375, 667, 105],
    [667, 375, 95],
  ])("at %ix%i a hand of six is large enough to read, over the panel", (width, height, least) => {
    const viewport = { x: 0, y: 0, width, height };
    const { cards, panel } = mulliganPlaces({ viewport, hero: null, piles: null, count: 6, others: 0 });
    for (const card of cards) {
      expect(card.width).toBeGreaterThanOrEqual(least);
      expect(card.y).toBeGreaterThanOrEqual(40);
      expect(card.y + card.height).toBeLessThanOrEqual(panel.y);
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
