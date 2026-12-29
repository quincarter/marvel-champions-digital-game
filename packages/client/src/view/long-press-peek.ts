/**
 * Long-press Peek (issue #1117, Settings ▸ Cards ▸ Long press): with it on, holding a finger on a table card shows the
 * card enlarged just above the finger, and lifting the finger puts it away, instead of opening Inspect. The same
 * popover the desktop hover and the held-Y zoom use (`ui/card-hover-preview.ts`); this file only answers how large it
 * is and where it goes, so the finger and the hand holding the phone never sit over the card. Its size is its own:
 * the desktop "Card size on hover" setting plays no part.
 *
 * The finger's pad covers a zone around the touch point (`fingerZone`). The card goes in the largest of the four
 * regions around that zone (above, below, left, right), preferring above, as the issue asks, whenever a readable card
 * fits there.
 */
import { HOVER_BASE_LONG_SIDE, HOVER_MIN_GROWTH } from "./card-hover.js";
import type { FormFactor, Rect } from "./layout.js";

/** Room left between the touch point and the card's bottom edge: a fingertip's pad reaches about this far above it. */
export const PEEK_FINGER_GAP = 36;
/** Room left below the touch point, when the card has to go under the finger. */
export const PEEK_BELOW_GAP = 32;
/** Room left between the touch point and the card's near side, when it goes beside the finger instead. */
export const PEEK_SIDE_GAP = 28;
/** The card is never drawn taller than this share of the screen, so a little of the table stays in view around it, unless it could not be read then. */
export const PEEK_MAX_SHARE = 0.8;
/** Above the finger wins whenever a card at least this share of the screen's height, and readable, fits there. */
export const PEEK_ABOVE_SHARE = 0.4;
export const PEEK_MARGIN = 8;
/** An upright card's width over its height. */
const UPRIGHT = 5 / 7;
/** The shortest upright card a Peek is worth: a hand card grown by `HOVER_MIN_GROWTH`. Smaller cannot be read. */
export const PEEK_LEAST_HEIGHT = HOVER_BASE_LONG_SIDE * HOVER_MIN_GROWTH;

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Size {
  readonly width: number;
  readonly height: number;
}

type Side = "above" | "below" | "right" | "left";
const SIDES: readonly Side[] = ["above", "below", "right", "left"];

/**
 * Whether Settings shows the "Long press on a card" row: on a phone or a tablet, and on a desktop-sized screen that
 * can be touched (a touch laptop, a large tablet), where a finger can hold a card. A mouse-only desktop has no long
 * press to set.
 */
export function longPressRowShown(formFactor: FormFactor, maxTouchPoints: number): boolean {
  return formFactor !== "desktop" || maxTouchPoints > 0;
}

/** The part of the screen the finger covers, which the card must never overlap. */
export function fingerZone(point: Point): Rect {
  return {
    x: point.x - PEEK_SIDE_GAP,
    y: point.y - PEEK_FINGER_GAP,
    width: PEEK_SIDE_GAP * 2,
    height: PEEK_FINGER_GAP + PEEK_BELOW_GAP,
  };
}

/** The free region on one side of the finger, inside the area's margin. */
function region(side: Side, point: Point, area: Rect, margin: number): Rect {
  const left = area.x + margin;
  const right = area.x + area.width - margin;
  const top = area.y + margin;
  const bottom = area.y + area.height - margin;
  const zone = fingerZone(point);
  const clampH = (from: number, to: number) => Math.max(0, to - from);
  switch (side) {
    case "above":
      return { x: left, y: top, width: right - left, height: clampH(top, zone.y) };
    case "below":
      return { x: left, y: zone.y + zone.height, width: right - left, height: clampH(zone.y + zone.height, bottom) };
    case "right":
      return { x: zone.x + zone.width, y: top, width: clampH(zone.x + zone.width, right), height: bottom - top };
    case "left":
      return { x: left, y: top, width: clampH(left, zone.x), height: bottom - top };
  }
}

/** The largest card of `ratio` (width / height) whose card plus `extra` (its state strip or meter) fits in `room`. */
function fitCard(room: Size, ratio: number, extra: number, maxHeight: number): Size {
  const height = Math.max(0, Math.min(maxHeight, room.height - extra, room.width / ratio));
  return { width: height * ratio, height };
}

/**
 * The card's own size (without its strip): above the finger when a readable card at least `PEEK_ABOVE_SHARE` of the
 * screen fits there, else as large as any side of the finger allows. `ratio` is the scan's width over its height; `extra` is the
 * height of the state strip or meter drawn under it, which has to fit too.
 */
export function peekCardSize(point: Point, ratio: number, extra: number, area: Rect, margin = PEEK_MARGIN): Size {
  const r = ratio > 0 ? ratio : 0.716;
  const maxHeight = Math.max(area.height * PEEK_MAX_SHARE, PEEK_LEAST_HEIGHT);
  const fits = SIDES.map((side) => fitCard(region(side, point, area, margin), r, extra, maxHeight));
  const above = fits[0]!;
  if (above.height >= Math.max(area.height * PEEK_ABOVE_SHARE, PEEK_LEAST_HEIGHT)) return above;
  return fits.reduce((best, size) => (size.height > best.height ? size : best));
}

/**
 * Whether a card held at `point` can be shown readably in `area`. False leaves the hold to Inspect, as on a phone whose
 * docked villain phase leaves only the hand's strip of the table (#1117).
 */
export function peekReadable(point: Point, area: Rect): boolean {
  return peekCardSize(point, UPRIGHT, 0, area).height >= PEEK_LEAST_HEIGHT;
}

/**
 * Where the whole popover (card and strip, `size`) goes: centred over the finger above it, else under it, else beside
 * it (the right first), on the first side where it fits clear of the finger, then clamped inside the area. When no side
 * fits, the side with the most room takes it, clamped.
 */
export function peekPlacement(point: Point, size: Size, area: Rect, margin = PEEK_MARGIN): { x: number; y: number } {
  const left = area.x + margin;
  const right = area.x + area.width - margin;
  const top = area.y + margin;
  const bottom = area.y + area.height - margin;
  const clampX = (x: number): number => Math.max(left, Math.min(x, Math.max(left, right - size.width)));
  const clampY = (y: number): number => Math.max(top, Math.min(y, Math.max(top, bottom - size.height)));
  const zone = fingerZone(point);
  const at = (side: Side): { x: number; y: number } => {
    switch (side) {
      case "above":
        return { x: clampX(point.x - size.width / 2), y: clampY(zone.y - size.height) };
      case "below":
        return { x: clampX(point.x - size.width / 2), y: clampY(zone.y + zone.height) };
      case "right":
        return { x: clampX(zone.x + zone.width), y: clampY(point.y - size.height / 2) };
      case "left":
        return { x: clampX(zone.x - size.width), y: clampY(point.y - size.height / 2) };
    }
  };
  const room = (side: Side): Rect => region(side, point, area, margin);
  const fitsIn = (side: Side): boolean => {
    const r = room(side);
    return size.width <= r.width + 0.5 && size.height <= r.height + 0.5;
  };
  const side =
    SIDES.find(fitsIn) ??
    SIDES.reduce((best, s) => {
      const a = room(s);
      const b = room(best);
      return Math.min(a.width / size.width, a.height / size.height) >
        Math.min(b.width / size.width, b.height / size.height)
        ? s
        : best;
    });
  return at(side);
}
