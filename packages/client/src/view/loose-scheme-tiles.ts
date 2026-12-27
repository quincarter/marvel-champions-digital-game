/**
 * Loose schemes standing in one low row (`BoardLayout.schemesAcross` on loose cards): tiles side by side, main
 * scheme(s) first and wider, each showing the card's art with its name and threat bar along the foot. Pure geometry;
 * `scenes/board/loose/schemes.ts` draws it.
 */

import type { Rect } from "./layout.js";

export const TILE_ROW_GAP = 14;
export const TILE_ROW_MAX_HEIGHT = 190;
export const SIDE_TILE_MIN_WIDTH = 220;
export const SIDE_TILE_MAX_WIDTH = 360;
export const MAIN_TILE_MAX_WIDTH = 460;
/** How many side tiles wide a main tile is. */
const MAIN_TILE_RATIO = 1.25;

export interface SchemeTileRow {
  /** Main schemes first, with the scroll at 0. */
  readonly slots: readonly Rect[];
  /** Whether the slots run past the rect's right edge, so the row scrolls sideways. */
  readonly scrolls: boolean;
}

export function looseSchemeTiles(
  rect: Rect,
  input: { readonly mains: number; readonly sides: number; /** The Card size setting's factor. */ scale?: number },
): SchemeTileRow {
  const { mains, sides } = input;
  const k = Math.max(1, input.scale ?? 1);
  const count = mains + sides;
  const height = Math.min(rect.height, TILE_ROW_MAX_HEIGHT);
  const gaps = TILE_ROW_GAP * Math.max(0, count - 1);
  const share = Math.floor((rect.width - gaps) / (sides + mains * MAIN_TILE_RATIO));
  const side = Math.min(rect.width, Math.max(SIDE_TILE_MIN_WIDTH * k, Math.min(SIDE_TILE_MAX_WIDTH * k, share)));
  const main = Math.round(Math.min(rect.width, MAIN_TILE_MAX_WIDTH * k, side * MAIN_TILE_RATIO));
  const total = mains * main + sides * Math.round(side) + gaps;
  const scrolls = total > rect.width;
  let x = rect.x + (scrolls ? 0 : Math.floor((rect.width - total) / 2));
  const slots = Array.from({ length: count }, (_unused, index) => {
    const width = index < mains ? main : Math.round(side);
    const slot: Rect = { x, y: rect.y, width, height };
    x += width + TILE_ROW_GAP;
    return slot;
  });
  return { slots, scrolls };
}

/** A part of a scan, as fractions of its width and height. */
export interface ArtWindow {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Where a scheme's picture is on its printed face. The printed template goes by card type: a main scheme stage (both
 * sides, the Core Set's second style too) has its art right of the text box, under the title; a side scheme, a player's
 * included, has it left of the text box, under the title banner and above the icons in the foot corner.
 */
export const MAIN_SCHEME_ART: ArtWindow = { x: 0.565, y: 0.18, width: 0.41, height: 0.74 };
export const SIDE_SCHEME_ART: ArtWindow = { x: 0.012, y: 0.18, width: 0.415, height: 0.62 };

/** How far down the art window a low tile's cut sits: faces are above the middle. */
export const TILE_ART_FOCUS = 0.3;

/** A scheme scan is printed sideways; anything else is not the template the windows above describe. */
export const isSidewaysScan = (width: number, height: number): boolean => width > height * 1.2;

/**
 * The part of a `source` scan's `window` that fills `rect` without stretching, and the scale it is drawn at. All in the
 * scan's own pixels.
 */
export function windowCrop(
  source: { readonly width: number; readonly height: number },
  window: ArtWindow,
  rect: Rect,
  focusY = TILE_ART_FOCUS,
): { readonly crop: Rect; readonly scale: number } {
  const whole = {
    x: window.x * source.width,
    y: window.y * source.height,
    width: window.width * source.width,
    height: window.height * source.height,
  };
  const scale = Math.max(rect.width / whole.width, rect.height / whole.height);
  const width = Math.min(whole.width, rect.width / scale);
  const height = Math.min(whole.height, rect.height / scale);
  const crop = {
    x: whole.x + (whole.width - width) / 2,
    y: whole.y + (whole.height - height) * focusY,
    width,
    height,
  };
  return { crop, scale };
}

/** One line a tile wants to show over its picture. */
export interface TileLine {
  /** The width it would take with nothing to limit it; left out, it takes its whole column. */
  readonly natural?: number;
  readonly height: (width: number) => number;
  /** Shown before the others are, when not all of them fit. */
  readonly must?: boolean;
}

const LINE_GAP = 3;
/** Narrower than this, a tile's lines stay in one column. */
const TWO_COLUMNS_MIN_WIDTH = 300;

/**
 * Where the lines go in `area`, the part of a tile above its name: top down in one column, or in two where one is too
 * short for them all. A line with no room is null (it is still in Inspect); the `must` ones are placed first.
 */
export function tileLineSlots(area: Rect, lines: readonly TileLine[]): readonly (Rect | null)[] {
  const place = (columns: number): { readonly slots: (Rect | null)[]; readonly left: number } => {
    const width = Math.floor((area.width - LINE_GAP * (columns - 1)) / columns);
    const taken = lines.map((line) => Math.min(width, line.natural ?? width));
    const heights = lines.map((line, index) => line.height(taken[index]!));
    const kept = new Set<number>();
    const used = Array.from({ length: columns }, () => 0);
    const order = lines
      .map((_line, index) => index)
      .sort((a, b) => Number(!!lines[b]!.must) - Number(!!lines[a]!.must));
    const column = new Map<number, number>();
    for (const index of order) {
      const at = used.findIndex((y) => y + heights[index]! <= area.height);
      if (at < 0) continue;
      kept.add(index);
      column.set(index, at);
      used[at]! += heights[index]! + LINE_GAP;
    }
    // Drawn in the lines' own order, whichever were placed first.
    const next = Array.from({ length: columns }, () => area.y);
    const slots = lines.map((_line, index): Rect | null => {
      if (!kept.has(index)) return null;
      const at = column.get(index)!;
      const slot = { x: area.x + at * (width + LINE_GAP), y: next[at]!, width: taken[index]!, height: heights[index]! };
      next[at]! += heights[index]! + LINE_GAP;
      return slot;
    });
    return { slots, left: lines.length - kept.size };
  };
  const one = place(1);
  if (one.left === 0 || area.width < TWO_COLUMNS_MIN_WIDTH) return one.slots;
  const two = place(2);
  return two.left < one.left ? two.slots : one.slots;
}
