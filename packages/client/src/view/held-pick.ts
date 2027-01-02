/**
 * The questions about one's own cards that a table of loose cards asks from the hand held large (#659): which they are,
 * which cards of the hand cannot be picked and why, and the count the panel says. Pure; the rules are the engine's own.
 */

import {
  cardOf,
  cardTotalFault,
  cardTotalOf,
  type ChoicePrompt,
  type GameState,
  type InstanceId,
  type PendingChoice,
} from "@mc/engine";
import { t, tPlural } from "../i18n/translate.js";
import { cappedOptionIds, pickCapNoteOf, pickCapOf } from "./capped-pick.js";
import { pickDiscardRangeWords, pickDiscardWords } from "./choice-confirm-words.js";
import { optionLabelOf } from "./names.js";
import { cardLabelIn } from "./option-label-text.js";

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
 * The fewest cards a confirm may send: the engine's own minimum, or what a discard cost needs where it asks for none so
 * that fewer backs out.
 */
export function heldLeastOf(choice: Pick<PendingChoice, "prompt" | "minSelections">): number {
  const cost = choice.prompt.kind === "chooseCostCards" ? (choice.prompt.atLeast ?? 0) : 0;
  return Math.max(choice.minSelections, cost);
}

/**
 * Whether the hand's commit may send `picked` cards: never none (going on with none is Decline's, or Nevermind's), and
 * never short of a cost that asks a number of cards. A cost that asks a combined value instead ("a combined resource
 * cost of 3 or more") carries no number here: one card enables the commit, and a pick short of the value backs out of
 * the ability, as from the popup. No card in the pool asks that way from the held hand: the one combined cost is a
 * Hero Action's (Advanced Glider, `sm` 27136), picked before the command is sent, where the engine judges every pick
 * (`discard-choice-model.ts`). The button, the keys and the pad all ask this.
 */
export function heldEnough(choice: Pick<PendingChoice, "prompt" | "minSelections">, picked: number): boolean {
  return picked >= Math.max(1, heldLeastOf(choice));
}

/** The title of a discard the engine only words as a pick ("Choose cards", "Choose a target"), or null for the rest. */
export function heldTitleOf(choice: Pick<PendingChoice, "prompt" | "minSelections" | "maxSelections">): string | null {
  const { prompt, minSelections: least, maxSelections: most } = choice;
  if (prompt.kind !== "chooseCards" && prompt.kind !== "chooseTarget") return null;
  if (prompt.purpose !== "discard") return null;
  if (least === most) return pickDiscardWords(least);
  if (least > 0) return pickDiscardRangeWords(least, most);
  return t(most === 1 ? "handPick.titleMay" : "handPick.titleSome");
}

/** What `loneDiscardOf` reads of a choice; a caller that has only some of it asks the plain question. */
type LoneAsk = Pick<PendingChoice, "prompt" | "minSelections"> &
  Partial<Pick<PendingChoice, "maxSelections" | "options" | "playerId" | "onBehalfOf">>;

/** A discard that comes down to one card of the player's own hand, to go or to stay. */
export interface LoneDiscard {
  /** What "Discard" answers; "Keep" answers with nothing. */
  readonly optionId: string;
  /** "Discard Backflip?" */
  readonly title: string;
}

/**
 * The one card an optional discard from one's own hand can take, asked as a plain yes or no on every table (#1827);
 * null for any other question. A cost is not one, whichever prompt asks it: passing on it backs out of the ability or
 * uses it for nothing, which "Keep" would not say.
 */
export function loneDiscardOf(state: GameState, choice: LoneAsk): LoneDiscard | null {
  const { prompt, options = [], maxSelections = 0 } = choice;
  const [only] = options;
  const kind = heldKindOf(prompt);
  if (prompt.kind === "chooseCostCards" || (kind !== "discard" && kind !== "discardPick")) return null;
  if ((prompt.kind === "chooseCards" || prompt.kind === "chooseTarget") && prompt.cost) return null;
  if (!only || options.length > 1 || choice.minSelections > 0 || maxSelections < 1) return null;
  if (only.ref.kind !== "card" || only.picksMany || choice.onBehalfOf !== undefined) return null;
  const { optionId, ref } = only;
  const hand = state.players.find((player) => player.playerId === choice.playerId)?.hand ?? [];
  if (!hand.includes(ref.instanceId)) return null;
  // A card over the question's own limit cannot go, so there is nothing to ask of it.
  if (heldBlockedOf({ prompt, maxSelections }, new Map([[ref.instanceId, optionId]]), [], [ref.instanceId]).size > 0)
    return null;
  // Named as its card is printed in the player's language, beside the card itself.
  const name = cardLabelIn(cardOf(state, ref.instanceId), optionLabelOf(state, only));
  return { optionId, title: t("handPick.titleOne", { name }) };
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
  }
  if (picked === most && most > 1 && most < choice.options.length) lines.push(t("handPick.full"));
  const limit = maxTotalOf(choice);
  if (limit) {
    lines.push(t("handPick.total", { total: cardTotalOf(limit, selected), atMost: limit.atMost }));
  }
  const cap = pickCapNoteOf(choice);
  if (cap) lines.push(cap);
  return lines;
}
