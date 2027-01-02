/**
 * Which version of a deck each of its games counts for (issue #1827 §1.3): a version is one card list, and a game counts
 * for the list the deck had in it. A campaign's rewards are not the deck's (`listOf` in `player-stats-model.ts`), so a
 * run's games count like any others, and a deck changed or loaded again along the way counts for its new list.
 *
 * Only a card removed from a campaign needs more: every copy leaves the deck for the run (RRG 1.8 p. 29), and the game
 * names the card but not how many copies there were. Such a game counts for the list it is part of: one the deck had
 * that is the same but for those cards.
 */
import type { Deck } from "@mc/content";
import { listKeyOf, type ListedCards } from "./deck-lineage.js";

/** A game of a deck, as far as its version goes. */
export interface PlayedGame<L extends ListedCards = ListedCards> {
  /** Null when no list is known for it. */
  readonly list: L | null;
  /** The cards its campaign had removed by then. */
  readonly removed: readonly string[];
}

/** The list each of `games` (oldest first) counts for. `known` are lists the deck had besides them, the likeliest first. */
export function filedListsOf<L extends ListedCards>(
  games: readonly PlayedGame<L>[],
  known: readonly L[] = [],
): (L | null)[] {
  const had: L[] = [];
  return games.map(({ list, removed }) => {
    const filed = list && removed.length > 0 ? beforeRemovals(list, removed, [...had, ...known]) : list;
    // Newest first.
    if (filed) had.unshift(filed);
    return filed;
  });
}

/** `list` with its removed cards back, going by the first of `lists` that has the same other cards. */
function beforeRemovals<L extends ListedCards>(list: L, removed: readonly string[], lists: readonly L[]): L {
  if (lists.some((had) => listKeyOf(had) === listKeyOf(list))) return list;
  const gone = new Set(removed);
  const rest = ({ cards, identityPrinting }: ListedCards): string =>
    listKeyOf({ cards: cards.filter(({ cardId }) => !gone.has(cardId as string)), identityPrinting });
  return lists.find((had) => rest(had) === rest(list)) ?? list;
}

/** How many versions `games` were played in, the list `deck` has now counted too; 0 when no game recorded a list. */
export function versionCountOf(games: readonly PlayedGame[], deck: Deck | null): number {
  const filed = filedListsOf(games, deck ? [deck] : []).filter((list) => !!list);
  return filed.length === 0 ? 0 : new Set([...filed, ...(deck ? [deck] : [])].map(listKeyOf)).size;
}
