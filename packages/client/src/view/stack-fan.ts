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
/** On a phone a larger group opens the sheet: fanned out, its cards would show too little of themselves. */
export const PHONE_FAN_MOST = 6;

/** What a stack's cards must keep in sight: a number each (threat, health), or only that they are there. */
export type StackKind = "numbered" | "plain";

export interface StackCard {
  /** Its place in the group. */
  readonly index: number;
  readonly rect: Rect;
  readonly front: boolean;
}

export interface StackLimits {
  /** The narrowest and widest the strip of a card behind the front one is. */
  readonly strip: { readonly least: number; readonly most: number };
  /** The narrowest the front card is. */
  readonly front: number;
}

export function stackLimits(kind: StackKind, shortScreen: boolean): StackLimits {
  if (kind === "numbered") return { strip: { least: 42, most: 58 }, front: 78 };
  return shortScreen ? { strip: { least: 10, most: 30 }, front: 52 } : { strip: { least: 14, most: 30 }, front: 62 };
}

/** A strip stands this much lower and shorter than the front card, and this far from the card after it. */
const STEP_IN = 3;
const STRIP_GAP = 2;

const clampFront = (front: number, count: number): number => Math.max(0, Math.min(count - 1, front));

/**
 * `count` cards as a closed stack that fills `area`, in the group's order from left to right; null where even the
 * narrowest strips leave the front card too little.
 */
export function closedStack(
  area: Rect,
  count: number,
  front: number,
  limits: StackLimits,
): readonly StackCard[] | null {
  if (count < 2) return null;
  const behind = count - 1;
  const { least, most } = limits.strip;
  if (area.width - least * behind < limits.front) return null;
  const wanted = Math.max(limits.front, Math.min(area.width * 0.6, area.height * 1.5));
  const strip = Math.floor(Math.max(least, Math.min(most, (area.width - wanted) / behind)));
  const frontWidth = Math.floor(Math.min(wanted, area.width - strip * behind));
  const at = clampFront(front, count);
  let x = area.x;
  return Array.from({ length: count }, (_unused, index): StackCard => {
    const left = x;
    if (index === at) {
      x += frontWidth;
      return { index, rect: { ...area, x: left, width: frontWidth }, front: true };
    }
    x += strip;
    const rect = {
      x: index < at ? left : left + STRIP_GAP,
      y: area.y + STEP_IN,
      width: strip - STRIP_GAP,
      height: area.height - STEP_IN * 2,
    };
    return { index, rect, front: false };
  });
}

/** The order to draw a fan's cards in: the ones farthest from the front first, the front last. */
export function backToFront(count: number, front: number): readonly number[] {
  const at = clampFront(front, count);
  return Array.from({ length: count }, (_unused, index) => index).sort(
    (a, b) => Math.abs(b - at) - Math.abs(a - at) || a - b,
  );
}

export interface FanCard extends StackCard {
  /** The part no other card covers. */
  readonly shown: Rect;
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
/** Each card leans this much more than the one before it. */
const LEAN = 1.6;
const MOST_LEAN = 5;
/** The most two cards of a fan with room to spare stand apart. */
const FAN_GAP = 6;
/** The front card stands this much higher than the rest. */
export const FAN_LIFT = 8;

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
    Math.min((area.height - FAN_LIFT) / (Math.cos(outer) + Math.sin(outer) * aspect), area.width / aspect),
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
  const y = area.y + area.height - height - (area.height - FAN_LIFT - height) / 2;
  const cards = Array.from({ length: count }, (_unused, index): FanCard => {
    const rect: Rect = { x: x + index * step, y: y - (index === at ? FAN_LIFT : 0), width, height };
    // Covered from the side the front card is on.
    const seen = index === at ? width : Math.min(width, step);
    const shown: Rect = index <= at ? { ...rect, width: seen } : { ...rect, x: rect.x + width - seen, width: seen };
    return { index, rect, front: index === at, shown, angle: (index - middle) * lean };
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
