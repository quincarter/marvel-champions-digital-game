/**
 * The list the card view steps through, kept live (#1498). Opened on a hand card, the sheet steps the board's hand row;
 * that row can change while the sheet is open (a card discarded in the villain phase, a draw), and the "Card 2 of 6"
 * stepper and the swipe follow it rather than a copy taken at the opening.
 */
import type { InstanceId } from "@mc/engine";

/** The list to step now: the hand row as drawn now when the sheet steps it, else the list it opened with. */
export function steppedListOf(
  opened: readonly InstanceId[],
  handRowNow: readonly InstanceId[] | null,
): readonly InstanceId[] {
  return handRowNow ?? opened;
}
