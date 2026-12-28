/**
 * The row of small cards in a payment's box: every card that can pay, the ones outside the hand first. Which cards and
 * what each gives are the engine's (`PaymentView.sources`); only the order and the places are decided here.
 */

import { CARD_ASPECT, type Rect } from "./layout.js";
import type { PaymentSourceView } from "./payment-model.js";

export const GAP = 6;
/** No narrower than a finger, and no wider than leaves a row of several. */
export const LEAST_TILE = 44;
const MOST_TILE = 46;

/** What a low box's words keep: the count, and the name of what is paid for. */
const WORDS_LEAST = 124;

/** How many small cards fit at the end of a box `width` wide that keeps `keep` for the rest: never fewer than one. */
export const payersBesideWords = (width: number, keep = WORDS_LEAST): number =>
  Math.max(1, Math.floor((width - keep) / (LEAST_TILE + GAP)));

/** A card spent from the hand, itself or as an ability's cost. */
export const fromHand = (source: Pick<PaymentSourceView, "kind" | "spendsHandCard">): boolean =>
  source.kind === "handCard" || source.spendsHandCard === true;

/** The identity first, then what else lies in play, then the hand: what a new player would not think of comes first. */
export function payerOrder<Source extends Pick<PaymentSourceView, "kind" | "spendsHandCard">>(
  sources: readonly Source[],
  isIdentity: (source: Source) => boolean,
): readonly Source[] {
  const rank = (source: Source): number => (isIdentity(source) ? 0 : fromHand(source) ? 2 : 1);
  return [...sources].sort((a, b) => rank(a) - rank(b));
}

const columnsIn = (width: number): number => Math.max(1, Math.floor((width + GAP) / (LEAST_TILE + GAP)));

/**
 * Which of `sources`, in order, a row `width` wide shows: all of them on one line, and otherwise only what lies outside
 * the hand, which glows right beside the box. A second line would lift the box over the piles.
 */
export function payersInRow<Source extends Pick<PaymentSourceView, "kind" | "spendsHandCard">>(
  width: number,
  sources: readonly Source[],
): readonly Source[] {
  return sources.length <= columnsIn(width) ? sources : sources.filter((source) => !fromHand(source));
}

export interface PayerRow {
  readonly height: number;
  /** From the row's own top left corner. */
  readonly slots: readonly Rect[];
}

/** `count` cards across `width`, on as many rows as they take. */
export function payerRow(width: number, count: number): PayerRow {
  if (count <= 0) return { height: 0, slots: [] };
  const columns = Math.min(count, columnsIn(width));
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
