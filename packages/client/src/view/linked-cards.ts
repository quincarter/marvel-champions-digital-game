/**
 * Linked cards (RRG 1.8 "Linked (Card Title)", p. 27), for the deck builder's words: a linked card is never in a deck
 * (the engine's `validateDeck` / `cardOfferedToDeck` already refuse it, so it is not offered); the card its
 * parentheses name brings it into the game. This reads that link both ways from the card data, so a card can say
 * what it brings and a linked card can say who brings it. It reads no rule: which card a keyword names is the
 * engine's `linkedKeywordNames`.
 */
import type { AnyCard } from "@mc/content";
import { artLanguageNow } from "../art/art-source.js";
import { localizedLabelOf } from "./card-text.js";
import { t } from "../i18n/translate.js";
import { linkedKeywordNames, linkedKeywordsOf } from "@mc/engine";

/** What a card brings into the game, and the cards that bring it when it is itself a linked card. */
export interface LinkedCards {
  readonly brings: readonly AnyCard[];
  readonly broughtBy: readonly AnyCard[];
}

const NONE: LinkedCards = { brings: [], broughtBy: [] };

/** Whether `card` has the Linked keyword (it can never be in a deck). */
export const isLinkedCard = (card: AnyCard): boolean => linkedKeywordsOf(card).length > 0;

/** The link in both directions for `card`, over every card of `cards`. */
export function linkedCardsOf(card: AnyCard, cards: Iterable<AnyCard>): LinkedCards {
  const brings: AnyCard[] = [];
  const broughtBy: AnyCard[] = [];
  const own = linkedKeywordsOf(card);
  for (const other of cards) {
    if (other.id === card.id) continue;
    if (linkedKeywordsOf(other).some((keyword) => linkedKeywordNames(keyword, card))) brings.push(other);
    if (own.some((keyword) => linkedKeywordNames(keyword, other))) broughtBy.push(other);
  }
  return brings.length === 0 && broughtBy.length === 0 ? NONE : { brings, broughtBy };
}

/**
 * Per card id, what it brings: one pass over `cards`, for a list that asks once per row. Only the "brings" side (a
 * linked card is never listed in the pool).
 */
export function bringsIndexOf(cards: Iterable<AnyCard>): ReadonlyMap<string, readonly AnyCard[]> {
  const all = [...cards];
  const linked = all.filter(isLinkedCard);
  const index = new Map<string, readonly AnyCard[]>();
  if (linked.length === 0) return index;
  for (const card of all) {
    const brought = linked.filter(
      (l) => l.id !== card.id && linkedKeywordsOf(l).some((keyword) => linkedKeywordNames(keyword, card)),
    );
    if (brought.length > 0) index.set(card.id as string, brought);
  }
  return index;
}

const indexes = new WeakMap<object, ReadonlyMap<string, readonly AnyCard[]>>();

/** `bringsIndexOf` over a card map, built once per map (the pool's map is replaced when the content changes). */
export function bringsIndexFor(cards: ReadonlyMap<string, AnyCard>): ReadonlyMap<string, readonly AnyCard[]> {
  let index = indexes.get(cards);
  if (!index) {
    index = bringsIndexOf(cards.values());
    indexes.set(cards, index);
  }
  return index;
}

/** The pool row's "Brings: X, Y": each linked card's name once, in the card language, in the order the data lists them. */
export function bringsLineOf(brings: readonly AnyCard[]): string {
  const lang = artLanguageNow();
  return t("deckBuilder.brings", {
    names: [...new Set(brings.map((card) => localizedLabelOf(card, lang)))].join(", "),
  });
}
