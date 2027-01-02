import { describe, expect, test } from "vitest";
import { basicPowersLayout, commitBarLayout } from "./basic-powers-layout.js";
import { rectsOverlap, type Rect } from "./layout.js";

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

describe("basicPowersLayout", () => {
  test("bursts and Change form stay in the rect, clear of each other, from 150 to 440 wide", () => {
    for (let width = 150; width <= 440; width += 10) {
      const area: Rect = { x: 20, y: 760, width, height: 100 };
      const { cells, flip } = basicPowersLayout(area, ["thwart", "attack", "defend"]);
      expect(cells.map((cell) => cell.key)).toEqual(["thwart", "attack", "defend"]);
      expect(inside(flip, area)).toBe(true);
      cells.forEach((cell, index) => {
        expect(inside(cell.rect, area)).toBe(true);
        expect(cell.rect.height).toBeGreaterThanOrEqual(44);
        // Under the powers, or beside them where there is room: its focus ring stands 6 out and stays off their words.
        const under = flip.y - (cell.rect.y + cell.rect.height);
        const beside = flip.x - (cell.rect.x + cell.rect.width);
        expect(Math.max(under, beside)).toBeGreaterThan(6);
        const before = cells[index - 1];
        if (before) expect(cell.rect.x).toBeGreaterThan(before.rect.x + before.rect.width);
      });
    }
  });

  test("all three stay on a narrow side, DEF with them (1024x768, the villain phase beside the table)", () => {
    const area: Rect = { x: 0, y: 0, width: 153, height: 100 };
    const { cells } = basicPowersLayout(area, ["thwart", "attack", "defend"]);
    expect(cells.map((cell) => cell.key)).toEqual(["thwart", "attack", "defend"]);
    for (const cell of cells) {
      expect(inside(cell.rect, area)).toBe(true);
      expect(cell.rect.width).toBeGreaterThanOrEqual(44);
    }
  });
});

describe("the basic powers in one row", () => {
  test("every control is a thumb wide, in the row, with Change form last and DEF left to the hero's card", () => {
    for (const width of [168, 181, 200, 214]) {
      const area: Rect = { x: 6, y: 600, width, height: 56 };
      const { cells, flip, row } = basicPowersLayout(area, ["thwart", "attack", "defend"]);
      expect(row).toBe(true);
      expect(cells.map((cell) => cell.key)).toEqual(["thwart", "attack"]);
      const rects = [...cells.map((cell) => cell.rect), flip];
      rects.forEach((rect, index) => {
        expect(inside(rect, area)).toBe(true);
        expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
        const before = rects[index - 1];
        if (before) expect(rect.x).toBeGreaterThan(before.x + before.width);
      });
    }
  });
});

describe("commitBarLayout", () => {
  const bars: readonly Rect[] = [
    { x: 1080, y: 790, width: 200, height: 108 },
    { x: 1000, y: 790, width: 420, height: 108 },
    { x: 0, y: 600, width: 1024, height: 56 },
    { x: 0, y: 900, width: 768, height: 96 },
  ];

  test("Undo and End turn stay in the bar, End turn the bigger", () => {
    for (const bar of bars) {
      for (const undo of ["undo", "asking"] as const) {
        const at = commitBarLayout(bar, undo);
        expect(inside(at.undo!, bar)).toBe(true);
        expect(inside(at.endTurn, bar)).toBe(true);
        expect(at.endTurn.x).toBeGreaterThan(at.undo!.x + at.undo!.width);
        expect(at.endTurn.width).toBeGreaterThan(at.undo!.width * 0.6);
        expect(at.endTurn.height).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test("without Undo, End turn takes the bar", () => {
    const bar = bars[0]!;
    const at = commitBarLayout(bar, "none");
    expect(at.undo).toBeNull();
    expect(at.endTurn.width).toBe(bar.width - 16);
  });
});

describe("a block named for an ally (#1827)", () => {
  it.each([
    ["stacked", { x: 0, y: 0, width: 360, height: 130 }],
    ["one row", { x: 0, y: 0, width: 260, height: 56 }],
  ])("puts the name plate ahead of the numbers, clear of every control (%s)", (_name, area) => {
    const { plate, cells, flip } = basicPowersLayout(area, ["thwart", "attack"], false, true);
    expect(cells.map((cell) => cell.key)).toEqual(["thwart", "attack"]);
    expect(plate).toBeDefined();
    for (const rect of [...cells.map((cell) => cell.rect), flip]) expect(rectsOverlap(plate!, rect)).toBe(false);
    expect(plate!.x).toBeLessThan(cells[0]!.rect.x);
    expect(plate!.x + plate!.width).toBeLessThanOrEqual(area.x + area.width);
  });

  it("has no plate for the identity's own numbers", () => {
    expect(basicPowersLayout({ x: 0, y: 0, width: 360, height: 130 }, ["thwart"]).plate).toBeUndefined();
  });
});
