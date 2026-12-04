/**
 * The game's deck-building check for a pack's decks (`validatePackDeck`): the same `validateDeck` the deck builder runs,
 * over the base card pool with the pack's cards added, so a test can assert a pack deck is legal, or that a card's
 * deck-building rule (an identity's `offAspectAllowance`, copy limits, `alliesShareTrait`) refuses what it should.
 */
import { PLAYABLE_CARDS, type DeckContents } from "@mc/content";
import { validateDeck, type DeckValidation } from "@mc/engine";
import { cardPoolWithPack } from "./game.js";
import type { PackInput } from "./validate.js";

/**
 * Checks `deck` (a pack precon by id, or any deck contents) against the base pool with `pack`'s cards, as the deck
 * builder does for a standalone deck. `{ ok: true }`, or the problems (each with its code, message and card ids).
 */
export function validatePackDeck(pack: PackInput, deck: string | DeckContents): DeckValidation {
  const contents = typeof deck === "string" ? pack.decks?.find((d) => String(d.id) === deck) : deck;
  if (!contents) throw new Error(`no deck "${String(deck)}" in the pack`);
  return validateDeck(contents, cardPoolWithPack(PLAYABLE_CARDS, pack));
}
