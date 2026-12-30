import { describe, expect, it } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import { closedExtras, extrasAtEnd, LEAST_EXTRA_TILE, villainExtras } from "./villain-extras.js";

// The villain's row on an iPhone SE and a Pixel held upright.
const SE: Rect = { x: 12, y: 175, width: 301, height: 90 };
const PIXEL: Rect = { x: 12, y: 190, width: 333, height: 101 };
const phone = { apart: false, phone: true, lowTable: false };
const inside = (rect: Rect, outer: Rect): boolean =>
  rect.x >= outer.x &&
  rect.y >= outer.y &&
  rect.x + rect.width <= outer.x + outer.width &&
  rect.y + rect.height <= outer.y + outer.height;

describe("the villain's cards beside the minions", () => {
  it("has his attachments on a phone as one narrow stack beside him", () => {
    for (const [row, wide] of [
      [SE, 50],
      [PIXEL, 56],
    ] as const) {
      const { places } = villainExtras(row, 4, 2, 0, phone);
      expect(places).toEqual([expect.objectContaining({ group: "attached", first: 0, count: 2 })]);
      expect(places[0]!.rect.width).toBe(wide);
    }
  });

  it("leaves tiles wide enough to read as tiles, and stacks environments that would not be", () => {
    const roomy = villainExtras(PIXEL, 0, 0, 2, phone);
    expect(roomy.places.map((place) => place.count)).toEqual([1, 1]);
    for (const { rect } of roomy.places) expect(rect.width).toBeGreaterThanOrEqual(LEAST_EXTRA_TILE);
    const crowded = villainExtras(SE, 5, 0, 3, phone);
    expect(crowded.places).toEqual([expect.objectContaining({ group: "environments", count: 3 })]);
  });

  it("keeps every card in a place apart from the minions, however many there are", () => {
    for (const row of [SE, PIXEL, { ...SE, height: 56 }])
      for (let enemies = 0; enemies <= 7; enemies++)
        for (let attached = 0; attached <= 4; attached++)
          for (let environments = 0; environments <= 4; environments++) {
            const { tiles, places } = villainExtras(row, enemies, attached, environments, phone);
            const held = places.flatMap((place) =>
              Array.from({ length: place.count }, (_unused, at) => place.first + at),
            );
            expect(held).toEqual(Array.from({ length: attached + environments }, (_unused, at) => at));
            for (const [index, place] of places.entries()) {
              expect(inside(place.rect, row)).toBe(true);
              for (const other of places.slice(index + 1)) expect(rectsOverlap(place.rect, other.rect)).toBe(false);
              for (const slot of tiles.rows.slots) expect(rectsOverlap(place.rect, slot)).toBe(false);
            }
          }
  });
});

describe("the villain's groups left closed while one is out", () => {
  const rect = { x: 0, y: 0, width: 56, height: 60 };
  it("are every other one", () => {
    const places = [
      { group: "attached" as const, first: 0, count: 3, rect },
      { group: "environments" as const, first: 3, count: 2, rect },
    ];
    expect(closedExtras(places, 3, null)).toEqual(places);
    expect(closedExtras(places, 3, "attached")).toEqual([places[1]]);
    expect(closedExtras(places, 3, "environments")).toEqual([places[0]]);
  });

  it("keep the rest of a stack both share, under its own name", () => {
    const shared = [{ group: "attached" as const, first: 0, count: 5, rect }];
    expect(closedExtras(shared, 3, null)).toEqual(shared);
    expect(closedExtras(shared, 3, "attached")).toEqual([{ group: "environments", first: 3, count: 2, rect }]);
    expect(closedExtras(shared, 3, "environments")).toEqual([{ group: "attached", first: 0, count: 3, rect }]);
  });
});

describe("his cards at the other end of the row", () => {
  const ROW: Rect = { x: 200, y: 150, width: 700, height: 140 };
  it.each([
    [1, 0],
    [3, 0],
    [0, 2],
    [2, 3],
    [1, 2],
  ])("have what is attached to him outermost, each group read from the left: %i and %i", (attached, environments) => {
    const { places } = villainExtras(ROW, 2, attached, environments, { apart: true, phone: false, lowTable: false });
    const turned = extrasAtEnd(ROW, places);
    expect(turned.map(({ rect, ...place }) => [place, rect.width, rect.height])).toEqual(
      places.map(({ rect, ...place }) => [place, rect.width, rect.height]),
    );
    expect(Math.max(...turned.map(({ rect }) => rect.x + rect.width))).toBe(ROW.x + ROW.width);
    for (const [index, { group, rect }] of turned.entries()) {
      for (const other of turned.slice(index + 1)) {
        expect(rectsOverlap(rect, other.rect)).toBe(false);
        if (other.rect.y !== rect.y) continue;
        // Attached before environments in the list, and to the right of them on the table.
        if (other.group === group) expect(rect.x).toBeLessThan(other.rect.x);
        else expect(rect.x).toBeGreaterThan(other.rect.x);
      }
    }
  });
});
