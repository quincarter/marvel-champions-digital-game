/**
 * Where picture tiles lie (`view/picture-tile.ts`): rows of them that share the room there is and never go under a
 * readable size (a row that would scrolls instead), and the player's half, where cards that would not all fit fold into
 * one tile a group (`view/loose-group-tile.ts`). Pure geometry, for any table whose cards are picture tiles.
 */

import type { Rect } from "./layout.js";
import type { PlayGroup } from "./play-sheet.js";

export const TILE_GAP = 5;

export interface TileSize {
  /** The narrowest and lowest a tile may be, and the widest it grows. */
  readonly minWidth: number;
  readonly minHeight: number;
  readonly maxWidth: number;
  /** The tallest a tile grows for its width. */
  readonly tallest?: number;
}

export interface TileRows {
  readonly slots: readonly Rect[];
  readonly rows: number;
  /** The slots run past the area's right edge. */
  readonly scrolls: boolean;
}

export const MINION_TILE: TileSize = { minWidth: 56, minHeight: 50, maxWidth: 190 };
export const ALLY_TILE: TileSize = { minWidth: 54, minHeight: 70, maxWidth: 120 };
export const SIDE_SCHEME_TILE: TileSize = { minWidth: 56, minHeight: 40, maxWidth: 400 };
export const SMALL_TILE: TileSize = { minWidth: 50, minHeight: 40, maxWidth: 86 };

/** `count` tiles in the fewest rows that keep every one readable, else one row that scrolls. */
export function tileRows(area: Rect, count: number, size: TileSize, maxRows = 3): TileRows {
  if (count <= 0 || area.width <= 0 || area.height <= 0) return { slots: [], rows: 0, scrolls: false };
  const place = (rows: number, columns: number, width: number): Rect[] => {
    const full = (area.height - TILE_GAP * (rows - 1)) / rows;
    const height = Math.floor(Math.min(full, width * (size.tallest ?? Infinity)));
    return Array.from({ length: count }, (_unused, index) => ({
      x: area.x + (index % columns) * (width + TILE_GAP),
      y: Math.round(area.y + Math.floor(index / columns) * (full + TILE_GAP)),
      width,
      height,
    }));
  };
  for (let rows = 1; rows <= Math.min(maxRows, count); rows++) {
    if (rows > 1 && (area.height - TILE_GAP * (rows - 1)) / rows < size.minHeight) break;
    const columns = Math.ceil(count / rows);
    const width = Math.floor((area.width - TILE_GAP * (columns - 1)) / columns);
    if (width >= size.minWidth)
      return { slots: place(rows, columns, Math.min(width, size.maxWidth)), rows, scrolls: false };
  }
  // A last tile showing half of itself says there is more.
  const shown = Math.max(1, Math.floor((area.width + TILE_GAP) / (size.minWidth + TILE_GAP)) - 0.5);
  const width = Math.min(area.width, Math.floor((area.width - TILE_GAP * Math.floor(shown)) / shown));
  return { slots: place(1, count, Math.max(size.minWidth, width)), rows: 1, scrolls: true };
}

/** The villain's side under him: small tiles for what is his at the left, the enemies after them. */
export interface EnemyTiles {
  readonly extras: Rect | null;
  /** The extras each have a tile; else they fold into one. */
  readonly extraTiles: readonly Rect[];
  readonly enemies: Rect;
  readonly rows: TileRows;
}

export function enemyTiles(rect: Rect, enemies: number, extras: number): EnemyTiles {
  if (extras === 0) return { extras: null, extraTiles: [], enemies: rect, rows: tileRows(rect, enemies, MINION_TILE) };
  const high = Math.max(
    1,
    Math.min(extras, Math.floor((rect.height + TILE_GAP) / (SMALL_TILE.minHeight + TILE_GAP)), 2),
  );
  const columns = Math.ceil(extras / high);
  const least = columns * (SMALL_TILE.minWidth + TILE_GAP) - TILE_GAP;
  const needs = enemies * (MINION_TILE.minWidth + TILE_GAP);
  const most =
    enemies === 0 ? rect.width : Math.max(SMALL_TILE.minWidth, Math.min(rect.width * 0.5, rect.width - needs));
  // Every enemy in sight comes before a picture of each of the villain's other cards.
  const crowded = tileRows({ ...rect, width: rect.width - least - TILE_GAP }, enemies, MINION_TILE).scrolls;
  const folded = least > most || (extras > 1 && crowded);
  const width = folded
    ? SMALL_TILE.minWidth
    : Math.round(Math.min(most, columns * (SMALL_TILE.maxWidth + TILE_GAP) - TILE_GAP));
  const box: Rect = { ...rect, width };
  const x = rect.x + width + TILE_GAP;
  const room: Rect = { ...rect, x, width: rect.x + rect.width - x };
  return {
    extras: box,
    extraTiles: folded ? [] : tileRows(box, extras, { ...SMALL_TILE, minHeight: 0 }, high).slots,
    enemies: room,
    rows: tileRows(room, enemies, MINION_TILE),
  };
}

export interface SchemeTiles {
  readonly mains: TileRows;
  readonly sides: TileRows;
  /** The rooms the two rows lie in. */
  readonly mainArea: Rect;
  readonly sideArea: Rect;
}

/** The main scheme over a row of the side schemes. */
export function schemeTiles(rect: Rect, mains: number, sides: number): SchemeTiles {
  const whole = { minWidth: 110, minHeight: 40, maxWidth: 600 };
  const upper =
    sides === 0
      ? Math.min(rect.height, Math.max(120, Math.round(rect.width * 0.72)))
      : Math.max(Math.min(54, rect.height * 0.55), Math.round((rect.height - TILE_GAP) * 0.5));
  const mainArea: Rect = { ...rect, height: upper };
  const y = rect.y + upper + TILE_GAP;
  const sideArea: Rect = { ...rect, y, height: Math.max(0, rect.y + rect.height - y) };
  return {
    mains: tileRows(mainArea, mains, whole, 1),
    sides: tileRows(sideArea, sides, SIDE_SCHEME_TILE, 2),
    mainArea,
    sideArea,
  };
}

/** The player's half: where the allies go beside the hero, and where the rest in play goes beside the piles. */
export function playPlaces(
  playArea: Rect,
  me: Rect | null,
  piles: Rect | null,
): { readonly allies: Rect; readonly rest: Rect } {
  const right = playArea.x + playArea.width;
  const bottom = playArea.y + playArea.height;
  const under = me ? me.y + me.height : playArea.y + Math.round(playArea.height * 0.55);
  const x = me && me.x <= playArea.x + 1 ? me.x + me.width + TILE_GAP : playArea.x;
  const y = under + TILE_GAP;
  const end = piles && piles.x > playArea.x ? piles.x - TILE_GAP : right;
  return {
    allies: { x, y: playArea.y, width: Math.max(0, right - x), height: Math.max(0, under - playArea.y) },
    rest: { x: playArea.x, y, width: Math.max(0, end - playArea.x), height: Math.max(0, bottom - y) },
  };
}

export type RestTiles =
  | { readonly mode: "cards"; readonly rows: TileRows }
  | { readonly mode: "groups"; readonly groups: readonly { readonly kind: PlayGroup; readonly rect: Rect }[] };

/** Everything in play that is no ally: a tile a card while they all fit, else a tile a group. */
export function restTiles(
  rest: Rect,
  groups: readonly { readonly kind: PlayGroup; readonly count: number }[],
  /** False while the game asks to choose among them: each then keeps a tile of its own, in a row that scrolls. */
  fold: boolean,
): RestTiles {
  const held = groups.filter((group) => group.count > 0);
  const rows = tileRows(
    rest,
    held.reduce((sum, group) => sum + group.count, 0),
    SMALL_TILE,
  );
  if (!rows.scrolls || !fold) return { mode: "cards", rows };
  // Each by how many pictures it holds, none under two thirds of an even share.
  const room = rest.width - TILE_GAP * (held.length - 1);
  const total = held.reduce((sum, group) => sum + group.count, 0);
  const wanted = held.map((group) => Math.max((room / held.length) * 0.66, (room * group.count) / total));
  const scale = room / wanted.reduce((sum, width) => sum + width, 0);
  let x = rest.x;
  return {
    mode: "groups",
    groups: held.map(({ kind }, index) => {
      const rect = { ...rest, x, width: Math.floor(wanted[index]! * scale) };
      x += rect.width + TILE_GAP;
      return { kind, rect };
    }),
  };
}
