/**
 * Which version of a deck each of its games counts for (issue #1827 §1.3): a version is one card list. A game is its own
 * list's, apart from a campaign's. A campaign plays its own copy of the deck and only adds cards to it along the way, so
 * a run is filed whole: under the list it began with when the deck had exactly that one by then, else under the newest
 * list the deck had by then that it can have grown from, else as a version of its own. Never under a list made later.
 */
import type { Deck } from "@mc/content";
import { listChangesOf, listKeyOf, type ListedCards } from "./deck-lineage.js";

/** A game of a deck, as far as its version goes. */
export interface PlayedGame<L extends ListedCards = ListedCards> {
  readonly startedAt: number;
  /** One text per campaign run; null for any other game. */
  readonly run: string | null;
  /** Null when no list is known for it. */
  readonly list: L | null;
}

/** A list the deck is known to have had from `since` on. */
export interface KnownList<L extends ListedCards = ListedCards> {
  readonly list: L;
  readonly since: number;
}

/** When `deck` got the list it has: its last save, or ever since for one no player edits. */
export const listedSince = (deck: Pick<Deck, "source" | "updatedAt">): number =>
  deck.source.kind === "precon" ? 0 : Date.parse(deck.updatedAt ?? "") || 0;

/** The list each of `games` counts for, in their order, oldest first. */
export function filedListsOf<L extends ListedCards>(
  games: readonly PlayedGame<L>[],
  known: readonly KnownList<L>[] = [],
): (L | null)[] {
  const had = [...known];
  const runs = new Map<string, L>();
  const beganWith = (played: L, at: number): L => {
    const before = had.filter(({ since }) => since <= at).sort((a, b) => b.since - a.since);
    const grewFrom = ({ list }: KnownList<L>): boolean => {
      const { removed, printing } = listChangesOf(list, played);
      return removed.length === 0 && !printing;
    };
    const exact = before.some(({ list }) => listKeyOf(list) === listKeyOf(played));
    return exact ? played : (before.find(grewFrom)?.list ?? played);
  };
  return games.map(({ startedAt, run, list }) => {
    if (!list) return null;
    const filed = run === null ? list : (runs.get(run) ?? beganWith(list, startedAt));
    if (run !== null) runs.set(run, filed);
    had.push({ list: filed, since: startedAt });
    return filed;
  });
}

/** How many versions `games` were played in, the list `deck` has now counted too; 0 when no game recorded a list. */
export function versionCountOf(games: readonly PlayedGame[], deck: Deck | null): number {
  const filed = filedListsOf(games, deck ? [{ list: deck, since: listedSince(deck) }] : []).filter((list) => !!list);
  return filed.length === 0 ? 0 : new Set([...filed, ...(deck ? [deck] : [])].map(listKeyOf)).size;
}
