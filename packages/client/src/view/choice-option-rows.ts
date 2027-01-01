/**
 * The rows of a "choose one" sheet (#412): every option the engine offered, then every option on the card it did not
 * offer (#1827), each group in the card's own order, so an option is never missing without a word. An offered row is the
 * engine's option (by its place in `choice.options`); a barred row is drawn disabled with why
 * (`unavailableOptionReasons`). Only what is drawn is grouped: the options keep the engine's order and ids, which saves
 * and replays hold, and the keyboard and controller walk them in that order (`choiceFocusOrder`), top to bottom.
 */
import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { choiceSheetNoteOf } from "./choice-sheet-notes.js";

export type ChoiceRow =
  | { readonly kind: "option"; readonly optionIndex: number }
  | { readonly kind: "unavailable"; readonly label: string; readonly why: string };

export function choiceRowsOf(
  choice: Pick<PendingChoice, "options">,
  unavailable: readonly { readonly index: number; readonly label: string; readonly why: string }[],
): ChoiceRow[] {
  return [
    ...choice.options.map((_, optionIndex): ChoiceRow => ({ kind: "option", optionIndex })),
    ...[...unavailable]
      .sort((a, b) => a.index - b.index)
      .map(({ label, why }): ChoiceRow => ({ kind: "unavailable", label, why })),
  ];
}

/** The most options an upright phone's villain phase lists itself, a row each. */
export const MOST_PLAIN_ROWS = 3;
/** The longest option such a row holds whole, and the longest that shares it with why it cannot be picked. */
const LONGEST_ROW = 90;
const LONGEST_BARRED = 45;

/**
 * A card's "choose one" that is only its options, in words (Hydra Bomber: "Take 2 damage", "Place 1 threat"): one pick,
 * nothing to warn of, nobody else's say. The villain phase's panel asks these itself; anything more takes the sheet.
 */
export function isPlainChooseOne(state: GameState, choice: PendingChoice, deps: EngineDeps): boolean {
  const { prompt, options } = choice;
  return (
    prompt.kind === "chooseOption" &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    choice.onBehalfOf === undefined &&
    options.every((option) => option.ref.kind === "none") &&
    options.every((option) => option.label.length <= LONGEST_ROW) &&
    (prompt.unavailable?.options ?? []).every((option) => option.label.length <= LONGEST_BARRED) &&
    options.length + (prompt.unavailable?.options.length ?? 0) <= MOST_PLAIN_ROWS &&
    choiceSheetNoteOf(state, choice, deps) === null
  );
}
