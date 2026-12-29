import { describe, expect, test } from "vitest";
import type { BoardLayout, Rect } from "./layout.js";
import { mulliganBoxParts, mulliganBoxStep, openingHandPlaces } from "./opening-hand-places.js";

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const inside = (a: Rect, b: Rect): boolean =>
  a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;

type Table = Pick<BoardLayout, "zones" | "sides">;

const zonesOf = (zones: Partial<BoardLayout["zones"]>): BoardLayout["zones"] => zones as BoardLayout["zones"];

/** Two sides that run down the screen, the schemes between them at the head. */
const columns = (width: number, height: number): Table => {
  const side = Math.round(width * 0.22);
  const rect = (x: number): Rect => ({ x, y: 44, width: side, height: height - 44 });
  return {
    zones: zonesOf({
      chrome: { x: 0, y: 0, width, height: 44 },
      threat: { x: side + 4, y: 50, width: width - side * 2 - 8, height: Math.round(height * 0.14) },
    }),
    sides: {
      hero: { rect: rect(0), info: rect(0), lean: { edge: "right", by: 20 } },
      villain: { rect: rect(width - side), info: rect(width - side), lean: { edge: "left", by: 20 } },
    } as unknown as NonNullable<BoardLayout["sides"]>,
  };
};

/** A row of the player's own along the foot: the hero's card, the play area, the piles. */
const row = (width: number, height: number): Table => {
  const top = Math.round(height * 0.46);
  const tall = Math.round(height * 0.34);
  return {
    zones: zonesOf({
      chrome: { x: 0, y: 0, width, height: 44 },
      threat: { x: 16, y: 56, width: 400, height: Math.round(height * 0.3) },
      me: { x: 40, y: top, width: Math.round(tall * 0.7), height: tall },
      myPiles: { x: width - 120, y: top, width: 80, height: tall },
    }),
  };
};

const at = (width: number, height: number) => ({ x: 0, y: 0, width, height });

describe("the opening hand", () => {
  const sizes = [
    [1440, 900],
    [1024, 768],
    [960, 540],
  ] as const;

  for (const [name, table] of [
    ["between two sides", columns],
    ["along the player's row", row],
  ] as const)
    test.each(sizes)(`${name} at %ix%i is on screen, clear of itself and the box`, (width, height) => {
      for (const count of [1, 3, 5, 6, 8, 11])
        for (const others of [0, 3]) {
          const { cards, box } = openingHandPlaces({
            viewport: at(width, height),
            layout: table(width, height),
            count,
            others,
          });
          expect(cards).toHaveLength(count);
          const all = [...cards, box];
          for (const rect of all) expect(inside(rect, at(width, height))).toBe(true);
          all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
        }
    });

  test.each(sizes)("never lies over a side that runs down the screen at %ix%i, nor does the box", (width, height) => {
    const layout = columns(width, height);
    for (const count of [1, 6, 11]) {
      const { cards, box } = openingHandPlaces({ viewport: at(width, height), layout, count, others: 1 });
      for (const rect of [...cards, box])
        for (const side of [layout.sides!.hero.rect, layout.sides!.villain.rect])
          expect(overlaps(rect, side)).toBe(false);
    }
  });

  test("lies three by two between the sides, and in one row along the player's row", () => {
    const rows = (table: Table) =>
      new Set(openingHandPlaces({ viewport: at(1440, 900), layout: table, count: 6, others: 0 }).cards.map((c) => c.y))
        .size;
    expect(rows(columns(1440, 900))).toBe(2);
    expect(rows(row(1440, 900))).toBe(1);
  });

  test.each([
    [375, 667, 105],
    [412, 924, 120],
    [667, 375, 95],
  ])("on a phone at %ix%i is large enough to read, under its heading and over the box", (width, height, least) => {
    for (const others of [0, 3]) {
      const layout = { zones: zonesOf({ threat: { x: 0, y: 180, width, height: 70 } }) };
      const { cards, box, heading } = openingHandPlaces({ viewport: at(width, height), layout, count: 6, others });
      expect(heading).not.toBeNull();
      for (const card of cards) {
        expect(card.width).toBeGreaterThanOrEqual(others ? least - 12 : least);
        expect(inside(card, at(width, height))).toBe(true);
        expect(overlaps(card, box)).toBe(false);
        expect(overlaps(card, heading!)).toBe(false);
      }
    }
  });
});

describe("the yellow box", () => {
  test.each([
    [375, 667],
    [667, 375],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ])("at %ix%i holds everything, nothing over anything else", (width, height) => {
    for (const others of [0, 3]) {
      const viewport = at(width, height);
      const { box } = openingHandPlaces({ viewport, layout: columns(width, height), count: 6, others });
      const parts = mulliganBoxParts(box, viewport, others, true);
      const drawn = [parts.seats, parts.head, parts.note, parts.keep, parts.swap].filter((r): r is Rect => r !== null);
      for (const rect of [...drawn, parts.guide!, parts.log]) expect(inside(rect, box)).toBe(true);
      drawn.forEach((a, i) => drawn.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
      for (const answer of [parts.keep, parts.swap, parts.seats, parts.note])
        for (const link of [parts.guide!, parts.log]) if (answer) expect(overlaps(answer, link)).toBe(false);
      expect(overlaps(parts.guide!, parts.log)).toBe(false);
      // Guide and Setup log are the smaller buttons.
      expect(parts.log.width * parts.log.height).toBeLessThan(parts.keep.width * parts.keep.height);
    }
  });

  test("gives longer words a line under the heading", () => {
    const viewport = at(1440, 900);
    const boxFor = (words: string) =>
      openingHandPlaces({ viewport, layout: row(1440, 900), count: 6, others: 0, words }).box;
    const [short, long] = [boxFor("a".repeat(80)), boxFor("a".repeat(120))];
    expect(long.height).toBeGreaterThan(short.height);
    expect(mulliganBoxParts(short, viewport, 0, true).stacked).toBe(false);
    expect(mulliganBoxParts(long, viewport, 0, true).stacked).toBe(true);
  });

  test("the arrows reach the small buttons from Mulligan and come back to the card that was left", () => {
    const viewport = at(1440, 900);
    const { box } = openingHandPlaces({ viewport, layout: row(1440, 900), count: 6, others: 0 });
    const parts = mulliganBoxParts(box, viewport, 0, true);
    const rects = new Map<string, Rect>([
      ["confirm", parts.swap],
      ["log", parts.log],
      ["guide", parts.guide!],
      ["option:a", { x: 0, y: 0, width: 10, height: 10 }],
    ]);
    const step = (focus: string, direction: "up" | "down" | "left" | "right") =>
      mulliganBoxStep(focus, direction, "option:a", (key) => rects.get(key));
    expect(step("confirm", "up")).toBe("log");
    expect(step("log", "up")).toBe("option:a");
    expect(step("guide", "down")).toBe("confirm");
    expect(step("log", "left")).toBeNull();
    expect(step("option:a", "down")).toBeNull();
  });
});
