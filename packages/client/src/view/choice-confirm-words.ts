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

const CARD_REFS: ReadonlySet<ChoiceOption["ref"]["kind"]> = new Set(["card", "facedownCard", "cardDefinition"]);
const allCards = (options: readonly ChoiceOption[]): boolean => options.every(({ ref }) => CARD_REFS.has(ref.kind));
const allPlayers = (options: readonly ChoiceOption[]): boolean => options.every(({ ref }) => ref.kind === "player");

/** "Pick 1 card", "Pick 2 players" or "Pick 1 option", by what is offered. */
export function pickWordsOf(options: readonly ChoiceOption[], count: number): string {
  if (allCards(options)) return tPlural("choice.words.pick", count);
  if (allPlayers(options)) return tPlural("choice.words.pickPlayers", count);
  return tPlural("choice.words.pickOption", count);
}

/**
 * A division's words ("Assign 3 damage", then "2 left to place"): its options are one point each, not cards to pick.
 * Null for any other choice.
 */
export function divideWordsOf(
  choice: Pick<PendingChoice, "prompt" | "minSelections">,
  selected: number,
): string | null {
  const { prompt, minSelections } = choice;
  if (prompt.kind !== "divide" && prompt.kind !== "assignIndirectDamage") return null;
  // Short of the minimum, Confirm is off and the words say what is missing; past it they say what it will do.
  if (selected > 0 && selected < minSelections)
    return t("choice.words.leftToPlace", { count: minSelections - selected });
  const what = prompt.kind === "divide" ? prompt.what : "damage";
  const upTo = selected === 0 && minSelections < prompt.amount;
  const count = selected > 0 ? selected : prompt.amount;
  if (what === "damage") return t(upTo ? "choice.words.assignUpToDamage" : "choice.words.assignDamage", { count });
  if (what === "heal") return t(upTo ? "choice.words.assignUpToHeal" : "choice.words.assignHeal", { count });
  if (what !== "threat") return t(upTo ? "choice.words.assignUpToPoints" : "choice.words.assignPoints", { count });
  // A divided threat is threat taken off schemes.
  return t(upTo ? "choice.words.removeUpToThreat" : "choice.words.removeThreat", { count });
}

/** "Pick 2 cards to discard": the line that asks, Confirm and the held hand's title (`held-pick.ts`) say it alike. */
export const pickDiscardWords = (count: number): string => tPlural("choice.words.pickDiscard", count);

/** The same where more than the fewest may go: "Pick 1–3 cards to discard". */
export const pickDiscardRangeWords = (least: number, most: number): string =>
  t("choice.words.pickDiscardRange", { range: `${least}–${most}` });

/** An `orderKeywords` choice's options are effects, whatever card each names: how many go in order. Null for any other. */
const orderEffectsWords = ({ prompt, minSelections }: PendingChoice): string | null =>
  prompt.kind === "orderKeywords" ? t("choice.words.pickEffectsInOrder", { count: minSelections }) : null;

/** Answers of `size` picks that between them hold every option, so none on offer goes untried. */
export function sampleAnswers(ids: readonly string[], size: number): string[][] {
  return Array.from({ length: Math.ceil(ids.length / size) }, (_, index) => {
    const start = Math.min(index * size, ids.length - size);
    return ids.slice(start, start + size);
  });
}

/**
 * "Pick 1 card to discard", when every way of answering is known to discard what it picks, and "Pick 3 effects in order";
 * null when the action is not known. Confirm and the line that asks say the same thing with it.
 */
export function knownActionWords(state: GameState, choice: PendingChoice, deps: EngineDeps): string | null {
  const ordering = orderEffectsWords(choice);
  if (ordering !== null) return ordering;
  const least = confirmMinimum(choice);
  if (choice.minSelections < 1 || isAcknowledgeOnly(choice) || !allCards(choice.options)) return null;
  if (divideWordsOf(choice, 0) !== null) return null;
  const ids = choice.options.map((o) => o.optionId);
  if (ids.length < choice.minSelections) return null;
  const sets = sampleAnswers(ids, choice.minSelections);
  return sets.every((picked) => discardsPicks(state, choice, picked, deps))
    ? choice.maxSelections > least
      ? pickDiscardRangeWords(least, choice.maxSelections)
      : pickDiscardWords(least)
    : null;
}

/**
 * The order picked, in words: "Iron Man, then Spider-Man". Past two names it is the first two and how many follow, so
 * the button holds it.
 */
export function orderWordsOf(names: readonly string[]): string {
  const [first, second, ...rest] = names;
  if (first === undefined) return "";
  if (second === undefined) return t("choice.words.choose", { name: first });
  const two = t("choice.words.then", { first, next: second });
  return rest.length === 0 ? two : t("choice.words.thenMore", { names: two, count: rest.length });
}

/** Why the players are being ordered: whose effect each of them is about to resolve. Null for any other choice. */
export function orderPlayersLine(choice: Pick<PendingChoice, "prompt">, card: string | null): string | null {
  const { prompt } = choice;
  if (prompt.kind !== "orderPlayers") return null;
  if (prompt.reason === "dealEncounterCards") return t("choice.words.orderDeal");
  return card ? t("choice.words.orderResolve", { card }) : null;
}

export function confirmWordsOf(
  state: GameState,
  choice: PendingChoice,
  selected: readonly string[],
  nameOf: (option: ChoiceOption) => string,
  deps: EngineDeps,
): string {
  if (isAcknowledgeOnly(choice)) return commitLabelOf(choice);
  const divided = divideWordsOf(choice, selected.length);
  if (divided !== null) return divided;
  const missing = Math.max(confirmMinimum(choice) - selected.length, 0);
  const players = choice.ordered && choice.options.every(({ ref }) => ref.kind === "player");
  if (players && missing > 0)
    return selected.length === 0
      ? t("choice.words.pickPlayersInOrder", { count: missing })
      : t("choice.words.pickMore", { count: missing });
  if (players && selected.length > 0)
    return orderWordsOf(
      selected.flatMap((id) => choice.options.filter((option) => option.optionId === id).map(nameOf)),
    );
  const ordering = missing > 0 ? orderEffectsWords(choice) : null;
  if (ordering !== null) return selected.length === 0 ? ordering : t("choice.words.pickMore", { count: missing });
  if (selected.length === 0 || missing > 0) {
    if (missing === 0) return commitLabelOf(choice);
    if (!allCards(choice.options)) return pickWordsOf(choice.options, missing);
    const discards = knownActionWords(state, choice, deps) !== null;
    return discards ? pickDiscardWords(missing) : tPlural("choice.words.pick", missing);
  }
  if (choice.ordered) return t("choice.words.order");
  const picked = selected.flatMap((id) => choice.options.filter((option) => option.optionId === id));
  const discards = discardsPicks(state, choice, selected, deps);
  if (picked.length > 1) {
    if (discards) return tPlural("choice.words.discardMany", picked.length);
    const noun = allCards(picked) ? "chooseMany" : allPlayers(picked) ? "choosePlayers" : "chooseOptions";
    return tPlural(`choice.words.${noun}`, picked.length);
  }
  const name = picked[0] ? nameOf(picked[0]) : "";
  if (name === "" || name.length > NAMED_MAX) return commitLabelOf(choice);
  // An answer in words is quoted, not turned into a sentence ("Choose Take 2 damage").
  if (picked[0]!.ref.kind === "none") return t("choice.confirmPicked", { title: name });
  return t(discards ? "choice.words.discard" : "choice.words.choose", { name });
}
