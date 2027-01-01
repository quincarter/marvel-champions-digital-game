/**
 * Where an Inspect sheet has been (issue #1679): each card it showed before a chip led to another is kept whole, so
 * Back (and a chip naming it) restores it: the live card or the printed one, the side it was turned to, the list the
 * arrows step and the deck's copies. The open decision's button and note are about the card the sheet opened on alone,
 * so they stand only while that one is shown.
 */
import { faceVisible, type GameState, type InstanceId, type TableContext, type ViewerContext } from "@mc/engine";
import type { FollowedRow } from "./siblings.js";
import type { Subject } from "./subject.js";

export interface Opening {
  readonly subject: Subject;
  /** The card's id, to know it again when a chip names it by card id. */
  readonly cardId: string | null;
  readonly siblings: readonly InstanceId[];
  readonly follows: FollowedRow;
  readonly deckCopies: number | null;
}

/** The cards left behind, the one Back returns to last. */
export type Trail = readonly Opening[];

/** Whether two subjects are one card (its sides included). */
const sameCard = (a: Subject, b: Subject): boolean =>
  a.instanceId === b.instanceId && a.card?.cardId === b.card?.cardId;

/** Whether `shown` is still the card the sheet opened on, which the open decision and the note are about. */
export const atOpening = (answers: Subject, shown: Subject): boolean => sameCard(answers, shown);

/** The decision's button and the "why not" note, hidden on every card but the one they are about. */
export function answerFor<C, N>(
  answers: Subject,
  shown: Subject,
  answer: { readonly choice: C | undefined; readonly note: N | undefined },
): { readonly choice: C | undefined; readonly note: N | undefined } {
  return atOpening(answers, shown) ? answer : { choice: undefined, note: undefined };
}

/**
 * The trail as Back sees it from `shown`: without the entries at its end that are the card now shown (the arrows can
 * step back onto it), so Back never leads to where the player already is.
 */
export function behind(trail: Trail, shown: Subject): Trail {
  let end = trail.length;
  while (end > 0 && sameCard(trail[end - 1]!.subject, shown)) end -= 1;
  return end === trail.length ? trail : trail.slice(0, end);
}

/** Whose eyes the sheet reads a card in the game through (`viewOf` in `table-card-model.ts`); undefined for the table's. */
export type ViewOf = (game: GameState, id: InstanceId) => ViewerContext | TableContext | undefined;

/**
 * Whether going back to `visit` still shows the card `cardId`: a printed card always does, a card in the game only
 * while it is that card with its face up. A chip naming one that has since been turned facedown must not lead to it,
 * which would tie the hidden card to the name.
 */
export function stillShows(visit: Opening, cardId: string, game: GameState | null, viewOf: ViewOf): boolean {
  if (visit.cardId !== cardId) return false;
  const id = visit.subject.instanceId;
  if (!id) return true;
  return game !== null && game.instances[id]?.cardId === cardId && faceVisible(game, id, viewOf(game, id));
}

/** The latest visit that matches, with the trail as it was before it; null when the sheet has not been there. */
export function returnTo(
  trail: Trail,
  matches: (visit: Opening) => boolean,
): { readonly to: Opening; readonly trail: Trail } | null {
  for (let at = trail.length - 1; at >= 0; at -= 1) {
    const to = trail[at]!;
    if (matches(to)) return { to, trail: trail.slice(0, at) };
  }
  return null;
}
