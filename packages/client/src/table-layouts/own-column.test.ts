/** A hero's form cards and second decks in their column beside the cards in play, on every table of loose cards. */
import { expect, it } from "vitest";
import { scrollLayout, type Rect } from "../view/layout.js";
import { clearOfHand, ownColumn } from "../view/own-cards.js";
import { boardLayout, standardZonesOf } from "./board-layout.js";
import { chooseTableLayout, TABLE_LAYOUTS } from "./index.js";

/** The lowest windows with a column, and tablets, whose table scrolls at the larger card sizes. */
const SCREENS = [
  [1280, 640],
  [1280, 720],
  [1024, 768],
  [1180, 820],
] as const;

const cases = TABLE_LAYOUTS.flatMap(({ id }) =>
  SCREENS.flatMap(([width, height]) => [1, 1.25, 1.5].map((cardScale) => ({ id, width, height, cardScale }))),
);

it.each(cases)("$id at $width x $height, cards x$cardScale", async ({ id, width, height, cardScale }) => {
  await chooseTableLayout(id);
  const viewport: Rect = { x: 0, y: 0, width, height };
  const options = { playerCount: 1, cardScale };
  const atRest = boardLayout(viewport, options);
  // A table of panels has no column, and a small one has tiles.
  if (!atRest.looseCards || atRest.pictureTiles || !atRest.zones.playArea) return;
  const { hand } = standardZonesOf(viewport, options, atRest);
  const sizes = [0, atRest.maxScroll / 2, atRest.maxScroll].map((scrollY) => {
    const { zones, maxScroll } = scrollLayout(atRest, scrollY);
    const area = zones.playArea!;
    const place: Rect = { x: area.x + 4, y: area.y + 2, width: area.width - 8, height: area.height - 4 };
    const under = { hand, settledHeight: zones.hand.height, screenHeight: height, cardScale };
    const { cards } = ownColumn(place, 3, clearOfHand(place, { ...under, scrollsOn: maxScroll - scrollY }));
    for (const card of cards) expect(card.y + card.height).toBeLessThanOrEqual(place.y + place.height);
    return cards.map((card) => ({ across: card.x - place.x, down: Math.round(card.y - place.y), height: card.height }));
  });
  // The same wherever the table is scrolled to, and never too low to read or press.
  expect(sizes[1]).toEqual(sizes[0]);
  expect(sizes[2]).toEqual(sizes[0]);
  for (const card of sizes[0]!) expect(card.height).toBeGreaterThanOrEqual(54);
});
