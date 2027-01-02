import { describe, expect, test } from "vitest";
import type { BoardLayout, Rect } from "./layout.js";
import { mulliganBoxStep, openingHandPlaces, type BoxText } from "./opening-hand-places.js";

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
          const { cards, box, panel } = openingHandPlaces({
            viewport: at(width, height),
            layout: table(width, height),
            count,
            others,
          });
          expect(cards).toHaveLength(count);
          expect(inside(panel, at(width, height))).toBe(true);
          for (const card of cards) expect(overlaps(card, panel)).toBe(false);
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

describe("a phone's hand", () => {
  const phones = [
    [320, 568],
    [375, 667],
    [412, 924],
    [430, 932],
    [568, 320],
    [667, 375],
    [860, 360],
    [956, 440],
  ] as const;
  const table = (width: number) => ({ zones: zonesOf({ threat: { x: 0, y: 90, width, height: 50 } }) });

  test.each(phones)("at %ix%i has a place for a refused answer's reason, clear of the cards", (width, height) => {
    for (const others of [0, 3]) {
      const viewport = at(width, height);
      const input = { viewport, layout: table(width), count: 6, others };
      const usual = openingHandPlaces(input);
      const { cards, box, panel, heading } = openingHandPlaces({ ...input, refused: true });
      // Three lines of the smallest words, whatever the usual heading had.
      expect(heading!.height).toBeGreaterThanOrEqual(46);
      expect(heading!.height).toBeGreaterThan(usual.heading!.height);
      expect(heading!.width).toBeGreaterThanOrEqual(width - 16);
      expect(inside(heading!, viewport)).toBe(true);
      for (const card of cards) for (const rect of [heading!, box, panel]) expect(overlaps(card, rect)).toBe(false);
    }
  });

  test.each([10, 12, 15])("of %i cards held sideways takes a second row where that is larger", (count) => {
    const viewport = at(667, 375);
    const { cards } = openingHandPlaces({ viewport, layout: table(667), count, others: 0 });
    const oneRow = Math.floor((667 - 16 - (count - 1) * 6) / count);
    expect(new Set(cards.map((card) => card.y)).size).toBe(2);
    expect(cards[0]!.width).toBeGreaterThan(oneRow);
  });
});

describe("the yellow box", () => {
  /** Words that wrap as ones of `length` characters do, at about 7px each. */
  const said = (length: number): BoxText => ({
    heading: 120,
    words: (width) => Math.ceil((length * 7) / width) * 17,
  });

  test.each([
    [375, 667],
    [412, 924],
    [667, 375],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ])("at %ix%i holds everything, nothing over anything else", (width, height) => {
    for (const others of [0, 3]) {
      const viewport = at(width, height);
      const input = { viewport, layout: columns(width, height), count: 6, others, guide: true };
      const { box, parts, cards } = openingHandPlaces(input);
      const drawn = [parts.seats?.at, parts.head, parts.words, parts.note, parts.keep, parts.swap].filter(
        (r): r is Rect => !!r,
      );
      const links = [parts.guide!, parts.log];
      for (const rect of [...drawn, ...links.map((link) => link.at)]) expect(inside(rect, box)).toBe(true);
      drawn.forEach((a, i) => drawn.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
      for (const answer of [parts.keep, parts.swap, parts.seats?.at, parts.note])
        for (const link of links) if (answer) expect(overlaps(answer, link.at)).toBe(false);
      expect(overlaps(parts.guide!.at, parts.log.at)).toBe(false);
      // Guide and Setup log are the smaller buttons.
      expect(parts.log.at.width * parts.log.at.height).toBeLessThan(parts.keep.width * parts.keep.height);

      // A finger tall each, over no other press area and no card.
      const pressed = [...links, ...(parts.seats ? [parts.seats] : [])].map((press) => press.hit);
      for (const hit of pressed) {
        expect(hit.height).toBeGreaterThanOrEqual(44);
        for (const other of [...cards, parts.keep, parts.swap]) expect(overlaps(hit, other)).toBe(false);
      }
      pressed.forEach((a, i) => pressed.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
    }
  });

  test("gives words that do not fit beside the heading a line under it, as tall as they wrap", () => {
    const viewport = at(1440, 900);
    const of = (text: BoxText) => openingHandPlaces({ viewport, layout: row(1440, 900), count: 6, others: 0, text });
    const [short, long, longer] = [of(said(100)), of(said(200)), of(said(400))];
    expect([short.parts.stacked, long.parts.stacked]).toEqual([false, true]);
    expect(long.box.height).toBeGreaterThan(short.box.height);
    expect(longer.box.height).toBeGreaterThan(long.box.height);
    expect(longer.parts.words!.height).toBeGreaterThanOrEqual(said(400).words(longer.parts.words!.width));
  });

  test("the arrows reach the small buttons from Mulligan and come back to the card that was left", () => {
    const viewport = at(1440, 900);
    const { parts } = openingHandPlaces({ viewport, layout: row(1440, 900), count: 6, others: 0, guide: true });
    const rects = new Map<string, Rect>([
      ["confirm", parts.swap],
      ["log", parts.log.at],
      ["guide", parts.guide!.at],
      ["option:a", { x: 0, y: 0, width: 10, height: 10 }],
    ]);
    const step = (focus: string, direction: "up" | "down" | "left" | "right") =>
      mulliganBoxStep(focus, direction, "option:a", (key) => rects.get(key));
    expect(step("confirm", "up")).toBe("log");
    expect(step("log", "up")).toBe("option:a");
    expect(step("guide", "down")).toBe("confirm");
    expect(step("log", "left")).toBeNull();
    expect(step("option:a", "down")).toBeNull();

    // At a table of several the other seats' line lies between the two.
    const seated = (focus: string, direction: "up" | "down") =>
      mulliganBoxStep(focus, direction, "option:a", (key) => rects.get(key), "seat:p2");
    expect(seated("log", "up")).toBe("seat:p2");
    expect(seated("seat:p2", "up")).toBe("option:a");
    expect(seated("seat:p2", "down")).toBe("log");
  });

  test("Continue, over both answers' places while a new hand is read, steps as Mulligan does (#1827)", () => {
    const viewport = at(1440, 900);
    const { parts } = openingHandPlaces({ viewport, layout: row(1440, 900), count: 6, others: 0, guide: true });
    const rects = new Map<string, Rect>([
      ["continue", { ...parts.keep, width: parts.swap.x + parts.swap.width - parts.keep.x }],
      ["log", parts.log.at],
      ["guide", parts.guide!.at],
      ["option:a", { x: 0, y: 0, width: 10, height: 10 }],
    ]);
    const step = (focus: string, direction: "up" | "down") =>
      mulliganBoxStep(focus, direction, "option:a", (key) => rects.get(key));
    expect(step("continue", "up")).toBe("log");
    expect(step("log", "down")).toBe("continue");
    expect(step("log", "up")).toBe("option:a");
  });
});
