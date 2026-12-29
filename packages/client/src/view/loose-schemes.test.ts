import { describe, expect, it } from "vitest";
import { FOOT_STRIP_HEIGHT, footStripLayout } from "./foot-strip-layout.js";
import type { Rect } from "./layout.js";
import {
  looseIconLines,
  looseMeterRect,
  looseSchemeLayout,
  looseSchemesExtent,
  looseStackLayout,
  schemesTurned,
  type LooseSchemeLayout,
} from "./loose-schemes.js";
import { schemesPlaces } from "./card-group.js";
import { placeStrip, type StripEntry } from "./scenario-strip.js";

/** The zone on a desktop, a tablet held sideways, one held upright (wide and low), and narrow and tall ones. */
const RECTS: readonly Rect[] = [
  { x: 42, y: 68, width: 576, height: 300 },
  { x: 28, y: 64, width: 440, height: 260 },
  { x: 28, y: 64, width: 580, height: 210 },
  { x: 20, y: 60, width: 300, height: 220 },
  { x: 20, y: 60, width: 260, height: 520 },
];
const COUNTS = [
  { mains: 1, sides: 0 },
  { mains: 1, sides: 1 },
  { mains: 1, sides: 3 },
  { mains: 1, sides: 8 },
  { mains: 2, sides: 2 },
];

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

/** Every scheme is placed once; none overlaps; what does not scroll is inside the zone. */
function check(rect: Rect, layout: LooseSchemeLayout, total: number): void {
  expect(layout.rows.map((row) => row.index).sort((a, b) => a - b)).toEqual(
    Array.from({ length: total }, (_unused, index) => index),
  );
  layout.rows.forEach((row, at) => {
    for (const other of layout.rows.slice(at + 1)) expect(overlaps(row.rect, other.rect)).toBe(false);
    expect(row.rect.x).toBeGreaterThanOrEqual(rect.x);
    expect(row.rect.x + row.rect.width).toBeLessThanOrEqual(rect.x + rect.width);
    if (row.pinned) expect(inside(row.rect, rect)).toBe(true);
    else expect(layout.viewport).not.toBeNull();
    expect(inside(looseMeterRect(row.rect), row.rect)).toBe(true);
  });
}

describe("looseSchemeLayout", () => {
  for (const linesPerScheme of [0, 21, 63]) {
    it(`keeps every scheme on its zone, none over another (${linesPerScheme}px of lines each)`, () => {
      for (const rect of RECTS) {
        for (const counts of COUNTS) {
          for (const large of [false, true]) {
            const layout = looseSchemeLayout(rect, { ...counts, large, linesHeight: () => linesPerScheme });
            check(rect, layout, counts.mains + counts.sides);
            // Lines under one card never run onto the next one.
            for (const row of layout.rows.filter((r) => r.look === "card" && linesPerScheme > 0)) {
              for (const other of layout.rows.filter((r) => r !== row))
                expect(overlaps(row.lines, other.rect)).toBe(false);
              if (row.pinned) expect(inside(row.lines, rect)).toBe(true);
            }
          }
        }
      }
    });
  }

  it("keeps a large scheme to the outer edge beside the scenario strip, its room in one piece", () => {
    const rect = RECTS[0]!;
    const input = { mains: 1, sides: 0, large: true, linesHeight: () => 21 };
    const card = (extra: object) => looseSchemeLayout(rect, { ...input, ...extra }).rows[0]!.rect;
    const centred = card({});
    expect(centred.x).toBeGreaterThan(rect.x);
    const beside = card({ besideStrip: true });
    expect(beside).toEqual({ ...centred, x: rect.x });
    const mirrored = card({ besideStrip: true, mirrored: true });
    expect(mirrored.x + mirrored.width).toBe(rect.x + rect.width);
  });

  it("leaves the scenario strip clear of the schemes as they are drawn, wherever it finds room", () => {
    const pile: StripEntry = { kind: "pile", group: 0 };
    const setAside: StripEntry = { kind: "setAside", group: 0 };
    let beside = 0;
    for (const zone of [...RECTS, { x: 42, y: 68, width: 610, height: 340 }]) {
      for (const { mains, sides } of COUNTS) {
        for (const large of [false, true]) {
          for (const mirrored of [false, true]) {
            for (const strip of [[pile], [pile, setAside]]) {
              const input = { mains, sides, large, mirrored, linesHeight: () => 21 };
              const used = looseSchemesExtent(zone, input);
              const place = placeStrip(zone, used, strip, new Set(), strip.length, mirrored ? "left" : "right");
              if (place.beside && large && mains + sides === 1) beside++;
              const drawn = looseSchemeLayout(place.schemes, { ...input, besideStrip: place.beside });
              const says = JSON.stringify({ zone, mains, sides, large, mirrored, place });
              const reach = drawn.viewport
                ? [drawn.viewport]
                : drawn.rows.flatMap((row) => (row.lines.height > 0 ? [row.rect, row.lines] : [row.rect]));
              for (const rect of reach) expect(overlaps(rect, place.strip), says).toBe(false);
            }
          }
        }
      }
    }
    // The case that put a pile on the card: a lone large scheme with the strip beside it.
    expect(beside).toBeGreaterThan(0);
  });

  it("measures the smaller of two main schemes, one a tile beside the other", () => {
    const zone = { x: 0, y: 0, width: 500, height: 300 };
    const input = { mains: 2, sides: 1, linesHeight: () => 0 };
    const [large, tile] = looseSchemeLayout(zone, input).rows;
    expect(tile!.card.width).toBeLessThan(large!.card.width);
    expect(looseSchemesExtent(zone, input).main).toEqual(tile!.card);
  });

  it("lays full cards in a row while they stay readable, then small tiles beside a larger main scheme", () => {
    const rect = RECTS[0]!;
    const two = looseSchemeLayout(rect, { mains: 1, sides: 1, linesHeight: () => 21 });
    expect(two.rows.map((row) => row.look)).toEqual(["card", "card"]);
    expect(two.rows[0]!.card.width).toBeGreaterThan(two.rows[1]!.card.width);
    const four = looseSchemeLayout(rect, { mains: 1, sides: 3, linesHeight: () => 21 });
    expect(four.rows.map((row) => row.look)).toEqual(["card", "tile", "tile", "tile"]);
    expect(four.rows[1]!.rect.x).toBeGreaterThan(four.rows[0]!.rect.x + four.rows[0]!.rect.width);
    expect(four.scrolls).toBe(false);
  });

  it("puts the main scheme as a strip over the tiles in a wide low zone", () => {
    const layout = looseSchemeLayout(RECTS[2]!, { mains: 1, sides: 3, linesHeight: () => 0 });
    const [main, ...sides] = layout.rows;
    expect(main!.rect.width).toBe(RECTS[2]!.width);
    for (const side of sides) expect(side.rect.y).toBeGreaterThan(main!.rect.y + main!.rect.height);
  });

  it("makes picture tiles of the side schemes before one goes out of view", () => {
    // Project Wideawake's opening has three on a tablet held sideways; the owner's Zola game had five.
    const tablet: Rect = { x: 28, y: 62, width: 480, height: 252 };
    for (const [rect, sides] of [
      [tablet, 3],
      [tablet, 5],
      [RECTS[0]!, 8],
      [RECTS[2]!, 5],
    ] as const) {
      const layout = looseSchemeLayout(rect, { mains: 1, sides, linesHeight: (index) => (index ? 63 : 21) });
      check(rect, layout, 1 + sides);
      expect(layout.scrolls).toBe(false);
      expect(layout.rows.at(-1)!.look).toBe("picture");
      for (const { rect: tile } of layout.rows) {
        expect(tile.width).toBeGreaterThanOrEqual(56);
        expect(tile.height).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it("scrolls the tiles past what fits, the main scheme pinned", () => {
    const layout = looseSchemeLayout(RECTS[0]!, { mains: 1, sides: 40, linesHeight: () => 21 });
    expect(layout.scrolls).toBe(true);
    expect(layout.rows[0]!.pinned).toBe(true);
    const scrolling = layout.rows.filter((row) => !row.pinned);
    expect(scrolling).toHaveLength(40);
    expect(Math.max(...scrolling.map((row) => row.scrollIndex))).toBe(layout.heights.length - 1);
  });

  it("makes a tile tall enough for its lines", () => {
    const layout = looseSchemeLayout(RECTS[0]!, { mains: 1, sides: 3, linesHeight: (index) => (index ? 90 : 0) });
    for (const row of layout.rows.slice(1))
      expect(row.lines.y + row.lines.height).toBeLessThan(looseMeterRect(row.rect).y);
  });
});

/** Lines as the table draws them: real strips, which wrap taller the narrower the card is. */
const strips =
  (...texts: readonly string[]) =>
  (width: number): number =>
    texts.reduce((total, text) => total + footStripLayout(text, width).height + 3, texts.length > 0 ? -3 : 0);
const MAIN = strips("Main scheme 1B · +2 per round · 2 tucked");
const FOUR = strips(
  "Main scheme 1B · +2 per round",
  "Hazard +1 card",
  "Test counters ×3",
  "▶ Exhaust, remove 1 counter",
);
/** The zones reported to overflow, beside the usual ones. */
const TIGHT: readonly Rect[] = [
  ...RECTS,
  { x: 0, y: 0, width: 592, height: 245 },
  { x: 0, y: 0, width: 384, height: 190 },
  { x: 0, y: 0, width: 316, height: 255 },
  { x: 0, y: 0, width: 544, height: 182 },
  { x: 0, y: 0, width: 570, height: 218 },
];

describe("lines that wrap", () => {
  it("never run past the zone under a card that does not scroll", () => {
    for (const rect of TIGHT) {
      for (const lines of [MAIN, FOUR]) {
        for (const sides of [0, 1, 2, 3]) {
          const layout = looseSchemeLayout(rect, {
            mains: 1,
            sides,
            linesHeight: (index, width) => (index === 0 ? lines(width) : 0),
          });
          check(rect, layout, sides + 1);
          for (const row of layout.rows.filter((r) => r.pinned)) {
            const bottom = row.lines.y + row.lines.height;
            expect(bottom).toBeLessThanOrEqual(rect.y + rect.height);
          }
        }
      }
    }
  });
});

/** The schemes' zone on real tables at Card size 1, 1.25 and 1.5: its width stays, its height grows. */
const GROWN: readonly (readonly [width: number, heights: readonly [number, number, number]])[] = [
  [571, [301, 386, 471]],
  [504, [224, 290, 356]],
  [504, [238, 290, 356]],
  [472, [278, 355, 432]],
  [570, [218, 277, 335]],
];

describe("a larger Card size", () => {
  it("never draws a smaller card than Standard does", () => {
    for (const [width, [standardHeight, ...grown]] of GROWN) {
      const zone = { x: 0, y: 0, width, height: standardHeight };
      for (const counts of COUNTS) {
        for (const large of [false, true]) {
          const input = { ...counts, large, linesHeight: (_index: number, at: number) => MAIN(at), standardHeight };
          const standard = looseSchemeLayout(zone, input);
          for (const height of grown) {
            const bigger = looseSchemeLayout({ ...zone, height }, input);
            for (const row of standard.rows) {
              const same = bigger.rows.find((r) => r.index === row.index)!;
              expect(same.card.width).toBeGreaterThanOrEqual(row.card.width);
              expect(same.card.height).toBeGreaterThanOrEqual(row.card.height);
            }
          }
        }
      }
      const stack = looseStackLayout(zone, 4, FOUR);
      for (const height of grown) {
        const bigger = looseStackLayout({ ...zone, height }, 4, FOUR, standardHeight);
        if (stack) expect(bigger!.front.rect.width).toBeGreaterThanOrEqual(stack.front.rect.width);
      }
    }
  });
});

describe("looseStackLayout", () => {
  it("keeps the header, the name bands, the front card and its lines in the zone", () => {
    for (const rect of TIGHT) {
      for (const lines of [MAIN, FOUR]) {
        const stack = looseStackLayout(rect, 6, lines);
        if (!stack) continue;
        for (const slot of stack.behind) {
          expect(slot.peek.y).toBeGreaterThanOrEqual(stack.header.y + stack.header.height);
          expect(slot.peek.y + slot.peek.height).toBeLessThanOrEqual(stack.front.rect.y);
        }
        const front = stack.front.rect;
        expect(front.y + front.height + 4 + lines(front.width)).toBeLessThanOrEqual(rect.y + rect.height);
      }
    }
  });

  it("shows fewer bands in a low zone, and gives way where not even a lone card fits", () => {
    const line = (): number => FOOT_STRIP_HEIGHT;
    expect(looseStackLayout(RECTS[0]!, 6, line)!.behind).toHaveLength(3);
    expect(looseStackLayout({ x: 0, y: 0, width: 544, height: 182 }, 6, line)!.behind.length).toBeLessThan(3);
    expect(looseStackLayout({ x: 0, y: 0, width: 544, height: 120 }, 6, line)).toBeNull();
  });
});

describe("schemesTurned", () => {
  it("puts the main schemes in the outer corner, in their order, and the side schemes' group on their other side", () => {
    for (const area of RECTS)
      for (const mains of [1, 2])
        for (const sides of [0, 3]) {
          const usual = schemesPlaces(area, { mains, sides, sidesOpen: false, small: false });
          const turned = schemesTurned(area, usual);
          const end = area.x + area.width;
          expect(Math.max(...turned.mains.map((main) => main.x + main.width))).toBeCloseTo(end, 5);
          expect(turned.mains.map((main) => main.width)).toEqual(usual.mains.map((main) => main.width));
          if (mains === 2) expect(turned.mains[1]!.x).toBeGreaterThanOrEqual(turned.mains[0]!.x);
          if (!turned.sides) continue;
          expect(turned.sides.x).toBeGreaterThanOrEqual(area.x - 0.5);
          expect(turned.sides.x + turned.sides.width).toBeLessThanOrEqual(end + 0.5);
          for (const main of turned.mains) expect(overlaps(main, turned.sides)).toBe(false);
        }
  });
});

describe("looseIconLines", () => {
  const icons = [
    { icon: "hazard", count: 1 },
    { icon: "acceleration", count: 2 },
    { icon: "crisis", count: 1 },
  ] as const;

  it("says each icon once, leaving out what the scheme's other lines say", () => {
    expect(looseIconLines({ icons, subtitle: "Side scheme" }, "en")).toEqual([
      "Hazard +1 card",
      "Acceleration +2 threat",
      "Crisis",
    ]);
    // A crisis side scheme says so in its subtitle, and "+N per round" already counts a main scheme's acceleration.
    const main = { icons, subtitle: "Main scheme 1 · Crisis", perRound: { total: 3, sources: [] } };
    expect(looseIconLines(main, "en")).toEqual(["Hazard +1 card"]);
  });
});
