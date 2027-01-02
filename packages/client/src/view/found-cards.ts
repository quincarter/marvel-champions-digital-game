/**
 * A decision answered by choosing or ordering cards, wherever they are, as a table of loose cards asks it (#1829): the
 * cards fly out of their places (a pile, a hand, the play area, set aside, tucked under another) and lie large over the
 * table, in the row and with the panel of a hand held large (`held-pick.ts`). Which decisions are asked so, where each
 * card comes from, and what the panel says. Pure.
 */

import {
  cardOf,
  cardsInPlay,
  getPlayer,
  locateCard,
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
import { choiceTileBarsOf, type TileBar } from "./choice-tile-bars.js";
import { backOf } from "./deck-shuffles.js";
import { optionCounterNotesOf, optionEngagedNamesOf, optionStatusesOf, statusLine } from "./choice-tile-notes.js";
import { heldConfirmLabelOf, heldEnough, heldKindOf, heldPickLinesOf } from "./held-pick.js";
import { lookAtAdvisoryOf } from "./look-at-choice.js";
import { cardName, seatFormName } from "./names.js";
import { zoneKey } from "./travel.js";
import { isSpendChoice } from "./spend-choice.js";
import { asksOnTable, type HandQuestion } from "./table-question.js";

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
   * For a card in play or in another player's pile: the card that stands for its place where the table does not draw
   * its own, and what is written under it.
   */
  readonly place?: { readonly near: InstanceId | null; readonly caption: readonly string[] };
}

export interface FoundQuestion extends HandQuestion {
  readonly cards: readonly FoundCard[];
}

/** Where cards lie facedown. */
const FACEDOWN: ReadonlySet<ZoneId["kind"]> = new Set([
  "deck",
  "encounterDeck",
  "separateDeck",
  "scenarioDeck",
  "dealtEncounter",
]);

type PromptKind = PendingChoice["prompt"]["kind"];

/** The questions whose answer is one card or more, or cards in an order. */
const PROMPTS = [
  "chooseCards",
  "chooseCostCards",
  "lookAt",
  "orderCards",
  "chooseBottomCards",
  "chooseTarget",
  "chooseAttachmentTarget",
  "chooseRankedTie",
  "chooseBasicPower",
  "chooseBasicPowerTarget",
  "chooseMinionToActivate",
  "orderEnemies",
  "discardOverAllyLimit",
  "discardOverPlayerSideSchemeLimit",
  "discardRestricted",
] as const satisfies readonly PromptKind[];

/** The others. A new kind of question fails the check below until it is put in one of the two. */
const ELSEWHERE = [
  // The hand, and a payment, have questions of their own.
  "discardDownToHandSize",
  "mulligan",
  "payForCard",
  "payForAbility",
  "spendResources",
  "choosePaidResources",
  "declareWildTypes",
  // Made on cards the sheet lays out with more than which card: the attack, two places at once, a collection's pages.
  "declareDefender",
  "rearrange",
  "pairCards",
  "searchCollection",
  "takeStartingCard",
  // Answered with words, numbers, abilities or players.
  "accuse",
  "assignIndirectDamage",
  "chooseCostCounters",
  "chooseCounters",
  "chooseFromList",
  "chooseNumber",
  "chooseOption",
  "choosePlayer",
  "chooseTriggers",
  "divide",
  "divideEvenlyRemainder",
  "orderKeywords",
  "orderLoopKeywords",
  "orderPlayers",
  "orderSpecials",
  "orderTriggers",
  "orderWhenRevealed",
  "reportFact",
] as const satisfies readonly PromptKind[];
type Placed = (typeof PROMPTS)[number] | (typeof ELSEWHERE)[number];
const unplaced: [Exclude<PromptKind, Placed>] extends [never] ? null : Exclude<PromptKind, Placed> = null;
void unplaced;
const ASKS_FOR_CARDS: ReadonlySet<PromptKind> = new Set(PROMPTS);

/**
 * The card on the table that stands for the place of one that is not drawn: its player's, or the one it is attached to.
 */
export function nearOf(state: GameState, id: InstanceId): InstanceId | null {
  const zone = locateCard(state, id);
  if (zone?.kind === "playArea") return getPlayer(state, zone.playerId)?.identity.instanceId ?? null;
  return zone?.kind === "attachment" ? zone.hostInstanceId : null;
}

/** Whether the cards of `choice` are its player's own hand, asked for as a hand held large asks (`held-pick.ts`). */
function asksOwnHand(state: GameState, choice: PendingChoice): boolean {
  const hand = getPlayer(state, choice.playerId)?.hand ?? [];
  return (
    heldKindOf(choice.prompt) !== null &&
    choice.options.every(({ ref }) => ref.kind === "card" && hand.includes(ref.instanceId))
  );
}

/**
 * Each card `choice` offers, by the option it stands for; null for a question that is not answered by choosing cards.
 */
function cardsAskedOf(state: GameState, choice: PendingChoice): ReadonlyMap<InstanceId, string> | null {
  if (!ASKS_FOR_CARDS.has(choice.prompt.kind) || choice.options.length === 0 || isSpendChoice(choice)) return null;
  const optionIds = new Map<InstanceId, string>();
  for (const { optionId, ref, picksMany } of choice.options) {
    if (ref.kind !== "card" || picksMany || optionIds.has(ref.instanceId)) return null;
    optionIds.set(ref.instanceId, optionId);
  }
  // For the other team, the sheet says at length whom it is answered for.
  return choice.onBehalfOf !== undefined || choice.authority === "enemyTeam" ? null : optionIds;
}

/**
 * Whether `choice` is about cards a table can show: lit up where they lie, from the hand held large, or out over it.
 */
export function asksForCards(state: GameState, choice: PendingChoice): boolean {
  return (
    cardsAskedOf(state, choice) !== null ||
    (choice.prompt.kind === "discardDownToHandSize" && choice.options.length > 0) ||
    asksOnTable(state, choice)
  );
}

/** What a card's meter reads, in words. */
function meterLine({ kind, current, after }: TileBar): string {
  if (kind === "threat")
    return after === null
      ? t("board.note.threat", { count: current })
      : t("outcome.threat", { before: current, after });
  return after === null ? t("outcome.hpNow", { hp: current }) : t("outcome.hp", { before: current, after });
}

/** The question as the cards out of their places ask it; null for one that is not theirs, or that the hand asks. */
export function foundQuestionOf(
  state: GameState,
  choice: PendingChoice,
  selected: readonly string[],
  deps: EngineDeps,
): FoundQuestion | null {
  const optionIds = cardsAskedOf(state, choice);
  if (!optionIds || asksOwnHand(state, choice)) return null;
  const inPlay = new Set(cardsInPlay(state));
  const prevented = optionPreventionsOf(state, choice, deps);
  const counters = optionCounterNotesOf(state, choice, deps);
  const statuses = optionStatusesOf(state, choice);
  const engaged = optionEngagedNamesOf(state, choice);
  const meters = choiceTileBarsOf(state, choice, selected, deps);
  const cards = [...optionIds].map(([instanceId, optionId]): FoundCard => {
    const card = cardOf(state, instanceId);
    const pile = pileOf(state, instanceId);
    const theirs = "playerId" in pile ? pile.playerId : null;
    const worn = statuses.get(optionId);
    const meter = meters.get(optionId);
    const foe = engaged.get(optionId);
    // A narrow card has room for little: whom it is engaged with comes last.
    const caption = [
      prevented.get(optionId)?.note,
      meter && meterLine(meter),
      counters.get(optionId),
      worn?.length ? statusLine(worn) : null,
      foe && t("outcome.engaged", { name: foe }),
    ];
    const art = artFor(card, faceOf(state, instanceId));
    const hidden = art?.key === CARD_BACKS.encounter.key || art?.key === CARD_BACKS.player.key;
    return {
      instanceId,
      name: cardName(state, instanceId),
      art,
      back: backOf(state, instanceId),
      pile,
      facedown: FACEDOWN.has(pile.kind) && state.instances[instanceId]?.faceup !== true,
      // A back lies upright, whatever it hides.
      sideways: !hidden && card !== undefined && isLandscapeType(card.type),
      ...(inPlay.has(instanceId)
        ? { place: { near: nearOf(state, instanceId), caption: caption.filter((line) => typeof line === "string") } }
        : theirs && theirs !== choice.playerId
          ? {
              place: {
                near: getPlayer(state, theirs)?.identity.instanceId ?? null,
                caption: [seatFormName(state, theirs)],
              },
            }
          : {}),
    };
  });
  const picked = new Set([...optionIds].flatMap(([id, option]) => (selected.includes(option) ? [id] : [])));
  return { optionIds, picked, cards };
}

/** The place `id` is out of. A villain is in no zone of its own. */
export const pileOf = (state: GameState, id: InstanceId): ZoneId => locateCard(state, id) ?? { kind: "villainArea" };

/**
 * Those of `cards` that wait where they lie, because the question that comes `next` asks about them in their place too.
 */
export function foundStaysOf(
  state: GameState,
  next: PendingChoice | null | undefined,
  cards: readonly FoundCard[],
  deps: EngineDeps,
): readonly FoundCard[] {
  const asked = next ? foundQuestionOf(state, next, [], deps) : null;
  const places = new Map(asked?.cards.map((card) => [card.instanceId, zoneKey(card.pile)]));
  return cards.filter((card) => places.get(card.instanceId) === zoneKey(card.pile));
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
