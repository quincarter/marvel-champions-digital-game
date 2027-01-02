/**
 * A card changing size on the table as one picture (`scenes/board/loose/card-zoom.ts`): the window it is seen through
 * and the scan behind that window each go from one place to the other, so a cut of the art zooms out to the whole card.
 * From MC-digital-design, `table-layouts/prototypes/fan.html`. Pure geometry.
 */

import type { Rect } from "./layout.js";
import { lerp } from "./motion-math.js";
import { windowAt } from "./stack-slide.js";

export interface CardShape {
  readonly window: Rect;
  /** Where the whole scan lies, past the window too; null for a card drawn without its picture. */
  readonly art: Rect | null;
  /** How far the card leans by itself (an exhausted one), in radians about its window's middle. */
  readonly turn: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const middleOf = (rect: Rect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.5;
export const sameRect = (a: Rect, b: Rect): boolean =>
  near(a.x, b.x) && near(a.y, b.y) && near(a.width, b.width) && near(a.height, b.height);

export const moved = (rect: Rect, dx: number, dy: number): Rect => ({ ...rect, x: rect.x + dx, y: rect.y + dy });

export const movedBy = ({ window, art, turn }: CardShape, dx: number, dy: number): CardShape => ({
  window: moved(window, dx, dy),
  art: art && moved(art, dx, dy),
  turn,
});

/** Whether `b` is `a` somewhere else: nothing but its place changes. */
export function onlyMoved(a: CardShape, b: CardShape): boolean {
  const [from, to] = [middleOf(a.window), middleOf(b.window)];
  const there = (rect: Rect): Rect => moved(rect, to.x - from.x, to.y - from.y);
  if (!sameRect(there(a.window), b.window) || Math.abs(a.turn - b.turn) > 0.001) return false;
  return !a.art || !b.art ? true : sameRect(there(a.art), b.art);
}

/** The scan `art` lying behind `window` as it would behind another one it has to fill. */
export function artBehind(window: Rect, art: Rect, other: Rect): Rect {
  const scale = Math.max(other.width / window.width, other.height / window.height);
  const [from, to] = [middleOf(window), middleOf(other)];
  return {
    x: to.x + (art.x - from.x) * scale,
    y: to.y + (art.y - from.y) * scale,
    width: art.width * scale,
    height: art.height * scale,
  };
}

/** `from` with a scan that can become the one of `to`: a card that comes out of a badge had no picture there. */
export function startShape(from: CardShape, to: CardShape): CardShape {
  if (!to.art) return { ...from, art: null };
  const { art } = from;
  const alike = art !== null && Math.abs(art.width / art.height / (to.art.width / to.art.height) - 1) < 0.03;
  return alike ? from : { ...from, art: artBehind(to.window, to.art, from.window) };
}

export const shapeAt = (from: CardShape, to: CardShape, share: number): CardShape => ({
  window: windowAt(from.window, to.window, share),
  art: from.art && to.art ? windowAt(from.art, to.art, share) : null,
  turn: lerp(from.turn, to.turn, share),
});

/** Where what is printed or drawn on the card goes with it: one scale, so words keep their shape. */
export interface Carry {
  readonly scale: number;
  readonly from: Point;
  readonly to: Point;
}

/** With the picture, as if printed on it; without one, inside the window. */
export function carryOf(home: CardShape, now: CardShape): Carry {
  if (home.art && now.art)
    return { scale: now.art.width / home.art.width, from: middleOf(home.art), to: middleOf(now.art) };
  const scale = Math.min(now.window.width / home.window.width, now.window.height / home.window.height);
  return { scale, from: middleOf(home.window), to: middleOf(now.window) };
}

/** A plate on a card as wide as most of it stretches with it; any other keeps its size and its nearest corner. */
const SPANS = 0.7;

export function plateIn(at: Rect, home: Rect, now: Rect): Rect {
  const along = (start: number, size: number, homeStart: number, homeSize: number, to: number, toSize: number) => {
    const before = start - homeStart;
    const after = homeSize - before - size;
    return before <= after ? to + before : to + toSize - after - size;
  };
  const y = along(at.y, at.height, home.y, home.height, now.y, now.height);
  if (at.width > home.width * SPANS) {
    const scale = now.width / home.width;
    return { x: now.x + (at.x - home.x) * scale, y, width: at.width * scale, height: at.height };
  }
  return { ...at, x: along(at.x, at.width, home.x, home.width, now.x, now.width), y };
}
