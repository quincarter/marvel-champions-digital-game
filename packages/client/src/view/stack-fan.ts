/**
 * A crowded group of cards on a loose-cards table: the closed stack (a front card and a strip of each other one), the
 * fan it opens into where it lies, and the swipe that thumbs through it closed. Pure geometry and gesture, for every
 * group of both layouts. Drawn in MC-digital-design, `table-layouts/prototypes/fan.html`; rules in `crowded-areas.md`.
 */

import type { Rect } from "./layout.js";
import { TILE_GAP, tilesAbreast } from "./tile-rows.js";

/** A finger travels this far sideways for each card, whatever the size of the screen. */
export const THUMB_STEP = 35;
/** Every card of a group moves at once, for this long. */
export const FAN_MS = 380;
/** What the strips of a stack must keep in sight: a number each, that they are there, or that beside a villain. */
export type StackKind = "numbered" | "plain" | "attached";

export interface StackCard {
  /** Its place in the group. */
  readonly index: number;
  readonly rect: Rect;
  readonly front: boolean;
  /** The part no other card covers. */
  readonly shown: Rect;
}

/** How wide a strip is, the share of the place all of them may take, and the least the front card is left with. */
const STRIPS: Readonly<
  Record<StackKind, { readonly least: number; readonly most: number; readonly share: number; readonly front: number }>
> = {
  numbered: { least: 42, most: 58, share: 0.4, front: 78 },
  plain: { least: 12, most: 26, share: 0.5, front: 40 },
  attached: { least: 9, most: 26, share: 0.5, front: 28 },
};

/** How far a strip goes on under the card that covers it, and how much lower at its top and foot it stands. */
const TUCK = 12;
const STEP_IN = 3;

const clampFront = (front: number, count: number): number => Math.max(0, Math.min(count - 1, front));

/**
 * `count` cards as a closed stack that fills `area`, in the group's order from left to right: the front card, and a
 * strip of each other one. Where there is no room for all the strips, those nearest the front card have one and the
 * swipe reaches the rest; but numbers must all stay in sight, so a `numbered` group is null there.
 */
export function closedStack(area: Rect, count: number, front: number, kind: StackKind): readonly StackCard[] | null {
  if (count < 2) return null;
  const { least, most, share, front: leastFront } = STRIPS[kind];
  const at = clampFront(front, count);
  const room = Math.floor((area.width - leastFront) / least);
  if (room < 1 || (kind === "numbered" && room < count - 1)) return null;
  const behind = Math.min(count - 1, room);
  const first = Math.max(0, Math.min(count - 1 - behind, at - Math.floor(behind / 2)));
  const strip = Math.floor(Math.max(least, Math.min(most, (area.width * share) / behind)));
  const frontWidth = area.width - strip * behind;
  let x = area.x;
  return Array.from({ length: behind + 1 }, (_unused, offset): StackCard => {
    const index = first + offset;
    const left = x;
    if (index === at) {
      x += frontWidth;
      const rect = { ...area, x: left, width: frontWidth };
      return { index, rect, front: true, shown: rect };
    }
    x += strip;
    const shown: Rect = { x: left, y: area.y + STEP_IN, width: strip, height: area.height - STEP_IN * 2 };
    const rect = { ...shown, x: index < at ? left : left - TUCK, width: strip + TUCK };
    return { index, rect, front: false, shown };
  });
}

/** The order to draw a stack's or a fan's cards in: the ones farthest from the front first, the front last. */
export function backToFront(count: number, front: number): readonly number[] {
  const at = clampFront(front, count);
  return Array.from({ length: count }, (_unused, index) => index).sort(
    (a, b) => Math.abs(b - at) - Math.abs(a - at) || a - b,
  );
}

export interface FanCard extends StackCard {
  /** How far it leans, in degrees, about its foot's middle. */
  readonly angle: number;
}

export interface Fan {
  readonly cards: readonly FanCard[];
  /** How far the fan runs past its area: it scrolls by this much. */
  readonly over: number;
}

/** The least of a card that shows in a fan: enough to read its name's start and to press. */
const FAN_LEAST = 48;
/** The least share of their full size that wide cards go down to. */
const SMALLER = 0.65;
/** Each card leans this much more than the one before it; the front one stands straight. */
const LEAN = 1.6;
const MOST_LEAN = 5;
/** The most two cards of a fan with room to spare stand apart. */
const FAN_GAP = 6;
/** The front card stands this much higher than the rest. */
export const FAN_LIFT = 8;

/** The outermost cards sit this much lower than the middle ones. */
const DROP = 6;
/** The most of the row one card takes. */
const MOST_WIDE = 0.62;

/** `count` whole cards fanned out in `area`, each `aspect` times as wide as it is high. */
export function openFan(area: Rect, count: number, front: number, aspect: number): Fan {
  if (count < 1) return { cards: [], over: 0 };
  const at = clampFront(front, count);
  const middle = (count - 1) / 2;
  // Leaning, the outer cards take more height and width than they have standing up.
  const lean = Math.min(LEAN, middle > 0 ? MOST_LEAN / middle : 0);
  const outer = (Math.PI / 180) * lean * middle;
  const tall = Math.max(
    1,
    Math.min(
      (area.height - FAN_LIFT - DROP) / (Math.cos(outer) + Math.sin(outer) * aspect),
      (area.width * MOST_WIDE) / aspect,
    ),
  );
  // Wide cards come down a little in size before one of them is out of sight.
  const holdsAll = (area.width - FAN_LEAST * (count - 1)) / (aspect + Math.sin(outer));
  const height = holdsAll >= tall * SMALLER ? Math.min(tall, holdsAll) : tall;
  const width = height * aspect;
  const side = Math.sin(outer) * height;
  const room = Math.max(width, area.width - side);
  const apart = count === 1 ? 0 : (room - width) / (count - 1);
  const step = count === 1 ? 0 : Math.max(Math.min(FAN_LEAST, width), Math.min(apart, width + FAN_GAP));
  const total = width + step * (count - 1);
  const over = Math.max(0, Math.ceil(total + side - area.width));
  const x = over > 0 ? area.x + side / 2 : area.x + (area.width - total) / 2;
  const y = area.y + FAN_LIFT + (area.height - FAN_LIFT - DROP - height) / 2;
  // Side by side they lie flat.
  const covers = step < width;
  const cards = Array.from({ length: count }, (_unused, index): FanCard => {
    const out = middle > 0 ? (index - middle) / middle : 0;
    const lower = index === at ? -FAN_LIFT : DROP * out * out;
    const rect: Rect = { x: x + index * step, y: y + (covers ? lower : 0), width, height };
    // Covered from the side the front card is on.
    const seen = index === at ? width : Math.min(width, step);
    const shown: Rect = index <= at ? { ...rect, width: seen } : { ...rect, x: rect.x + width - seen, width: seen };
    return { index, rect, front: index === at, shown, angle: covers && index !== at ? (index - middle) * lean : 0 };
  });
  return { cards, over };
}

/** The smallest tiles a group goes down to, all `count` of them in sight in the rows that keep them biggest. */
export function everyTile(area: Rect, count: number): readonly Rect[] {
  let best = { columns: 1, big: 0 };
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const width = (area.width - TILE_GAP * (columns - 1)) / columns;
    const height = (area.height - TILE_GAP * (rows - 1)) / rows;
    const big = Math.min(width / 60, height / 48);
    if (big > best.big) best = { columns, big };
  }
  return tilesAbreast(area, count, best.columns);
}

/**
 * A sideways drag on a closed stack: one card for every `THUMB_STEP` of it, left for the next and right for the one
 * before. It stops at both ends, and turning back there answers after one step however far past the end it went.
 */
export class Thumb {
  #front: number;
  readonly #count: number;
  /** Travel not yet turned into a card, positive to the left. */
  #travel = 0;

  constructor(front: number, count: number) {
    this.#count = count;
    this.#front = clampFront(front, count);
  }

  get front(): number {
    return this.#front;
  }

  /** `deltaX` as the pointer moved; true when another card came to the front. */
  move(deltaX: number): boolean {
    const before = this.#front;
    this.#travel -= deltaX;
    const steps = Math.trunc(this.#travel / THUMB_STEP);
    if (steps !== 0) {
      this.#travel -= steps * THUMB_STEP;
      this.#front = clampFront(before + steps, this.#count);
    }
    // Nothing past an end is kept, so the way back starts from there.
    if ((this.#front === 0 && this.#travel < 0) || (this.#front === this.#count - 1 && this.#travel > 0))
      this.#travel = 0;
    return this.#front !== before;
  }
}
