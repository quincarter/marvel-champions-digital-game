import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Rect } from "../../view/layout.js";
import { openingHandPlaces } from "../../view/opening-hand-places.js";
import { boardLayout } from "../board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, useTableLayout } from "../index.js";
import { playmatLayout } from "./playmat-layout.js";

const before = currentTableLayout();
beforeAll(() => useTableLayout("playmat", playmatLayout()));
afterAll(() => useTableLayout(DEFAULT_TABLE_LAYOUT_ID, before));

/** How wide a card of the opening hand is over this table at a Card size. */
function cardWidthAt(width: number, height: number, playerCount: number, count: number, cardScale: number): number {
  const viewport = { x: 0, y: 0, width, height };
  const layout = boardLayout(viewport, { playerCount, cardScale });
  const { cards } = openingHandPlaces({ viewport, layout, count, others: playerCount - 1, cardScale });
  return cards[0]!.width;
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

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

  it("reads on an 11 inch tablet's low page, a team's too", () => {
    expect(cardWidthAt(1130, 585, 1, 6, 1)).toBeGreaterThan(110);
    expect(cardWidthAt(1130, 585, 3, 6, 1)).toBeGreaterThan(110);
  });

  it.each([
    [1440, 900],
    [1280, 720],
    [1130, 585],
    [768, 1024],
    [667, 375],
    [860, 360],
  ])("at %ix%i stands clear of the box and of the panel that takes its place", (width, height) => {
    const viewport = { x: 0, y: 0, width, height };
    for (const playerCount of [1, 3])
      for (const count of [5, 6, 8]) {
        const layout = boardLayout(viewport, { playerCount });
        const { cards, box, panel } = openingHandPlaces({ viewport, layout, count, others: playerCount - 1 });
        for (const card of cards)
          for (const rect of [box, panel]) expect(overlaps(card, rect), `${playerCount}, ${count}`).toBe(false);
      }
  });
});
