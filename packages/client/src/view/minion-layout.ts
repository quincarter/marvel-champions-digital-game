/**
 * How the engaged minions lie, as the player chose (`Settings.minionLayout`): pure geometry for any table layout. Every
 * choice keeps every minion on screen, so none of them scrolls sideways.
 */

import { CARD_ASPECT, type Rect } from "./layout.js";
import { closedStack } from "./stack-fan.js";

export const MINION_LAYOUTS = ["auto", "stack", "row", "grid"] as const;
export type MinionLayout = (typeof MINION_LAYOUTS)[number];

/** A table's way with its minions: the player's choice, and whether it is one of small tiles (`auto` differs). */
export interface MinionTable {
  readonly choice: MinionLayout;
  /** A phone or a tablet held upright: tiles of the cards' pictures, not whole cards. */
  readonly compact: boolean;
}

export interface MinionRects {
  readonly mode: "row" | "grid" | "stack";
  /** The slots are card-shaped and large enough to draw the whole printed card in. */
  readonly whole: boolean;
  /** One per minion, in order. In a stack, what is seen of each with the first in front. */
  readonly slots: readonly Rect[];
}

const GAP = 6;
/** The narrowest a whole card in a row is read; under it the row wraps into a grid. */
const ROW_CARD_LEAST = 86;
/** The narrowest whole card in a grid; under it the grid is of picture tiles. */
const GRID_CARD_LEAST = 70;
const TILE_LEAST = 56;
const TILE_MOST = 190;
/** Under this a tile's name and tags lie over its health: narrower tiles in fewer rows come first. */
const TILE_LOWEST = 54;
const LOW_COST = 1000;
/** The tallest a tile is for its width, so that a high zone does not cut the minions into slivers. */
const TILE_TALLEST = 1.45;

const cardsAcross = (box: Rect, count: number, width: number, height: number, columns: number): readonly Rect[] =>
  Array.from({ length: count }, (_unused, index) => ({
    x: box.x + (index % columns) * (width + GAP),
    y: box.y + Math.floor(index / columns) * (height + GAP),
    width,
    height,
  }));

/** Whole cards in one row, or null where they would be too small to read. */
function cardRow(box: Rect, count: number): MinionRects | null {
  const width = Math.floor(Math.min(box.height * CARD_ASPECT, (box.width - GAP * (count - 1)) / count));
  if (width < ROW_CARD_LEAST) return null;
  const height = Math.floor(width / CARD_ASPECT);
  return { mode: "row", whole: true, slots: cardsAcross(box, count, width, height, count) };
}

/** Tiles in one row, or null where one would be too narrow. */
function tileRow(box: Rect, count: number): MinionRects | null {
  const width = Math.floor(Math.min(TILE_MOST, (box.width - GAP * (count - 1)) / count));
  if (width < TILE_LEAST) return null;
  const height = Math.floor(Math.min(box.height, width * TILE_TALLEST));
  return { mode: "row", whole: false, slots: cardsAcross(box, count, width, height, count) };
}

/** The columns and rows that keep the tiles biggest, every one of them inside the box. */
function tileGrid(box: Rect, count: number): MinionRects {
  let best = { columns: count, width: 0, height: 0, big: -Infinity };
  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns);
    const width = Math.floor(Math.min(TILE_MOST, (box.width - GAP * (columns - 1)) / columns));
    const height = Math.floor(Math.min(width * TILE_TALLEST, (box.height - GAP * (rows - 1)) / rows));
    // A tile reads as well as its shorter side lets it, the name and the numbers needing a little more width.
    const big = Math.min(width, height * 1.25) - (height < TILE_LOWEST ? LOW_COST : 0);
    if (big > best.big) best = { columns, width, height, big };
  }
  const { columns, width, height } = best;
  return { mode: "grid", whole: false, slots: cardsAcross(box, count, width, height, columns) };
}

/** Whole cards in the rows that draw them biggest, or tiles once whole ones would be too small. */
function cardGrid(box: Rect, count: number): MinionRects {
  let best = { columns: 1, width: 0 };
  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns);
    const width = Math.floor(
      Math.min((box.width - GAP * (columns - 1)) / columns, ((box.height - GAP * (rows - 1)) / rows) * CARD_ASPECT),
    );
    if (width > best.width) best = { columns, width };
  }
  if (best.width < GRID_CARD_LEAST) return tileGrid(box, count);
  const height = Math.floor(best.width / CARD_ASPECT);
  return { mode: "grid", whole: true, slots: cardsAcross(box, count, best.width, height, best.columns) };
}

/**
 * `count` minions in `box`. `auto` is a row of whole cards then a grid, or on a `compact` table a grid of tiles. `row`
 * shrinks its cards down to a readable size and then wraps. `stack` is the closed stack (`view/stack-fan.ts`), or a grid
 * where there is no room for a strip of each.
 */
export function minionRects(
  choice: MinionLayout,
  box: Rect,
  count: number,
  { compact }: Pick<MinionTable, "compact">,
): MinionRects {
  if (count <= 0) return { mode: "row", whole: !compact, slots: [] };
  const grid = (): MinionRects => (compact ? tileGrid : cardGrid)(box, count);
  if (choice === "stack" && count > 1) {
    const lie = closedStack(box, count, 0, "numbered");
    if (lie?.length === count) {
      const slots = [...lie].sort((a, b) => a.index - b.index).map((card) => card.shown);
      return { mode: "stack", whole: false, slots };
    }
    return grid();
  }
  if (choice === "grid" || (choice === "auto" && compact)) return grid();
  return (compact ? tileRow : cardRow)(box, count) ?? grid();
}
