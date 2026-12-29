import type { InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { idsPastEdge, stripPlacement, type StripDrawn } from "./card-strip.js";
import type { Rect } from "./layout.js";
import { PlayAreaScroll } from "./play-area-row.js";

const id = (name: string): InstanceId => name as InstanceId;
const at = (x: number, width = 100): Rect => ({ x, y: 10, width, height: 140 });

/** Three cards in a 250 wide window: the third is cut by the right edge. */
const row: StripDrawn = {
  items: [
    { id: id("a"), slot: at(0) },
    { id: id("b"), slot: at(110) },
    { id: id("c"), slot: at(220) },
  ],
  registered: [
    { id: id("a"), rect: at(0) },
    { id: id("c"), rect: at(220) },
    { id: id("strip"), rect: at(230, 80) },
  ],
  spots: [[id("strip"), at(230, 80)]],
  sizes: [[id("c"), at(225, 90)]],
  stats: [["c:HP", at(230, 30)]],
  drawnAt: 0,
  area: { x: 0, y: 0, width: 250, height: 160 },
};

describe("where a scrolling row's cards are", () => {
  test("cuts each rect to the window", () => {
    const placed = stripPlacement(row, 0);
    expect(placed.hits.get(id("a"))).toEqual(at(0));
    expect(placed.hits.get(id("c"))).toEqual(at(220, 30));
    expect(placed.focus.get(id("c"))).toEqual(at(220, 30));
    expect(placed.hits.get(id("strip"))).toEqual(at(230, 20));
  });

  test("moves everything with the scroll, and leaves a card scrolled off with no rect", () => {
    const placed = stripPlacement(row, 120);
    expect(placed.hits.get(id("a"))).toBeNull();
    expect(placed.focus.get(id("a"))).toBeNull();
    expect(placed.hits.get(id("c"))).toEqual(at(100));
    expect(placed.hits.get(id("strip"))).toEqual(at(110, 80));
    expect(placed.focus.get(id("strip"))).toEqual(at(110, 80));
  });

  test("moves a stat badge with its card, and drops one cut away whole", () => {
    expect(stripPlacement(row, 120).stats.get("c:HP")).toEqual(at(110, 30));
    expect(stripPlacement(row, 300).stats.get("c:HP")).toBeNull();
  });

  test("moves a picture's rect whole, past the window too", () => {
    expect(stripPlacement(row, 0).sizes.get(id("c"))).toEqual(at(225, 90));
    expect(stripPlacement(row, 300).sizes.get(id("c"))).toEqual(at(-75, 90));
  });

  test("shifts from the scroll the row was drawn at, not from 0", () => {
    const later: StripDrawn = { ...row, drawnAt: 50, registered: [{ id: id("a"), rect: at(-50) }] };
    expect(stripPlacement(later, 50).focus.get(id("a"))).toEqual(at(0, 50));
    expect(stripPlacement(later, 0).focus.get(id("a"))).toEqual(at(0));
  });

  test("hits a sliding card where it is drawn (#1584)", () => {
    const sliding: StripDrawn = { ...row, items: [{ id: id("a"), slot: at(0), x: 40 }] };
    expect(stripPlacement(sliding, 0).hits.get(id("a"))).toEqual(at(40));
  });

  test("keeps a focus stop for a card out of view only when the row says where", () => {
    const stops: StripDrawn = { ...row, offscreenFocus: (slot, scrollX) => at(slot.x - scrollX, 4) };
    const placed = stripPlacement(stops, 120);
    expect(placed.focus.get(id("a"))).toEqual(at(-120, 4));
    // The card's own tap target does not override its stop; another card's strip still follows the window.
    expect(placed.focus.get(id("c"))).toEqual(at(100, 4));
    expect(placed.focus.get(id("strip"))).toEqual(at(110, 80));
  });
});

describe("revealing a card by id", () => {
  const ids = ["a", "b", "c", "d"].map(id);
  const slots = [at(0), at(110), at(220), at(330)];
  const area: Rect = { x: 0, y: 0, width: 250, height: 160 };
  const laid = (): PlayAreaScroll => {
    const scroll = new PlayAreaScroll(() => {});
    scroll.settle(area, ids, slots, null, null);
    return scroll;
  };

  test("glides to it over several frames", () => {
    const scroll = laid();
    expect(scroll.reveal(id("d"), false)).toBe(true);
    expect(scroll.row.scrollX).toBe(0);
    scroll.row.tick(60);
    expect(scroll.row.scrollX).toBeGreaterThan(0);
    expect(scroll.row.scrollX).toBeLessThan(180);
    scroll.row.tick(1000);
    expect(scroll.row.scrollX).toBe(180);
  });

  test("jumps under reduced motion, and leaves a card in view alone", () => {
    const scroll = laid();
    scroll.reveal(id("b"), false);
    scroll.row.tick(1000);
    expect(scroll.row.scrollX).toBe(0);
    scroll.reveal(id("d"), true);
    expect(scroll.row.scrollX).toBe(180);
    expect(scroll.reveal(id("z"), true)).toBe(false);
  });

  test("is not cut short by the redraw that focuses the card, and gives way to the player's own scroll", () => {
    const scroll = laid();
    scroll.reveal(id("d"), false);
    scroll.row.tick(60);
    const partway = scroll.row.scrollX;
    scroll.settle(area, ids, slots, id("d"), null);
    expect(scroll.row.scrollX).toBe(partway);
    scroll.row.scrollBy(-10);
    const moved = scroll.row.scrollX;
    scroll.row.tick(1000);
    expect(scroll.row.scrollX).toBe(moved);
  });
});

describe("what a row's arrows lead to", () => {
  const card = (id: string, x: number) => ({ id: id as InstanceId, slot: { x, y: 0, width: 50, height: 70 } });
  const items = [card("a", 0), card("b", 60), card("c", 120), card("d", 180)];
  const area = { x: 0, y: 0, width: 150, height: 70 };

  test("a card cut by the edge, and one wholly past it", () => {
    expect(idsPastEdge(items, area, 0, 1)).toEqual(["c", "d"]);
    expect(idsPastEdge(items, area, 0, -1)).toEqual([]);
  });

  test("scrolled to its end, only what went off the left", () => {
    expect(idsPastEdge(items, area, 80, 1)).toEqual([]);
    expect(idsPastEdge(items, area, 80, -1)).toEqual(["a", "b"]);
  });
});
