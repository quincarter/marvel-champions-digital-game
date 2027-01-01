/**
 * A decision about cards found in a pile (a search, a look at the top of a deck, putting cards back in order) as a table
 * of loose cards asks it (#1829): the cards fly out of their pile and lie large over the table, in the row and with the
 * panel of a hand held large (`held-pick.ts`). Which decisions are asked so, where each card comes from, and what the
 * panel says. The decision sheet keeps every other one. Pure.
 */

import {
  cardOf,
  locateCard,
  playerCardOwnerOf,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type ZoneId,
} from "@mc/engine";
import { artFor, CARD_BACKS, type ArtSource } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { faceOf, isLandscapeType } from "./board-model.js";
import { isAcknowledgeOnly } from "./choice-focus.js";
import { optionPreventionsOf } from "./choice-prevention.js";
import { heldConfirmLabelOf, heldEnough, heldPickLinesOf } from "./held-pick.js";
import { lookAtAdvisoryOf } from "./look-at-choice.js";
import { cardName } from "./names.js";
import type { HandQuestion } from "./table-question.js";

/** A card out of its pile, as the table draws it. */
export interface FoundCard {
  readonly instanceId: InstanceId;
  readonly name: string;
  readonly art: ArtSource | null;
  readonly back: ArtSource;
  /** The pile it flies out of, and back into where it stays there. */
  readonly pile: ZoneId;
  /** It lies facedown in that pile, so it turns over on its way. */
  readonly facedown: boolean;
  /** Printed sideways, as the schemes are. */
  readonly sideways: boolean;
  /**
   * A card in play, out of its place for the question (`drawn-out-cards.ts`): the card that stands for that place where
   * the table does not draw its own, and what is written under it.
   */
  readonly inPlay?: { readonly near: InstanceId | null; readonly caption: readonly string[] };
}

export interface FoundQuestion extends HandQuestion {
  readonly cards: readonly FoundCard[];
}

const PILES: ReadonlySet<ZoneId["kind"]> = new Set([
  "deck",
  "discard",
  "encounterDeck",
  "encounterDiscard",
  "separateDeck",
  "separateDiscard",
  "scenarioDeck",
]);
const FACEUP_PILES: ReadonlySet<ZoneId["kind"]> = new Set(["discard", "encounterDiscard", "separateDiscard"]);

/** `rearrange` swaps cards between places, which only the sheet explains. */
const PROMPTS: ReadonlySet<PendingChoice["prompt"]["kind"]> = new Set([
  "chooseCards",
  "chooseCostCards",
  "lookAt",
  "orderCards",
  "chooseBottomCards",
]);

/** The question as the found cards ask it; null for one that is not about cards in a pile, or that says more. */
export function foundQuestionOf(
  state: GameState,
  choice: PendingChoice,
  selected: readonly string[],
  deps: EngineDeps,
): FoundQuestion | null {
  if (!PROMPTS.has(choice.prompt.kind) || choice.options.length === 0) return null;
  if (choice.onBehalfOf !== undefined || choice.authority === "enemyTeam") return null;
  const optionIds = new Map<InstanceId, string>();
  const cards: FoundCard[] = [];
  for (const { optionId, ref, picksMany } of choice.options) {
    if (ref.kind !== "card" || picksMany || optionIds.has(ref.instanceId)) return null;
    const { instanceId } = ref;
    const pile = locateCard(state, instanceId);
    if (!pile || !PILES.has(pile.kind)) return null;
    optionIds.set(instanceId, optionId);
    const card = cardOf(state, instanceId);
    cards.push({
      instanceId,
      name: cardName(state, instanceId),
      art: artFor(card, faceOf(state, instanceId)),
      back: playerCardOwnerOf(state, instanceId) === null ? CARD_BACKS.encounter : CARD_BACKS.player,
      pile,
      facedown: !FACEUP_PILES.has(pile.kind) && state.instances[instanceId]?.faceup !== true,
      sideways: card !== undefined && isLandscapeType(card.type),
    });
  }
  if (optionPreventionsOf(state, choice, deps).size > 0) return null;
  const picked = new Set([...optionIds].flatMap(([id, option]) => (selected.includes(option) ? [id] : [])));
  return { optionIds, picked, cards };
}

/** Those of `cards` that wait where they lie, because the question that comes `next` asks about them in their pile too. */
export function foundStaysOf(
  state: GameState,
  next: PendingChoice | null | undefined,
  cards: readonly FoundCard[],
  deps: EngineDeps,
): readonly FoundCard[] {
  const asked = next ? foundQuestionOf(state, next, [], deps) : null;
  return asked ? cards.filter((card) => asked.optionIds.has(card.instanceId)) : [];
}

/** What each picked card wears where the order of the picks is the answer: its place in it. */
export function foundOrderTagsOf(
  choice: Pick<PendingChoice, "ordered">,
  question: FoundQuestion,
  selected: readonly string[],
): ReadonlyMap<InstanceId, string> {
  if (!choice.ordered) return new Map();
  return new Map([...question.picked].map((id) => [id, String(selected.indexOf(question.optionIds.get(id)!) + 1)]));
}

/** The panel's count, or for a look with nothing to pick, who may see it. */
export function foundLinesOf(state: GameState, choice: PendingChoice, selected: readonly string[]): string[] {
  if (isAcknowledgeOnly(choice)) return [lookAtAdvisoryOf(state, choice)];
  const lines = heldPickLinesOf(choice, selected);
  return choice.ordered ? [...lines, t("choice.orderMatters")] : lines;
}

/** `discards`: what is picked is known to be discarded (`knownActionWords`). */
export function foundConfirmLabelOf(choice: PendingChoice, picked: number, discards = false): string {
  if (isAcknowledgeOnly(choice)) return t("choice.done");
  if (choice.ordered) return t("choice.words.order");
  return heldConfirmLabelOf(discards ? "discardPick" : "cards", picked);
}

export const foundEnough = (choice: PendingChoice, picked: number): boolean =>
  isAcknowledgeOnly(choice) || heldEnough(choice, picked);
