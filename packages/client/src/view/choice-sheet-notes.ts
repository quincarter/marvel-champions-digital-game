/**
 * The note drawn above a choice sheet's cards, before any pick: what the pick is for ("Deal 2 damage"), and what the
 * player should know first (a card's own warning, a cost its damage pays, why an enemy is missing). One line of text, or
 * null when there is nothing to say.
 */
import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { attackTargetNoteOf, choiceNoteOf } from "./choice-tile-notes.js";
import { costDamageWarningOf } from "./cost-damage-warning.js";
import { pendingAmountNoteOf } from "./pending-amount-note.js";
import { scenarioAreaPickNote } from "./scenario-area-pile.js";

export function choiceSheetNoteOf(state: GameState | null, choice: PendingChoice, deps: EngineDeps): string | null {
  const warning =
    choiceNoteOf(choice) ??
    (state
      ? (costDamageWarningOf(state, choice, deps) ??
        attackTargetNoteOf(state, choice, deps) ??
        scenarioAreaPickNote(state, choice))
      : null);
  const amount = state ? pendingAmountNoteOf(state, choice, deps) : null;
  return amount && warning ? `${amount}. ${warning}` : (amount ?? warning);
}
