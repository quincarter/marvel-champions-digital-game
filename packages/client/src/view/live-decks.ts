/**
 * Which record keys have a deck now (#1827): the saved decks and the tested community decks (`custom:<id>`), and the
 * precons the app offers, a loaded pack's included (`starter:<id>`). Every reader of the assignments asks this one
 * function, so a removed deck or pack gives its games up on all of them alike (`resolveDeckAssignments`).
 */
import { communityDeckIdOf } from "./community-deck-id.js";
import { testedCatalog } from "./seatable-decks.js";

export function liveDecksOf(
  saved: readonly { readonly id: string }[],
  preconIds: readonly string[],
): (key: string) => boolean {
  // A community deck is offered and seated like any other, and never stored, so no saved deck stands for it.
  const community = testedCatalog().map((entry) => communityDeckIdOf(entry.marvelcdbId));
  const keys = new Set([
    ...[...saved.map((deck) => deck.id), ...community].map((id) => `custom:${id}`),
    ...preconIds.map((id) => `starter:${id}`),
  ]);
  return (key) => keys.has(key);
}
