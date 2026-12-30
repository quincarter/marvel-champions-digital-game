/** When the player's hand steps back: while the open question is not about it. Pure. */

import type { InstanceId } from "@mc/engine";

export interface HandQuestionNow {
  /** The yellow box's question is up, on any table, with the card that asks it. */
  readonly box: { readonly source: InstanceId | null } | null;
  readonly looseCards: boolean;
  readonly hand: readonly InstanceId[];
  /** The cards a press may answer with now; empty when nothing is asked. */
  readonly asked: readonly InstanceId[];
  /** The hand itself asks: its cards are the answers, or they pay. */
  readonly byHand: boolean;
  /** The card the pick is for: the one being played, or the one whose ability asks. */
  readonly asker: InstanceId | null;
}

/** The hand set back but for the card that asks; null while it keeps its place. */
export function handAsideOf(now: HandQuestionNow): { readonly but: InstanceId | null } | null {
  if (now.box) return { but: now.box.source };
  if (!now.looseCards || now.asked.length === 0 || now.byHand) return null;
  return now.hand.some((id) => now.asked.includes(id)) ? null : { but: now.asker };
}
