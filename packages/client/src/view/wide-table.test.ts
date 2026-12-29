import { describe, expect, it } from "vitest";
import { MOST_SHOWN } from "./character-card.js";
import { CARD_ASPECT, rectsOverlap, type Rect } from "./layout.js";
import { looseEnemiesLayout, type LooseEnemiesInput } from "./loose-enemies.js";
import { looseSchemeLayout } from "./loose-schemes.js";
import { minionsLie, villainRow } from "./villain-row.js";
import { isWideTable, rowHeight } from "./wide-table.js";

const endOf = (rect: Rect): number => rect.x + rect.width;
const expectApart = (rects: readonly Rect[], room: Rect): void => {
  for (const [at, one] of rects.entries()) {
    expect(one.x).toBeGreaterThanOrEqual(room.x - 0.5);
    expect(endOf(one)).toBeLessThanOrEqual(endOf(room) + 0.5);
    expect(one.y + one.height).toBeLessThanOrEqual(room.y + room.height + 0.5);
    for (const other of rects.slice(at + 1)) expect(rectsOverlap(one, other)).toBe(false);
  }
};

describe("a table with width to spare", () => {
  it("is one about twice as wide as tall", () => {
    const wide = [
      [3440, 1440],
      [2560, 1080],
      [5120, 1440],
    ];
    const usual = [
      [1440, 900],
      [1280, 720],
      [1920, 1080],
      [1180, 820],
      [768, 1024],
    ];
    for (const [width, height] of wide) expect(isWideTable({ width: width!, height: height! })).toBe(true);
    for (const [width, height] of usual) expect(isWideTable({ width: width!, height: height! })).toBe(false);
  });

  it("makes a row as tall as its room, or as every card in it still fits", () => {
    const groups = [
      { count: 2, tallest: 100 },
      { count: 3, tallest: 400 },
    ];
    expect(rowHeight({ width: 5000, height: 300 }, groups, 0.5, 10)).toBe(300);
    const height = rowHeight({ width: 500, height: 300 }, groups, 0.5, 10);
    const width = (at: number) => 2 * (50 + 10) + 3 * (Math.floor(at / 2) + 10) - 10;
    expect(width(height)).toBeLessThanOrEqual(500);
    expect(width(height + 1)).toBeGreaterThan(500);
  });
});

/** The row beside a villain who is a side of the table and that of one with a spot of his own at 3440x1440, and the last at 2560x1080. */
const ROWS: readonly { readonly rect: Rect; readonly villain: Rect | null }[] = [
  { rect: { x: 540, y: 250, width: 2300, height: 440 }, villain: null },
  { rect: { x: 2010, y: 68, width: 1180, height: 510 }, villain: { x: 1540, y: 68, width: 364, height: 510 } },
  { rect: { x: 1500, y: 68, width: 880, height: 360 }, villain: { x: 1150, y: 68, width: 257, height: 360 } },
];

describe.each(ROWS)("the other villains in a wide row of $rect.width x $rect.height", ({ rect, villain }) => {
  const input = (over: Partial<LooseEnemiesInput>): LooseEnemiesInput => ({
    rect,
    villain,
    hasVillain: villain !== null,
    otherVillains: 0,
    minions: 0,
    environments: 0,
    wide: true,
    ...over,
  });

  it.each([1, 3, 4, 5])("lie side by side, never smaller than on a usual table: %i", (otherVillains) => {
    for (const minions of [0, 1, 2, 4])
      for (const environments of [0, 1, 2])
        for (const atEnd of [false, true]) {
          const asked = input({ otherVillains, minions, environments, atEnd });
          const layout = looseEnemiesLayout(asked);
          const { others } = layout;
          const was = looseEnemiesLayout({ ...asked, wide: false }).others[0]!;
          expect(others[0]!.width * others[0]!.height).toBeGreaterThanOrEqual(was.width * was.height);
          expectApart([...others, ...layout.environments, ...(minions > 0 ? [layout.minionArea] : [])], rect);
          expect(others[0]!.height).toBeLessThanOrEqual(villain?.height ?? MOST_SHOWN);
        }
  });

  it("are as large as the row and his own card let them, with room for all", () => {
    const { others } = looseEnemiesLayout(input({ otherVillains: 3 }));
    expect(new Set(others.map(({ y }) => y)).size).toBe(1);
    const full = Math.min(rect.height, villain ? Math.round(villain.height * 0.82) : MOST_SHOWN);
    expect(Math.abs(others[0]!.height - full)).toBeLessThanOrEqual(1);
    expect(others[0]!.width).toBe(Math.floor(others[0]!.height * CARD_ASPECT));
  });

  it("leaves the minions the size they would have alone beside one of them", () => {
    const layout = looseEnemiesLayout(input({ otherVillains: 1, minions: 1, environments: 1 }));
    const alone = minionsLie(rect, 1, false).cards[0]!.rect;
    expect(minionsLie(layout.minionArea, 1, false).cards[0]!.rect.height).toBeCloseTo(alone.height, 0);
  });

  it("puts the environments by the minions, not at the far end", () => {
    const { environments, minionArea } = looseEnemiesLayout(input({ minions: 1, environments: 1 }));
    expect(environments[0]!.x).toBeCloseTo(endOf(minionArea), 0);
    expect(endOf(environments[0]!)).toBeLessThan(endOf(rect) - 100);
  });
});

describe("the villain's row with a group out on a wide table", () => {
  const zone = ROWS[0]!.rect;
  const placed = (out: "attached" | "enemies", minions: number, wide: boolean) =>
    villainRow(
      { zone, attached: 1, out, foldsForSchemes: true },
      { villain: null, hasVillain: false, otherVillains: 0, minions, environments: 1, atEnd: true, wide },
    );

  it("gives his attached cards what they fill, and the rest to the others", () => {
    const [usual, wide] = [placed("attached", 4, false), placed("attached", 4, true)];
    expect(wide.theirs!.width).toBeLessThan(usual.theirs!.width);
    expect(endOf(wide.theirs!)).toBe(endOf(zone));
    expect(wide.rect.width).toBeGreaterThan(usual.rect.width);
  });

  it("folds nothing while every minion lies whole beside it, and folds as ever once one does not", () => {
    expect(placed("enemies", 3, false).folded).not.toBeNull();
    expect(placed("enemies", 3, true).folded).toBeNull();
    expect(placed("enemies", 9, true).folded).not.toBeNull();
  });
});

describe("the schemes of a wide mat", () => {
  const zone: Rect = { x: 40, y: 68, width: 1480, height: 510 };
  const lay = (sides: number, over: { wide?: boolean; mirrored?: boolean; mains?: number } = {}) =>
    looseSchemeLayout(zone, { mains: 1, sides, linesHeight: () => 21, wide: true, ...over });

  it("lie as whole cards in rows beside the main one once one row leaves the height empty", () => {
    for (const mains of [1, 2])
      for (const sides of [4, 5, 6]) {
        const rows = lay(sides, { mains }).rows;
        const usual = lay(sides, { mains, wide: false }).rows;
        expect(rows).toHaveLength(mains + sides);
        expect(rows.every(({ look }) => look === "card")).toBe(true);
        expectApart(
          rows.flatMap(({ rect, lines }) => [rect, lines]),
          zone,
        );
        const least = (of: typeof rows) => Math.min(...of.map(({ rect }) => rect.width));
        expect(least(rows)).toBeGreaterThan(least(usual));
        expect(rows[0]!.rect.width).toBeGreaterThanOrEqual(rows.at(-1)!.rect.width);
      }
  });

  it("keep one row where that draws them largest", () => {
    expect(lay(2)).toEqual(lay(2, { wide: false }));
    expect(lay(0)).toEqual(lay(0, { wide: false }));
  });

  it("have the main one in the outer corner of a mat turned round", () => {
    const { rows } = lay(4, { mirrored: true });
    expect(endOf(rows[0]!.rect)).toBe(endOf(zone));
    expectApart(
      rows.map(({ rect }) => rect),
      zone,
    );
    expect(rows[1]!.rect.x).toBeLessThan(rows[2]!.rect.x);
  });
});
