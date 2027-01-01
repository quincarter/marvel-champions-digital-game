import { describe, expect, test } from "vitest";
import { HELD_CAPTION, heldButtons, heldHand, LEAST_WIDTH } from "./held-hand.js";
import { rectsOverlap, type Rect } from "./layout.js";

const PHONES = [
  [375, 667],
  [412, 924],
  [667, 375],
  [860, 360],
] as const;
const SIZES = [...PHONES, [768, 1024], [1024, 768], [1440, 900], [2560, 957]] as const;

const inside = (rect: Rect, box: Rect): boolean =>
  rect.x >= box.x &&
  rect.y >= box.y &&
  rect.x + rect.width <= box.x + box.width + 0.5 &&
  rect.y + rect.height <= box.y + box.height + 0.5;

describe.each(SIZES)("the hand held large at %ix%i", (width, height) => {
  const viewport = { x: 0, y: 0, width, height };
  const base = { viewport, hero: null, piles: null };

  test("every hand of 1 to 15 is one row, readable, clear of the panel and of itself", () => {
    for (let count = 1; count <= 15; count++) {
      const held = heldHand({ ...base, count });
      expect(held.cards).toHaveLength(count);
      expect(inside(held.panel, viewport)).toBe(true);
      expect(new Set(held.cards.map((card) => card.y)).size, `${count} cards in one row`).toBe(1);
      for (const [i, card] of held.cards.entries()) {
        expect(card.width, `${count} cards`).toBeGreaterThanOrEqual(LEAST_WIDTH.wider);
        expect(card.y, `${count} cards: under the top of the screen`).toBeGreaterThanOrEqual(0);
        expect(rectsOverlap(card, held.panel), `${count} cards: off the panel`).toBe(false);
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
    // A phone held sideways gives the panel less height over a full table.
    const inSight = [{ x: 0, y: 0, width: width / 2, height: height * 0.76 }];
    for (const { panel } of [heldHand({ ...base, count: 5 }), heldHand({ ...base, count: 5, inSight })]) {
      const at = heldButtons(panel, viewport, { decline: true, back: true });
      const parts = [at.confirm, at.decline!, at.back!, at.title, at.words];
      for (const [i, part] of parts.entries()) {
        expect(inside(part, panel)).toBe(true);
        for (const other of parts.slice(i + 1)) expect(rectsOverlap(part, other)).toBe(false);
      }
      for (const button of parts.slice(0, 3)) expect(button.height).toBeGreaterThanOrEqual(32);
      const required = heldButtons(panel, viewport, { decline: false, back: false });
      expect(required.decline).toBeNull();
      expect(required.back).toBeNull();
      expect(required.confirm.width).toBeGreaterThan(at.confirm.width);
    }
  });
});

test.each(SIZES)("a card's own question keeps its picture, words and answers apart at %ix%i", (width, height) => {
  const viewport = { x: 0, y: 0, width, height };
  // A full table gives a phone held sideways less height than the taller panel asks for.
  for (const inSight of [[], [{ x: 0, y: 0, width: width / 2, height: height * 0.76 }]]) {
    const { panel, cards } = heldHand({ viewport, hero: null, piles: null, count: 6, inSight, roomy: true });
    for (const card of cards) expect(rectsOverlap(card, panel)).toBe(false);
    const at = heldButtons(panel, viewport, { decline: true, back: true, source: true });
    const parts = [at.source!, at.title, at.words, at.confirm, at.decline!, at.back!];
    for (const [i, part] of parts.entries()) {
      expect(inside(part, panel)).toBe(true);
      for (const other of parts.slice(i + 1)) expect(rectsOverlap(part, other)).toBe(false);
    }
  }
});

test.each([
  [667, 375],
  [860, 360],
])("the asking card's picture stays large enough to see on every panel height at %ix%i", (width, height) => {
  const viewport = { x: 0, y: 0, width, height };
  const heights = new Set<number>();
  // What stands over the panel sets its height, from the least a phone gives it to the most.
  for (let foot = 0; foot <= height; foot++) {
    const inSight = [{ x: 0, y: 0, width: width / 2, height: foot }];
    const { panel } = heldHand({ viewport, hero: null, piles: null, count: 6, inSight, roomy: true });
    heights.add(panel.height);
    const at = heldButtons(panel, viewport, { decline: true, back: true, source: true });
    expect(at.source!.width, `panel ${panel.height}`).toBeGreaterThanOrEqual(25);
    expect(at.source!.height, `panel ${panel.height}`).toBeGreaterThanOrEqual(panel.height >= 111 ? 53 : 35);
    for (const part of [at.title, at.words]) expect(rectsOverlap(part, at.source!)).toBe(false);
    for (const part of [at.title, at.words, at.source!]) expect(rectsOverlap(part, at.back!)).toBe(false);
    for (const part of [at.words, at.source!]) expect(rectsOverlap(part, at.confirm)).toBe(false);
  }
  expect(Math.max(...heights) - Math.min(...heights), "the sweep reaches both ends").toBeGreaterThan(60);
});

test("a card's question keeps two lines of title on the shortest panel of a phone held sideways", () => {
  const viewport = { x: 0, y: 0, width: 667, height: 375 };
  const inSight = [{ x: 0, y: 0, width: 333, height: 288 }];
  const { panel } = heldHand({ viewport, hero: null, piles: null, count: 6, inSight, roomy: true });
  expect(panel.height, "no taller than a full press area for the way back and for the answers").toBe(88);
  for (const back of [false, true]) {
    const at = heldButtons(panel, viewport, { decline: true, back, source: true });
    expect([at.titleLines, at.title.height]).toEqual([2, 30]);
    expect(rectsOverlap(at.title, at.words)).toBe(false);
    expect(rectsOverlap(at.words, at.confirm)).toBe(false);
    expect(at.confirm.height).toBeGreaterThanOrEqual(32);
    expect(at.press.confirm.height).toBe(44);
  }
  // A discard's panel, with no asking card, is as it was.
  expect(heldButtons(panel, viewport, { decline: true, back: true }).titleLines).toBe(1);
});

test.each(SIZES)("every button has a full press area of its own at %ix%i", (width, height) => {
  const viewport = { x: 0, y: 0, width, height };
  // A full table, and an end-of-turn discard: no asking card and no way back.
  for (const roomy of [true, false]) {
    for (const inSight of [[], [{ x: 0, y: 0, width: width / 2, height: height * 0.76 }]]) {
      // The way back and the asking card's picture each come with and without the other.
      for (const [back, peek] of [false, true].flatMap((b) => [false, true].map((p) => [b, p] as const))) {
        const { panel } = heldHand({ viewport, hero: null, piles: null, count: 6, inSight, roomy, back });
        const at = heldButtons(panel, viewport, { decline: true, back, source: roomy, peek });
        const areas = [at.press.confirm, at.press.decline, at.press.back, at.press.peek].filter((a) => a !== null);
        const drawn = [at.confirm, at.decline, at.back, at.peek].filter((a) => a !== null);
        expect(areas).toHaveLength(drawn.length);
        for (const [i, area] of areas.entries()) {
          expect(Math.min(area.width, area.height), `panel ${panel.height}`).toBeGreaterThanOrEqual(44);
          expect(inside(area, panel)).toBe(true);
          expect(inside(drawn[i]!, area)).toBe(true);
          for (const other of areas.slice(i + 1)) expect(rectsOverlap(area, other)).toBe(false);
          if (at.source) expect(rectsOverlap(area, at.source)).toBe(false);
        }
        for (const [i, button] of drawn.entries())
          for (const other of drawn.slice(i + 1)) expect(rectsOverlap(button, other)).toBe(false);
      }
    }
  }
});

test("the hero's and the villain's sides stay clear while every card fits between them", () => {
  const viewport = { x: 0, y: 0, width: 1440, height: 900 };
  const sides = {
    hero: { x: 0, y: 44, width: 300, height: 700 },
    villain: { x: 1140, y: 44, width: 300, height: 700 },
  };
  for (let count = 1; count <= 10; count++) {
    const held = heldHand({ viewport, hero: null, piles: null, sides, count });
    expect(held.row, `${count} cards`).toBeNull();
    expect(held.cards[0]!.x).toBeGreaterThanOrEqual(300);
    expect(held.cards.at(-1)!.x + held.cards.at(-1)!.width).toBeLessThanOrEqual(1140);
  }
});

/** Where the last row of minions ends on a full table (`fixture=play-area-full&enemies=1`), by phone. */
test.each([
  ["upright, down the right, small", 375, 667, { x: 194, y: 353, width: 172, height: 106 }],
  ["upright, down the right", 412, 924, { x: 212, y: 470, width: 192, height: 134 }],
  ["sideways, down the left, small", 667, 375, { x: 12, y: 178, width: 240, height: 110 }],
  ["sideways, down the left", 860, 360, { x: 12, y: 170, width: 360, height: 104 }],
  ["sideways, across the middle", 667, 375, { x: 188, y: 100, width: 342, height: 92 }],
])("no engaged minion is covered: %s", (_name, width, height, minions) => {
  const viewport = { x: 0, y: 0, width, height };
  for (const count of [1, 3, 6, 12]) {
    const held = heldHand({ viewport, hero: null, piles: null, count, inSight: [minions] });
    for (const rect of [...held.cards, held.panel]) expect(rectsOverlap(rect, minions), `${count} cards`).toBe(false);
  }
});

test.each([
  [1024, 768],
  [768, 1024],
  [1440, 900],
])("a card's question on the large panel leaves two lines for the card's text at %ix%i", (width, height) => {
  const viewport = { x: 0, y: 0, width, height };
  const { panel } = heldHand({ viewport, hero: null, piles: null, count: 6, inSight: [], roomy: true });
  const at = heldButtons(panel, viewport, { decline: true, back: true, source: true, peek: true });
  const bare = heldButtons(panel, viewport, { decline: true, back: true, peek: true });
  // Under one line of the count (17px of 12px type), two more of 16px, over the drawn buttons.
  expect(at.confirm.y - 2 - (at.words.y + 17 + 1)).toBeGreaterThanOrEqual(31);
  // The buttons and the card's picture are where and as large as they were.
  expect(at.confirm.y).toBe(bare.confirm.y);
  expect(at.confirm.height).toBe(bare.confirm.height);
  expect(at.source!.y).toBe(bare.title.y);
});

describe("the yellow box in its corner, over a hand that keeps its place", () => {
  const corner = { x: 1040, width: 400, bottom: 900, floor: 730 };
  const table = { viewport: { x: 0, y: 0, width: 1440, height: 900 }, hero: null, piles: null, corner };

  test("a few cards stand on the hand, beside the box", () => {
    const { cards, panel } = heldHand({ ...table, count: 3 });
    expect(panel.x + panel.width).toBe(1440);
    expect(panel.y + panel.height).toBe(900);
    for (const card of cards) {
      expect(card.y + card.height).toBe(730);
      expect(rectsOverlap(card, panel)).toBe(false);
    }
  });

  test("words under the cards have their room over the hand and the box", () => {
    for (const input of [
      { ...table, count: 3 },
      { viewport: { x: 0, y: 0, width: 375, height: 667 }, hero: null, piles: null, count: 3 },
    ]) {
      const { cards, panel } = heldHand({ ...input, captions: true });
      const bare = heldHand(input);
      const foot = Math.max(...bare.cards.map((card) => card.y + card.height));
      for (const card of cards) {
        const whole = { ...card, height: card.height + HELD_CAPTION };
        expect(whole.y + whole.height).toBeLessThanOrEqual(foot);
        expect(rectsOverlap(whole, panel)).toBe(false);
      }
    }
  });

  test("cards that would be too small beside the box stand over it", () => {
    const viewport = { x: 0, y: 0, width: 1024, height: 768 };
    const at = { x: 624, width: 400, bottom: 768, floor: 620 };
    const { cards, panel } = heldHand({ ...table, viewport, corner: at, count: 7 });
    expect(cards.every((card) => card.y + card.height <= panel.y)).toBe(true);
    expect(cards[0]!.width).toBeGreaterThanOrEqual(96);
  });

  test.each([
    [656, 768, 256],
    [756, 820, 356],
  ])("keeps its own size where a docked log leaves a table %i wide", (width, height, x) => {
    const viewport = { x: 0, y: 0, width, height };
    const at = { x, width: 400, bottom: height, floor: height - 150 };
    const { cards, panel } = heldHand({ ...table, viewport, corner: at, count: 3 });
    const { confirm, peek } = heldButtons(panel, viewport, { decline: false, back: true, peek: true, corner: true });
    for (const part of [confirm, peek!]) expect(inside(part, panel)).toBe(true);
    for (const card of cards) expect(rectsOverlap(card, panel)).toBe(false);
  });

  test("a row too long for the table scrolls in a strip of its own, never under the box", () => {
    for (const width of [820, 1024, 1440]) {
      const viewport = { x: 0, y: 0, width, height: 900 };
      const at = { ...corner, x: width - 400 };
      const { row, panel } = heldHand({ ...table, viewport, corner: at, count: 30 });
      expect(row).not.toBeNull();
      expect(rectsOverlap(row!, panel)).toBe(false);
    }
  });

  test("never leaves a strip of the row beside it too narrow for two cards", () => {
    const viewport = { x: 0, y: 0, width: 912, height: 720 };
    const sides = {
      hero: { x: 0, y: 500, width: 149, height: 100 },
      villain: { x: 712, y: 500, width: 200, height: 100 },
    };
    const inSight = [{ x: 300, y: 200, width: 120, height: 170 }];
    const at = { x: 208, width: 400, bottom: 720, floor: 580 };
    const { cards, row } = heldHand({ ...table, viewport, sides, inSight, corner: at, count: 3 });
    expect(row?.width ?? Infinity).toBeGreaterThanOrEqual(cards[0]!.width * 2);
  });

  test.each([
    [false, false],
    [true, true],
  ])("its picture, words and buttons keep apart (decline %s, back %s)", (decline, back) => {
    const { panel } = heldHand({ ...table, count: 3 });
    const at = heldButtons(panel, table.viewport, { decline, back, source: true, peek: true, corner: true });
    const parts = [at.title, at.source, at.words, at.confirm, at.decline, at.back, at.peek].filter(
      (part): part is Rect => part !== null,
    );
    for (const [i, part] of parts.entries()) {
      expect(inside(part, panel)).toBe(true);
      for (const other of parts.slice(i + 1)) expect(rectsOverlap(part, other)).toBe(false);
    }
  });
});
