import { describe, expect, it } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import { countedFit, ownTiles, type OwnTilesInput } from "./own-tiles.js";

type Kind = "ally" | "support" | "upgrade";
const HOSTS: readonly Kind[] = ["support", "upgrade", "ally"];
const HEADING = 18;

/** Beside the hero and under him, as on a mat; and one column, as beside a hero who is a side of the table. */
const MAT = { allies: { x: 134, y: 460, width: 270, height: 160 }, rest: { x: 12, y: 626, width: 332, height: 124 } };
const COLUMN: Rect = { x: 200, y: 460, width: 204, height: 290 };

const held = (group: Kind, count: number) => ({ group, count, words: group === "upgrade" ? 80 : 74 });

const input = (more: Partial<OwnTilesInput<Kind>>): OwnTilesInput<Kind> => ({
  ...{
    ...MAT,
    apart: false,
    ally: "ally",
    hosts: HOSTS,
    heading: HEADING,
    column: false,
    tiles: 3,
    folded: 1,
    opened: null,
    lowTable: false,
  },
  groups: [held("ally", 3), held("upgrade", 4)],
  ...more,
});

const inside = (at: Rect, area: Rect): boolean =>
  at.x >= area.x - 0.5 &&
  at.y >= area.y - 0.5 &&
  at.x + at.width <= area.x + area.width + 0.5 &&
  at.y + at.height <= area.y + area.height + 0.5;

describe("ownTiles", () => {
  it.each([1, 2, 3])("lays %i tiles on the mat, off the cards and wide enough to press", (tiles) => {
    const laid = ownTiles(input({ tiles }))!;
    expect(laid.tiles).toHaveLength(tiles);
    laid.tiles.forEach((tile, index) => {
      expect(inside(tile, MAT.allies) || inside(tile, MAT.rest)).toBe(true);
      const next = laid.tiles[index + 1];
      if (next) expect(Math.max(next.x - tile.x, next.y - tile.y)).toBeGreaterThanOrEqual(44);
      for (const { rect } of laid.places) expect(rectsOverlap(tile, rect)).toBe(false);
    });
  });

  it("shares the row of a group in a hero's own column, and leaves that group a card", () => {
    const groups = [held("ally", 2), held("support", 1)];
    const laid = ownTiles(input({ allies: COLUMN, rest: COLUMN, apart: true, groups, tiles: 2, folded: 2 }))!;
    const support = laid.places.find(({ group }) => group === "support")!.rect;
    for (const tile of laid.tiles) {
      expect(tile.y + tile.height).toBeCloseTo(support.y + support.height);
      expect(tile.x + tile.width).toBeLessThan(support.x);
    }
    expect(support.width).toBeGreaterThanOrEqual(56);
  });

  it("leaves the first heading its words beside Sort, and Sort its place", () => {
    const column = { x: 0, y: 0, width: 194, height: 343 };
    for (const count of [1, 3, 12]) {
      const groups = [held("upgrade", count)];
      const laid = ownTiles(input({ allies: column, rest: column, apart: true, groups, tiles: 2, folded: 2 }))!;
      expect(laid.sort!.heading.width).toBeGreaterThanOrEqual(80);
      expect(laid.sort!.chip.x + laid.sort!.chip.width).toBe(194);
      for (const tile of laid.tiles) expect(rectsOverlap(tile, laid.sort!.heading)).toBe(false);
    }
  });

  it("widens the tiles of a row of their own as far as it has room", () => {
    const column = { x: 0, y: 0, width: 176, height: 198 };
    const laid = ownTiles(input({ allies: column, rest: column, apart: true, groups: [], tiles: 2, folded: 2 }))!;
    expect(laid.tiles.map(({ width }) => width)).toEqual([72, 72]);
  });

  it("gives them a row of their own where a deck's name fits no tile beside the cards", () => {
    const column = { x: 0, y: 0, width: 176, height: 310 };
    const groups = [held("ally", 4), held("upgrade", 10)];
    const laid = ownTiles(input({ allies: column, rest: column, apart: true, groups, tiles: 2, folded: 2 }))!;
    expect(laid.tiles[0]!.width).toBeGreaterThanOrEqual(56);
    for (const { rect } of laid.places) expect(rect.y + rect.height).toBeLessThanOrEqual(laid.tiles[0]!.y);
  });

  it("stands a deck and its used pile between the hero and a few allies, over each other", () => {
    const groups = [held("ally", 2), held("upgrade", 3)];
    const [deck, used] = ownTiles(input({ groups, tiles: 2, folded: 2 }))!.tiles;
    expect([deck!.x, used!.x]).toEqual([MAT.allies.x, MAT.allies.x]);
    expect(used!.y).toBeGreaterThan(deck!.y + deck!.height);
    expect(used!.y + used!.height).toBeLessThanOrEqual(MAT.allies.y + MAT.allies.height);
  });

  it("goes into the row of the group that is out where the closed ones have no width to give", () => {
    const allies = { x: 134, y: 460, width: 96, height: 60 };
    const opened = { x: 12, y: 526, width: 332, height: 110 };
    const rest = { x: 12, y: 642, width: 332, height: 0 };
    const laid = ownTiles(input({ allies, rest, opened, groups: [held("ally", 4)], tiles: 1 }))!;
    expect(laid.tiles).toHaveLength(1);
    expect(inside(laid.tiles[0]!, opened)).toBe(true);
    expect(laid.opened!.x).toBeGreaterThan(laid.tiles[0]!.x + laid.tiles[0]!.width);
    expect(laid.places[0]!.rect).toEqual(allies);
  });

  it("folds a set of forms onto one tile before the allies' health is lost", () => {
    const low = { ...COLUMN, height: 48 };
    const groups = [held("ally", 3)];
    const laid = ownTiles(input({ allies: low, rest: low, apart: true, groups }))!;
    expect(laid.tiles).toHaveLength(1);
  });

  it("stands them in a column between the hero and the allies where the screen is tall", () => {
    const allies = { x: 230, y: 560, width: 520, height: 280 };
    const laid = ownTiles(input({ allies, rest: { x: 12, y: 850, width: 740, height: 100 }, column: true }))!;
    expect(new Set(laid.tiles.map((tile) => tile.x)).size).toBe(1);
    expect(laid.places.find(({ group }) => group === "ally")!.rect.x).toBeGreaterThan(allies.x + laid.tiles[0]!.width);
  });

  it.each([
    ["a place too low and narrow", { x: 0, y: 0, width: 70, height: 24 }],
    ["no height at all", { x: 0, y: 0, width: 148, height: -20 }],
  ])("splits it evenly in %s", (_name, place) => {
    const groups = [held("ally", 3), held("support", 1)];
    for (const apart of [true, false]) {
      const rest = apart ? place : { ...place, height: 0 };
      const { tiles } = ownTiles(input({ allies: place, rest, apart, groups, folded: 3 }))!;
      expect(tiles).toHaveLength(3);
      tiles.forEach((tile, index) => {
        expect(Math.min(tile.width, tile.height)).toBeGreaterThan(0);
        expect(tile.x + tile.width).toBeLessThanOrEqual(place.width);
        for (const other of tiles.slice(index + 1)) expect(rectsOverlap(tile, other)).toBe(false);
      });
    }
  });

  it("has nothing to lay for a hero who brings none", () => {
    expect(ownTiles(input({ tiles: 0, folded: 0 }))).toBeNull();
  });
});

describe("countedFit", () => {
  const fits = (groups: OwnTilesInput<Kind>["groups"], area: Rect): boolean => {
    const place = { allies: area, rest: area, apart: true, groups, tiles: 1, folded: 1 };
    return countedFit(ownTiles(input(place)), { headings: [], sort: null }, 1);
  };

  it("gives a counted card its tile on a phone's table, and not where its name could not be read", () => {
    expect(fits([held("ally", 2), held("support", 1)], COLUMN)).toBe(true);
    expect(fits([], COLUMN)).toBe(true);
    const crowd = [held("ally", 4), held("support", 5), held("upgrade", 6)];
    expect(fits(crowd, { ...COLUMN, width: 90, height: 120 })).toBe(false);
  });

  it("folds no group into a heading for it, and asks nothing of the hero's own tiles before it", () => {
    const tile = { x: 0, y: 0, width: 60, height: 60 };
    const heading = { group: "support", rect: tile };
    const sort = null;
    const folded = { tiles: [tile], headings: [heading], sort };
    expect(countedFit(folded, { headings: [], sort }, 1)).toBe(false);
    expect(countedFit(folded, { headings: [heading], sort }, 1)).toBe(true);
    const narrow = { ...tile, width: 22 };
    expect(countedFit({ tiles: [narrow, tile], headings: [], sort }, { headings: [], sort }, 1)).toBe(true);
    expect(countedFit({ tiles: [tile, narrow], headings: [], sort }, { headings: [], sort }, 1)).toBe(false);
    expect(countedFit(null, { headings: [], sort }, 1)).toBe(false);
  });

  it("does not take Sort's place", () => {
    const rect = { x: 0, y: 0, width: 60, height: 60 };
    const sort = { group: "support", chip: rect, heading: rect };
    const laid = { tiles: [rect], headings: [], sort };
    const bare = { ...laid, sort: null };
    expect(countedFit(bare, laid, 1)).toBe(false);
    expect(countedFit(laid, laid, 1)).toBe(true);
    expect(countedFit(bare, bare, 1)).toBe(true);
  });
});
