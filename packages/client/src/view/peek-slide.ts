/**
 * A long-press Peek that began on a hand card goes along the hand while the finger stays down (#1856): sliding left or
 * right shows the card the finger is over, and a finger at the end of a hand that runs past its window scrolls it on.
 * Only for reading: the hold already made the press no tap and no drag (`view/hold-gesture.ts`). Pure.
 */
import { HOLD_SLOP_PX } from "./hold-gesture.js";
import { rectsOverlap, type Rect } from "./layout.js";
import { fingerZone } from "./long-press-peek.js";

/** How far past its own strip the shown card is kept, so a finger resting between two cards does not flicker. */
export const PEEK_SLIDE_KEEP_PX = 4;
/** How near a scrolling hand's end the finger moves it on. */
export const PEEK_EDGE_PX = 40;
/** The speed (px per ms) the hand moves on at with the finger at its very end: a card's width in a third of a second. */
export const PEEK_EDGE_SPEED = 0.3;

/** A hand card where it lies now. Cards may overlap: each shows from its left side to the next one's. */
export interface SlideCard<Id extends string = string> {
  readonly id: Id;
  readonly x: number;
  readonly width: number;
}

/** How far a card turned by `angle` degrees about its middle stands from its upright place, at the height `y`. */
export function leanAt(card: Pick<Rect, "y" | "height">, angle: number, y: number): number {
  const up = Math.max(-card.height / 2, Math.min(card.height / 2, card.y + card.height / 2 - y));
  return up * Math.tan((angle * Math.PI) / 180);
}

/** The card at `x` along the hand, or the nearest one; `shown` stays until the finger is clear of it. */
export function cardAlong<Id extends string>(cards: readonly SlideCard<Id>[], x: number, shown: Id): Id {
  const row = [...cards].sort((a, b) => a.x - b.x);
  let best = shown;
  let least = Infinity;
  row.forEach((card, i) => {
    const right = Math.min(card.x + card.width, row[i + 1]?.x ?? Infinity);
    const past = Math.max(card.x - x, x - right, 0);
    const away = card.id === shown ? past - PEEK_SLIDE_KEEP_PX : past;
    if (away < least) [best, least] = [card.id, away];
  });
  return best;
}

/** One finger's slide, from where the Peek began. */
export class PeekSlide {
  readonly #from: number;
  /** The finger has left the spot it held: until then a thumb that rolls changes nothing. */
  #sliding = false;
  /** Which ends may scroll the hand. A hold that began beside one does not until the finger goes toward it, or back to it. */
  #left = false;
  #right = false;

  constructor(from: number) {
    this.#from = from;
  }

  /** The finger is at `x` now. False while it still rests where it began. */
  move(x: number): boolean {
    if (Math.abs(x - this.#from) > HOLD_SLOP_PX) this.#sliding = true;
    return this.#sliding;
  }

  /** How far to scroll the hand in `window` this frame: negative back to its first card, 0 away from its ends. */
  scroll(x: number, window: Pick<Rect, "x" | "width">, deltaMs: number): number {
    if (!this.#sliding) return 0;
    const fromLeft = x - window.x;
    const fromRight = window.x + window.width - x;
    if (fromLeft >= PEEK_EDGE_PX || x < this.#from - HOLD_SLOP_PX) this.#left = true;
    if (fromRight >= PEEK_EDGE_PX || x > this.#from + HOLD_SLOP_PX) this.#right = true;
    const pull = (from: number): number => Math.min(1, Math.max(0, 1 - from / PEEK_EDGE_PX));
    const speed = (this.#right ? pull(fromRight) : 0) - (this.#left ? pull(fromLeft) : 0);
    return speed * PEEK_EDGE_SPEED * deltaMs;
  }
}

/** Whether the sliding finger has come so near the enlarged card that it has to move out from under it. */
export function fingerReaches(finger: { readonly x: number; readonly y: number }, card: Rect): boolean {
  const pad = fingerZone(finger);
  // Half the room the card was given (`peekPlacement`): a finger that wavers does not move it.
  const near: Rect = {
    x: finger.x - pad.width / 4,
    y: (finger.y + pad.y) / 2,
    width: pad.width / 2,
    height: pad.height / 2,
  };
  return rectsOverlap(near, card);
}
