/**
 * What the picker's recommendations depend on, as one key: the cache is reused only while every input is the same. A recommendation
 * is worked out from the seated decks, the candidate decks (who is eligible, what each holds) and the pool's Team-Up pairs, and its
 * reason line is worded in a language, so all of those are in the key: an equal-length replacement of the candidates (a pack swap),
 * a deck edited in place, an unlock and a language switch each give a different key. So does the language's card text
 * arriving after the switch: the reason line names characters from it.
 */
import type { Deck } from "@mc/content";
import type { RosterDeckOption } from "../../../view/campaign-roster-model.js";
import { cardTextReady } from "../../../view/card-text.js";
import type { CardLanguage } from "../../../art/card-language.js";

export interface RecsKeyInput {
  /** The pool's revision (`currentPoolKey`): the loaded packs and the card data. */
  readonly poolKey: string;
  readonly language: CardLanguage;
  readonly seat: number;
  readonly seats: readonly (Deck | null)[];
  readonly options: readonly RosterDeckOption[];
}

/** One deck as far as a recommendation can tell: who it is, what it holds up front, and its name (a rename shows in the list). */
const deckKey = (deck: Deck): string =>
  [deck.id as string, deck.identityCardId as string, deck.aspects.join("+"), deck.name, deck.cards.length].join(":");

export function recsKeyOf(input: RecsKeyInput): string {
  const seated = input.seats.map((deck) => (deck ? deckKey(deck) : "-")).join(",");
  const candidates = input.options
    .map((option) => `${deckKey(option.deck)}:${option.blocked ? "b" : "o"}:${option.blockedReason ?? ""}`)
    .join(",");
  return [input.poolKey, input.language, cardTextReady(input.language), input.seat, seated, candidates].join("|");
}
