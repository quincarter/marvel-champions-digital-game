/**
 * Where schemes lie as loose cards: a row of sideways cards (mains first), or, when full cards do not fit, the main
 * scheme large with the rest as small tiles beside it (under it in a wide low or a narrow rect). Pure geometry; the
 * rows are `SchemeListLayout`'s, so the schemes' own scrolling and focus work on them.
 */

import { t, tPlural } from "../i18n/translate.js";
import type { SchemePanel } from "./board-model.js";
import type { Rect } from "./layout.js";
import {
  LARGE_CARD_MAX_WIDTH,
  SCHEME_CARD_ASPECT,
  STACK_HEADER_HEIGHT,
  STACK_MAX_BEHIND,
  STACK_PEEK,
  type SchemeListLayout,
  type SchemeRowSlot,
  type SchemeStackLayout,
} from "./scheme-list-layout.js";
import type { SchemesExtent } from "./scenario-strip.js";
import { pictureColumns, schemeTiles, tilesAbreast } from "./tile-rows.js";

/** A full card with its lines under it, a tile with its lines on it, or a tile of its picture that counts what it has no room to say. */
export type LooseSchemeLook = "card" | "tile" | "picture";

export interface LooseSchemeRow extends SchemeRowSlot {
  readonly look: LooseSchemeLook;
  /** The picture. `rect` (the tap, focus and target rect) reaches below a full card by its bar's overhang. */
  readonly card: Rect;
  /** Where the lines go: under a full card, or on a tile above its name. */
  readonly lines: Rect;
}

export interface LooseSchemeLayout extends SchemeListLayout {
  readonly rows: readonly LooseSchemeRow[];
}

export interface LooseSchemeInput {
  readonly mains: number;
  readonly sides: number;
  /** The height of scheme `index`'s lines, drawn `width` wide on that look; 0 with none. */
  readonly linesHeight: (index: number, width: number, look: LooseSchemeLook) => number;
  /** The Large schemes setting: every scheme a full card as large as the zone holds, scrolling. */
  readonly large?: boolean;
  /**
   * The zone's height at the Standard Card size. The arrangement is chosen for that height and only sized for the
   * rect's, so a larger Card size never swaps to an arrangement with smaller cards.
   */
  readonly standardHeight?: number;
  /** The schemes lie at the right end of their mat (`schemesMirrored`): the main scheme goes in the outer corner. */
  readonly mirrored?: boolean;
  /**
   * The scenario strip lies beside the schemes: large cards keep to the outer edge, so the room they leave is in one
   * piece. Otherwise they are centred, so a card moves over whenever the strip starts or stops lying beside it.
   */
  readonly besideStrip?: boolean;
  /** An ultrawide table (`isWideTable`): whole cards in more than one row where one would leave the height empty. */
  readonly wide?: boolean;
}

/** The least rect around `rects`, less its top: what schemes lying there take of their zone. */
export const extentOf = (rects: readonly Rect[]): SchemesExtent => ({
  left: Math.min(...rects.map((each) => each.x)),
  right: Math.max(...rects.map((each) => each.x + each.width)),
  bottom: Math.max(...rects.map((each) => each.y + each.height)),
});

/**
 * How far the schemes reach in `rect`, for `placeStrip`: measured at the outer edge, where they are drawn once the
 * strip lies beside them (`StripPlace.beside`). A list that scrolls takes the whole of it.
 */
export function looseSchemesExtent(rect: Rect, input: Omit<LooseSchemeInput, "besideStrip">): SchemesExtent {
  const list = looseSchemeLayout(rect, { ...input, besideStrip: true });
  if (list.viewport) return extentOf([rect]);
  const mains = list.rows.filter((row) => row.kind === "main").map((row) => row.card);
  return {
    ...extentOf(list.rows.flatMap((row) => (row.lines.height > 0 ? [row.rect, row.lines] : [row.rect]))),
    main: mains.reduce((least, card) => (card.width < least.width ? card : least)),
  };
}

export const LOOSE_GAP = 14;
const TILE_GAP = 8;
/** How far the threat bar hangs below a full card. */
export const LOOSE_OVERHANG = 8;
const LINES_GAP = 4;
/** A side scheme's card beside the main one. */
const SIDE_SHARE = 0.93;
/** Narrower than this, a row of full cards gives way to tiles. */
export const LOOSE_FULL_MIN_WIDTH = 180;
const BIG_MIN_WIDTH = 130;
const BIG_MAX_WIDTH = 320;
const TILE_MIN_WIDTH = 150;
const TILE_MAX_WIDTH = 300;
const TILE_MIN_HEIGHT = 62;
const TILE_MAX_HEIGHT = 96;
/** A tile's name and threat bar under its lines. */
const TILE_FOOT = 56;
/** A rect this much wider than tall takes the main scheme as a strip over the tiles. */
const WIDE_LOW = 2.2;
/** A tile row has to show at least this much of itself for the tiles to scroll under a pinned main scheme. */
const TILE_ROOM = 72;
/** A scrolling viewport reaches this far past the zone, so a card's outline is not cut. */
const BLEED = 4;

const cardHeight = (width: number): number => Math.round(width * SCHEME_CARD_ASPECT);

/** The threat bar at the foot of a scheme's `rect`, wherever it is drawn. */
export function looseMeterRect(rect: Rect): Rect {
  const height = rect.width >= 220 ? 24 : rect.width >= 150 ? 20 : 16;
  const inset = Math.max(8, Math.round(rect.width * 0.05));
  return { x: rect.x + inset, y: rect.y + rect.height - height - 2, width: rect.width - inset * 2, height };
}

/** Whether a full card `width` wide, with its bar and its lines as they wrap at that width, stays within `height`. */
function fitsUnder(width: number, height: number, lines: (width: number) => number): boolean {
  // The card alone first: measuring lines is the costlier half.
  const card = cardHeight(width) + LOOSE_OVERHANG;
  if (card > height) return false;
  const under = lines(width);
  return card + (under > 0 ? under + LINES_GAP : 0) <= height;
}

/** The largest whole number from `max` down to `min` that `fits`, or 0. Lines wrap taller as a card narrows. */
function widest(max: number, min: number, fits: (width: number) => boolean): number {
  for (let width = Math.floor(max); width >= min && width > 0; width--) if (fits(width)) return width;
  return 0;
}

function fullCard(
  index: number,
  input: LooseSchemeInput,
  x: number,
  y: number,
  width: number,
): Omit<LooseSchemeRow, "pinned" | "scrollIndex"> & { readonly height: number } {
  const card: Rect = { x, y, width, height: cardHeight(width) };
  const rect: Rect = { ...card, height: card.height + LOOSE_OVERHANG };
  const under = input.linesHeight(index, width, "card");
  const lines: Rect = { x, y: rect.y + rect.height + LINES_GAP, width, height: under };
  return {
    index,
    kind: index < input.mains ? "main" : "side",
    look: "card",
    rect,
    card,
    lines,
    height: rect.height + (under > 0 ? LINES_GAP + under : 0),
  };
}

function tile(index: number, input: LooseSchemeInput, rect: Rect): Omit<LooseSchemeRow, "pinned" | "scrollIndex"> {
  const lines: Rect = {
    x: rect.x + 4,
    y: rect.y + 4,
    width: rect.width - 8,
    height: input.linesHeight(index, rect.width - 8, "tile"),
  };
  return { index, kind: index < input.mains ? "main" : "side", look: "tile", rect, card: rect, lines };
}

const fixed = (rows: readonly LooseSchemeRow[]): LooseSchemeLayout => ({
  rows,
  viewport: null,
  heights: [],
  scrolls: false,
});

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/** Every scheme a full card, one under the other, scrolling when they do not all fit. */
function column(rect: Rect, input: LooseSchemeInput): LooseSchemeLayout {
  const total = input.mains + input.sides;
  const fitted = widest(Math.min(LARGE_CARD_MAX_WIDTH, rect.width), 1, (width) =>
    Array.from({ length: total }, (_unused, index) => index).every((index) =>
      fitsUnder(width, rect.height, (at) => input.linesHeight(index, at, "card")),
    ),
  );
  // A zone too low for a card with all its lines still shows a readable one, and scrolls through the rest.
  const width = Math.max(fitted, Math.min(rect.width, BIG_MIN_WIDTH));
  const spare = rect.width - width;
  const x = rect.x + (input.besideStrip ? (input.mirrored ? spare : 0) : Math.floor(spare / 2));
  const cards: ReturnType<typeof fullCard>[] = [];
  let y = rect.y;
  for (let index = 0; index < total; index++) {
    const card = fullCard(index, input, x, y, width);
    cards.push(card);
    y += card.height + LOOSE_GAP;
  }
  const scrolls = y - LOOSE_GAP - rect.y > rect.height;
  const rows = cards.map(({ height: _height, ...card }, at) => ({
    ...card,
    pinned: !scrolls,
    scrollIndex: scrolls ? at : -1,
  }));
  if (!scrolls) return fixed(rows);
  const heights = cards.map(
    (card, at) => card.height + (at === 0 ? BLEED : 0) + (at === total - 1 ? BLEED : LOOSE_GAP),
  );
  return { rows, viewport: bleed(rect), heights, scrolls: true };
}

const bleed = (rect: Rect): Rect => ({
  x: rect.x - BLEED,
  y: rect.y - BLEED,
  width: rect.width + BLEED * 2,
  height: rect.height + BLEED * 2,
});

/** Which way the schemes lie, chosen for the zone at Standard Card size. */
type Arrangement =
  | { readonly kind: "row" }
  | { readonly kind: "beside"; readonly bigs: number; readonly columns: number; readonly tileWidth: number }
  | { readonly kind: "over"; readonly bigs: number; readonly pinned: boolean };

const rowShare = (input: LooseSchemeInput, index: number): number => (index < input.mains ? 1 : SIDE_SHARE);

/** The main card's width in a row of full cards, or 0 when the cards would be too small to read. */
function rowWidth(rect: Rect, input: LooseSchemeInput): number {
  const total = input.mains + input.sides;
  const indexes = Array.from({ length: total }, (_unused, index) => index);
  const shares = sum(indexes.map((index) => rowShare(input, index)));
  return widest(
    Math.min(LARGE_CARD_MAX_WIDTH, (rect.width - LOOSE_GAP * (total - 1)) / shares),
    total > 1 ? LOOSE_FULL_MIN_WIDTH : BIG_MIN_WIDTH,
    (main) =>
      indexes.every((index) =>
        fitsUnder(Math.floor(main * rowShare(input, index)), rect.height, (width) =>
          input.linesHeight(index, width, "card"),
        ),
      ),
  );
}

function row(rect: Rect, input: LooseSchemeInput): LooseSchemeLayout {
  const main = rowWidth(rect, input);
  const rows: LooseSchemeRow[] = [];
  let x = rect.x;
  for (let index = 0; index < input.mains + input.sides; index++) {
    const width = Math.floor(main * rowShare(input, index));
    const { height: _height, ...card } = fullCard(index, input, x, rect.y, width);
    rows.push({ ...card, pinned: true, scrollIndex: -1 });
    x += width + LOOSE_GAP;
  }
  return fixed(rows);
}

function tileColumns(width: number, count: number): { readonly columns: number; readonly tileWidth: number } {
  const columns = Math.max(1, Math.min(count, Math.floor((width + TILE_GAP) / (TILE_MIN_WIDTH + TILE_GAP))));
  return { columns, tileWidth: Math.min(TILE_MAX_WIDTH, Math.floor((width - TILE_GAP * (columns - 1)) / columns)) };
}

/** `indexes` as tiles from `area`'s top left, `columns` across, scrolling past its height. */
function tileGrid(
  area: Rect,
  input: LooseSchemeInput,
  indexes: readonly number[],
  { columns, tileWidth: width }: { readonly columns: number; readonly tileWidth: number },
): {
  readonly rows: readonly LooseSchemeRow[];
  readonly heights: readonly number[];
  readonly scrolls: boolean;
} {
  if (indexes.length === 0) return { rows: [], heights: [], scrolls: false };
  const count = Math.ceil(indexes.length / columns);
  const base = Math.max(
    TILE_MIN_HEIGHT,
    Math.min(TILE_MAX_HEIGHT, Math.floor((area.height - TILE_GAP * (count - 1)) / count)),
  );
  const tall = (index: number): number => {
    const lines = input.linesHeight(index, width - 8, "tile");
    return Math.max(base, lines > 0 ? lines + TILE_FOOT : 0);
  };
  const lineHeights = Array.from({ length: count }, (_unused, line) =>
    Math.max(...indexes.slice(line * columns, (line + 1) * columns).map(tall)),
  );
  const scrolls = sum(lineHeights) + TILE_GAP * (count - 1) > area.height;
  const rows: LooseSchemeRow[] = [];
  let y = area.y;
  lineHeights.forEach((height, line) => {
    indexes.slice(line * columns, (line + 1) * columns).forEach((index, at) => {
      const rect = { x: area.x + at * (width + TILE_GAP), y, width, height };
      rows.push({ ...tile(index, input, rect), pinned: !scrolls, scrollIndex: scrolls ? line : -1 });
    });
    y += height + TILE_GAP;
  });
  const heights = scrolls
    ? lineHeights.map((height, line) => height + (line === 0 ? BLEED : 0) + (line === count - 1 ? BLEED : TILE_GAP))
    : [];
  return { rows, heights, scrolls };
}

/** A scheme as a tile of its picture at `rect`: it counts the lines it has no room for, so they never set its size. */
function pictureTile(index: number, input: LooseSchemeInput, rect: Rect): LooseSchemeRow {
  const lines: Rect = { x: rect.x + 4, y: rect.y + 4, width: rect.width - 8, height: 0 };
  const kind = index < input.mains ? "main" : "side";
  return { index, kind, look: "picture", rect, card: rect, lines, pinned: true, scrollIndex: -1 };
}

/** The width of each large main card with tiles beside, no wider than `cap`; 0 where it would be too small. */
function bigWidth(rect: Rect, input: LooseSchemeInput, bigs: number, cap: number): number {
  return widest(Math.min(BIG_MAX_WIDTH, cap), BIG_MIN_WIDTH, (width) =>
    Array.from({ length: bigs }, (_unused, index) => index).every((index) =>
      fitsUnder(width, rect.height, (at) => input.linesHeight(index, at, "card")),
    ),
  );
}

/** The main scheme(s) large with the tiles beside them, or null where that leaves no room for either. */
function besideArrangement(rect: Rect, input: LooseSchemeInput): Arrangement | null {
  const total = input.mains + input.sides;
  const twoMains = input.mains > 1 && rect.width >= input.mains * LOOSE_FULL_MIN_WIDTH + TILE_MIN_WIDTH + LOOSE_GAP * 2;
  const bigs = twoMains ? input.mains : 1;
  const room = rect.width - (total > bigs ? TILE_MIN_WIDTH + LOOSE_GAP : 0) - LOOSE_GAP * (bigs - 1);
  const width = bigWidth(rect, input, bigs, room / bigs);
  if (width === 0) return null;
  return { kind: "beside", bigs, ...tileColumns(rect.width - bigs * (width + LOOSE_GAP), total - bigs) };
}

/**
 * The main scheme(s) large with every side scheme in view beside them: with its lines, or as a tile of its picture where
 * those would scroll. That is decided for `standard`, the zone at Standard Card size.
 */
function beside(
  rect: Rect,
  standard: Rect,
  input: LooseSchemeInput,
  arrangement: Extract<Arrangement, { kind: "beside" }>,
): LooseSchemeLayout {
  const lined = besideWithLines(rect, input, arrangement);
  const usual = besideWithLines(standard, input, arrangement);
  if (!usual.scrolls) return lined;
  const { bigs } = arrangement;
  const tiles = input.mains + input.sides - bigs;
  const beyond = (zone: Rect, layout: LooseSchemeLayout): Rect => {
    const last = layout.rows[bigs - 1]!.rect;
    const x = last.x + last.width + LOOSE_GAP;
    return { ...zone, x, width: zone.x + zone.width - x };
  };
  const columns = pictureColumns(beyond(standard, usual), tiles);
  if (columns === 0) return lined;
  const slots = tilesAbreast(beyond(rect, lined), tiles, columns);
  return fixed([...lined.rows.slice(0, bigs), ...slots.map((slot, at) => pictureTile(bigs + at, input, slot))]);
}

function besideWithLines(
  rect: Rect,
  input: LooseSchemeInput,
  arrangement: Extract<Arrangement, { kind: "beside" }>,
): LooseSchemeLayout {
  const { bigs, columns, tileWidth } = arrangement;
  const tiles = input.mains + input.sides - bigs;
  // A taller zone grows the main card only into room the tiles leave, so they never get narrower.
  const span = tiles > 0 ? columns * tileWidth + TILE_GAP * (columns - 1) + LOOSE_GAP : 0;
  const width = bigWidth(rect, input, bigs, (rect.width - span - LOOSE_GAP * (bigs - 1)) / bigs);
  const big: LooseSchemeRow[] = Array.from({ length: bigs }, (_unused, index) => {
    const { height: _height, ...card } = fullCard(index, input, rect.x + index * (width + LOOSE_GAP), rect.y, width);
    return { ...card, pinned: true, scrollIndex: -1 };
  });
  const left = rect.x + bigs * (width + LOOSE_GAP);
  const area: Rect = { x: left, y: rect.y, width: rect.x + rect.width - left, height: rect.height };
  const indexes = Array.from({ length: tiles }, (_unused, at) => bigs + at);
  const grid = tileGrid(area, input, indexes, arrangement);
  return {
    rows: [...big, ...grid.rows],
    viewport: grid.scrolls ? bleed(area) : null,
    heights: grid.heights,
    scrolls: grid.scrolls,
  };
}

/** The strips the main scheme(s) make across the top, and what is left under them. */
function strips(rect: Rect, input: LooseSchemeInput, bigs: number) {
  const total = input.mains + input.sides;
  const width = Math.floor((rect.width - LOOSE_GAP * (bigs - 1)) / bigs);
  const usual = Math.max(
    TILE_MIN_HEIGHT,
    Math.min(cardHeight(width), Math.round(Math.min(160, rect.height * (total > bigs ? 0.48 : 1)))),
  );
  const height = Math.max(
    usual,
    ...Array.from({ length: bigs }, (_unused, index) => {
      const lines = input.linesHeight(index, width - 8, "tile");
      return lines > 0 ? lines + TILE_FOOT : 0;
    }),
  );
  const top = rect.y + height + TILE_GAP;
  const area: Rect = { x: rect.x, y: top, width: rect.width, height: rect.y + rect.height - top };
  return { width, height, area };
}

function overArrangement(rect: Rect, input: LooseSchemeInput): Arrangement {
  const bigs = rect.width >= input.mains * 240 ? input.mains : 1;
  const { height, area } = strips(rect, input, bigs);
  const pinned = input.mains + input.sides === bigs ? height <= rect.height : area.height >= TILE_ROOM;
  return { kind: "over", bigs, pinned };
}

/** Every scheme as a tile of its picture, the main one(s) over the rest, or null where they do not all show. */
function allPictures(rect: Rect, input: LooseSchemeInput): LooseSchemeLayout | null {
  const { mains, sides, together } = schemeTiles(rect, input.mains, input.sides);
  if (together || mains.scrolls || sides.scrolls) return null;
  return fixed([...mains.slots, ...sides.slots].map((slot, index) => pictureTile(index, input, slot)));
}

/** The main scheme(s) as strips over the tiles; everything scrolls where not even one row of tiles fits under them. */
function over(
  rect: Rect,
  standard: Rect,
  input: LooseSchemeInput,
  { bigs, pinned }: { bigs: number; pinned: boolean },
): LooseSchemeLayout {
  const laid = overWithLines(rect, input, { bigs, pinned });
  const usual = overWithLines(standard, input, { bigs, pinned });
  return usual.scrolls && allPictures(standard, input) ? (allPictures(rect, input) ?? laid) : laid;
}

function overWithLines(
  rect: Rect,
  input: LooseSchemeInput,
  { bigs, pinned }: { bigs: number; pinned: boolean },
): LooseSchemeLayout {
  const total = input.mains + input.sides;
  if (pinned) {
    const { width, height, area } = strips(rect, input, bigs);
    const big = Array.from({ length: bigs }, (_unused, index) =>
      tile(index, input, { x: rect.x + index * (width + LOOSE_GAP), y: rect.y, width, height }),
    );
    const rest = Array.from({ length: total - bigs }, (_unused, at) => bigs + at);
    const grid = tileGrid(area, input, rest, tileColumns(area.width, rest.length));
    return {
      rows: [...big.map((item) => ({ ...item, pinned: true, scrollIndex: -1 })), ...grid.rows],
      viewport: grid.scrolls ? bleed(area) : null,
      heights: grid.heights,
      scrolls: grid.scrolls,
    };
  }
  // Not even that: the whole list scrolls as one column of strips.
  let y = rect.y;
  const rows: LooseSchemeRow[] = [];
  const heights: number[] = [];
  for (let index = 0; index < total; index++) {
    const lines = input.linesHeight(index, rect.width - 8, "tile");
    const tall = Math.max(TILE_MIN_HEIGHT, lines > 0 ? lines + TILE_FOOT : 0);
    rows.push({
      ...tile(index, input, { x: rect.x, y, width: rect.width, height: tall }),
      pinned: false,
      scrollIndex: index,
    });
    heights.push(tall + (index === 0 ? BLEED : 0) + (index === total - 1 ? BLEED : TILE_GAP));
    y += tall + TILE_GAP;
  }
  return { rows, viewport: bleed(rect), heights, scrolls: y - TILE_GAP - rect.y > rect.height };
}

function arrange(rect: Rect, input: LooseSchemeInput): Arrangement {
  if (rowWidth(rect, input) > 0) return { kind: "row" };
  const wideLow = rect.width >= rect.height * WIDE_LOW;
  return (wideLow ? null : besideArrangement(rect, input)) ?? overArrangement(rect, input);
}

/**
 * Every scheme a full card: the main one(s) as large as the height lets them, the side schemes beside them in as many rows
 * as draws those largest. Null where one row of all of them draws the side schemes as large.
 */
function cardRows(rect: Rect, input: LooseSchemeInput): LooseSchemeLayout | null {
  const { mains, sides } = input;
  const range = (count: number, from = 0): number[] => Array.from({ length: count }, (_unused, at) => from + at);
  const sideLines = (width: number): number =>
    Math.max(...range(sides, mains).map((index) => input.linesHeight(index, width, "card")));
  let best = { columns: 0, side: Math.floor(rowWidth(rect, input) * SIDE_SHARE) };
  for (let lines = 2; lines <= sides; lines++) {
    const columns = Math.ceil(sides / lines);
    const most = (rect.width - LOOSE_GAP * (mains + columns - 1)) / (mains / SIDE_SHARE + columns);
    const high = (rect.height - LOOSE_GAP * (lines - 1)) / lines;
    const side = widest(Math.min(LARGE_CARD_MAX_WIDTH, most), LOOSE_FULL_MIN_WIDTH, (width) =>
      fitsUnder(width, high, sideLines),
    );
    if (side > best.side) best = { columns, side };
  }
  const { columns, side } = best;
  if (columns === 0) return null;
  const room = (rect.width - columns * (side + LOOSE_GAP) - LOOSE_GAP * (mains - 1)) / mains;
  const main = widest(Math.min(LARGE_CARD_MAX_WIDTH, room), side, (width) =>
    range(mains).every((index) => fitsUnder(width, rect.height, (at) => input.linesHeight(index, at, "card"))),
  );
  if (main === 0) return null;
  const left = rect.x + mains * (main + LOOSE_GAP);
  const under = sideLines(side);
  const step = cardHeight(side) + LOOSE_OVERHANG + (under > 0 ? under + LINES_GAP : 0) + LOOSE_GAP;
  const cards = [
    ...range(mains).map((index) => fullCard(index, input, rect.x + index * (main + LOOSE_GAP), rect.y, main)),
    ...range(sides).map((at) =>
      fullCard(
        mains + at,
        input,
        left + (at % columns) * (side + LOOSE_GAP),
        rect.y + Math.floor(at / columns) * step,
        side,
      ),
    ),
  ];
  return fixed(cards.map(({ height: _height, ...card }) => ({ ...card, pinned: true, scrollIndex: -1 })));
}

/** `rect` as tall as it is at Standard Card size. */
const atStandard = (rect: Rect, height = rect.height): Rect => ({ ...rect, height: Math.min(rect.height, height) });

export function looseSchemeLayout(rect: Rect, input: LooseSchemeInput): LooseSchemeLayout {
  if (input.large) return column(rect, input);
  const packed = input.wide && input.sides > 1 ? cardRows(rect, input) : null;
  if (packed) return input.mirrored ? mainsAtRight(rect, packed, input.mains) : packed;
  const standard = atStandard(rect, input.standardHeight);
  const arrangement = arrange(standard, input);
  if (arrangement.kind === "over") return over(rect, standard, input, arrangement);
  const laid = arrangement.kind === "row" ? row(rect, input) : beside(rect, standard, input, arrangement);
  if (!input.mirrored) return laid;
  return mainsAtRight(rect, laid, arrangement.kind === "row" ? input.mains : arrangement.bigs);
}

/** Whether the schemes lie on the far side of the villain from where they usually do. */
export const schemesMirrored = (zones: { readonly threat: Rect | null; readonly villain?: Rect | null }): boolean =>
  Boolean(zones.threat && zones.villain && zones.threat.x > zones.villain.x);

/**
 * The side of the schemes' zone that faces the table's middle, where a column beside them goes. With no villain zone to
 * say which end of its mat this is, the half of the screen the zone lies in does.
 */
export function schemesInnerSide(
  zones: { readonly threat: Rect | null; readonly villain?: Rect | null },
  zone: Rect,
  screenWidth: number,
): "left" | "right" {
  if (zones.villain) return schemesMirrored(zones) ? "left" : "right";
  return zone.x + zone.width / 2 <= screenWidth / 2 ? "right" : "left";
}

const movedBy = (rect: Rect, dx: number): Rect => ({ ...rect, x: rect.x + dx });

/**
 * The main schemes and the side schemes' group (`schemesPlaces`) turned round in `area`: the main ones in its outer
 * corner, in their own order, and the group on the other side of them.
 */
export function schemesTurned<Places extends { readonly mains: readonly Rect[]; readonly sides: Rect | null }>(
  area: Rect,
  places: Places,
): Places {
  const end = area.x + area.width;
  const dx = end - Math.max(...places.mains.map((main) => main.x + main.width));
  const { sides } = places;
  return {
    ...places,
    mains: places.mains.map((main) => movedBy(main, dx)),
    sides: sides && { ...sides, x: area.x + end - sides.x - sides.width },
  };
}

/**
 * `laid`, whose first `mains` rows lead at the left, with those at the right end of `rect` and the rest against them.
 * The order inside each of the two stays.
 */
function mainsAtRight(rect: Rect, laid: LooseSchemeLayout, mains: number): LooseSchemeLayout {
  const lead = laid.rows.slice(0, mains);
  const rest = laid.rows.slice(mains);
  if (lead.length === 0) return laid;
  const span = (rows: readonly LooseSchemeRow[]): { readonly left: number; readonly right: number } => ({
    left: Math.min(...rows.map((each) => each.rect.x)),
    right: Math.max(...rows.map((each) => each.rect.x + each.rect.width)),
  });
  const leading = span(lead);
  const leadDx = rect.x + rect.width - leading.right;
  const restDx = rest.length > 0 ? leading.left + leadDx - LOOSE_GAP - span(rest).right : 0;
  const rows = laid.rows.map((item, at) => {
    const dx = at < mains ? leadDx : restDx;
    return { ...item, rect: movedBy(item.rect, dx), card: movedBy(item.card, dx), lines: movedBy(item.lines, dx) };
  });
  if (!laid.viewport) return { ...laid, rows };
  const { left, right } = span(rest);
  return { ...laid, rows, viewport: { ...laid.viewport, x: left + restDx - BLEED, width: right - left + BLEED * 2 } };
}

/**
 * The Stack schemes setting on loose cards: `schemeStackLayout`'s header and name bands, over a front card sized as a
 * lone loose card. `lines` is the tallest scheme's, so a flip does not resize the card. A low zone shows fewer bands;
 * null where not even a lone card and its lines fit, and the schemes are listed instead.
 */
export function looseStackLayout(
  rect: Rect,
  count: number,
  lines: (width: number) => number,
  standardHeight?: number,
): SchemeStackLayout | null {
  const header: Rect = { x: rect.x, y: rect.y, width: rect.width, height: STACK_HEADER_HEIGHT };
  const most = Math.max(0, Math.min(STACK_MAX_BEHIND, count - 1));
  const topUnder = (bands: number): number => header.y + header.height + 2 + bands * STACK_PEEK;
  /** The most bands a zone `height` tall shows over a card at least `min` wide, and that card's width. */
  const fit = (height: number, min: number): { readonly bands: number; readonly width: number } | null => {
    for (let bands = most; bands >= 0; bands--) {
      const room = rect.y + height - topUnder(bands);
      const width = widest(Math.min(LARGE_CARD_MAX_WIDTH, rect.width), min, (at) => fitsUnder(at, room, lines));
      if (width > 0) return { bands, width };
    }
    return null;
  };
  const standard = fit(atStandard(rect, standardHeight).height, Math.min(rect.width, BIG_MIN_WIDTH));
  if (!standard) return null;
  const { bands, width } = fit(rect.height, standard.width)!;
  const top = topUnder(bands);
  const x = rect.x + Math.floor((rect.width - width) / 2);
  const front = { x, y: top, width, height: cardHeight(width) + LOOSE_OVERHANG };
  const behind = Array.from({ length: bands }, (_unused, at) => {
    const depth = at + 1;
    const inset = Math.min(depth * 8, width / 4);
    const card = { x: x + inset, y: top - depth * STACK_PEEK, width: width - inset * 2, height: cardHeight(width) };
    return { card, peek: { ...card, height: STACK_PEEK } };
  });
  return { header, front: { rect: front, shape: { mode: "foot", cardWidth: width } }, behind };
}

/**
 * The lines for the icons a scheme has, leaving out what its other lines already say: a "Crisis" in the subtitle, and
 * acceleration on a main scheme, whose "+N per round" counts it.
 */
export function looseIconLines(
  scheme: Pick<SchemePanel, "icons" | "subtitle" | "perRound">,
  lang?: Parameters<typeof t>[2],
): readonly string[] {
  return (scheme.icons ?? []).flatMap(({ icon, count }) => {
    if (icon === "hazard") return [tPlural("scheme.icon.hazard", count, {}, lang)];
    if (icon === "acceleration") return scheme.perRound ? [] : [tPlural("scheme.icon.acceleration", count, {}, lang)];
    const crisis = t("board.subtitle.crisis", {}, lang);
    return scheme.subtitle.includes(crisis) ? [] : [crisis];
  });
}
