/**
 * The questions about one's own cards that a table of loose cards asks from the hand held large (#659): which they are,
 * which cards of the hand cannot be picked and why, and the count the panel says. Pure; the rules are the engine's own.
 */

import { cardTotalFault, cardTotalOf, type ChoicePrompt, type InstanceId, type PendingChoice } from "@mc/engine";
import { t, tPlural } from "../i18n/translate.js";
import { cappedOptionIds, pickCapNoteOf } from "./capped-pick.js";

/** The end-of-turn discard, a cost paid by discarding from hand, or an effect that picks from one's own hand alone. */
export type HeldKind = "discard" | "cost" | "cards";

export function heldKindOf(prompt: ChoicePrompt): HeldKind | null {
  if (prompt.kind === "discardDownToHandSize") return "discard";
  if (prompt.kind === "chooseCostCards") return prompt.mode === "discardFromHand" ? "cost" : null;
  return prompt.kind === "chooseCards" && prompt.ownHand ? "cards" : null;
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
  const capped = cappedOptionIds(choice, selected);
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
  const { minSelections: least, maxSelections: most } = choice;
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
