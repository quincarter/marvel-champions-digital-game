/**
 * Where schemes standing in a row go (`BoardLayout.schemesAcross`): main scheme(s) first and wider, then the side
 * schemes, all one height. A pure function; `scenes/board/schemes.ts` draws it.
 */

import type { Rect } from "./layout.js";
import { sliceWithin } from "./play-area-row.js";
import { LARGE_TEXT_MIN_WIDTH, OFFSCREEN_FOCUS_STRIP, type LargeSchemeShape } from "./scheme-list-layout.js";

export const SCHEME_ACROSS_GAP = 10;
export const SCHEME_ACROSS_MAX_HEIGHT = 190;
/** A side scheme narrower than this leaves its name and meter too little room beside the card. */
export const SIDE_ACROSS_MIN_WIDTH = 200;
export const SIDE_ACROSS_MAX_WIDTH = 340;
/** How many side schemes wide a main scheme is. */
export const MAIN_ACROSS_RATIO = 1.6;
const MAIN_ACROSS_MIN_RATIO = 1.4;
/** Around a large card drawn beside its text: the frame inset, the rule and the text's own margins. */
const LARGE_GUTTER = 22;
const LARGE_CARD_MIN_WIDTH = 96;
/** A scheme card is printed sideways, 3.5 wide by 2.5 tall. */
const CARD_WIDTH_PER_HEIGHT = 3.5 / 2.5;

export interface SchemeRowAcross {
  /** Main schemes first, with the scroll at 0. */
  readonly slots: readonly Rect[];
  /** Whether the slots run past the rect's right edge, so the row scrolls sideways. */
  readonly scrolls: boolean;
  /** The Large schemes setting's card shape for every slot, or null for the usual row. */
  readonly shape: LargeSchemeShape | null;
}

/**
 * Slots side by side, `mains` first: centred in `rect` while they fit, else from its left edge for the row to scroll.
 */
export function placeAcross(
  rect: Rect,
  row: {
    readonly mains: number;
    readonly sides: number;
    readonly mainWidth: number;
    readonly sideWidth: number;
    readonly gap: number;
    readonly height: number;
  },
): { readonly slots: readonly Rect[]; readonly scrolls: boolean } {
  const { mains, sides, mainWidth, sideWidth, gap, height } = row;
  const total = mains * mainWidth + sides * sideWidth + gap * Math.max(0, mains + sides - 1);
  const scrolls = total > rect.width;
  let x = rect.x + (scrolls ? 0 : Math.floor((rect.width - total) / 2));
  const slots = Array.from({ length: mains + sides }, (_unused, index) => {
    const width = index < mains ? mainWidth : sideWidth;
    const slot: Rect = { x, y: rect.y, width, height };
    x += width + gap;
    return slot;
  });
  return { slots, scrolls };
}

export function schemeRowAcross(
  rect: Rect,
  input: {
    readonly mains: number;
    readonly sides: number;
    /** The Card size setting's factor: a larger one asks for wider schemes. */
    readonly scale?: number;
    readonly large?: boolean;
  },
): SchemeRowAcross {
  const { mains, sides } = input;
  const k = Math.max(1, input.scale ?? 1);
  const height = Math.min(rect.height, SCHEME_ACROSS_MAX_HEIGHT);
  const gaps = SCHEME_ACROSS_GAP * Math.max(0, mains + sides - 1);
  // A side scheme never so wide that a main scheme, held to the row's width, stops reading as the bigger one.
  const sideLimit = Math.floor(rect.width / MAIN_ACROSS_MIN_RATIO);

  let side = Math.floor((rect.width - gaps) / (sides + mains * MAIN_ACROSS_RATIO));
  side = Math.max(SIDE_ACROSS_MIN_WIDTH * k, Math.min(SIDE_ACROSS_MAX_WIDTH * k, side));
  let shape: LargeSchemeShape | null = null;
  if (input.large) {
    const card = Math.round((height - 6) * CARD_WIDTH_PER_HEIGHT);
    const wanted = card + LARGE_GUTTER + LARGE_TEXT_MIN_WIDTH;
    const cardWidth = Math.min(card, Math.min(wanted, sideLimit) - LARGE_GUTTER - LARGE_TEXT_MIN_WIDTH);
    if (cardWidth >= LARGE_CARD_MIN_WIDTH) {
      side = wanted;
      shape = { mode: "beside", cardWidth };
    }
  }
  side = Math.round(Math.min(side, sideLimit));
  const main = Math.round(Math.min(rect.width, side * MAIN_ACROSS_RATIO));

  const row = placeAcross(rect, { mains, sides, mainWidth: main, sideWidth: side, gap: SCHEME_ACROSS_GAP, height });
  return { ...row, shape };
}

/** How far apart hidden slots' focus strips are, as a share of how far apart the slots are: keeps their order. */
const OFFSCREEN_ORDER_SCALE = 0.05;

/**
 * Where a slot of a scrolled row is a pad and keyboard focus stop: its visible slice, or, wholly out of view, a thin
 * strip just past the edge it lies beyond, so the D-pad still moves to it (`focusSliceOf`, turned on its side).
 */
export function focusSliceAcross(slot: Rect, scrollX: number, area: Rect): Rect {
  const moved: Rect = { ...slot, x: slot.x - scrollX };
  const slice = sliceWithin(moved, area);
  if (slice) return slice;
  const right = area.x + area.width;
  const x =
    moved.x >= right
      ? right + (moved.x - right) * OFFSCREEN_ORDER_SCALE
      : area.x - OFFSCREEN_FOCUS_STRIP - (area.x - (moved.x + moved.width)) * OFFSCREEN_ORDER_SCALE;
  return { ...slot, x, width: OFFSCREEN_FOCUS_STRIP };
}
