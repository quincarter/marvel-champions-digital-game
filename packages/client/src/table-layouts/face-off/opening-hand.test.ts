import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openingHandPlaces } from "../../view/opening-hand-places.js";
import type { Rect } from "../../view/layout.js";
import { boardLayout } from "../board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, useTableLayout } from "../index.js";
import { faceOffLayout } from "./face-off-layout.js";

const before = currentTableLayout();
beforeAll(() => useTableLayout("face-off", faceOffLayout));
afterAll(() => useTableLayout(DEFAULT_TABLE_LAYOUT_ID, before));

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("the opening hand between the two sides", () => {
  it.each([
    [1440, 900],
    [1280, 720],
    [1180, 820],
    [1024, 768],
    [768, 1024],
    [820, 1180],
  ])("at %ix%i covers neither side", (width, height) => {
    const viewport = { x: 0, y: 0, width, height };
    for (const playerCount of [1, 3])
      for (const count of [3, 5, 6, 8]) {
        const layout = boardLayout(viewport, { playerCount });
        const { cards, box } = openingHandPlaces({ viewport, layout, count, others: playerCount - 1 });
        const sides = [layout.sides!.hero.rect, layout.sides!.villain.rect];
        for (const rect of [...cards, box])
          for (const side of sides) expect(overlaps(rect, side), `${playerCount} players, ${count} cards`).toBe(false);
      }
  });

  it("lies three by two on a wide screen", () => {
    const viewport = { x: 0, y: 0, width: 1440, height: 900 };
    const { cards } = openingHandPlaces({
      viewport,
      layout: boardLayout(viewport, { playerCount: 1 }),
      count: 6,
      others: 0,
    });
    expect(new Set(cards.map((card) => card.y)).size).toBe(2);
    expect(cards[0]!.width).toBeGreaterThan(160);
  });

  it.each([
    [1440, 900],
    [1280, 720],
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
