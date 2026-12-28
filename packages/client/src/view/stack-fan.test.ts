import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { backToFront, closedStack, everyTile, openFan, stackLimits, Thumb, THUMB_STEP } from "./stack-fan.js";

const area: Rect = { x: 13, y: 200, width: 230, height: 110 };
const plain = stackLimits("plain", false);
const numbered = stackLimits("numbered", false);
const right = (rect: Rect): number => rect.x + rect.width;

describe("closedStack", () => {
  it("shows a part of every card, side by side and inside its place, whichever is in front", () => {
    for (const limits of [plain, numbered])
      for (const count of [2, 3, 4])
        for (let front = 0; front < count; front++) {
          const cards = closedStack(area, count, front, limits)!;
          expect(cards.map((card) => card.front).indexOf(true)).toBe(front);
          expect(cards[0]!.rect.x).toBe(area.x);
          cards.slice(1).forEach((card, at) => expect(card.rect.x).toBeGreaterThanOrEqual(right(cards[at]!.rect)));
          expect(right(cards.at(-1)!.rect)).toBeLessThanOrEqual(right(area));
          for (const card of cards) expect(card.rect.width).toBeGreaterThanOrEqual(limits.strip.least - 2);
        }
  });

  it("keeps its width when another card comes forward, so its neighbours stay put", () => {
    const widths = [0, 1, 2, 3].map((front) => right(closedStack(area, 4, front, plain)!.at(-1)!.rect));
    expect(new Set(widths).size).toBe(1);
  });

  it("gives up where a strip could no longer say its number", () => {
    expect(closedStack({ ...area, width: 78 + 42 * 5 }, 6, 0, numbered)).not.toBeNull();
    expect(closedStack({ ...area, width: 78 + 42 * 5 - 1 }, 6, 0, numbered)).toBeNull();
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
      for (const count of [2, 4, 6]) {
        const { cards, over } = openFan(row, count, 0, aspect);
        expect(over).toBe(0);
        for (const { rect, shown, angle } of cards) {
          const turn = (Math.abs(angle) * Math.PI) / 180;
          const wide = rect.width * Math.cos(turn) + rect.height * Math.sin(turn);
          const high = rect.height * Math.cos(turn) + rect.width * Math.sin(turn);
          const cx = rect.x + rect.width / 2;
          const cy = rect.y + rect.height / 2;
          expect(cx - wide / 2).toBeGreaterThanOrEqual(row.x - 1);
          expect(cx + wide / 2).toBeLessThanOrEqual(right(row) + 1);
          expect(cy - high / 2).toBeGreaterThanOrEqual(row.y - 1);
          expect(cy + high / 2).toBeLessThanOrEqual(row.y + row.height + 1);
          expect(shown.width).toBeGreaterThanOrEqual(40);
        }
      }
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
