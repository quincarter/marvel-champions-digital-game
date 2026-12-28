/**
 * Where picture tiles lie (`view/picture-tile.ts`): rows of them that share the room there is and never go under a
 * readable size (a row that would scrolls instead), and the player's half, where cards that would not all fit fold into
 * one tile a group (`view/loose-group-tile.ts`). Pure geometry, for any table whose cards are picture tiles.
 */

import { rectsOverlap, type Rect } from "./layout.js";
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
  if (count <= 0) return { slots: [], rows: 0, scrolls: false };
  // Whoever draws the tiles draws one for each: an area with no room left has them too small to see, never missing.
  if (area.width < 1 || area.height < 1)
    return tileRows({ ...area, width: Math.max(1, area.width), height: Math.max(1, area.height) }, count, size, 1);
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

/** A column's tiles stay near a card's shape, so a few cards do not stretch down all of it. */
const COLUMN_TILE_TALLEST = 1.45;
/** Wider than this for its height and a place holds its tiles in a row; else it is a column of rows. */
const ROW_FROM = 1.8;
const isColumn = (rect: Rect): boolean => rect.width < rect.height * ROW_FROM;

/** `count` tiles in a column of the table: the number of rows that draws them biggest, else as `tileRows`. */
export function tileGrid(area: Rect, count: number, size: TileSize): TileRows {
  // Never wider than two to the row: one card does not take the whole column.
  const maxWidth = Math.min(size.maxWidth, Math.floor((area.width - TILE_GAP) / 2));
  const tile = { ...size, maxWidth: Math.max(size.minWidth, maxWidth), tallest: size.tallest ?? COLUMN_TILE_TALLEST };
  let best: { readonly rows: number; readonly width: number; readonly height: number; readonly big: number } | null =
    null;
  for (let rows = 1; rows <= count; rows++) {
    const height = Math.floor((area.height - TILE_GAP * (rows - 1)) / rows);
    if (height < tile.minHeight) break;
    const columns = Math.ceil(count / rows);
    const width = Math.min(tile.maxWidth, Math.floor((area.width - TILE_GAP * (columns - 1)) / columns));
    if (width < tile.minWidth) continue;
    const big = Math.min(width, height / tile.tallest);
    if (!best || big > best.big)
      best = { rows, width, height: Math.min(height, Math.floor(width * tile.tallest)), big };
  }
  if (!best) return tileRows(area, count, tile);
  const { rows, width, height } = best;
  const columns = Math.ceil(count / rows);
  return {
    slots: Array.from({ length: count }, (_unused, index) => ({
      x: area.x + (index % columns) * (width + TILE_GAP),
      y: area.y + Math.floor(index / columns) * (height + TILE_GAP),
      width,
      height,
    })),
    rows,
    scrolls: false,
  };
}

/** A scheme's tile reads best about this much wider than tall: its picture is a wide one, and its bar lies along it. */
const SCHEME_TILE_SHAPE = 1.8;

/** How many side schemes stand abreast beside the main one for all `count` to show, as big as can be; 0 if too small. */
export function pictureColumns(area: Rect, count: number): number {
  let best = { columns: 0, big: 0 };
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const width = Math.floor((area.width - TILE_GAP * (columns - 1)) / columns);
    const height = Math.floor((area.height - TILE_GAP * (rows - 1)) / rows);
    if (width < SIDE_SCHEME_TILE.minWidth) break;
    if (height < SIDE_SCHEME_TILE.minHeight) continue;
    const big = Math.min(width / SCHEME_TILE_SHAPE, height);
    if (big > best.big) best = { columns, big };
  }
  return best.columns;
}

/** `count` tiles that fill `area`, `columns` abreast. */
export function tilesAbreast(area: Rect, count: number, columns: number): readonly Rect[] {
  const rows = Math.ceil(count / columns);
  const width = Math.floor((area.width - TILE_GAP * (columns - 1)) / columns);
  const height = Math.floor((area.height - TILE_GAP * (rows - 1)) / rows);
  return Array.from({ length: count }, (_unused, at) => ({
    x: area.x + (at % columns) * (width + TILE_GAP),
    y: area.y + Math.floor(at / columns) * (height + TILE_GAP),
    width,
    height,
  }));
}

/**
 * Enemies laid out by `lay`, each at the width that reads best, or down to a small tile's where only that keeps every one
 * of them in sight.
 */
function enemyRows(lay: typeof tileGrid, rect: Rect, enemies: number): TileRows {
  const rows = lay(rect, enemies, MINION_TILE);
  if (!rows.scrolls) return rows;
  const narrow = lay(rect, enemies, { ...MINION_TILE, minWidth: SMALL_TILE.minWidth, minHeight: SMALL_TILE.minHeight });
  return narrow.scrolls ? rows : narrow;
}

/** The villain's side beside or under him: small tiles for what is his at the left, the enemies after them. */
export interface EnemyTiles {
  readonly extras: Rect | null;
  /** The extras each have a tile; else they fold into one. */
  readonly extraTiles: readonly Rect[];
  readonly enemies: Rect;
  readonly rows: TileRows;
}

/** In a column of its own: the enemies on top, and under them what else is his, which gives way first. */
function enemyColumn(rect: Rect, enemies: number, extras: number): EnemyTiles {
  if (extras === 0) return { extras: null, extraTiles: [], enemies: rect, rows: enemyRows(tileGrid, rect, enemies) };
  const least = SMALL_TILE.minHeight;
  const perRow = (width: number): number => Math.max(1, Math.floor((rect.width + TILE_GAP) / (width + TILE_GAP)));
  const lines = Math.ceil(enemies / perRow(MINION_TILE.minWidth));
  const extraRows = Math.ceil(extras / perRow(SMALL_TILE.minWidth));
  const wanted = lines * (MINION_TILE.minHeight + TILE_GAP);
  const spare = rect.height - wanted;
  const full = extraRows * (least + TILE_GAP) - TILE_GAP;
  const folded = extras > 1 && spare < full;
  // Their share of the height, or what holds every one of them: these tiles do not scroll.
  const share = enemies === 0 ? 1 : folded ? 0 : Math.max(full / rect.height, extraRows / (extraRows + lines * 1.3));
  const height = Math.round(Math.min(rect.height, Math.max(least, Math.min(spare, rect.height * share))));
  const upper: Rect = { ...rect, height: Math.max(0, rect.height - height - TILE_GAP) };
  const rows = enemyRows(tileGrid, upper, enemies);
  if (rows.scrolls) {
    // Every engaged enemy stays in sight where one grid holds them with what else is his.
    const shown = folded ? 1 : extras;
    const all = tileGrid(rect, enemies + shown, {
      ...MINION_TILE,
      minWidth: SMALL_TILE.minWidth,
      minHeight: SMALL_TILE.minHeight,
    });
    const others = all.slots.slice(enemies);
    if (!all.scrolls)
      return {
        extras: others[0]!,
        extraTiles: folded ? [] : others,
        enemies: rect,
        rows: { ...all, slots: all.slots.slice(0, enemies) },
      };
  }
  // Right under the enemies, wherever they end.
  const end = Math.max(rect.y, ...rows.slots.map((slot) => slot.y + slot.height + TILE_GAP));
  const y = enemies === 0 ? rect.y : Math.min(end, rect.y + rect.height - height);
  const box: Rect = { ...rect, y, height: rect.y + rect.height - y };
  return {
    extras: folded ? { ...box, width: Math.min(rect.width, SMALL_TILE.maxWidth), height } : box,
    extraTiles: folded ? [] : tileGrid(box, extras, SMALL_TILE).slots,
    enemies: upper,
    rows,
  };
}

/**
 * `apart`: the villain is a whole side of the table, so his cards may have a column and not a row. `widest` caps each of
 * his cards' places in a row: a phone's stack of them is a narrow one.
 */
export function enemyTiles(
  rect: Rect,
  enemies: number,
  extras: number,
  apart = false,
  widest: number = SMALL_TILE.maxWidth,
): EnemyTiles {
  if (apart && isColumn(rect)) return enemyColumn(rect, enemies, extras);
  if (extras === 0) return { extras: null, extraTiles: [], enemies: rect, rows: enemyRows(tileRows, rect, enemies) };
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
  const crowded = enemyRows(tileRows, { ...rect, width: rect.width - least - TILE_GAP }, enemies).scrolls;
  const folded = least > most || (extras > 1 && crowded);
  // A capped place is as wide folded as not: there is nothing narrower to give way to.
  const width = folded
    ? widest < SMALL_TILE.maxWidth
      ? widest
      : SMALL_TILE.minWidth
    : Math.round(Math.min(most, columns * (widest + TILE_GAP) - TILE_GAP));
  const box: Rect = { ...rect, width };
  const x = rect.x + width + TILE_GAP;
  const room: Rect = { ...rect, x, width: rect.x + rect.width - x };
  return {
    extras: box,
    extraTiles: folded ? [] : tileRows(box, extras, { ...SMALL_TILE, minHeight: 0 }, high).slots,
    enemies: room,
    rows: enemyRows(tileRows, room, enemies),
  };
}

export interface SchemeTiles {
  readonly mains: TileRows;
  readonly sides: TileRows;
  /** Too many main schemes to show whole: all the schemes lie in one row, mains first, which scrolls. */
  readonly together?: TileRows;
  /** The rooms the two rows lie in. */
  readonly mainArea: Rect;
  readonly sideArea: Rect;
}

const MAIN_SCHEME_TILE: TileSize = { minWidth: 110, minHeight: 40, maxWidth: 600 };
const NARROW_MAIN = { minWidth: SIDE_SCHEME_TILE.minWidth } as const;
/** A main scheme's width beside a side scheme's, in one row of both. */
const MAIN_SHARE = 1.8;

/** All in one row: the main scheme widest and always in sight, the side schemes after it. */
function schemesInRow(rect: Rect, mains: number, sides: number): SchemeTiles {
  // Several share the row before one of them is out of sight.
  const smallest = SIDE_SCHEME_TILE.minWidth;
  const mostMains = rect.width - (sides === 0 ? 0 : smallest + TILE_GAP);
  const each = Math.floor((mostMains + TILE_GAP) / mains) - TILE_GAP;
  // They narrow before a side scheme goes out of sight too, where that keeps every one of those in the row.
  const allSides = sides * (smallest + TILE_GAP);
  const besideAll = Math.floor((rect.width - allSides + TILE_GAP) / mains) - TILE_GAP;
  const every = besideAll >= smallest;
  const wanted = Math.min(MAIN_SCHEME_TILE.minWidth, every ? besideAll : each);
  const main = { ...MAIN_SCHEME_TILE, minWidth: Math.max(smallest, wanted) };
  const least = mains * (main.minWidth + TILE_GAP) - TILE_GAP;
  const share = (rect.width - TILE_GAP) * ((mains * MAIN_SHARE) / (mains * MAIN_SHARE + sides));
  const most = Math.min(rect.width * 0.7, every ? rect.width - allSides : rect.width);
  const width = sides === 0 ? rect.width : Math.round(Math.max(least, Math.min(most, share)));
  const mainArea: Rect = { ...rect, width };
  const x = rect.x + width + TILE_GAP;
  const sideArea: Rect = { ...rect, x, width: Math.max(0, rect.x + rect.width - x) };
  return {
    mains: tileRows(mainArea, mains, main, 1),
    sides: tileRows(sideArea, sides, SIDE_SCHEME_TILE, 1),
    // A single one keeps its place at its least width, with the side schemes scrolling beside it.
    ...(mains > 1 && each < smallest ? { together: tileRows(rect, mains + sides, SIDE_SCHEME_TILE, 1) } : {}),
    mainArea,
    sideArea,
  };
}

/** The main scheme over a row of the side schemes; `across`, all of them in one row. */
export function schemeTiles(rect: Rect, mains: number, sides: number, across = false): SchemeTiles {
  if (across) return schemesInRow(rect, mains, sides);
  const upper =
    sides === 0
      ? Math.min(rect.height, Math.max(120, Math.round(rect.width * 0.72)))
      : Math.max(Math.min(54, rect.height * 0.55), Math.round((rect.height - TILE_GAP) * 0.5));
  const mainArea: Rect = { ...rect, height: upper };
  const wide = tileRows(mainArea, mains, MAIN_SCHEME_TILE, 1);
  // Several main schemes narrow before one of them goes out of sight.
  const lead = wide.scrolls ? tileRows(mainArea, mains, { ...MAIN_SCHEME_TILE, ...NARROW_MAIN }, 1) : wide;
  const y = rect.y + upper + TILE_GAP;
  const sideArea: Rect = { ...rect, y, height: Math.max(0, rect.y + rect.height - y) };
  return {
    mains: lead,
    sides: tileRows(sideArea, sides, SIDE_SCHEME_TILE, 2),
    ...(lead.scrolls ? { together: tileRows(rect, mains + sides, SIDE_SCHEME_TILE, 1) } : {}),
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

/** Where the player's cards lie when the hero stands apart from them, as a whole side of the table. */
export interface OwnPlaces {
  readonly allies: Rect;
  readonly rest: Rect;
  /** Room for the two buttons over all the cards: beside the piles in a column's foot, before them in a row. */
  readonly controls: Rect | null;
}

/** What the rest needs beside the allies once it is folded, and the lowest a group's tile stands under them. */
const GROUPS_WIDTH = 180;
/** The narrowest they stand while the allies need the room, and what they weigh in a column. */
const GROUPS_LEAST = 113;
const GROUPS_HEIGHT = 100;
const GROUP_FLOOR = 54;

/** The two buttons over all your cards, one over the other where the row is high enough and else side by side. */
export const CONTROLS = 46;
const LEAST_CONTROL = 26;
/** With the allies in the row too, a lower one than this wide has room for "All" alone: its sheet still shows every card. */
const BOTH_CONTROLS = 400;

export interface ControlsRoom {
  readonly width: number;
  /** Sort stands beside "All". */
  readonly sort: boolean;
}

/** What the buttons take at the end of a row of the player's cards, with the allies in it or not. */
export function controlsRoom(row: Rect, withAllies: boolean): ControlsRoom {
  if (row.height >= LEAST_CONTROL * 2 + TILE_GAP) return { width: CONTROLS, sort: true };
  return withAllies && row.width < BOTH_CONTROLS
    ? { width: CONTROLS, sort: false }
    : { width: CONTROLS * 2 + TILE_GAP, sort: true };
}

/** Lower than this, a place cannot hold the allies over the rest whatever its width. */
const COLUMN_LEAST = 100;
/** The narrowest a group's tile is read and pressed. */
const GROUP_LEAST = 40;

/** What the rest needs beside the allies to be drawn at all: a tile for each group. */
export const groupsLeast = (groups: number): number => Math.max(0, groups * (GROUP_LEAST + TILE_GAP) - TILE_GAP);

/**
 * A column has the allies over the rest and the piles in its foot; a row has them side by side with the piles at its
 * end. Each gets room for its count.
 */
export function apartPlaces(
  playArea: Rect,
  piles: Rect | null,
  allies: number,
  rest: number,
  /** The width of the buttons' column at a row's end, 0 with no buttons to draw. */
  buttons = 0,
  /**
   * With less than `width` left beside the allies the rest is behind the "All" button alone, unless there is something
   * in it that button does not show (`keep`): the allies then scroll.
   */
  needs: { readonly width: number; readonly keep: boolean } = { width: GROUP_LEAST, keep: false },
): OwnPlaces {
  const held = piles !== null && rectsOverlap(playArea, piles);
  const atFoot = held && piles.x < playArea.x + 1;
  const right = playArea.x + playArea.width;
  const end = held && !atFoot ? piles.x - TILE_GAP : right;
  const width = end - playArea.x - (atFoot || buttons === 0 ? 0 : buttons + TILE_GAP);
  const height = atFoot ? piles.y - TILE_GAP - playArea.y : playArea.height;
  const room: Rect = { ...playArea, width, height };
  const x = atFoot ? piles.x + piles.width + TILE_GAP : end - buttons;
  const controls = atFoot ? { ...piles, x, width: right - x } : buttons > 0 ? { ...playArea, x, width: buttons } : null;
  if (allies === 0) return { allies: { ...room, width: 0, height: 0 }, rest: room, controls };
  if (rest === 0) return { allies: room, rest: { ...room, y: room.y + height, height: 0 }, controls };
  if (!isColumn(room) || height < COLUMN_LEAST) {
    const wanted = allies * ALLY_TILE.minWidth * 1.2;
    // Past a tile for each group and the two buttons, the rest has all it needs (`restTiles`).
    const share = wanted / (wanted + Math.min(rest * SMALL_TILE.minWidth, GROUPS_WIDTH));
    // Every ally in sight comes first here too, down to the least the rest can fold to.
    const every = allies * (ALLY_TILE.minWidth + TILE_GAP) - TILE_GAP;
    const others = Math.min(rest * (SMALL_TILE.minWidth + TILE_GAP) - TILE_GAP, GROUPS_LEAST);
    // One whole tile, however narrow the row.
    const least = Math.max(Math.min(every, width - TILE_GAP - others), ALLY_TILE.minWidth);
    const most = Math.min((width - TILE_GAP) * 0.62, width - TILE_GAP - Math.min(others, SMALL_TILE.minWidth));
    const asked = Math.round(Math.max(least, Math.min(most, (width - TILE_GAP) * Math.max(0.25, share))));
    // The allies narrow for the rest's sake, never past where every one of them shows, unless the rest has to stay.
    const floor = needs.keep ? ALLY_TILE.minWidth : Math.max(every, ALLY_TILE.minWidth);
    const wide = Math.min(asked, Math.max(floor, width - TILE_GAP - needs.width));
    if (!needs.keep && width - wide - TILE_GAP < needs.width)
      return { allies: room, rest: { ...room, x: room.x + width, width: 0 }, controls };
    const after = room.x + wide + TILE_GAP;
    return {
      allies: { ...room, width: wide },
      rest: { ...room, x: after, width: room.x + width - after },
      controls,
    };
  }
  const rowsOf = (count: number, size: TileSize): number =>
    Math.ceil(count / Math.max(1, Math.floor((width + TILE_GAP) / (size.minWidth + TILE_GAP))));
  const allyRows = rowsOf(allies, ALLY_TILE);
  const wanted = allyRows * ALLY_TILE.minHeight;
  // Every ally in sight comes before the rest, which can fold into a tile a group.
  const least = Math.min(wanted + TILE_GAP * (allyRows - 1), height - GROUP_FLOOR - TILE_GAP);
  // A tile for each of the rest while that leaves the allies enough; past that it folds, and weighs what two groups do.
  const restRows = rowsOf(rest, SMALL_TILE);
  const restNeeds = restRows * (SMALL_TILE.minHeight + TILE_GAP);
  const folds = height - restNeeds < least;
  const share = wanted / (wanted + (folds ? GROUPS_HEIGHT : restRows * SMALL_TILE.minHeight));
  const most = Math.min(height * 0.65, folds ? height : height - restNeeds);
  const tall = Math.round(Math.max(least, Math.min(most, height * share)));
  const upper: Rect = { ...room, height: tall };
  // The rest starts where the allies end: a few of them do not fill their share.
  const allyFoot = Math.max(...tileGrid(upper, allies, ALLY_TILE).slots.map((slot) => slot.y + slot.height));
  const under = allyFoot + TILE_GAP;
  return {
    allies: { ...upper, height: allyFoot - room.y },
    rest: { ...room, y: under, height: room.y + height - under },
    controls,
  };
}

export type RestTiles =
  | { readonly mode: "cards"; readonly rows: TileRows }
  | { readonly mode: "groups"; readonly groups: readonly { readonly kind: PlayGroup; readonly rect: Rect }[] };

/**
 * A tablet's least for a card that lies loose among the other groups' cards. Under it each group lies apart under its
 * own heading, as tiles or a closed stack, and that heading opens it out.
 */
export const TABLET_REST_TILE: TileSize = { minWidth: 96, minHeight: 96, maxWidth: 150 };

/** Everything in play that is no ally: a tile a card while they all fit, else a tile a group. */
export function restTiles(
  rest: Rect,
  groups: readonly { readonly kind: PlayGroup; readonly count: number }[],
  /** False while the game asks to choose among them: each then keeps a tile of its own, in a row that scrolls. */
  fold: boolean,
  /** The hero stands apart from the cards (`apartPlaces`), so they may have a column. */
  apart = false,
  /** The least a card may be and still lie among the other groups' cards. */
  size: TileSize = SMALL_TILE,
): RestTiles {
  const held = groups.filter((group) => group.count > 0);
  const rows = (apart && isColumn(rest) ? tileGrid : tileRows)(
    rest,
    held.reduce((sum, group) => sum + group.count, 0),
    size,
  );
  if (!rows.scrolls || !fold) return { mode: "cards", rows };
  // Each by how many pictures it holds, none under two thirds of an even share or too narrow to press.
  const room = rest.width - TILE_GAP * (held.length - 1);
  const total = held.reduce((sum, group) => sum + group.count, 0);
  const wanted = held.map((group) => Math.max((room / held.length) * 0.66, (room * group.count) / total));
  const least = Math.min(GROUP_LEAST, Math.floor(room / held.length));
  // What is over the least is shared out by those wishes.
  const over = wanted.map((width) => Math.max(0, width - least));
  const scale =
    (room - least * held.length) /
    Math.max(
      1,
      over.reduce((sum, width) => sum + width, 0),
    );
  let x = rest.x;
  return {
    mode: "groups",
    groups: held.map(({ kind }, index) => {
      const rect = { ...rest, x, width: Math.floor(least + over[index]! * scale) };
      x += rect.width + TILE_GAP;
      return { kind, rect };
    }),
  };
}
