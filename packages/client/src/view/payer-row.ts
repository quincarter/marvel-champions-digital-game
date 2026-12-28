/**
 * The row of small cards in a payment's box: every card that can pay, the ones outside the hand first. Which cards and
 * what each gives are the payment's own (`payersOf`); only the order and the places are decided here.
 */

import { CARD_ASPECT, type Rect } from "./layout.js";
import { handRowSources, sourceTagText, wayOf, type PaymentSourceView, type PaymentView } from "./payment-model.js";

export const GAP = 6;
/** No narrower than a finger, and no wider than leaves a row of several. */
export const LEAST_TILE = 44;
const MOST_TILE = 46;

/** What a low box's words keep: the count, and the name of what is paid for. */
const WORDS_LEAST = 124;

/** How many small cards fit at the end of a box `width` wide that keeps `keep` for the rest: never fewer than one. */
export const payersBesideWords = (width: number, keep = WORDS_LEAST): number =>
  Math.max(1, Math.floor((width - keep) / (LEAST_TILE + GAP)));

/**
 * Every card that can pay, one entry to a press: what lies outside the payer's hand as the tiles beside the hand have
 * it (one for each card a cost may exhaust, not one for each set of them), and each card of the hand once.
 */
export function payersOf(payment: Pick<PaymentView, "sources" | "tableSources">): readonly PaymentSourceView[] {
  const { sources, tableSources } = payment;
  const tiles = new Set(tableSources.map((source) => source.optionId));
  const hand = [...new Set(handRowSources(payment))].flatMap((id) => {
    const card = sources.find((source) => source.kind === "handCard" && source.instanceId === id)!;
    const { spent, pool } = wayOf(sources, id)!;
    return tiles.has(card.optionId) ? [] : [{ ...card, spent, pool }];
  });
  return [...tableSources, ...hand];
}

/** What a small card has to say in words: whose it is, the amount it takes, why it cannot pay. Null for a plain one. */
export const payerNote = (source: PaymentSourceView): string | null =>
  source.notFor ||
  source.helperName !== null ||
  source.amountNote !== null ||
  source.overpayOnly ||
  source.pickedTucked ||
  source.tuckedUnder !== undefined
    ? sourceTagText(source, true)
    : null;

type Whence = Pick<PaymentSourceView, "kind" | "spendsHandCard" | "tuckedUnder"> &
  Partial<Pick<PaymentSourceView, "helperName">>;

/** A card spent from the payer's own hand, itself or as an ability's cost: not a helper's, nor one under its host. */
export const fromHand = (source: Whence): boolean =>
  !source.helperName &&
  source.tuckedUnder === undefined &&
  (source.kind === "handCard" || source.spendsHandCard === true);

/** The identity first, then what else lies in play, then the hand: what a new player would not think of comes first. */
export function payerOrder<Source extends Whence>(
  sources: readonly Source[],
  isIdentity: (source: Source) => boolean,
): readonly Source[] {
  const rank = (source: Source): number => (isIdentity(source) ? 0 : fromHand(source) ? 2 : 1);
  return [...sources].sort((a, b) => rank(a) - rank(b));
}

export const columnsIn = (width: number): number => Math.max(1, Math.floor((width + GAP) / (LEAST_TILE + GAP)));

export interface PayerPage<Source> {
  readonly shown: readonly Source[];
  /** How many are on other pages: the number on the "+N" tile that ends a cut row. 0 where all are shown. */
  readonly more: number;
  /** How many places the row draws. A cut row keeps them all on a short last page, so its "+N" tile never moves. */
  readonly places: number;
}

/**
 * Which of `sources`, in order, a row of `columns` places shows: all of them where they fit, and otherwise one page of
 * them with the last place left for the "+N" tile. The identity, at the head of the order, stands on every page that
 * has a place for another card beside it. `page` goes round.
 */
export function payerPage<Source>(
  columns: number,
  sources: readonly Source[],
  isIdentity: (source: Source) => boolean,
  page = 0,
): PayerPage<Source> {
  if (sources.length <= columns) return { shown: sources, more: 0, places: sources.length };
  const cards = Math.max(1, columns - 1);
  const identities = sources.filter(isIdentity).length;
  const pinned = sources.slice(0, Math.min(identities, cards - 1));
  const rest = sources.slice(pinned.length);
  const size = cards - pinned.length;
  const from = (page % Math.ceil(rest.length / size)) * size;
  const shown = [...pinned, ...rest.slice(from, from + size)];
  return { shown, more: sources.length - shown.length, places: cards + 1 };
}

/** How wide a row of `count` cards is at the narrowest they are drawn. */
export const payerRowWidth = (count: number): number => Math.max(0, count * (LEAST_TILE + GAP) - GAP);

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
