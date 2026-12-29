import { describe, expect, it } from "vitest";
import { MOST_SHOWN } from "./character-card.js";
import { CARD_ASPECT, rectsOverlap, type Rect } from "./layout.js";
import { looseEnemiesLayout, type LooseEnemiesInput } from "./loose-enemies.js";
import { looseSchemeLayout } from "./loose-schemes.js";
import { minionCards, minionsKeep, minionsLie } from "./minions-lie.js";
import { villainRow } from "./villain-row.js";
import { blocksOfCards, isWideTable } from "./wide-table.js";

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

  it("may be a phone held sideways, whose row changes nothing by it", () => {
    const phone = { width: 924, height: 412 };
    expect(isWideTable(phone)).toBe(true);
    const zone: Rect = { x: 220, y: 60, width: 480, height: 110 };
    for (const minions of [1, 2, 4])
      for (const environments of [0, 1, 3]) {
        const row = (wide: boolean) =>
          villainRow(
            { zone, attached: 1, out: null },
            { villain: null, hasVillain: false, otherVillains: 3, minions, environments, wide },
          );
        expect(row(true).layout).toEqual(row(false).layout);
      }
  });

  it("draws blocks of cards as large as the room holds them beside one another, in rows where those are larger", () => {
    const room = { width: 520, height: 210 };
    // Five of them 100 wide in one row; in two rows, three columns of 50.
    expect(blocksOfCards({ ...room, width: 550 }, [2, 3], 200, 0.5, 10)).toEqual({ height: 200, rows: 1 });
    expect(blocksOfCards({ ...room, width: 180 }, [2, 3], 400, 0.5, 10)).toEqual({ height: 100, rows: 2 });
    expect(blocksOfCards({ ...room, width: 5000 }, [2, 3], 150, 0.5, 10).height).toBe(150);
    expect(blocksOfCards({ ...room, width: 0 }, [2, 3], 150, 0.5, 10).height).toBe(0);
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

  it.each([1, 3, 4, 5])("are never smaller than on a usual table, nor is a minion: %i", (otherVillains) => {
    for (const minions of [0, 1, 2, 4])
      for (const environments of [0, 1, 2])
        for (const mirrored of [false, true]) {
          const asked = input({ otherVillains, minions, environments, mirrored });
          const layout = looseEnemiesLayout(asked);
          const { others } = layout;
          const usual = looseEnemiesLayout({ ...asked, wide: false });
          const was = usual.others[0]!;
          expect(minionsKeep(layout.minionArea, usual.minionArea, minions, {})).toBe(true);
          expect(others[0]!.width).toBeGreaterThanOrEqual(was.width);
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

  it("leaves a minion the size it would have alone beside one of them", () => {
    const layout = looseEnemiesLayout(input({ otherVillains: 1, minions: 1, environments: 1 }));
    const alone = minionsLie(rect, 1, false).cards[0]!.rect;
    expect(minionsLie(layout.minionArea, 1, false).cards[0]!.rect.height).toBeCloseTo(alone.height, 0);
  });

  it("puts the environments by the minions, not at the far end", () => {
    const { environments, minionArea } = looseEnemiesLayout(input({ minions: 1, environments: 1 }));
    expect(environments[0]!.x - endOf(minionArea)).toBeCloseTo(8, 5);
    expect(endOf(environments[0]!)).toBeLessThan(endOf(rect) - 100);
  });
});

describe("the villain's row with a group out on a wide table", () => {
  const zone = ROWS[0]!.rect;
  const narrow: Rect = { ...ROWS[2]!.rect, width: 1000 };
  const placed = (
    out: "attached" | "enemies",
    minions: number,
    wide: boolean,
    { host, at = zone }: { readonly host?: number; readonly at?: Rect } = {},
  ) =>
    villainRow(
      { zone: at, attached: 1, out, foldsForSchemes: true, host },
      { villain: null, hasVillain: false, otherVillains: 0, minions, environments: 1, wide },
    );

  it("gives his attached cards what they fill, and the rest to the others", () => {
    const [usual, wide] = [placed("attached", 4, false), placed("attached", 4, true)];
    expect(wide.theirs!.width).toBeLessThan(usual.theirs!.width);
    expect(wide.theirs!.x).toBe(zone.x);
    expect(wide.rect.width).toBeGreaterThan(usual.rect.width);
  });

  it("folds nothing while every minion lies whole beside it, and folds as ever once one does not", () => {
    expect(placed("enemies", 3, false).folded).not.toBeNull();
    expect(placed("enemies", 3, true).folded).toBeNull();
    expect(placed("enemies", 9, true).folded).not.toBeNull();
    // A fan whose cards would lap where they lie apart once the rest is folded.
    expect(placed("enemies", 3, true, { at: narrow }).folded).not.toBeNull();
  });

  it.each([1, 2])(
    "shows a minion and the %i attached to it as large, and as much of each, as with the rest folded",
    (host) => {
      for (const at of [zone, narrow])
        for (const minions of [1, 2, 4]) {
          const [usual, wide] = [
            placed("enemies", minions, false, { host, at }),
            placed("enemies", minions, true, { host, at }),
          ];
          const sizes = (area: Rect) =>
            minionCards(area, minions, { host }).map(({ rect, shown }) =>
              [rect.width, rect.height, shown.width].map((side) => Math.round(side)),
            );
          expect(sizes(wide.layout.minionArea)).toEqual(sizes(usual.layout.minionArea));
        }
      expect(placed("enemies", 2, true, { host }).folded).toBeNull();
      expect(placed("enemies", 2, true, { host, at: narrow }).folded).not.toBeNull();
    },
  );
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
