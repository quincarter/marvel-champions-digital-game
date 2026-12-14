/**
 * The list the card view steps through, kept live (#1498). Opened on a hand card, the sheet steps the board's hand row;
 * that row can change while the sheet is open (a card discarded in the villain phase, a draw), and the "Card 2 of 6"
 * stepper and the swipe follow it rather than a copy taken at the opening.
 */
import type { InstanceId } from "@mc/engine";

/**
 * The list to step now: the hand row as drawn now when the sheet steps it, else the list it had. A shown card that has
 * left the row keeps its place in it (where it stood, or the end), so the sheet can still step on to the cards still
 * in hand rather than being stuck on one that is gone.
 */
export function steppedListOf(
  had: readonly InstanceId[],
  handRowNow: readonly InstanceId[] | null,
  shown: InstanceId | null,
): readonly InstanceId[] {
  if (!handRowNow) return had;
  if (!shown || handRowNow.includes(shown) || !had.includes(shown)) return handRowNow;
  const at = Math.min(had.indexOf(shown), handRowNow.length);
  return [...handRowNow.slice(0, at), shown, ...handRowNow.slice(at)];
}
