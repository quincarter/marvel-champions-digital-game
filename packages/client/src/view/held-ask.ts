/**
 * What the large row of cards says for the question it asks, whether its cards are the player's own hand
 * (`held-pick.ts`) or were found in a pile (`found-cards.ts`): the title and count, what each card wears, and the
 * button. The decision scene draws it and adds only what a press does. Pure.
 */

import type { GameState, InstanceId, PendingChoice } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { isAcknowledgeOnly } from "./choice-focus.js";
import { heldDiscardWordsOf } from "./choice-source.js";
import { foundConfirmLabelOf, foundEnough, foundLinesOf, foundOrderTagsOf, type FoundQuestion } from "./found-cards.js";
import {
  heldBlockedOf,
  heldConfirmLabelOf,
  heldEnough,
  heldPickLinesOf,
  heldTitleOf,
  loneDiscardOf,
  type HeldKind,
} from "./held-pick.js";
import type { HandQuestion } from "./table-question.js";

export interface HeldAsk {
  readonly title: string;
  /** The title the banner keeps while the player peeks at the table; null for the prompt's own. */
  readonly peekTitle: string | null;
  /** How many are picked or still owed, and each limit. */
  readonly count: string;
  /** Written on a picked card, and what one wears in its place where the order is the answer. */
  readonly tag: string;
  readonly tags?: ReadonlyMap<InstanceId, string>;
  readonly blocked: ReadonlyMap<InstanceId, string>;
  /** The word that finds the asking part of the card's text; null to cut that at its end. */
  readonly stem: string | null;
  readonly confirm: { readonly label: string; readonly enough: boolean };
}

/**
 * The ask of cards found in a pile. `title` names the asking card; the peek banner takes `plain` and puts the name in
 * front where the question does not name it itself (`LocalChoice.namesCard`).
 * `discards`: what is picked is known to be discarded, so the button and the tag say so.
 */
export function foundAskOf(
  state: GameState,
  choice: PendingChoice,
  question: FoundQuestion,
  selected: readonly string[],
  title: string,
  plain: string,
  discards: boolean,
): HeldAsk {
  const looks = isAcknowledgeOnly(choice);
  const piles = question.cards.map(({ pile }) => pile.kind);
  return {
    title,
    peekTitle: plain,
    count: foundLinesOf(state, choice, selected).join("  ·  "),
    tag: t(discards ? "handPick.discardTag" : "handPick.pickedTag"),
    tags: foundOrderTagsOf(choice, question, selected),
    blocked: looks ? new Map() : heldBlockedOf(choice, question.optionIds, selected, [...question.optionIds.keys()]),
    stem: piles.every((kind) => /discard$/i.test(kind))
      ? t("deckPick.discardStem")
      : piles.every((kind) => /deck$|discard$/i.test(kind))
        ? t("deckPick.stem")
        : null,
    confirm: {
      label: foundConfirmLabelOf(choice, selected.length, discards),
      enough: foundEnough(choice, selected.length),
    },
  };
}

/** The ask of the player's own hand, held large. */
export function handAskOf(
  state: GameState,
  choice: PendingChoice,
  kind: HeldKind,
  question: HandQuestion,
  selected: readonly string[],
  title: string,
): HeldAsk {
  const { prompt } = choice;
  // One card to go or to stay is asked by its name: nothing to count, and Discard needs no pick first.
  const lone = loneDiscardOf(state, choice);
  const discard =
    prompt.kind === "discardDownToHandSize" && !lone
      ? heldDiscardWordsOf(prompt.handSize, choice, selected.length)
      : null;
  const hand = state.players.find((player) => player.playerId === choice.playerId)!.hand;
  return {
    title: discard?.title ?? title,
    peekTitle: lone?.title ?? heldTitleOf(choice),
    count: lone ? "" : (discard?.line ?? heldPickLinesOf(choice, selected).join("  ·  ")),
    tag: t(kind === "cards" ? "handPick.pickedTag" : "handPick.discardTag"),
    blocked: heldBlockedOf(choice, question.optionIds, selected, hand),
    stem: t(kind === "cards" ? "handPick.fromHandStem" : "choice.words.discardStem"),
    confirm: lone
      ? { label: t("handPick.discard"), enough: true }
      : { label: heldConfirmLabelOf(kind, selected.length), enough: heldEnough(choice, selected.length) },
  };
}
