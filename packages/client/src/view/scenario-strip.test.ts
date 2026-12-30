import { describe, expect, it } from "vitest";
import { overlaps } from "./attachment-thumbs.js";
import type { Rect } from "./layout.js";
import { looseSchemeLayout, looseSchemesExtent } from "./loose-schemes.js";
import {
  FOLD_HEIGHT,
  foldLayout,
  foldTiles,
  STRIP_ENTRY_FLOOR,
  STRIP_ENTRY_MIN_WIDTH,
  STRIP_PILE_FLOOR,
  placeStrip,
  placeWideStrip,
  stripLayout,
  type StripEntry,
  type StripKind,
  stripAtEnd,
} from "./scenario-strip.js";

const entries = (...kinds: StripKind[]): StripEntry[] =>
  kinds.map((kind) => ({ kind, group: kind === "card" || kind === "scheme" ? 1 : 0 }));

const inside = (outer: Rect, inner: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;

describe("the scenario strip", () => {
  const rects: Rect[] = [
    { x: 40, y: 200, width: 576, height: 140 },
    { x: 24, y: 200, width: 330, height: 104 },
    { x: 24, y: 200, width: 220, height: 112 },
  ];
  const crowds = [
    entries("pile"),
    entries("pile", "pile", "setAside", "evidence"),
    entries("pile", "scheme", "card", "card", "reference", "reference"),
    entries("scheme", "card", "card", "card", "card", "card", "card"),
  ];

  it("keeps every entry inside its rect, apart, at rects from wide to narrow", () => {
    for (const rect of rects) {
      for (const crowd of crowds) {
        const { slots, headings } = stripLayout(rect, crowd, new Set(crowd.some((e) => e.group === 1) ? [1] : []));
        expect(slots).toHaveLength(crowd.length);
        slots.forEach((slot, at) => {
          expect(inside(rect, slot)).toBe(true);
          expect(slot.height).toBeGreaterThanOrEqual(STRIP_ENTRY_FLOOR);
          for (const other of slots.slice(at + 1)) expect(overlaps(slot, other)).toBe(false);
          for (const heading of headings.values()) expect(overlaps(slot, heading)).toBe(false);
        });
      }
    }
  });

  it("leaves the schemes their whole zone when there is room under or beside them", () => {
    const zone = { x: 0, y: 0, width: 576, height: 300 };
    const piles = entries("pile", "pile");
    const under = placeStrip(zone, { left: 0, right: 576, bottom: 200 }, piles);
    expect(under.schemes).toEqual(zone);
    expect(under.strip.y).toBeGreaterThanOrEqual(200);
    const beside = placeStrip(zone, { left: 0, right: 380, bottom: 300 }, piles);
    expect(beside.schemes).toEqual(zone);
    expect(beside.strip.x).toBeGreaterThan(380);
    expect(beside.strip.x + beside.strip.width).toBeLessThanOrEqual(576);
    // No room left over: a column off the side, and only a narrow zone gives up height.
    const column = placeStrip(zone, { left: 0, right: 576, bottom: 300 }, piles);
    // Only a strip in the room beside the schemes needs a lone large card to keep to the outer edge.
    expect([under.beside, beside.beside, column.beside]).toEqual([false, true, false]);
    expect(column.schemes.height).toBe(300);
    expect(overlaps(column.schemes, column.strip)).toBe(false);
    // Schemes on the other side of the table: the room is found on their left, and a column goes there.
    const mirrored = placeStrip(zone, { left: 196, right: 576, bottom: 300 }, piles, new Set(), 2, "left");
    expect(mirrored.strip.x + mirrored.strip.width).toBeLessThanOrEqual(196);
    const leftColumn = placeStrip(zone, { left: 0, right: 576, bottom: 300 }, piles, new Set(), 2, "left");
    expect(leftColumn.strip.x).toBe(0);
    expect(overlaps(leftColumn.schemes, leftColumn.strip)).toBe(false);
    // Narrow zones fold to chips, which take no more than their own row.
    const narrow = { x: 0, y: 0, width: 300, height: 300 };
    const folded = placeStrip(narrow, { left: 0, right: 300, bottom: 300 }, piles);
    expect(folded.folded).toBe(true);
    expect(folded.beside).toBe(false);
    expect(folded.schemes.height).toBeGreaterThanOrEqual(300 - 2 * FOLD_HEIGHT);
    expect(overlaps(folded.schemes, folded.strip)).toBe(false);
    for (const chip of foldLayout(folded.strip, 5)) expect(chip.x + chip.width).toBeLessThanOrEqual(300);
  });

  it("lays each character at a mission as a wide tile beside the schemes, and as a card where one can be read", () => {
    const zone: Rect = { x: 320, y: 50, width: 640, height: 104 };
    for (const count of [1, 2]) {
      const there = entries(...Array.from({ length: count }, () => "character" as const));
      const place = placeStrip(zone, { left: 320, right: 960, bottom: 154 }, there, new Set([0]), 1);
      expect(place.folded).toBe(false);
      expect(place.schemes.width).toBeGreaterThanOrEqual(360);
      const { slots } = stripLayout(place.strip, there, new Set([0]));
      for (const slot of slots) {
        expect(slot.width).toBeGreaterThanOrEqual(100);
        expect(slot.width).toBeGreaterThan(slot.height);
        expect(inside(place.strip, slot)).toBe(true);
      }
    }
    // More than the schemes can spare the room for.
    const crowd = entries(...Array.from({ length: 6 }, () => "character" as const));
    expect(placeStrip(zone, { left: 320, right: 960, bottom: 154 }, crowd, new Set([0]), 1).folded).toBe(true);
    const [whole] = stripLayout({ ...zone, height: 160 }, entries("character"), new Set([0])).slots;
    expect(whole!.width).toBeLessThan(whole!.height);
  });

  it("lets a mission's cards grow into the room beside the schemes of an ultrawide table, but not piles alone", () => {
    const alone = entries("scheme");
    const mission = entries("scheme", "character");
    const crowd = entries("scheme", "character", "character", "character");
    const piles = entries("pile", "pile");
    // The schemes' zone of a wide mat at 1600x700, 2200x900, 2560x1080 and 3440x1440.
    const zones = [
      { x: 40, y: 67, width: 669, height: 214 },
      { x: 40, y: 67, width: 933, height: 301 },
      { x: 40, y: 67, width: 1091, height: 382 },
      { x: 40, y: 67, width: 1478, height: 523 },
    ];
    for (const zone of zones) {
      // With many lines under it, the main scheme is smaller than the room beside it.
      for (const [sides, lines] of [0, 1, 2, 4, 5, 6].flatMap((count) => [
        [count, 21] as const,
        [count, 60] as const,
      ])) {
        const input = { mains: 1, sides, linesHeight: () => lines, standardHeight: zone.height };
        const placed = (there: StripEntry[], wide: boolean) => {
          const used = (packs: boolean) => looseSchemesExtent(zone, { ...input, wide: packs });
          const place = wide
            ? placeWideStrip(zone, used, there, new Set([1]), 1, "right")
            : { ...placeStrip(zone, used(false), there, new Set([1]), 1), packs: false };
          return { place, slots: stripLayout(place.strip, there, new Set([1]), place.tallest).slots };
        };
        for (const there of [alone, mission, crowd]) {
          const [usual, wide] = [placed(there, false), placed(there, true)];
          if (!usual.place.folded) expect(wide.place.folded).toBe(false);
          if (wide.place.folded) continue;
          const { packs, beside, schemes } = wide.place;
          const { rows } = looseSchemeLayout(schemes, { ...input, wide: packs, besideStrip: beside });
          const main = rows[0]!.card;
          wide.slots.forEach((slot, at) => {
            expect(inside(wide.place.strip, slot)).toBe(true);
            for (const { rect } of rows) expect(overlaps(slot, rect)).toBe(false);
            if (usual.place.folded) return;
            const was = usual.slots[at]!;
            expect(slot.height).toBeGreaterThanOrEqual(was.height);
            expect(slot.width).toBeGreaterThanOrEqual(was.width);
            if (slot.height === was.height && slot.width === was.width) return;
            expect(slot.height).toBeLessThanOrEqual(main.height);
            expect(slot.width).toBeLessThanOrEqual(main.width);
            // A scheme lies on its side, however narrow the strip.
            if (there[at]!.kind === "scheme") expect(slot.width).toBeGreaterThan(slot.height * 1.15);
          });
        }
        for (const slot of placed(piles, true).slots) expect(slot.height).toBeLessThanOrEqual(112);
      }
    }
    const main = looseSchemesExtent(zones[3]!, { mains: 1, sides: 0, linesHeight: () => 0, wide: true });
    const [usual, wide] = [false, true].map((grows) => {
      const place = placeStrip(zones[3]!, main, mission, new Set([1]), 1, "right", grows);
      return stripLayout(place.strip, mission, new Set([1]), place.tallest).slots[0]!.width;
    });
    expect(wide!).toBeGreaterThan(usual! * 2);
  });

  it("packs the side schemes in larger cards only where that costs the strip nothing", () => {
    const ultrawide: Rect = { x: 40, y: 67, width: 1091, height: 382 };
    const crowd = entries("scheme", "character", "character", "character");
    const packs = (there: StripEntry[], zone = ultrawide, sides = 4): boolean => {
      const input = { mains: 1, sides, linesHeight: () => 21, standardHeight: zone.height };
      const used = (wide: boolean) => looseSchemesExtent(zone, { ...input, wide });
      return placeWideStrip(zone, used, there, new Set([1]), 1, "right").packs;
    };
    expect(packs(crowd)).toBe(false);
    expect(packs(entries("pile", "pile"))).toBe(true);
    // The same narrow column for the mission either way.
    expect(packs(entries("scheme"), { ...ultrawide, width: 933, height: 301 }, 5)).toBe(true);
  });

  it("draws no pile too narrow for its words", () => {
    const { slots } = stripLayout({ x: 40, y: 312, width: 576, height: 62 }, entries("pile", "pile"));
    for (const slot of slots) expect(slot.width).toBeGreaterThanOrEqual(STRIP_ENTRY_MIN_WIDTH);
  });

  it("folds piles to lines of words rather than cut them short", () => {
    const zone: Rect = { x: 0, y: 0, width: 600, height: 300 };
    const two = entries("pile", "pile");
    // 70 px under the schemes and nothing beside them: too short for a pile.
    const short = placeStrip(zone, { left: 0, right: 576, bottom: 222 }, two);
    // Lines, and the schemes keep the whole zone.
    expect(short.folded).toBe(true);
    expect(short.schemes).toEqual(zone);
    for (const bottom of [180, 222, 260]) {
      const place = placeStrip(zone, { left: 0, right: 576, bottom }, two);
      if (place.folded) continue;
      for (const slot of stripLayout(place.strip, two).slots)
        expect(slot.height).toBeGreaterThanOrEqual(STRIP_PILE_FLOOR);
    }
  });
});

it("folds the strip into the end of a low row, leaving the schemes at least half of it", () => {
  const row: Rect = { x: 6, y: 200, width: 363, height: 50 };
  for (const chips of [1, 3, 12]) {
    const { schemes, strip } = stripAtEnd(row, chips);
    expect(schemes.width).toBeGreaterThan(row.width * 0.45);
    expect(schemes.x + schemes.width).toBeLessThan(strip.x);
    expect(strip.x + strip.width).toBe(row.x + row.width);
    for (const chip of foldLayout(strip, chips)) expect(inside(row, chip)).toBe(true);
  }
});

describe("foldTiles", () => {
  it("draws the piles at the end of a low row as cards, side by side", () => {
    const tiles = foldTiles({ x: 300, y: 236, width: 92, height: 84 }, 2)!;
    expect(tiles).toHaveLength(2);
    for (const tile of tiles) {
      expect(tile.width).toBe(44);
      expect(tile.y + tile.height).toBe(320);
    }
    expect(tiles[1]!.x + tiles[1]!.width).toBe(392);
  });

  it("stacks them in a tall column, none taller than a card for its width", () => {
    const tiles = foldTiles({ x: 0, y: 0, width: 60, height: 300 }, 2)!;
    expect(new Set(tiles.map((tile) => tile.x)).size).toBe(1);
    for (const tile of tiles) expect(tile.height).toBeLessThanOrEqual(tile.width * 1.45);
    expect(tiles[1]!.y).toBeGreaterThanOrEqual(tiles[0]!.y + tiles[0]!.height);
  });

  it("leaves chips where a picture would be too low or too narrow", () => {
    expect(foldTiles({ x: 0, y: 0, width: 270, height: FOLD_HEIGHT }, 2)).toBeNull();
    expect(foldTiles({ x: 0, y: 0, width: 92, height: 84 }, 4)).toBeNull();
  });
});
