import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mulliganPlaces } from "../../view/setup-table-places.js";
import { boardLayout } from "../board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, useTableLayout } from "../index.js";
import { playmatLayout } from "./playmat-layout.js";

const onPhone = currentTableLayout();
beforeAll(() => useTableLayout("playmat", playmatLayout(onPhone)));
afterAll(() => useTableLayout(DEFAULT_TABLE_LAYOUT_ID, onPhone));

/** How wide a card of the opening hand is over this table at a Card size. */
function cardWidthAt(width: number, height: number, playerCount: number, count: number, cardScale: number): number {
  const viewport = { x: 0, y: 0, width, height };
  const { zones } = boardLayout(viewport, { playerCount, cardScale });
  const { cards } = mulliganPlaces({
    viewport,
    hero: zones.me,
    piles: zones.myPiles,
    count,
    others: playerCount - 1,
    cardScale,
  });
  return cards[0]!.width;
}

describe("the opening hand over the mats", () => {
  it.each([
    [1440, 900],
    [1366, 768],
    [1280, 720],
    [1180, 820],
    [820, 1180],
  ])("at %ix%i is never smaller for asking for larger cards", (width, height) => {
    for (const playerCount of [1, 3])
      for (const count of [3, 5, 6, 8]) {
        const [standard, large, xlarge] = [1, 1.25, 1.5].map((scale) =>
          cardWidthAt(width, height, playerCount, count, scale),
        );
        expect(large, `${playerCount} players, ${count} cards`).toBeGreaterThanOrEqual(standard!);
        expect(xlarge, `${playerCount} players, ${count} cards`).toBeGreaterThanOrEqual(large!);
        if (count === 6) expect(large).toBeGreaterThan(standard!);
      }
  });
});
