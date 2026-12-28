/**
 * The questions about one's own cards that a table of loose cards asks from the hand held large (#659): which they are,
 * which cards of the hand cannot be picked and why, and the count the panel says. Pure; the rules are the engine's own.
 */

import {
  cardTotalFault,
  cardTotalOf,
  getInstance,
  type ChoicePrompt,
  type GameState,
  type InstanceId,
  type PendingChoice,
} from "@mc/engine";
import { t, tPlural } from "../i18n/translate.js";
import { cappedOptionIds, pickCapNoteOf, pickCapOf } from "./capped-pick.js";

/**
 * The end-of-turn discard, any other pick whose cards are discarded (a cost, or an effect), or an effect that picks from
 * one's own hand alone for something else.
 */
export type HeldKind = "discard" | "discardPick" | "cards";

export function heldKindOf(prompt: ChoicePrompt): HeldKind | null {
  if (prompt.kind === "discardDownToHandSize") return "discard";
  if (prompt.kind === "chooseCostCards") return prompt.mode === "discardFromHand" ? "discardPick" : null;
  if (prompt.kind === "chooseTarget") return prompt.purpose === "discard" && prompt.ownHand ? "discardPick" : null;
  if (prompt.kind !== "chooseCards" || !prompt.ownHand) return null;
  return prompt.purpose === "discard" ? "discardPick" : "cards";
}

/**
 * False for a discard an effect asks that the popup keeps: one raised in the villain phase, or by another player's card
 * (the hand lifts for the player's own turn; what comes at them from elsewhere is asked as it was).
 */
export function heldForAsker(
  state: GameState,
  choice: Pick<PendingChoice, "prompt" | "playerId">,
  source: InstanceId | null,
): boolean {
  if (choice.prompt.kind !== "chooseTarget") return true;
  const controller = source ? getInstance(state, source)?.controllerId : null;
  return state.step.phase !== "villain" && (!controller || controller === choice.playerId);
}

/**
 * The fewest cards a confirm may send: the engine's own minimum, or what a discard cost needs where it asks for none so
 * that fewer backs out, and never none.
 */
export function heldLeastOf(choice: Pick<PendingChoice, "prompt" | "minSelections">): number {
  const cost = choice.prompt.kind === "chooseCostCards" ? (choice.prompt.atLeast ?? 0) : 0;
  return Math.max(choice.minSelections, cost);
}

/** The title of a discard the engine only words as a pick ("Choose cards", "Choose a target"), or null for the rest. */
export function heldTitleOf(choice: Pick<PendingChoice, "prompt" | "minSelections" | "maxSelections">): string | null {
  const { prompt, minSelections: least, maxSelections: most } = choice;
  if (prompt.kind !== "chooseCards" && prompt.kind !== "chooseTarget") return null;
  if (prompt.purpose !== "discard") return null;
  return least === most ? tPlural("handPick.title", least) : t("handPick.titleSome");
}

type Counted = Pick<PendingChoice, "prompt" | "minSelections" | "maxSelections">;

const maxTotalOf = (choice: Pick<PendingChoice, "prompt">) =>
  choice.prompt.kind === "chooseCards" ? (choice.prompt.maxTotal ?? null) : null;

/** False when a press would make a selection the engine refuses for its combined total (`chooseCards.maxTotal`). */
export function withinTotal(choice: Pick<PendingChoice, "prompt">, next: readonly string[]): boolean {
  const limit = maxTotalOf(choice);
  return limit === null || cardTotalFault(limit, next) === null;
}

/**
 * The tag each card of the hand that a press cannot add wears, in words, so no state rests on color: one the question
 * does not offer, one past a discard's cap, one that would take the total over its limit. With one pick only, a press
 * swaps it, so only a card over the limit by itself is over.
 */
export function heldBlockedOf(
  choice: Pick<PendingChoice, "prompt" | "maxSelections">,
  optionIds: ReadonlyMap<InstanceId, string>,
  selected: readonly string[],
  hand: readonly InstanceId[],
): ReadonlyMap<InstanceId, string> {
  // With one pick only a press swaps it, so a card under the cap's own count can always be taken in place of another.
  const swaps = choice.maxSelections === 1 && (pickCapOf(choice)?.atMost ?? 0) > 0;
  const capped = swaps ? new Set<string>() : cappedOptionIds(choice, selected);
  const blocked = new Map<InstanceId, string>();
  for (const id of hand) {
    const optionId = optionIds.get(id);
    if (optionId === undefined || capped.has(optionId)) blocked.set(id, t("handPick.cannotTag"));
    else if (!selected.includes(optionId)) {
      const next = choice.maxSelections === 1 ? [optionId] : [...selected, optionId];
      if (!withinTotal(choice, next)) blocked.set(id, t("handPick.overTag"));
    }
  }
  return blocked;
}

/** The hand's commit button says what it does, as the end-of-turn discard's does: the verb, then how many are picked. */
export function heldConfirmLabelOf(kind: HeldKind, picked: number): string {
  if (kind === "cards") return picked > 0 ? t("handPick.pickCount", { count: picked }) : t("handPick.pick");
  return picked > 0 ? t("handPick.discardCount", { count: picked }) : t("handPick.discard");
}

/** The count lines of a cost's or an effect's pick: what is still owed or how many are picked, and each limit. */
export function heldPickLinesOf(
  choice: Counted & Pick<PendingChoice, "options">,
  selected: readonly string[],
): string[] {
  const least = heldLeastOf(choice);
  const most = choice.maxSelections;
  const picked = selected.length;
  const lines: string[] = [];
  if (picked < least) lines.push(tPlural("handPick.left", least - picked));
  else if (least === most) lines.push(t("handPick.ready"));
  if (most > least) {
    lines.push(t("handPick.picked", { picked, max: most }));
    if (picked === most && most > 1 && most < choice.options.length) lines.push(t("handPick.full"));
  }
  const limit = maxTotalOf(choice);
  if (limit) {
    lines.push(t("handPick.total", { total: cardTotalOf(limit, selected), atMost: limit.atMost }));
  }
  const cap = pickCapNoteOf(choice);
  if (cap) lines.push(cap);
  return lines;
}
