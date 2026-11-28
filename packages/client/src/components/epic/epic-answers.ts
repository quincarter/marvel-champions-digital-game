import type { McAnswerChip } from "@mc/ui";
import type { EpicButtonModel } from "./epic.types.js";

/**
 * Epic buttons as `mc-answer-row` chips. `markPrimary`: the primary one (the character the engine lists the power for) wears
 * the chosen look, as on a card in another table; a table's own buttons are all plain.
 */
export function epicAnswers(buttons: readonly EpicButtonModel[], markPrimary: boolean): McAnswerChip[] {
  return buttons.map((button) => ({
    stop: button.stop,
    label: button.label,
    action: button.action,
    disabled: button.disabled === true,
    selected: markPrimary && button.look === "primary",
  }));
}
