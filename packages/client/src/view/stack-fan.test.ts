import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { backToFront, closedStack, everyTile, openFan, Thumb, THUMB_STEP } from "./stack-fan.js";

const area: Rect = { x: 13, y: 200, width: 230, height: 110 };
const right = (rect: Rect): number => rect.x + rect.width;

describe("closedStack", () => {
  it("fills its place with a part of every card, side by side, whichever is in front", () => {
    for (const kind of ["plain", "numbered", "attached"] as const)
      for (const count of [2, 3, 4])
        for (let front = 0; front < count; front++) {
          const cards = closedStack(area, count, front, kind)!;
          expect(cards.map((card) => card.front).indexOf(true)).toBe(front);
          expect(cards[0]!.shown.x).toBe(area.x);
          cards.slice(1).forEach((card, at) => expect(card.shown.x).toBe(right(cards[at]!.shown)));
          expect(right(cards.at(-1)!.shown)).toBe(right(area));
        }
  });

  it("shows the cards nearest the front one where a strip each has no room", () => {
    const place = { ...area, width: 100 };
    const seen = [0, 6, 12].map((front) => closedStack(place, 13, front, "plain")!.map((card) => card.index));
    expect(seen).toEqual([
      [0, 1, 2, 3, 4, 5],
      [4, 5, 6, 7, 8, 9],
      [7, 8, 9, 10, 11, 12],
    ]);
    const last = closedStack(place, 13, 12, "plain")!.at(-1)!;
    expect(last.front).toBe(true);
    expect(right(last.rect)).toBe(right(place));
  });

  it("is no stack where a card's number would be out of sight", () => {
    expect(closedStack({ ...area, width: 78 + 42 * 4 }, 5, 0, "numbered")).toHaveLength(5);
    expect(closedStack({ ...area, width: 78 + 42 * 4 - 1 }, 5, 0, "numbered")).toBeNull();
  });
});

it("keeps every card of a group in sight where no stack fits", () => {
  const place: Rect = { x: 200, y: 400, width: 190, height: 150 };
  const tiles = everyTile(place, 7);
  expect(tiles).toHaveLength(7);
  for (const tile of tiles) {
    expect(right(tile)).toBeLessThanOrEqual(right(place));
    expect(tile.y + tile.height).toBeLessThanOrEqual(place.y + place.height);
    expect(tile.width).toBeGreaterThan(40);
  }
});

describe("openFan", () => {
  // The rows the drawing gives a fan on a Pixel and an iPhone SE: lower ones for cards that lie sideways.
  const rows: readonly { readonly row: Rect; readonly aspect: number }[] = [
    { row: { x: 13, y: 300, width: 386, height: 196 }, aspect: 0.716 },
    { row: { x: 13, y: 200, width: 349, height: 142 }, aspect: 0.716 },
    { row: { x: 13, y: 300, width: 386, height: 150 }, aspect: 1.4 },
    { row: { x: 13, y: 200, width: 349, height: 116 }, aspect: 1.4 },
  ];

  it("shows whole cards inside the row, with enough of each to press", () => {
    for (const { row, aspect } of rows)
      // Six wide cards no longer show 48 px each: upgrades would scroll there, schemes lie closer.
      for (const count of [2, 4, 6]) {
        const { cards, over } = openFan(row, count, 0, aspect, aspect < 1);
        expect(over).toBe(0);
        for (const { rect, shown, angle } of cards) {
          const turn = (Math.abs(angle) * Math.PI) / 180;
          const wide = rect.width * Math.cos(turn) + rect.height * Math.sin(turn);
          const high = rect.height * Math.cos(turn) + rect.width * Math.sin(turn);
          const cx = rect.x + rect.width / 2;
          const cy = rect.y + rect.height / 2;
          // A leaning outer card pokes a few pixels past the row's end, into the mat's edge, as drawn.
          expect(cx - wide / 2).toBeGreaterThanOrEqual(row.x - 7);
          expect(cx + wide / 2).toBeLessThanOrEqual(right(row) + 7);
          expect(cy - high / 2).toBeGreaterThanOrEqual(row.y - 1);
          // The outer cards of six hang a little under the row, as drawn: wide ones lean further down.
          expect(cy + high / 2).toBeLessThanOrEqual(row.y + row.height + 11);
          expect(shown.width).toBeGreaterThanOrEqual(aspect > 1 ? 38 : 40);
        }
      }
  });

  it("has nothing out of sight among schemes, enemies and allies, however many there are", () => {
    // With the piles beside it, the enemies' row on an iPhone SE is narrower.
    for (const { row, aspect } of [...rows, { row: { x: 13, y: 200, width: 295, height: 142 }, aspect: 0.716 }])
      for (let count = 2; count <= 14; count++)
        for (const front of [0, count >> 1, count - 1]) {
          const { cards, over } = openFan(row, count, front, aspect, false);
          expect(over, `${count} in ${row.width}`).toBe(0);
          const least = Math.min(32, row.width / count);
          for (const { rect, shown } of cards) {
            expect(rect.x).toBeGreaterThanOrEqual(row.x - 0.01);
            expect(right(rect)).toBeLessThanOrEqual(right(row) + 0.01);
            expect(shown.width).toBeGreaterThanOrEqual(least - 0.01);
          }
        }
  });

  it("gives the drawing's cards: whole at 14 less than the row, leaning and dropping from the middle", () => {
    const { cards } = openFan(rows[0]!.row, 4, 1, 0.716);
    expect(cards[0]!.rect.height).toBeCloseTo(196 - 14);
    expect(cards.map((card) => card.angle)).toEqual([
      expect.closeTo(-2.4),
      0,
      expect.closeTo(0.8),
      expect.closeTo(2.4),
    ]);
    expect(cards[0]!.rect.y - cards[2]!.rect.y).toBeCloseTo(1.2 * (1.5 ** 2 - 0.5 ** 2));
  });

  it("scrolls once its cards would show too little of themselves", () => {
    const { cards, over } = openFan(rows[1]!.row, 12, 0, 0.716);
    expect(over).toBeGreaterThan(0);
    expect(cards[1]!.rect.x - cards[0]!.rect.x).toBe(48);
  });
});

it("draws the front card over the rest, and those nearer it over those farther off", () => {
  expect(backToFront(5, 1)).toEqual([4, 3, 0, 2, 1]);
});

describe("thumbing through a closed stack", () => {
  it("brings one card forward for each step, left for the next and right for the one before", () => {
    const thumb = new Thumb(0, 5);
    expect(thumb.move(-(THUMB_STEP - 1))).toBe(false);
    expect(thumb.move(-1)).toBe(true);
    expect(thumb.front).toBe(1);
    thumb.move(-THUMB_STEP * 2);
    expect(thumb.front).toBe(3);
    thumb.move(THUMB_STEP);
    expect(thumb.front).toBe(2);
  });

  it("stops at both ends, and turns back after one step however far past it went", () => {
    const thumb = new Thumb(3, 5);
    thumb.move(-THUMB_STEP * 9);
    expect(thumb.front).toBe(4);
    expect(thumb.move(-20)).toBe(false);
    expect(thumb.move(THUMB_STEP)).toBe(true);
    expect(thumb.front).toBe(3);
    thumb.move(THUMB_STEP * 9);
    expect(thumb.front).toBe(0);
  });
});
