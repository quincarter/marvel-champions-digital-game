/**
 * Long-press Peek (issue #1117, Settings ▸ Cards ▸ Long press): with it on, holding a finger on a table card shows the
 * card enlarged just above the finger, and lifting the finger puts it away, instead of opening Inspect. The same
 * popover the desktop hover and the held-Y zoom use (`ui/card-hover-preview.ts`); this file only answers how tall it
 * is and where it goes, so the finger and the hand holding the phone never sit over the card's text.
 */
import type { FormFactor, Rect } from "./layout.js";

/**
 * Whether Settings shows the "Long press on a card" row: on a phone or a tablet, and on a desktop-sized screen that
 * can be touched (a touch laptop, a large tablet), where a finger can hold a card. A mouse-only desktop has no long
 * press to set.
 */
export function longPressRowShown(formFactor: FormFactor, maxTouchPoints: number): boolean {
  return formFactor !== "desktop" || maxTouchPoints > 0;
}

/** Room left between the touch point and the card's bottom edge: a fingertip's pad reaches about this far above it. */
export const PEEK_FINGER_GAP = 36;
/** Room left between the touch point and the card's near side, when it goes beside the finger instead. */
export const PEEK_SIDE_GAP = 28;
/** The card is never drawn taller than this share of the screen, so a little of the table stays in view around it. */
export const PEEK_MAX_SHARE = 0.8;
/** Nor shorter than this share, when the finger is too near the top for a card above it: it then goes beside. */
export const PEEK_MIN_SHARE = 0.55;
const MARGIN = 8;

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Height of the room above the finger, inside the area's margin. */
function roomAbove(point: Point, area: Rect, margin: number): number {
  return point.y - PEEK_FINGER_GAP - (area.y + margin);
}

/**
 * How tall the peeked card is drawn: as much of the room above the finger as it can take (up to `PEEK_MAX_SHARE` of
 * the area), and never less than `PEEK_MIN_SHARE` of it, when the room above is too small to read a card in. The
 * popover keeps the card's shape and fits it to the area's width itself.
 */
export function peekMinHeight(point: Point, area: Rect, margin: number = MARGIN): number {
  const above = roomAbove(point, area, margin);
  return Math.min(area.height * PEEK_MAX_SHARE, Math.max(above, area.height * PEEK_MIN_SHARE));
}

/**
 * Where the peeked card's top-left goes: centred over the finger with its bottom `PEEK_FINGER_GAP` above it when it
 * fits there; otherwise beside the finger, on whichever side has room (the right first), centred on it vertically.
 * Clamped inside the area last, so it never leaves the screen.
 */
export function peekPlacement(
  point: Point,
  size: { readonly width: number; readonly height: number },
  area: Rect,
  margin: number = MARGIN,
): { x: number; y: number } {
  const left = area.x + margin;
  const right = area.x + area.width - margin;
  const top = area.y + margin;
  const bottom = area.y + area.height - margin;
  const clampX = (x: number): number => Math.max(left, Math.min(x, Math.max(left, right - size.width)));
  const clampY = (y: number): number => Math.max(top, Math.min(y, Math.max(top, bottom - size.height)));
  if (size.height <= roomAbove(point, area, margin)) {
    return { x: clampX(point.x - size.width / 2), y: point.y - PEEK_FINGER_GAP - size.height };
  }
  const besideRight = point.x + PEEK_SIDE_GAP;
  const besideLeft = point.x - PEEK_SIDE_GAP - size.width;
  const fitsRight = besideRight + size.width <= right;
  const fitsLeft = besideLeft >= left;
  // Neither side clears the finger: take the roomier one and let the clamp keep it on screen.
  const x = fitsRight
    ? besideRight
    : fitsLeft
      ? besideLeft
      : right - point.x >= point.x - left
        ? besideRight
        : besideLeft;
  return { x: clampX(x), y: clampY(point.y - size.height / 2) };
}
