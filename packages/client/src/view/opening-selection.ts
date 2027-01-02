/** What a decision opens with selected, read with the game it is asked in (`initialChoiceSelection` has the rules). */
import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { initialChoiceSelection } from "./choice-focus.js";
import { costDamageWarningOf } from "./cost-damage-warning.js";
import { loneDiscardOf } from "./held-pick.js";

/**
 * A lone option starts picked, except where one stray Enter or Start would then cost the player something: an interrupt
 * that undoes a payment (#1655), and the one card a discard would throw away (#1827).
 */
export function openingSelectionOf(game: GameState | null, choice: PendingChoice, deps: EngineDeps): readonly string[] {
  const startsEmpty =
    game !== null && (costDamageWarningOf(game, choice, deps) !== null || loneDiscardOf(game, choice) !== null);
  return initialChoiceSelection(choice, startsEmpty);
}
