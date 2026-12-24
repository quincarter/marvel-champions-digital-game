/**
 * The card an Inspect sheet was opened on, kept whole so a chip that leads back to it restores it: the live card or the
 * printed one, the list the arrows step and the deck's copies. The open decision's button and note are about that card
 * alone, so they stand only while it is the one shown.
 */
import type { InstanceId } from "@mc/engine";
import type { Subject } from "./subject.js";

export interface Opening {
  /** Where a chip leads back to: what the sheet opened on, or the card last stepped to. */
  readonly subject: Subject;
  /** What the sheet opened on: the card the open decision and the note are about. */
  readonly answers: Subject;
  /** The return card's id, to know it again when a chip names it by card id. */
  readonly cardId: string | null;
  readonly siblings: readonly InstanceId[];
  readonly handRow: boolean;
  readonly deckCopies: number | null;
}

/** Whether `shown` is still the card the sheet opened on (its other sides included). */
export const atOpening = (opening: Opening, shown: Subject): boolean =>
  shown.instanceId === opening.answers.instanceId && shown.card?.cardId === opening.answers.card?.cardId;

/** The return point after a step to `subject` through `list`, which may be another than the sheet opened with. */
export const steppedTo = (
  opening: Opening,
  subject: Subject,
  cardId: string | null,
  list: Pick<Opening, "siblings" | "handRow">,
): Opening => ({ ...opening, subject, cardId, siblings: list.siblings, handRow: list.handRow });

/** The decision's button and the "why not" note, hidden on every card but the one they are about. */
export function answerFor<C, N>(
  opening: Opening,
  shown: Subject,
  answer: { readonly choice: C | undefined; readonly note: N | undefined },
): { readonly choice: C | undefined; readonly note: N | undefined } {
  return atOpening(opening, shown) ? answer : { choice: undefined, note: undefined };
}
