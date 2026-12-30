/** Where the comic burst with a target's damage lies on its card, and how large it is there. Pure. */

import type { Rect } from "./layout.js";
import type { Point } from "./side-panel-layout.js";

/** Half the burst's width and height at full size, on a card at least `BURST_CARD` wide. */
export const BURST_RADIUS = { x: 56, y: 40 } as const;
export const BURST_CARD = 130;
/** The smallest its number is read at. */
export const LEAST_BURST = 0.38;
/** The height the arrow's head takes above the middle of its card. */
const ARROW_HEAD = 22;
/** How much of its full size a burst has over an arrow, clear of the key glyph in the card's corner. */
const BURST_OVER_ARROW = 0.85;
/** Between the arrow's label and the burst under it. */
const LABEL_GAP = 3;

/** Its middle, and its size as a share of the full one. */
export type BurstSpot = Point & { readonly scale: number };

const meets = ({ x, y, scale }: BurstSpot, rect: Rect): boolean =>
  Math.abs(rect.x + rect.width / 2 - x) < rect.width / 2 + BURST_RADIUS.x * scale &&
  Math.abs(rect.y + rect.height / 2 - y) < rect.height / 2 + BURST_RADIUS.y * scale;

/**
 * The burst's place on `card`: over the arrow's head where there is one, small enough to stay clear of the arrow's
 * `label`. Null where that leaves it unreadable: the label says the damage too.
 */
export function burstSpot(card: Rect, arrow: boolean, label: Rect | null = null): BurstSpot | null {
  const x = card.x + card.width / 2;
  if (!arrow) {
    const scale = Math.min(1, card.width / BURST_CARD, card.height / 110);
    return { x, y: card.y + Math.min(card.height / 2, 80), scale };
  }
  const foot = card.y + card.height / 2 - ARROW_HEAD;
  const under = (top: number, most: number): BurstSpot => {
    const scale = Math.min(most, (foot - top) / (BURST_RADIUS.y * 2));
    return { x, y: foot - BURST_RADIUS.y * scale, scale };
  };
  let spot = under(card.y, Math.min(BURST_OVER_ARROW, card.width / BURST_CARD));
  if (label && meets(spot, label)) spot = under(label.y + label.height + LABEL_GAP, spot.scale);
  return spot.scale < LEAST_BURST ? null : spot;
}
