/**
 * The row of small cards in a payment's box: every card that can pay, the ones outside the hand first. Which cards and
 * what each gives are the engine's (`PaymentView.sources`); only the order and the places are decided here.
 */

import { CARD_ASPECT, type Rect } from "./layout.js";
import type { PaymentSourceView } from "./payment-model.js";

const GAP = 6;
/** No narrower than a finger, and no wider than leaves a row of several. */
const LEAST_TILE = 44;
const MOST_TILE = 46;

/** The identity first, then what else lies in play, then the hand: what a new player would not think of comes first. */
export function payerOrder<Source extends Pick<PaymentSourceView, "kind" | "spendsHandCard">>(
  sources: readonly Source[],
  isIdentity: (source: Source) => boolean,
): readonly Source[] {
  const inHand = (source: Source): boolean => source.kind === "handCard" || source.spendsHandCard === true;
  const rank = (source: Source): number => (isIdentity(source) ? 0 : inHand(source) ? 2 : 1);
  return [...sources].sort((a, b) => rank(a) - rank(b));
}

export interface PayerRow {
  readonly height: number;
  /** From the row's own top left corner. */
  readonly slots: readonly Rect[];
}

/** `count` cards across `width`, on as many rows as they take. */
export function payerRow(width: number, count: number): PayerRow {
  if (count <= 0) return { height: 0, slots: [] };
  const columns = Math.max(1, Math.min(count, Math.floor((width + GAP) / (LEAST_TILE + GAP))));
  const tile = Math.min(MOST_TILE, Math.floor((width - GAP * (columns - 1)) / columns));
  const tall = Math.round(tile / CARD_ASPECT);
  const slots = Array.from({ length: count }, (_, index) => ({
    x: (index % columns) * (tile + GAP),
    y: Math.floor(index / columns) * (tall + GAP),
    width: tile,
    height: tall,
  }));
  return { height: slots.at(-1)!.y + tall, slots };
}
