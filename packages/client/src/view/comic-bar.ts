/** The leaning number bar of the new tables: where its edges, its coming part's stripes and its words go. */

import type { Rect } from "./layout.js";

/** `skewX(-8deg)`: how far a bar's edge leans per pixel of height. */
export const BAR_LEAN = Math.tan((8 * Math.PI) / 180);

/** How far a stripe leans past the bar's own edge, per pixel of height. */
const STRIPE_LEAN = Math.tan((25 * Math.PI) / 180) - BAR_LEAN;
const STRIPE = 4;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** `rect`'s corners leaning about its middle line, clockwise from its top left. */
export function leaning(rect: Rect, middle = rect.y + rect.height / 2): readonly Point[] {
  const at = (x: number, y: number): Point => ({ x: x + (middle - y) * BAR_LEAN, y });
  const right = rect.x + rect.width;
  const foot = rect.y + rect.height;
  return [at(rect.x, rect.y), at(right, rect.y), at(right, foot), at(rect.x, foot)];
}

/** `shape` cut off at the upright line `x`, keeping what lies on `side` of it. */
function cutAt(shape: readonly Point[], x: number, side: "left" | "right"): readonly Point[] {
  const inside = (p: Point): boolean => (side === "left" ? p.x <= x : p.x >= x);
  return shape.flatMap((from, index) => {
    const to = shape[(index + 1) % shape.length]!;
    const kept = inside(from) ? [from] : [];
    if (inside(from) === inside(to)) return kept;
    return [...kept, { x, y: from.y + ((to.y - from.y) * (x - from.x)) / (to.x - from.x) }];
  });
}

/** The dark stripes over the part of a bar still to come: polygons that never leave it. */
export function comingStripes(part: Rect): readonly (readonly Point[])[] {
  const middle = part.y + part.height / 2;
  const foot = part.y + part.height;
  const reach = part.height * STRIPE_LEAN;
  const right = part.x + part.width;
  const stripes: (readonly Point[])[] = [];
  for (let x = part.x - reach; x < right; x += STRIPE * 2) {
    const whole: readonly Point[] = [
      { x: x + reach, y: part.y },
      { x: x + reach + STRIPE, y: part.y },
      { x: x + STRIPE, y: foot },
      { x, y: foot },
    ];
    const cut = cutAt(cutAt(whole, right, "left"), part.x, "right");
    if (cut.length > 2) stripes.push(cut.map(({ x: at, y }) => ({ x: at + (middle - y) * BAR_LEAN, y })));
  }
  return stripes;
}

/** The part of `bar` an amount `coming` on top of `now` will fill, never past its end. */
export function comingPart(bar: Rect, now: number, coming: number, max: number | null): Rect | null {
  if (!max || max <= 0 || coming <= 0) return null;
  const share = (value: number): number => Math.min(1, Math.max(0, value) / max);
  const from = share(now) * bar.width;
  const width = share(now + coming) * bar.width - from;
  return width < 2 ? null : { ...bar, x: bar.x + from, width };
}

/** The smallest the words beside a bar's shield are drawn: under it the shield stands alone. */
const LEAST_SHIELD_WORDS = 10;

/** How big the words beside a shield are, `width` wide at `size`, in `room`: null where only the shield has room. */
export function shieldWordsScale(room: number, width: number, size: number): number | null {
  const scale = Math.min(1, room / Math.max(1, width));
  return size * scale >= LEAST_SHIELD_WORDS ? scale : null;
}

/** The least a bar's numbers are shrunk to let a shield stand after them. */
const LEAST_NUMBERS = 0.75;

/**
 * Whether a shield that takes `taken` stands after a reading `width` wide in `room`. Where it would leave the numbers
 * too small to read, it hangs on the bar's top corner instead and they keep the whole bar.
 */
export const shieldInBar = (room: number, taken: number, width: number): boolean =>
  room - taken >= width * LEAST_NUMBERS;

/** A shield filling `rect`, clockwise from its top left: flat on top, its sides drawn in to a point. */
export function shieldShape({ x, y, width, height }: Rect): readonly Point[] {
  const at = (across: number, down: number): Point => ({ x: x + width * across, y: y + height * down });
  return [at(0, 0.12), at(0.5, 0), at(1, 0.12), at(1, 0.5), at(0.86, 0.74), at(0.5, 1), at(0.14, 0.74), at(0, 0.5)];
}

/** The smallest number set in comic letters: under it their 7 reads as a 1. */
const COMIC_FROM = 15;

/** How big a bar's number, its "/ 7" and its word are. */
export function barType(height: number): {
  readonly big: number;
  readonly rest: number;
  readonly word: number;
  readonly comic: boolean;
} {
  const big = Math.max(11, Math.round(height * 0.82));
  const comic = big >= COMIC_FROM;
  return {
    big: comic ? big : Math.min(big, 13),
    rest: Math.max(11, Math.round(big * 0.74)),
    word: Math.max(10, Math.round(height * 0.5)),
    comic,
  };
}

export interface BarWords {
  readonly number: string;
  readonly rest: string;
  readonly word: string;
}

/**
 * A reading in as few words as `room` asks for: a plain word goes first, then the spaces round the "/", then a mark that
 * has to stay ("▲2", `keepWord`) loses its number. What is still too wide is drawn smaller.
 */
export function wordsThatFit(
  whole: BarWords,
  keepWord: boolean,
  room: number,
  widthOf: (words: BarWords) => number,
): BarWords {
  const plain = keepWord ? whole : { ...whole, word: "" };
  const tight = { ...plain, rest: plain.rest.replaceAll(" ", "") };
  const least = { ...tight, word: tight.word.slice(0, 1) };
  return [whole, plain, tight].find((words) => widthOf(words) <= room) ?? least;
}
