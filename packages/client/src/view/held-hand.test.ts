import { describe, expect, test } from "vitest";
import { heldButtons, heldHand, PICK_WIDTH } from "./held-hand.js";
import { rectsOverlap, type Rect } from "./layout.js";

const SIZES = [
  [375, 667],
  [412, 924],
  [667, 375],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [2560, 957],
] as const;

const inside = (rect: Rect, box: Rect): boolean =>
  rect.x >= box.x &&
  rect.y >= box.y &&
  rect.x + rect.width <= box.x + box.width + 0.5 &&
  rect.y + rect.height <= box.y + box.height + 0.5;

describe.each(SIZES)("the hand held large at %ix%i", (width, height) => {
  const viewport = { x: 0, y: 0, width, height };

  test("every hand of 1 to 15 is readable, clear of the panel and of itself", () => {
    for (let count = 1; count <= 15; count++) {
      const held = heldHand({ viewport, hero: null, piles: null, count });
      expect(held.cards).toHaveLength(count);
      expect(inside(held.panel, viewport)).toBe(true);
      for (const [i, card] of held.cards.entries()) {
        expect(card.width, `${count} cards`).toBeGreaterThanOrEqual(PICK_WIDTH);
        expect(card.y, `${count} cards: under the top of the screen`).toBeGreaterThanOrEqual(0);
        expect(card.y + card.height, `${count} cards: over the panel`).toBeLessThanOrEqual(held.panel.y);
        for (const other of held.cards.slice(i + 1)) expect(rectsOverlap(card, other)).toBe(false);
      }
      // What is off the screen is only ever in a row that scrolls to it.
      if (!held.row) for (const card of held.cards) expect(inside(card, viewport), `${count} cards`).toBe(true);
      else {
        expect(held.cards[0]!.x).toBe(held.row.x);
        expect(held.cards.at(-1)!.x + held.cards.at(-1)!.width).toBeGreaterThan(held.row.x + held.row.width);
      }
    }
  });

  test("the buttons stand on the panel, apart", () => {
    const { panel } = heldHand({ viewport, hero: null, piles: null, count: 5 });
    const at = heldButtons(panel, viewport, { decline: true, back: true });
    const buttons = [at.confirm, at.decline!, at.back!];
    for (const [i, button] of buttons.entries()) {
      expect(inside(button, panel)).toBe(true);
      expect(button.height).toBeGreaterThanOrEqual(32);
      for (const other of buttons.slice(i + 1)) expect(rectsOverlap(button, other)).toBe(false);
    }
    const required = heldButtons(panel, viewport, { decline: false, back: false });
    expect(required.decline).toBeNull();
    expect(required.back).toBeNull();
    expect(required.confirm.width).toBeGreaterThan(at.confirm.width);
  });
});

test("the hero's and the villain's sides stay clear, at any hand size", () => {
  const viewport = { x: 0, y: 0, width: 1440, height: 900 };
  const sides = {
    hero: { x: 0, y: 44, width: 300, height: 700 },
    villain: { x: 1140, y: 44, width: 300, height: 700 },
  };
  for (let count = 1; count <= 15; count++) {
    const held = heldHand({ viewport, hero: null, piles: null, sides, count });
    for (const card of held.cards) {
      expect(card.width, `${count} cards`).toBeGreaterThanOrEqual(PICK_WIDTH);
      if (held.row) continue;
      expect(card.x).toBeGreaterThanOrEqual(300);
      expect(card.x + card.width).toBeLessThanOrEqual(1140);
    }
  }
});

test("a crowded hand on a small phone scrolls, a short one does not", () => {
  const viewport = { x: 0, y: 0, width: 375, height: 667 };
  // A phone's two sides stand over the hand and narrow nothing.
  const sides = { hero: { x: 6, y: 75, width: 165, height: 91 }, villain: { x: 204, y: 75, width: 165, height: 91 } };
  expect(heldHand({ viewport, hero: null, piles: null, sides, count: 15 }).row?.width).toBe(359);
  expect(heldHand({ viewport, hero: null, piles: null, count: 5 }).row).toBeNull();
  expect(heldHand({ viewport, hero: null, piles: null, count: 15 }).row).not.toBeNull();
});
