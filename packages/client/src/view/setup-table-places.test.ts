import { describe, expect, test } from "vitest";
import { mulliganPlaces } from "./setup-table-places.js";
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
