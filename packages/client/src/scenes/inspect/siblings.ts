/**
 * The list the card view steps through, kept live (#1498). Opened on a hand card, the sheet steps the board's hand row;
 * that row can change while the sheet is open (a card discarded in the villain phase, a draw), and the "Card 2 of 6"
 * stepper and the swipe follow it rather than a copy taken at the opening. A deck its owner looks through (Daredevil's
 * Sense deck, #1834) is followed the same way.
 */
import type { GameState, InstanceId } from "@mc/engine";
import { lookThroughDeckOf, tuckedSiblings, type LookThroughDeck, type SeesAs } from "../../view/inspect-notes.js";

/** What the sheet's list is kept up to date with: the board's hand row, the deck its cards lie in, or nothing. */
export type FollowedRow = "hand" | Pick<LookThroughDeck, "owner" | "name"> | null;

/**
 * What the sheet steps through when it is opened on `id` with no list of its own: a deck its owner may look through,
 * whole and from the top, else the card's host and what is under or on it (`tuckedSiblings`). Where this device may not
 * look, the deck is followed with nothing to step, so it opens if its owner shares it while the sheet is up.
 */
export function steppedFrom(
  state: GameState,
  id: InstanceId,
  seesAs: SeesAs,
): { readonly siblings: readonly InstanceId[]; readonly follows: FollowedRow } {
  const deck = lookThroughDeckOf(state, id);
  if (!deck) return { siblings: tuckedSiblings(state, id), follows: null };
  return { siblings: seesAs(deck.owner) ? deck.cards : [], follows: { owner: deck.owner, name: deck.name } };
}

/**
 * The followed row as it is now, or null when nothing is followed. A deck is empty here while this device may not look
 * through it (its owner hid their hand again).
 */
export function rowNow(
  follows: FollowedRow,
  handRow: () => readonly InstanceId[] | null,
  state: GameState | null,
  seesAs: SeesAs,
): readonly InstanceId[] | null {
  if (follows === "hand") return handRow();
  if (!follows || !state) return null;
  if (!seesAs(follows.owner)) return [];
  return state.players.find((seat) => seat.playerId === follows.owner)?.separateDecks[follows.name]?.deck ?? [];
}

/**
 * The list to step now: the followed row as it is now (`rowNow`), else the list it had. A shown card that has
 * left the row keeps its place in it (where it stood, or the end), so the sheet can still step on to the cards still
 * there rather than being stuck on one that is gone.
 */
export function steppedListOf(
  had: readonly InstanceId[],
  now: readonly InstanceId[] | null,
  shown: InstanceId | null,
): readonly InstanceId[] {
  if (!now) return had;
  if (!shown || now.includes(shown) || !had.includes(shown)) return now;
  const at = Math.min(had.indexOf(shown), now.length);
  return [...now.slice(0, at), shown, ...now.slice(at)];
}
