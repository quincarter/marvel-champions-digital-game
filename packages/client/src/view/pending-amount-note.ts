/**
 * The line a target pick carries when the amount it will be used for is known: "Deal 3 damage", "Remove 3 threat"
 * (issue #1655, In Harm's Way's X). The number is the engine's `pendingTargetAmount`, never worked out here.
 */

import { pendingTargetAmount, type EngineDeps, type GameState, type PendingChoice } from "@mc/engine";
import { t } from "../i18n/translate.js";

/** Null for a choice that is not the open one, not a target pick, or whose amount cannot be known yet. */
export function pendingAmountNoteOf(state: GameState, choice: PendingChoice, deps: EngineDeps): string | null {
  if (state.pendingChoice?.choiceId !== choice.choiceId) return null;
  const pending = pendingTargetAmount(state, deps);
  if (!pending) return null;
  const key = pending.kind === "damage" ? "pendingAmount.damage" : "pendingAmount.threatRemoved";
  return t(key, { amount: pending.amount });
}
