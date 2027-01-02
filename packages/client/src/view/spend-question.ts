/**
 * A payment the game asks for as a decision (Team-Building Exercise's "spend 3 resources", an interrupt's cost), as
 * the table asks it at its own box or a phone's foot: the same view a play's own payment is drawn from
 * (`payment-model.ts`), so both look and press alike. The decision sheet (`scenes/choice.ts`) keeps the picks, and asks
 * what this leaves out. Pure; every amount and the verdict are the engine's.
 */

import {
  cardOf,
  cardsInPlay,
  effectPlayOverpay,
  paymentOptionsPool,
  type AbilityCost,
  type ChoiceOption,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PaymentSource,
  type PendingChoice,
  type ResolvedRequirement,
  type ResourcePool,
} from "@mc/engine";
import { artLanguageNow } from "../art/art-source.js";
import { overpayHint, type OverpayHint } from "./overpay-hint.js";
import { overpaidAmounts } from "./payment-verdict.js";
import { payingForOf, spendGainOf } from "./choice-tile-notes.js";
import { outstandingTypes, requiredLabelOf, type PaymentSourceView, type PaymentView } from "./payment-model.js";
import { paymentSheetView, type PaymentSheetView } from "./payment-sheet.js";
import { exhaustTileOptionsOf, spendAnswerOf, spendOptionNote, spentHandCardOf } from "./spend-choice.js";

export interface SpendQuestion {
  readonly payment: PaymentView;
  /** Each offered card, with the option of the sheet's (`shownSpendChoice`) it stands for. */
  readonly optionIds: ReadonlyMap<InstanceId, string>;
  /** The sheet's own words and verdict on the same picks. */
  readonly sheet: PaymentSheetView;
}

const FREE: ResolvedRequirement = { generic: 0, physical: 0, mental: 0, energy: 0 };

/** Whether a cost asks more of its resources than a number and their types. */
const ruled = (cost: AbilityCost | undefined): boolean =>
  cost?.resourcesX !== undefined ||
  cost?.distinctResourceTypes !== undefined ||
  cost?.sameResourceType !== undefined ||
  cost?.printedResourcesOnly !== undefined ||
  cost?.resourcesWithKeyword !== undefined ||
  cost?.either !== undefined ||
  cost?.conditional !== undefined;

/** What is asked for; null for a payment with a rule the count of a bar cannot show. */
function askedOf(
  state: GameState,
  prompt: PendingChoice["prompt"],
  deps: EngineDeps,
): { cost: ResolvedRequirement; most: number | null } | null {
  if (prompt.kind === "payForCard" || prompt.kind === "payForAbility") {
    const chosen = prompt.kind === "payForAbility" ? prompt.chosenResources : undefined;
    if (chosen) return { cost: { ...FREE, generic: chosen.min }, most: chosen.max };
    // The prompt carries the number alone: the types, an X and the other rules are on the ability and the card.
    const cost = deps.abilities[prompt.abilityId]?.cost;
    const card = cardOf(state, prompt.instanceId);
    if (ruled(cost)) return null;
    if (card && "keywords" in card && card.keywords.some(({ name }) => name === "requirement")) return null;
    const { resources } = cost ?? {};
    if (typeof resources !== "object" || "choose" in resources)
      return { cost: { ...FREE, generic: prompt.cost }, most: null };
    const typed = { ...FREE, ...resources };
    return total(typed) === prompt.cost ? { cost: typed, most: null } : null;
  }
  if (prompt.kind !== "spendResources" || prompt.distinctTypes || prompt.formChangeCost) return null;
  return { cost: { ...FREE, ...prompt.requirement }, most: null };
}

const total = (counts: ResolvedRequirement | ResourcePool): number =>
  Object.values(counts).reduce((sum, count) => sum + count, 0);

/** The overpaying line for a card an effect is playing (Firebird from Med Lab): the engine's reading of these picks. */
function effectPlayHint(state: GameState, answer: readonly string[], deps: EngineDeps): OverpayHint | null {
  const play = effectPlayOverpay(state, answer, deps);
  const card = play && cardOf(state, play.cardId);
  if (!card) return null;
  const met = overpaidAmounts(play.reads, play.overpaid);
  return overpayHint(card, play.reads, met.length > 0 ? met : null, artLanguageNow());
}

/** `choice` is the engine's, `shown` the same with a tile for each card that can be exhausted (`shownSpendChoice`). */
export function spendQuestionOf(
  state: GameState,
  choice: PendingChoice,
  shown: PendingChoice,
  selected: readonly string[],
  headline: string,
  deps: EngineDeps,
): SpendQuestion | null {
  const asked = askedOf(state, choice.prompt, deps);
  if (!asked || shown.options.length === 0 || choice.onBehalfOf !== undefined) return null;
  const hand = state.players.find((player) => player.playerId === choice.playerId)?.hand ?? [];
  const inPlay = new Set(cardsInPlay(state));
  const optionIds = new Map<InstanceId, string>();
  const sources: PaymentSourceView[] = [];
  for (const option of shown.options) {
    const source = sourceOf(state, choice, option, selected.includes(option.optionId), deps);
    const inHand = source !== null && hand.includes(source.instanceId);
    // A press on a card means one thing, and only the player's own cards are laid out to be pressed.
    if (!source || optionIds.has(source.instanceId) || (!inHand && !inPlay.has(source.instanceId))) return null;
    // Nothing on a card in hand could say what spending it that way takes.
    if (inHand && source.amountNote !== null) return null;
    optionIds.set(source.instanceId, option.optionId);
    sources.push(source);
  }
  const answer = spendAnswerOf(choice, selected);
  const subject = payingForOf(state, choice);
  const pool = paymentOptionsPool(state, deps, choice.playerId, answer, subject);
  const sheet = paymentSheetView(state, choice, answer, deps);
  if (!sheet) return null;
  const ready = sheet.canConfirm;
  const paid = pool ? total(pool) : sheet.paid;
  const required = total(asked.cost);
  const byOption = new Map<string, PaymentSource>(sources.map((source) => [source.optionId, source]));
  const pooled = pool ? new Map([["picked", { pool }]]) : byOption;
  const split = (spent: boolean) =>
    new Map<string, PaymentSource>(
      sources.filter((source) => source.spent === spent).map((source) => [source.optionId, source]),
    );
  const payment: PaymentView = {
    headline,
    subject,
    paid,
    required,
    choosesSpend: asked.most !== null,
    requirement: asked.cost,
    requiredLabel: requiredLabelOf(0, { min: required, max: asked.most ?? required }),
    priceNote: null,
    searchNote: null,
    outstanding: outstandingTypes({ requirement: asked.cost }, pool ? ["picked"] : selected, pooled),
    spendable: split(false),
    spent: split(true),
    sources,
    tableSources: sources.filter((source) => !hand.includes(source.instanceId)),
    subjectInHand: subject !== null && hand.includes(subject),
    overpaid: 0,
    lockedNote: null,
    payLabel: sheet.confirmLabel,
    orderNote: null,
    overpaidNote: null,
    overpayHint: effectPlayHint(state, answer, deps),
    helperLines: [],
    counterNotes: [],
    command: null,
    blockedBy: null,
    judging: false,
    payReady: ready,
    costReductionOptions: [],
    xPicker: null,
    reductions: [],
  };
  return { payment, optionIds, sheet };
}

function sourceOf(
  state: GameState,
  choice: PendingChoice,
  { optionId, ref, label }: ChoiceOption,
  spent: boolean,
  deps: EngineDeps,
): PaymentSourceView | null {
  if (ref.kind !== "card" && ref.kind !== "ability") return null;
  const pool = spendGainOf(state, choice, optionId, deps);
  if (!pool) return null;
  const tile = exhaustTileOptionsOf(choice, optionId);
  const by = tile && choice.options.find((option) => option.optionId === tile.alone)?.ref;
  const exhaustFor = by && (by.kind === "card" || by.kind === "ability") ? by.instanceId : undefined;
  return {
    optionId,
    kind: spentHandCardOf(optionId) !== null && ref.kind === "card" ? "handCard" : "resourceAbility",
    instanceId: ref.instanceId,
    label,
    pool,
    spent,
    ...(exhaustFor !== undefined ? { exhaustFor } : {}),
    helperName: null,
    amountNote: ref.kind === "ability" ? spendOptionNote(label) : null,
    discardOrder: null,
    onTop: false,
    underSubject: null,
    orderNote: null,
    lockedReason: null,
    counterNote: null,
  };
}
