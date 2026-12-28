/**
 * What the docked Confirm says: what is still missing, then what it will do. The effect comes from the engine's own dry
 * run (`askPreview`): "Discard" only when the run moves every picked card to a discard pile as the first thing that
 * happens to it. Anything else is "Choose".
 */
import type { ChoiceOption, EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { t, tPlural } from "../i18n/translate.js";
import { commitLabelOf, confirmMinimum, isAcknowledgeOnly } from "./choice-focus.js";
import { askPreview, PREVIEW_UNAVAILABLE } from "./previews.js";

/** The longest option name Confirm repeats. */
const NAMED_MAX = 26;

/** True when answering with these picks is known to discard every one of them; false when unknown or not so. */
export function discardsPicks(
  state: GameState,
  choice: PendingChoice,
  optionIds: readonly string[],
  deps: EngineDeps,
): boolean {
  const picked = choice.options.filter((option) => optionIds.includes(option.optionId));
  const cards = picked.flatMap(({ ref }) => (ref.kind === "card" ? [ref.instanceId] : []));
  if (cards.length === 0 || cards.length !== picked.length) return false;
  const answer = {
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.choiceId,
    selectedOptionIds: optionIds,
  } as const;
  const result = askPreview(state, answer, deps);
  if (result === null || result === PREVIEW_UNAVAILABLE) return false;
  // The answer's own echo names the pick too, and says nothing of what happens to it.
  const events = result.events.filter((event) => event.type !== "choiceResolved" && event.type !== "targetChosen");
  return cards.every((id) => {
    const first = events.find((event) => JSON.stringify(event).includes(`"${id}"`));
    if (first?.type === "cardDiscardedFromPlay") return true;
    return first?.type === "cardMoved" && (first.to.kind === "discard" || first.to.kind === "encounterDiscard");
  });
}

const allCards = (options: readonly ChoiceOption[]): boolean =>
  options.every(({ ref }) => ref.kind === "card" || ref.kind === "ability");

/** "Pick 1 card", "Pick 1 option" or "Pick a player", by what is offered. */
export function pickWordsOf(options: readonly ChoiceOption[], count: number): string {
  if (allCards(options)) return tPlural("choice.words.pick", count);
  if (options.every(({ ref }) => ref.kind === "player")) return t("choice.words.pickPlayer");
  return tPlural("choice.words.pickOption", count);
}

/**
 * "Pick 1 card to discard", when every way of answering is known to discard what it picks; null when the action is not
 * known. Confirm and the line that asks say the same thing with it.
 */
export function knownActionWords(state: GameState, choice: PendingChoice, deps: EngineDeps): string | null {
  const least = confirmMinimum(choice);
  if (choice.minSelections < 1 || isAcknowledgeOnly(choice) || !allCards(choice.options)) return null;
  const sets =
    choice.minSelections > 1
      ? [choice.options.slice(0, choice.minSelections).map((o) => o.optionId)]
      : choice.options.map((o) => [o.optionId]);
  return sets.every((ids) => discardsPicks(state, choice, ids, deps))
    ? tPlural("choice.words.pickDiscard", least)
    : null;
}

export function confirmWordsOf(
  state: GameState,
  choice: PendingChoice,
  selected: readonly string[],
  nameOf: (option: ChoiceOption) => string,
  deps: EngineDeps,
): string {
  if (isAcknowledgeOnly(choice)) return commitLabelOf(choice);
  const missing = Math.max(confirmMinimum(choice) - selected.length, 0);
  if (selected.length === 0 || missing > 0) {
    if (missing === 0) return commitLabelOf(choice);
    if (!allCards(choice.options)) return pickWordsOf(choice.options, missing);
    const discards = knownActionWords(state, choice, deps) !== null;
    return tPlural(discards ? "choice.words.pickDiscard" : "choice.words.pick", missing);
  }
  if (choice.ordered) return t("choice.words.order");
  const picked = selected.flatMap((id) => choice.options.filter((option) => option.optionId === id));
  const discards = discardsPicks(state, choice, selected, deps);
  if (picked.length > 1)
    return tPlural(discards ? "choice.words.discardMany" : "choice.words.chooseMany", picked.length);
  const name = picked[0] ? nameOf(picked[0]) : "";
  if (name === "" || name.length > NAMED_MAX) return commitLabelOf(choice);
  // An answer in words is quoted, not turned into a sentence ("Choose Take 2 damage").
  if (picked[0]!.ref.kind === "none") return t("choice.confirmPicked", { title: name });
  return t(discards ? "choice.words.discard" : "choice.words.choose", { name });
}
