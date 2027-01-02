/**
 * What a player may do right now, for the client's "Legal now", "Why illegal?"
 * and legal-move highlighting (PLAN.md Phase 4).
 *
 * Every candidate is decided by the engine's own command handlers: each one is
 * probed through the pure `applyCommand`, so a listed action is exactly one the
 * engine accepts and an illegal one carries the engine's own error code and
 * message. Nothing here restates a rule. Payments are not enumerated: an action
 * is legal if some payment from the player's resources works, and `example`
 * carries the smallest one found (resource abilities first, then hand cards by
 * resources, resource cards first). The client still lets the player choose
 * what to pay with.
 */

import { costWithChangeForm } from "./change-form-cost.js";
import type { AbilityId, AnyCard, ResourceIconType } from "@mc/content";
import {
  DEFAULT_DEPS,
  resourcesChoiceOf,
  type AbilityCost,
  type AbilityDefinition,
  type EngineDeps,
} from "./abilities.js";
import {
  cardSetPickOf,
  type CardSetPick,
  basicPowerCost,
  costAsDetermined,
  costPartsPayableByAnyPlayer,
  playCostWith,
  counterCostHolder,
  eventActionForQuery,
  eventActions,
  isActionEvent,
  usableEventActions,
  eventActionToExplain,
  doubledSpentCard,
  handCardResources,
  spentCardDoublingFactor,
  isAlternativeAmount,
  isWhenSpentUse,
  minimumChosenX,
  payableCostX,
  PRINTED_X_VAR,
  anyPaysTwice,
  cardsResourceUseTakes,
  mostFromEachHandCard,
  whenSpentCostSize,
  spentCardOptionId,
  priceOrNull,
  paidForMultiplied,
  paymentOptions,
  paymentOnlyTypes,
  resourcesNotFor,
  paymentsFromOptionIds,
  resourceAbilityGenerates,
  resourceSpender,
  resourceAbilityOptionId,
  defaultInPlayPicks,
  discardCombinedValue,
  planCost,
  attachmentsPlayableBy,
  asIfInHandCostReduction,
  asIfInHandPermissions,
  neverPlayedFault,
  playableFromDiscard,
  playCostReductionFault,
  playRequirement,
  paymentMayGiveStatus,
  paymentStatusPayers,
  repeatsWithNewPicks,
  type CostTake,
  type TakenCards,
  NONE_TAKEN,
  takenAs,
  cardsTakenBy,
  paysTwice,
  addTaken,
  playCard,
  useAbility,
} from "./actions.js";
import { playPaymentVars, PRINTED_COST_PAID_SLOT } from "./stack.js";
import { statusCostDemands } from "./given-statuses-cost.js";
import {
  comboOf,
  combosIfOverOffered,
  mergedCombos,
  overOfferedCombos,
  unitedCombos,
  variantKey,
  type CostCombo,
} from "./cost-combos.js";
import {
  EACH_PLAYER_DISCARD_JUDGE_CAP,
  eachPlayerDiscardSearch,
  randomDiscardPool,
  type EachPlayerDiscardMore,
  type EachPlayerDiscardSearch,
  type HandCardRole,
} from "./each-player-cost.js";
import { chosenSizePayments } from "./payable.js";
import type { ChoiceOption, PendingChoice } from "./choices.js";
import {
  type Command,
  type CostChoices,
  type CostPartPayers,
  type CostSelection,
  DELEGABLE_COST_PARTS,
  type DelegableCostPart,
  type Payment,
} from "./commands.js";
import { clearChoice, createCtx, perilBarsTrigger, updateFrame, type Ctx } from "./ctx.js";
import { areaCostReductionFor } from "./effects.js";
import { applyCommand } from "./engine.js";
import { attachCostCard, attachCostHosts, dealDamageCostChoices } from "./attach-cost.js";
import { chooseTargetCostChoices } from "./choose-target-cost.js";
import { countersOfType } from "./counter-types.js";
import { removeThreatCostChoices } from "./remove-threat-cost.js";
import { sizeCostPicks } from "./slot-counter-cost.js";
import { encounterSearchCostCandidates } from "./encounter-search-cost.js";
import { resolveAbilityCostCandidates } from "./resolve-ability-cost.js";
import { encounterDiscardCostRange } from "./encounter-discard-cost.js";
import { EngineInvariantError, type EngineErrorCode } from "./errors.js";
import type { InstanceId, PlayerId } from "./ids.js";
import {
  activeEncounterDeck,
  cardOf,
  cardZoneCandidates,
  getPlayer,
  heroFacesOf,
  isMinion,
  locateCard,
  playerOrder,
  showingResources,
  undefeatedVillains,
  mainSchemeStates,
  inClosedScenarioPlayArea,
} from "./query.js";
import { attachToHostCandidates, executeFrame, upgradeHostCandidates } from "./resolve/index.js";
import {
  addPools,
  combineRequirements,
  EMPTY_POOL,
  poolTotal,
  requirementTotal,
  scalePool,
  type ResolvedRequirement,
  type ResourcePool,
  type ResourceType,
} from "./resources.js";
import { basicPowerCostNeeds } from "./basic-power-uses.js";
import { dealToCostChoices } from "./deal-to-cost.js";
import {
  cannotChooseToDiscard,
  costsPayableByAnyPlayer,
  formChangeCostsFor,
  playDestinationsOf,
  type FormChangeCost,
} from "./rules.js";
import { formChangeCostSources } from "./form-change-cost.js";
import {
  activeAbilityRefs,
  uncontrolledYouOf,
  attackableAsMinion,
  cardsInPlay,
  controllerOf,
  isAlly,
  isCaptiveAlly,
  matchesQuery,
  printedAbilityRefs,
  triggeringPlayers,
  type EffectContext,
} from "./select.js";
import type { PlayerState, Form, GameState } from "./state.js";
import { displayNameOf } from "./visibility.js";
import { healCostChoices } from "./heal-cost.js";
import { anyThwartCost } from "./thwart-cost.js";
import { onInactiveTeam } from "./team.js";
import { firstPlayerOfCard } from "./team-phases.js";
import { keywordCostSources } from "./keyword-resources.js";
import { labeledPowerCostOf, withLabeledPowerCost } from "./labeled-power-cost.js";

/** One thing a player could do on their turn, independent of target and payment. */
export type ActionRef =
  /**
   * `from: "deckTop"`: the card is the top card of the player's deck, playable "as if it was in your hand" under a
   * `playableTopOfDeck` permission (docs/phase7-wave8.md §3.49). `from: "tucked"`: a card tucked under a card whose
   * `playableAsIfInHand { tuckedUnder }` permission covers it (docs/phase7-wave11.md §3.8). Absent for every other
   * card. The command is the same `playCard`; `playCostOf` gives its reduced price and names the permission's card
   * among the contributions.
   */
  | { readonly kind: "playCard"; readonly instanceId: InstanceId; readonly from?: "deckTop" | "tucked" }
  | { readonly kind: "useAbility"; readonly instanceId: InstanceId; readonly abilityId: AbilityId }
  /** `instanceId` is the attacker. */
  | { readonly kind: "basicAttack"; readonly instanceId: InstanceId }
  /** `instanceId` is the thwarter. */
  | { readonly kind: "basicThwart"; readonly instanceId: InstanceId }
  | { readonly kind: "basicRecover" }
  /** `to` is set only for a three-sided identity, one action per reachable form (docs/phase7-wave2.md §3.2). */
  | { readonly kind: "changeForm"; readonly to?: "alterEgo" | { readonly heroForm: number } }
  | { readonly kind: "endTurn" };

/** A target that exists but can't be chosen right now, and the engine's reason. */
export interface BlockedTarget {
  readonly instanceId: InstanceId;
  readonly reason: EngineErrorCode;
  readonly message: string;
}

export interface LegalAction {
  readonly action: ActionRef;
  /**
   * A complete command the engine accepts right now: the first legal target,
   * the smallest working payment found, and any cost picks filled in. Not to be sent as it is when `costUnverified` is
   * set: it may pay nothing and be refused (see there).
   */
  readonly example: Command;
  /**
   * Where the action can be aimed: enemies for a basic attack, schemes for a
   * basic thwart, hosts for an upgrade, or the card a cost picks ("pay the
   * printed cost of an ally in a discard pile"). Empty when it needs none.
   */
  readonly targets: readonly InstanceId[];
  /** Targets that exist but are illegal right now ("Why can't I attack Klaw?"). */
  readonly blockedTargets: readonly BlockedTarget[];
  /**
   * Set on a basic attack or thwart listed by `legalActions` with `basicPowerTargets: "first"` (#1365): the action is
   * legal, but only the targets checked up to the first legal one are listed, so `targets` and `blockedTargets` are
   * not complete and a client must not aim it on its own while it is set (`targets` holds that one, and
   * `blockedTargets` the ones refused before it), and so is everything else read from the working targets (`example`
   * aims at that one). `legalTargets` gives the whole entry, as a full `legalActions` lists it.
   */
  readonly targetsPending?: true;
  /** Players who may control the card, for "play under any player's control" cards. */
  readonly controllers?: readonly PlayerId[];
  /**
   * True when the action costs resources, so the client opens the payment step. Also true for a play that costs
   * nothing when overpaying matters for it (`PaymentQuery.overpayMatters`).
   */
  readonly needsPayment: boolean;
  /**
   * An either/or cost ("Choose to either exhaust your hero or spend 2 resources of any type →"; docs/phase7-wave3.md
   * §3.36): the branches (`AbilityCost.either` indexes) that can be paid right now. The client asks which one and
   * sends it as `costSelection.branch`; `example` uses the first. Absent for any other cost.
   */
  readonly costBranches?: readonly number[];
  /**
   * An "up to N" counter cost ("Remove up to 4 growth counters from Groot →"; §3.32): how many the player may remove
   * right now, sent as `costSelection.counters`. `example` removes the most. Absent for any other cost.
   */
  readonly costCounters?: { readonly min: number; readonly max: number };
  /**
   * A cost whose X the player chooses (`AbilityCost.chooseX`; #1172): the X values the whole cost can pay right now,
   * judged with `example`'s picks, smallest first, sent as `costSelection.x`. `example` names none, which pays the
   * smallest. Absent for any other cost. On an either/or cost it is the cost's own X judged on the branch a command
   * naming none takes; read `costXByBranch` there.
   */
  readonly costX?: readonly number[];
  /**
   * An either/or cost with a `chooseX` in it, its own or written inside a branch ("Either exhaust this card, or choose
   * X and deal X damage to a character you control →"; review of PR #1204): one entry per `AbilityCost.either` branch,
   * by index, the X values that branch can pay right now, smallest first, judged with `example`'s picks as that branch
   * takes them; `undefined` for a branch with no X or one not in `costBranches`. Once the player picks a branch, the
   * client offers its entry and sends `costSelection.branch` with `costSelection.x`; naming no X pays that branch's
   * smallest. X is judged at the default "up to N" counter count (as many as can go). Absent for any other cost.
   */
  readonly costXByBranch?: readonly (readonly number[] | undefined)[];
  /**
   * A cost that discards from the top of the encounter deck (`AbilityCost.discardFromEncounterDeck`;
   * docs/phase7-wave9.md §3.43 (a)): the numbers the player may choose from, `min` equal to `max` for a printed number,
   * and `inDeck`, the cards the encounter deck holds now. A number above `inDeck` is legal: the deck's cards are
   * discarded, the deck is reset with an acceleration token and the cost is paid (RRG 1.8 "Encounter Deck", p. 17).
   * The client may send the number as `costSelection.discardFromEncounterDeck`; without it the engine asks as the cost
   * is paid. Absent for any other cost.
   */
  readonly encounterDeckDiscard?: { readonly min: number; readonly max: number; readonly inDeck: number };
  /**
   * A resource cost whose size the player chooses ("spend up to 3 resources →"; docs/phase7-wave8.md §3.62): the
   * payment must generate at least `min` resources in all, a card with two icons counting two; up to `max` of them
   * are paid and the rest overpaid (owner decision, 2026-10-08, docs/phase7-wave8.md §4.1 row 78). The payment
   * itself is the choice; `example` spends the fewest sources that fit. Absent for any other cost.
   */
  readonly chosenResources?: { readonly min: number; readonly max: number };
  /**
   * An event that prints more than one Action ability (RRG 1.8 "Event", p. 18: "the player playing it chooses one of
   * those abilities to trigger"): the ones that can be triggered and paid for right now, in printed order. With more
   * than one the client asks which and sends it as the `playCard` command's `abilityId` (and as
   * `PaymentContext.abilityId`, since each has its own cost); `example`, `targets` and the cost fields describe the
   * first. Absent for any other card.
   */
  readonly abilities?: readonly AbilityId[];
  /**
   * The in-play scenario areas this card may be played into instead of the player's own play area (MC45 p. 5: "they
   * must choose: either play that ally into their game area …, or play it into the mission area"; `RuleSpec
   * playDestination`, docs/phase7-wave8.md §3.34). `example` is the play to the player's own area; the client asks
   * which and sends the area as the `playCard` command's `into`. Absent when there is no choice to make.
   */
  readonly destinations?: readonly string[];
  /**
   * For an upgrade with "attach to" text that may be played into one of `destinations`: the cards in each such area
   * it may be attached to, by area. Played into an area it is attached to a card there (RRG 1.8 "Attach To", p. 8),
   * so the client sends one of these as the command's `attachToInstanceId` beside `into`; `targets` are the hosts of
   * the play `example` names. Absent for every other card.
   */
  readonly destinationHosts?: Readonly<Record<string, readonly InstanceId[]>>;
  /**
   * The play is legal only into one of `destinations`: the player cannot pay for it in their own play area, and can
   * where a reduction that reads the destination applies ("Reduce the cost of the next ally played to the mission
   * this phase by 2", docs/phase7-wave8.md §3.35). `example` then names the first such area as its `into`, and the
   * client offers no play to the player's own area. Absent whenever the own-area play is legal.
   */
  readonly destinationOnly?: true;
  /**
   * A change of form with an additional cost (`RuleSpec formChangeCost`; docs/phase7-wave8.md §3.63): the cards the
   * cost is printed on. The action is listed legal only when the cost can be paid; `example` carries a payment that
   * pays it, and `paymentFor` / `tryPayment` take the action as they take a play. Absent for a free change.
   */
  readonly formChangeCost?: { readonly sourceInstanceIds: readonly InstanceId[] };
  /**
   * An ability whose cost any player may help pay (`RuleSpec costsPayableByAnyPlayer`; docs/phase7-wave10-hero-packs.md
   * H3.19), or the play of an alliance card (RRG 1.8 "Alliance", p. 6; owner answer 48B), whose cost holds a part another player can take over whole (`DelegableCostPart`: "take 2 damage", "discard
   * the top card of your deck"): for each such part, the players who can pay it right now, the user first when they
   * can. The client asks who pays and sends a player other than the user as `costSelection.paidBy`; `example` has the
   * user pay every part they can, and names a helper only for a part the user cannot pay. Absent for every other cost.
   * A helper's resources and cards need no entry here: they are payment sources and cost picks like the user's own.
   */
  readonly costHelp?: readonly CostHelp[];
  /**
   * Legality could not settle whether the cost can be paid, so the action is offered rather than hidden: a cost with
   * each player discarding from hand beside a payment, whose search for a pick of discards that leaves the payment
   * covered was cut short at its bound (`eachPlayerDiscardSearch`, #1242). Either no pick was found, and `example` is
   * not known to be accepted (it pays nothing; `targets`, `costBranches` and `controllers` list every one the cost
   * could name, less those refused for anything but the payment); or some pick paid, `example` is that one, and the
   * lists also hold the targets, branches, controllers and helpers no pick judged has paid yet (Codex review of PR
   * #1285), with no `combos`. Either way a client never sends `example` as it is: it opens the payment step, or, with
   * nothing to pay, has the engine build the command for the player's picks (`tryPayment`), and the engine refuses
   * the command, saying why, if no pick pays. No official or built-in card reaches this. Absent for every action whose
   * cost legality settled.
   */
  readonly costUnverified?: true;
  /**
   * Which of the lists above pay together (`CostCombo`, `cost-combos.ts`; #1242): present only when they over-offer,
   * that is when some pairing of a target, controller, branch, helper and X they list is not paid by any variant or
   * each-player discard trial judged (target A paying only on branch 0, target B only on branch 1). A client narrows
   * each later choice to the combos matching its earlier picks. Absent whenever every pairing of the lists pays.
   */
  readonly combos?: readonly CostCombo[];
}

/** Who can pay one delegable part of a cost right now (`LegalAction.costHelp`). */
export interface CostHelp {
  readonly part: DelegableCostPart;
  readonly payers: readonly PlayerId[];
}

export interface IllegalAction {
  readonly action: ActionRef;
  /**
   * The engine's error code: `wrong_form`, `already_exhausted`, `insufficient_resources`,
   * `no_valid_target`, `duplicate_unique_card`, …
   *
   * `duplicate_unique_card` and `no_valid_target` are easy to confuse and a client should
   * word them differently: `duplicate_unique_card` is the group-wide RRG "Unique Icon" rule
   * ("someone already has that card in play"), while a `no_valid_target` carrying a "max N
   * per player" message is the card's own printed play restriction, scoped to one player.
   */
  readonly reason: EngineErrorCode;
  /** The engine's explanation, suitable for "Why illegal?". */
  readonly message: string;
  readonly blockedTargets: readonly BlockedTarget[];
}

export type LegalActions =
  | { readonly kind: "gameOver" }
  /** A choice is open; its `options` are every legal answer. It may belong to another player. */
  | { readonly kind: "choice"; readonly choice: PendingChoice }
  /**
   * Not this player's turn (`activePlayerId` is null outside the player phase, e.g. while the villain acts).
   *
   * `legal` and `illegal` are the Action abilities this player may offer during the active player's turn, and nothing
   * else: Action abilities on cards they may trigger and Action events they may play (RRG 1.8 "Action", p. 6: "during
   * their turn, or by request during other players' turns"; docs/phase7-wave7.md §4.1, owner ruling 2026-10-05).
   * Basic powers, changing form, playing any other card and ending the turn are the active player's alone, so they are
   * never listed here. Both are empty outside a player's turn.
   */
  | {
      readonly kind: "notYourTurn";
      readonly activePlayerId: PlayerId | null;
      readonly legal: readonly LegalAction[];
      readonly illegal: readonly IllegalAction[];
    }
  | { readonly kind: "turn"; readonly legal: readonly LegalAction[]; readonly illegal: readonly IllegalAction[] };

type Probe = { readonly ok: true } | { readonly ok: false; readonly reason: EngineErrorCode; readonly message: string };

function probe(state: GameState, deps: EngineDeps, command: Command): Probe {
  const result = applyCommand(state, command, deps);
  return result.ok ? { ok: true } : { ok: false, reason: result.error.code, message: result.error.message };
}

interface Variant {
  readonly target: InstanceId | null;
  readonly controllerId?: PlayerId;
  /** The either/or cost branch this variant pays (`costSelection.branch`), when the cost has one. */
  readonly branch?: number;
  /** Who pays each delegable part of the cost in this variant, the user included (`LegalAction.costHelp`). */
  readonly partPayers?: CostPartPayers;
  /** The cost picks its command makes, for its identity in an each-player discard search (`ComboSource.costChoices`). */
  readonly costChoices?: CostChoices;
  readonly build: (payment: readonly Payment[]) => Command;
}

/**
 * One `CostSelection` per either/or branch (docs/phase7-wave3.md §3.36), so `legalActions` offers an ability whenever
 * any branch can be paid; `[undefined]` for any other cost, which keeps every other command exactly as it was.
 */
const branchSelections = (cost: AbilityCost | undefined): readonly (number | undefined)[] =>
  cost?.either ? cost.either.map((_, index) => index) : [undefined];

/** The `costCounters` range for an "up to N" counter cost, in the cost or any of its branches (§3.32). */
function counterRange(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  /** The legal example's picks: a holder read from one (`chooseTarget`, #1172) is read off it. */
  evaluated?: Evaluated,
): { readonly min: number; readonly max: number } | undefined {
  const counters = [cost?.spendCounters, ...(cost?.either ?? []).map((branch) => branch.spendCounters)].find(
    (component) => component?.upTo,
  );
  if (!counters || typeof counters.amount !== "number") return undefined;
  const example = evaluated && "legal" in evaluated ? evaluated.legal.example : undefined;
  const picks = example && "costChoices" in example ? (example.costChoices ?? {}) : {};
  const holder = counterCostHolder(state, deps, source, playerId, counters.target, picks);
  const held = typeof holder === "string" ? countersOfType(state, holder, counters.counterType) : 0;
  return { min: 1, max: Math.min(counters.amount, held) };
}

/** The `encounterDeckDiscard` range of a cost that discards from the top of the encounter deck (wave 9 §3.43 (a)). */
function encounterDiscardRange(
  state: GameState,
  cost: AbilityCost | undefined,
): LegalAction["encounterDeckDiscard"] | undefined {
  const component = [cost, ...(cost?.either ?? [])].find((part) => part?.discardFromEncounterDeck);
  const range = component?.discardFromEncounterDeck
    ? encounterDiscardCostRange(state, component.discardFromEncounterDeck)
    : null;
  return range ? { ...range, inDeck: activeEncounterDeck(state).deck.length } : undefined;
}

/**
 * The cost choices a variant on `branch` of an either/or cost sends: the shared ones with that branch's own default
 * picks among cards in play (`defaultInPlayPicks`), so each branch is judged with cards it can pay with. Sentinel's
 * "exhaust Arms (Intact) or destroy it" with two Arms in play: no pick is forced, and the exhaust branch's default (a
 * ready Arms) need not be the destroy branch's (#890 item 11).
 */
function onBranch(
  state: GameState,
  deps: EngineDeps,
  source: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost | undefined,
  costChoices: CostChoices | undefined,
  branch: number | undefined,
): CostChoices | undefined {
  if (branch === undefined || !cost?.either) return costChoices;
  const { either, ...common } = cost;
  const branchCost = either[branch];
  if (!branchCost) return costChoices;
  const flat = { ...common, ...branchCost };
  // The branch's own hand discard ("… or discard 1 card from your hand →"): the picks for the whole cost read no
  // discard there, so that branch could never be offered (PR #903 review).
  const discard =
    branchCost.discardFromHand && !costChoices?.discard
      ? { discard: discardPicks(state, deps, playerId, source, flat) }
      : {};
  // A counted pick (`defaultCountedPick`) is judged with the hand discard the command will name.
  const handDiscard = "discard" in discard ? discard.discard : costChoices?.discard;
  const own = defaultInPlayPicks(state, deps, source, playerId, flat, {
    choices: handDiscard ? { discard: handDiscard } : {},
  });
  return Object.keys(own).length > 0 || "discard" in discard ? { ...costChoices, ...own, ...discard } : costChoices;
}
const withChoices = (costChoices: CostChoices | undefined): { readonly costChoices?: CostChoices } =>
  costChoices ? { costChoices } : {};

const withBranch = (branch: number | undefined, paidBy?: CostPartPayers): { readonly costSelection?: CostSelection } =>
  branch === undefined && !paidBy
    ? {}
    : { costSelection: { ...(branch === undefined ? {} : { branch }), ...(paidBy ? { paidBy } : {}) } };

/** The delegable parts (`DelegableCostPart`) a cost holds, in its own components or in the branch chosen. */
const delegableParts = (cost: AbilityCost | undefined, branch: number | undefined): readonly DelegableCostPart[] => {
  const paid = branch === undefined ? cost : { ...cost, ...cost?.either?.[branch] };
  return DELEGABLE_COST_PARTS.filter((part) => paid?.[part] !== undefined);
};

/**
 * Who could pay each delegable part of a cost any player may help pay (`RuleSpec costsPayableByAnyPlayer`, or an
 * alliance card being played: `costPartsPayableByAnyPlayer`): the user
 * paying everything first, then every other split, the helpers in player order. One entry, `undefined`, for a cost
 * nobody else may pay or with no such part, which keeps every other command exactly as it was.
 */
function partPayerSets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  parts: readonly DelegableCostPart[],
): readonly (CostPartPayers | undefined)[] {
  if (parts.length === 0 || !costPartsPayableByAnyPlayer(state, deps, source)) return [undefined];
  const players = [playerId, ...playerOrder(state).flatMap((p) => (p.playerId === playerId ? [] : [p.playerId]))];
  // Nobody to help (a solo game): the command and what is listed stay exactly as without the rule.
  if (players.length < 2) return [undefined];
  let sets: CostPartPayers[] = [{}];
  for (const part of parts) sets = players.flatMap((payer) => sets.map((set) => ({ ...set, [part]: payer })));
  // The fewest helpers first, so the first working variant has the user pay everything they can.
  const helped = (set: CostPartPayers): number => Object.values(set).filter((payer) => payer !== playerId).length;
  return [...sets].sort((a, b) => helped(a) - helped(b));
}

/** The `paidBy` a command carries for a variant's part payers: only the parts a player other than the user pays. */
function paidByOf(playerId: PlayerId, partPayers: CostPartPayers | undefined): CostPartPayers | undefined {
  const helped = Object.entries(partPayers ?? {}).filter(([, payer]) => payer !== playerId);
  return helped.length > 0 ? (Object.fromEntries(helped) as CostPartPayers) : undefined;
}

/**
 * A verdict on one action. One from `evaluate` also says how each variant fared: an illegal one why each failed
 * (`failures`, in variant order), a legal one every variant's outcome (`tried`), for `firstLegalTrial` and
 * `withChosenX`. Neither reaches `legalActions`' output, which lists `legal` and `illegal` alone.
 */
type Evaluated =
  | { readonly legal: LegalAction; readonly tried?: readonly TriedVariant[] }
  | { readonly illegal: IllegalAction; readonly failures?: readonly VariantFailure[] };

/**
 * One variant as `evaluate` judged it: the wallet it paid with, else the first wallet's refusal (`failure`, what a
 * player is told) and the refusal the each-player discard search reads (`searchReason`, `searchReasonOf` over every
 * wallet's). `searchReason` absent reads as `failure`'s.
 */
interface TriedVariant {
  readonly variant: Variant;
  readonly wallet: readonly Payment[] | null;
  readonly failure: { readonly reason: EngineErrorCode } | null;
  readonly searchReason?: EngineErrorCode;
}

/**
 * Why one variant of an action failed under every wallet tried, as the each-player discard search reads it
 * (`searchReasonOf` over every wallet's refusal; `evaluate`). The verdict's own `reason` is the first wallet's.
 */
interface VariantFailure {
  readonly variant: Variant;
  readonly reason: EngineErrorCode;
}

/**
 * One refusal for a variant from every wallet's (`evaluate`), as the each-player discard search reads it (Codex review
 * of PR #1285): a refusal another trial's held cards can change other than a short wallet (`card_not_in_zone`) if any
 * wallet gave one, so the variant stays open and is not taken as short; else a short wallet if any wallet was short, so
 * it stays open; else the first refusal, which no trial changes. A short wallet with no refusal at all (no wallet to
 * try). One wallet refused for a resource ability clashing with an exhaust cost and another short reads as short:
 * another pick of discards may leave the second covered.
 */
export function searchReasonOf(reasons: readonly EngineErrorCode[]): EngineErrorCode {
  const [first] = reasons;
  if (first === undefined) return SHORT;
  return (
    reasons.find((reason) => reason !== SHORT && TRIAL_DEPENDENT.has(reason)) ??
    reasons.find((reason) => reason === SHORT) ??
    first
  );
}

const resourceCount = (state: GameState, id: InstanceId): number => {
  const pool = showingResources(state, id);
  return pool.physical + pool.mental + pool.energy + pool.wild;
};

const isResourceCard = (state: GameState, id: InstanceId): number => Number(cardOf(state, id)?.type === "resource");

/**
 * Everything the player could spend, in the order a payment draws on it:
 * resource abilities (no card lost), then hand cards with the most resources
 * first, resource cards before other cards on a tie.
 *
 * `payingFor` is the card the payment is for. It has to be named: a resource ability that only generates for one kind
 * of card (Expert Marksman: "a [wild] resource for an Arrow event") is offered only when that card matches. Asked with
 * no card, Expert Marksman was dropped from every wallet, so an Arrow event nobody could pay for from hand read as
 * unaffordable even with both Marksmen ready (2026-09-21 report, Cable Arrow: "need 1, paid 0").
 */
function spendOrder(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  reserved: ReadonlySet<InstanceId>,
  payingFor: InstanceId | null,
  /** `paymentOptions` for `playerId` and `payingFor` as payments, when the caller has them already. */
  listed?: readonly Payment[],
  /** The cards in play the action's own cost takes, which cannot pay for it too (`priceOf`). */
  taken: TakenCards = NONE_TAKEN,
): readonly Payment[] {
  const payments = listed ?? paymentsListed(createCtx(state, deps), playerId, payingFor, taken);
  // One use of a resource ability pays one amount: the option for the most it generates (`isAlternativeAmount`).
  // A cost that picks cards in play is one option per pick (Enhanced Combat Sense's "any number of upgrades", #890
  // item 2): only the option picking the most cards is tried, so the other picks do not claim the same cards twice.
  const picks = (p: Payment): number =>
    "ability" in p ? Object.values(p.ability.costChoices ?? {}).reduce((n, ids) => n + ids.length, 0) : 0;
  const widest = new Map<string, Payment>();
  for (const p of payments) {
    if (!("ability" in p) || isAlternativeAmount(p) || !p.ability.costChoices) continue;
    const key = `${p.ability.instanceId}:${p.ability.abilityId}`;
    const held = widest.get(key);
    if (!held || picks(p) > picks(held)) widest.set(key, p);
  }
  const abilities = payments.filter(
    (p) =>
      "ability" in p &&
      !isAlternativeAmount(p) &&
      (!p.ability.costChoices || widest.get(`${p.ability.instanceId}:${p.ability.abilityId}`) === p),
  );
  // One card is spent once: its plain spending here, its "When you spend this card" uses in `walletsWithWhenSpent`.
  const hand = payments.flatMap((p) =>
    "fromHand" in p && !isWhenSpentUse(p) && !reserved.has(p.fromHand) ? [p.fromHand] : [],
  );
  hand.sort(
    (a, b) => resourceCount(state, b) - resourceCount(state, a) || isResourceCard(state, b) - isResourceCard(state, a),
  );
  return [...abilities, ...hand.map((fromHand) => ({ fromHand })), ...repeatUses(deps, payments, abilities)];
}

/** `paymentOptions` as payments, less what takes a card the action's own cost takes (`taken`). */
const paymentsListed = (
  ctx: Ctx,
  playerId: PlayerId,
  payingFor: InstanceId | null,
  taken: TakenCards,
): readonly Payment[] =>
  paymentsFromOptionIds(paymentOptions(ctx, playerId, null, payingFor, false, taken).map((o) => o.optionId));

/**
 * The further uses of a resource ability that may trigger again in the same payment with new picks
 * (`repeatsWithNewPicks`: SP//dr's Sync Ratio, "Exhaust an Interface upgrade you control → generate that upgrade's
 * resources", once per ready Interface upgrade; RRG 1.8 "Resource Ability", p. 37): each listed option whose picked
 * cards no use kept so far picks. `spendOrder` keeps one option per ability, so with several Interface upgrades ready
 * only one of them counted and a card they could pay for together read as unaffordable (#1377). They come after the
 * hand cards, so a payment the hand already covers spends no more of them than before.
 */
function repeatUses(deps: EngineDeps, payments: readonly Payment[], kept: readonly Payment[]): readonly Payment[] {
  const picked = new Map<string, Set<InstanceId>>();
  for (const p of kept) {
    if (!("ability" in p) || !p.ability.costChoices) continue;
    picked.set(`${p.ability.instanceId}:${p.ability.abilityId}`, new Set(Object.values(p.ability.costChoices).flat()));
  }
  const more: Payment[] = [];
  for (const p of payments) {
    if (!("ability" in p) || !p.ability.costChoices || kept.includes(p)) continue;
    const taken = picked.get(`${p.ability.instanceId}:${p.ability.abilityId}`);
    if (!taken || !repeatsWithNewPicks(deps, p.ability.abilityId)) continue;
    const cards = Object.values(p.ability.costChoices).flat();
    if (cards.length === 0 || cards.some((id) => taken.has(id))) continue;
    for (const id of cards) taken.add(id);
    more.push(p);
  }
  return more;
}

/**
 * The payments tried when deciding legality: everything, then hand cards only
 * (a resource ability can conflict with the action's own cost, e.g. both
 * exhausting the same card).
 */
function wallets(
  ctx: Ctx,
  playerId: PlayerId,
  payingFor: InstanceId | null,
  spend: readonly Payment[],
): readonly (readonly Payment[])[] {
  const handOnly = spend.filter((p) => "fromHand" in p);
  if (handOnly.length === spend.length) return [spend];
  return [spend, ...onePerCard(spend), ...statusGiverWallets(ctx, playerId, payingFor, spend), handOnly];
}

/**
 * For a wallet holding several sources whose costs give status cards (two "Resource: give your hero a tough status card
 * → …"), the wallets holding fewer of them, with every other source: their status cards are checked for room together
 * (`statusCostsTogetherFault`, issue #1235), so everything at once may be refused while some of them pay (two stunned
 * cards to a steady ally, but not a third). Every smaller set of them, the largest first, up to `MAX_STATUS_GIVERS`
 * sources. Past that (#1290 review: seven sources tried only all, one each and none, so two that paid together read
 * as unaffordable): first the sources that fit, each recipient keeping as many givers as it has room for, the most
 * resources first (`fittingStatusGivers`); then sets of every size from the largest down to 2, the most resources
 * first, a share of `STATUS_GIVER_WALLET_CAP` per size; then one of them each and none. When a size holds more sets than
 * its share, the wallets are a sample: each is marked (`SAMPLED_STATUS_WALLETS`), so a verdict no wallet pays is
 * offered unverified rather than hidden (`evaluate`, `LegalAction.costUnverified`).
 */
function statusGiverWallets(
  ctx: Ctx,
  playerId: PlayerId,
  payingFor: InstanceId | null,
  spend: readonly Payment[],
): readonly (readonly Payment[])[] {
  const givers = spend.filter((p) => paymentMayGiveStatus(ctx.deps, p));
  if (givers.length < 2) return [];
  const keeping = (kept: readonly Payment[]) => spend.filter((p) => kept.includes(p) || !givers.includes(p));
  if (givers.length <= MAX_STATUS_GIVERS) {
    return Array.from({ length: (1 << givers.length) - 1 }, (_, mask) => givers.filter((_, i) => (mask >> i) & 1))
      .sort((a, b) => b.length - a.length)
      .map(keeping);
  }
  const total = (p: Payment): number => {
    const pool = priceOrNull(ctx, playerId, [p], null, payingFor);
    return pool ? poolTotal(pool) : 0;
  };
  const ranked = givers
    .map((p, order) => ({ p, order, total: total(p) }))
    .sort((a, b) => b.total - a.total || a.order - b.order)
    .map(({ p }) => p);
  const sizes = givers.length - 2;
  const perSize = Math.max(1, Math.floor((STATUS_GIVER_WALLET_CAP - givers.length - 2) / sizes));
  const keptSets: (readonly Payment[])[] = [fittingStatusGivers(ctx, playerId, ranked)];
  for (let size = givers.length - 1; size >= 2; size--) keptSets.push(...combinations(ranked, size, perSize));
  keptSets.push(...ranked.map((kept) => [kept]), []);
  let sampled = false;
  for (let size = givers.length - 1; size >= 2; size--) if (binomial(givers.length, size) > perSize) sampled = true;
  const seen = new Set<string>();
  const walletList = keptSets.flatMap((kept) => {
    const key = kept.map((p) => ranked.indexOf(p)).join(",");
    if (seen.has(key)) return [];
    seen.add(key);
    return [keeping(kept)];
  });
  if (sampled) for (const wallet of walletList) SAMPLED_STATUS_WALLETS.set(wallet, spend);
  return walletList;
}

/**
 * The wallets `statusGiverWallets` built from a sample of the sets of status-giving sources (#1290 review, Codex): a
 * set left out may be the one that pays. Each maps to the wallet of every source it was sampled from (`spend`, which
 * `wallets` lists first). Keyed by identity, as each wallet is passed on whole into the lists the judges try
 * (`wallets`, `walletsWithWhenSpent`); `evaluate` reads it to offer, unverified, a verdict that no wallet paid. Weak,
 * so it holds no wallet past the legality pass that built it.
 */
const SAMPLED_STATUS_WALLETS = new WeakMap<readonly Payment[], readonly Payment[]>();

/** n choose k, saturating far above any wallet cap. */
function binomial(n: number, k: number): number {
  let out = 1;
  for (let i = 1; i <= k; i++) out = (out * (n - k + i)) / i;
  return Math.round(out);
}

/**
 * The status-giving sources (`ranked`, the most resources first) that fit together: each taken while every recipient
 * of its status cards still has room for them (`statusCostDemands`), counted against what the sources taken before it
 * give. A source whose planned cost gives no status card is always taken. A first guess only: the wallet is still
 * judged by `statusCostsTogetherFault`.
 */
function fittingStatusGivers(ctx: Ctx, playerId: PlayerId, ranked: readonly Payment[]): readonly Payment[] {
  const left = new Map<string, number>();
  return ranked.filter((p) => {
    const demands = paymentStatusPayers(ctx.state, ctx.deps, playerId, [p]).flatMap((payer) =>
      statusCostDemands(ctx.state, ctx.deps, payer),
    );
    const need = new Map<string, number>();
    for (const { instanceId, status, room } of demands) {
      const key = `${instanceId}:${status}`;
      if (!left.has(key)) left.set(key, room);
      need.set(key, (need.get(key) ?? 0) + 1);
    }
    if ([...need].some(([key, n]) => n > left.get(key)!)) return false;
    for (const [key, n] of need) left.set(key, left.get(key)! - n);
    return true;
  });
}

/** Up to `limit` sets of `size` of `items`, in lexicographic order of their positions (so the first items first). */
function combinations<T>(items: readonly T[], size: number, limit: number): readonly (readonly T[])[] {
  const out: T[][] = [];
  const at = Array.from({ length: size }, (_, i) => i);
  while (out.length < limit) {
    out.push(at.map((i) => items[i]!));
    let i = size - 1;
    while (i >= 0 && at[i] === items.length - size + i) i--;
    if (i < 0) break;
    at[i]! += 1;
    for (let j = i + 1; j < size; j++) at[j] = at[j - 1]! + 1;
  }
  return out;
}

/** Most status-giving sources in one wallet whose every smaller set is tried (`statusGiverWallets`): 2^6 wallets. */
const MAX_STATUS_GIVERS = 6;
/** About how many status-giver wallets are tried past `MAX_STATUS_GIVERS` sources (`statusGiverWallets`). */
const STATUS_GIVER_WALLET_CAP = 200;

/**
 * `spend` with each resource ability that may be used for a chosen amount (a "take 1 to 3 damage → 1 [energy] per
 * damage" cost, `isAlternativeAmount`) used for the largest it is listed with; `spend` itself when none is. Only that
 * one wallet is added after the usual ones, so the payment found still takes the least when the least pays (PR #903
 * review: an in-play resource that had to take 3 damage left the action unaffordable).
 */
function withLargestAmounts(spend: readonly Payment[], listed: readonly Payment[]): readonly Payment[] {
  const amountOf = (p: Payment): number =>
    "ability" in p ? (p.ability.costSelection?.damageSelf ?? 0) + (p.ability.costSelection?.removeThreat ?? 0) : 0;
  const largest = new Map<string, Payment>();
  for (const p of listed) {
    if (!("ability" in p) || !isAlternativeAmount(p)) continue;
    const key = `${p.ability.instanceId}:${p.ability.abilityId}`;
    const held = largest.get(key);
    if (!held || amountOf(p) > amountOf(held)) largest.set(key, p);
  }
  if (largest.size === 0) return spend;
  return spend.map((p) => ("ability" in p ? (largest.get(`${p.ability.instanceId}:${p.ability.abilityId}`) ?? p) : p));
}

/**
 * For a card with several resource abilities whose costs exclude each other (each "exhaust this card"), the wallets
 * holding one of them per card: the k-th wallet takes each card's k-th such ability (its last when it has fewer), with
 * every other source. Everything at once is refused ("one card cannot pay two costs"), so without these an action
 * only one of them pays read as unaffordable (PR #903 review). None when no card has more than one; one per ability of
 * the card that has the most, so the list stays small.
 */
function onePerCard(spend: readonly Payment[]): readonly (readonly Payment[])[] {
  const byCard = new Map<InstanceId, Payment[]>();
  for (const p of spend)
    if ("ability" in p) byCard.set(p.ability.instanceId, [...(byCard.get(p.ability.instanceId) ?? []), p]);
  const most = Math.max(0, ...[...byCard.values()].map((uses) => uses.length));
  if (most <= 1) return [];
  return Array.from({ length: most }, (_, k) => {
    const kept = new Set([...byCard.values()].map((uses) => uses[Math.min(k, uses.length - 1)]!));
    return spend.filter((p) => !("ability" in p) || kept.has(p));
  });
}

/**
 * `wallets(spend)`, then the same wallets with each hand card spent the way that generates the most: with its own
 * "Interrupt: When you spend this card, [cost] → generate …" where it has one that can be used (`Payment.whenSpent`,
 * `mostFromEachHandCard`). They come last, so `example` and `suggested` use such an ability only when the plain
 * payments do not pay (its cost is cards the player may want ready), and an action that only it makes affordable is
 * still listed. A wallet is built for each number of cards such a cost may pick, the fewest first, so the payment
 * found exhausts no more cards than it needs; within a wallet the cards generating the most come first, so the
 * shortest prefix that pays spends the fewest.
 */
function walletsWithWhenSpent(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  reserved: ReadonlySet<InstanceId>,
  payingFor: InstanceId | null,
  spend: readonly Payment[],
  taken: TakenCards = NONE_TAKEN,
): readonly (readonly Payment[])[] {
  const ctx = createCtx(state, deps);
  const listed = paymentsListed(ctx, playerId, payingFor, taken);
  const largest = withLargestAmounts(spend, listed);
  const plain = withPaymentOnlyWallets(ctx, playerId, payingFor, [
    ...wallets(ctx, playerId, payingFor, spend),
    ...(largest === spend ? [] : [largest]),
  ]);
  const uses = listed.filter((p) => "fromHand" in p && isWhenSpentUse(p) && !reserved.has(p.fromHand));
  if (uses.length === 0) return plain;
  const total = (payment: Payment): number => {
    const pool = priceOrNull(ctx, playerId, [payment], null, payingFor);
    return pool ? poolTotal(pool) : 0;
  };
  const sizes = [...new Set(uses.map(whenSpentCostSize))].sort((a, b) => a - b);
  return [
    ...plain,
    ...sizes.flatMap((size) => {
      const most = mostFromEachHandCard(ctx, playerId, [...spend, ...uses], null, payingFor, size);
      const hand = most.filter((p) => "fromHand" in p).sort((a, b) => total(b) - total(a));
      return withPaymentOnlyWallets(
        ctx,
        playerId,
        payingFor,
        wallets(ctx, playerId, payingFor, [...most.filter((p) => "ability" in p), ...hand]),
      );
    }),
  ];
}

type Wallets = readonly (readonly Payment[])[];

/** The payments to try for each variant, and the same variant with other cards for its cost (`walletsByTaken`). */
interface WalletsByVariant {
  readonly walletsFor: (variant: Variant) => Wallets;
  readonly othersOf: (variant: Variant) => readonly Variant[];
}

/**
 * The payments to try for each variant of an action whose own `cost` may take cards in play (`priceOf`'s `taken`):
 * `walletsWithout` those cards. "Exhaust 3 allies you control →" takes different cards in each variant, and a wallet
 * holding a resource ability that exhausts one of them is refused whole, so an action the rest of the wallet pays for
 * would read as unaffordable. Only the taken cards some payment could take count, so most variants share one list,
 * built once and only when asked for.
 *
 * A variant's picks of cards in play are defaults (`defaultInPlayPicks`), so one that takes a card the payment needs
 * says nothing about the others: "Exhaust an AERIAL character" may take Siryn and leave Falcon, an Avenger, to
 * Organizational Support. `othersOf` lists the variant with the picks that spare the cards a payment could take
 * (`sparedSets`).
 */
function walletsByTaken(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  payingFor: InstanceId,
  cost: AbilityCost | undefined,
  walletsWithout: (taken: TakenCards) => Wallets,
): WalletsByVariant {
  let payable: ReadonlySet<InstanceId> | undefined;
  const cardsPaymentsTake = (): ReadonlySet<InstanceId> => {
    const uses = paymentsListed(createCtx(state, deps), playerId, payingFor, NONE_TAKEN).flatMap((payment) =>
      "ability" in payment
        ? [payment.ability]
        : payment.whenSpent
          ? [{ instanceId: payment.fromHand, ...payment.whenSpent }]
          : [],
    );
    return new Set(
      uses.flatMap((use) => [
        ...cardsResourceUseTakes(
          state,
          deps,
          use,
          resourceSpender(state, deps, use.instanceId, use.abilityId, playerId),
        ).keys(),
      ]),
    );
  };
  const clashes = new Map<Variant, TakenCards>();
  /** The cards `variant`'s cost takes that some payment could take too. */
  const clashingIn = (variant: Variant): TakenCards => {
    const known = clashes.get(variant);
    if (known) return known;
    const takes = cardsCommandTakes(state, deps, playerId, payingFor, cost, variant.build([]));
    const clashing: TakenCards = new Map(
      [...takes]
        .filter(([id]) => (payable ??= cardsPaymentsTake()).has(id))
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
    clashes.set(variant, clashing);
    return clashing;
  };
  const built = new Map<string, Wallets>();
  const walletsFor = (variant: Variant): Wallets => {
    const clashing = clashingIn(variant);
    const key = [...clashing].join();
    const wallets = built.get(key) ?? walletsWithout(clashing);
    built.set(key, wallets);
    return wallets;
  };
  const othersOf = (variant: Variant): readonly Variant[] => {
    if (!cost || !payable || clashingIn(variant).size === 0) return [];
    return variantsSparing(state, deps, playerId, payingFor, cost, variant, sparedSets([...payable]));
  };
  return { walletsFor, othersOf };
}

/** The most cards a payment could take whose every subset `sparedSets` lists (63 sets). */
const EVERY_SPARED_SET_UP_TO = 6;

/**
 * The sets of `cards` (those a payment could take) for a cost's picks to spare, the whole set first: every one of up to
 * `EVERY_SPARED_SET_UP_TO` cards, so every pick that matters is tried. Of more cards, all of them, each one alone and
 * all but one, which still covers every pick of a single card. Known limit: with more, a pick of several that has to
 * spare exactly two or more of them is not tried, so such an action may be listed unaffordable (no printed cards do it).
 */
function sparedSets(cards: readonly InstanceId[]): readonly ReadonlySet<InstanceId>[] {
  if (cards.length > EVERY_SPARED_SET_UP_TO)
    return [
      new Set(cards),
      ...cards.map((id) => new Set([id])),
      ...cards.map((id) => new Set(cards.filter((other) => other !== id))),
    ];
  const sizes = cards.map((_, spent) => cards.length - spent);
  return sizes.flatMap((size) => [...combinationsOf(cards, size)].map((set) => new Set(set)));
}

/**
 * `variant` once per set in `sparing`, its default picks of cards in play (`defaultInPlayPicks`) made again with that
 * set's cards picked last. A slot the variant fills with anything but the default is kept as it is, and a set that
 * changes no pick, or gives picks an earlier one gave, is left out.
 */
function variantsSparing(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost,
  variant: Variant,
  sparing: readonly ReadonlySet<InstanceId>[],
): readonly Variant[] {
  const command = variant.build([]);
  if (command.type !== "playCard" && command.type !== "useAbility") return [];
  const given = command.costChoices ?? {};
  const { either, ...common } = cost;
  const paid = either && variant.branch !== undefined ? { ...common, ...either[variant.branch] } : cost;
  const choices = given.discard ? { discard: given.discard } : {};
  const defaults = defaultInPlayPicks(state, deps, source, playerId, paid, { choices });
  const seen = new Set([JSON.stringify(given)]);
  return sparing.flatMap((last) => {
    const picks = Object.entries(defaultInPlayPicks(state, deps, source, playerId, paid, { choices, last }));
    const costChoices = {
      ...given,
      ...Object.fromEntries(picks.filter(([slot]) => given[slot]?.join() === defaults[slot]?.join())),
    };
    const key = JSON.stringify(costChoices);
    if (seen.has(key)) return [];
    seen.add(key);
    return [
      {
        ...variant,
        costChoices,
        build: (payment: readonly Payment[]): Command => {
          const built = variant.build(payment);
          return built.type === "playCard" || built.type === "useAbility" ? { ...built, costChoices } : built;
        },
      },
    ];
  });
}

/** The cards in play a play or ability command's own `cost` takes, as its picks stand; none when it cannot be paid. */
function cardsCommandTakes(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  command: Command,
): TakenCards {
  if (!cost || (command.type !== "playCard" && command.type !== "useAbility")) return NONE_TAKEN;
  const { costChoices, costSelection } = command;
  const x = command.type === "playCard" ? command.x : undefined;
  const plan = planCost(state, deps, source, playerId, cost, costChoices ?? {}, NO_RESERVED, costSelection, null, x);
  return "requirement" in plan ? (plan.spentInPlay ?? NONE_TAKEN) : NONE_TAKEN;
}

/**
 * `walletList`, then, for a card that limits the resources it can be paid with ("You can only spend [physical]
 * resources to pay for this card", Crushing Blow), each wallet again without the sources that card refuses. The price
 * refuses a whole payment holding one refused resource (`priceOf`), so a wallet of everything the player could spend
 * failed as soon as the hand held one card of another type, and the card read as unaffordable with physical cards and
 * a wild in hand (issue #648). A source is kept when it can pay for the card on its own. The filtered wallets come
 * after the unfiltered ones, so nothing changes for a payment that already worked.
 */
function withPaymentOnlyWallets(
  ctx: Ctx,
  playerId: PlayerId,
  payingFor: InstanceId | null,
  walletList: readonly (readonly Payment[])[],
): readonly (readonly Payment[])[] {
  const accepts = paymentOnlyFilter(ctx, playerId, payingFor);
  if (!accepts) return walletList;
  const seen = new Set(walletList.map((wallet) => JSON.stringify(wallet)));
  const filtered: (readonly Payment[])[] = [];
  for (const wallet of walletList) {
    // Kept even when nothing is left: a cost reduced to 0 is paid with no resources, which the restriction never
    // refuses (FAQ "Crushing Blow (#2)", RRG 1.8 p. 60; issue #1028, where a hand of only refused resources made a
    // free Crushing Blow read as unaffordable).
    const kept = wallet.filter(accepts);
    const key = JSON.stringify(kept);
    if (seen.has(key)) continue;
    seen.add(key);
    filtered.push(kept);
  }
  return [...walletList, ...filtered];
}

/**
 * For a card that limits the resources it can be paid with (`paymentOnlyTypes`), whether one source can pay for it on
 * its own; null for every other card (or no card), which keeps every source.
 */
function paymentOnlyFilter(
  ctx: Ctx,
  playerId: PlayerId,
  payingFor: InstanceId | null,
): ((payment: Payment) => boolean) | null {
  if (!payingFor || paymentOnlyTypes(ctx.state, ctx.deps, payingFor).length === 0) return null;
  const accepted = new Map<Payment, boolean>();
  return (payment) => {
    let ok = accepted.get(payment);
    if (ok === undefined) {
      ok = priceOrNull(ctx, playerId, [payment], null, payingFor) !== null;
      accepted.set(payment, ok);
    }
    return ok;
  };
}

/** How many payments of a chosen-size cost `legalActions` probes before the usual wallets (`chosenSizeWallets`). */
const CHOSEN_SIZE_WALLETS = 8;

/**
 * The wallets tried first for a cost whose size the payer chooses ("spend up to 3 resources →", `ResourcesChoice`;
 * docs/phase7-wave8.md §3.62). These are the first few payments that fit its range without overpaying it
 * (`chosenSizePayments`), the fewest sources first, so `example` spends the least it can rather than everything the
 * player holds. Overpaying is legal (owner decision, 2026-10-08, §4.1 row 78; RRG 1.8 "Cost", p. 13), so when no
 * payment fits exactly (one card of two icons toward a size of exactly 1) the overpaying ones are offered instead.
 * Empty for any other cost.
 *
 * Priced for the ability's own card, which is what `useAbility` pays for unless its cost picks one; a cost that both
 * picks a card to pay for and chooses a size falls back on the usual wallets (no such card).
 */
function chosenSizeWallets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  spend: readonly Payment[],
  range: { readonly min: number; readonly max: number } | null,
  payingFor: InstanceId | null,
  limit = CHOSEN_SIZE_WALLETS,
): readonly (readonly Payment[])[] {
  if (!range) return [];
  // A card that only takes some resource types is sized from the sources it takes (issue #648, `paymentOnlyFilter`).
  const accepts = paymentOnlyFilter(createCtx(state, deps), playerId, payingFor);
  const sources = accepts ? spend.filter(accepts) : spend;
  const found: (readonly Payment[])[] = [];
  for (const overpay of [false, true]) {
    for (const payment of chosenSizePayments(state, deps, playerId, sources, range, payingFor, overpay)) {
      found.push(payment);
      if (found.length >= limit) break;
    }
    if (found.length > 0) break;
  }
  return found;
}

/** How many exact-size payments of a form change's additional cost are probed before the usual wallets. */
const FORM_CHANGE_WALLETS = 32;

/** The form a `changeForm` action ends in: the one it names, or the other form of a two-faced identity. */
const formChangeDestination = (state: GameState, playerId: PlayerId, to: ChangeFormTo | undefined): Form =>
  to === undefined ? (getPlayer(state, playerId)?.identity.form === "hero" ? "alterEgo" : "hero") : formOfTo(to);

type ChangeFormTo = "alterEgo" | { readonly heroForm: number };
const formOfTo = (to: ChangeFormTo): Form => (to === "alterEgo" ? "alterEgo" : "hero");

/**
 * A change of form with an additional cost (`RuleSpec formChangeCost`; docs/phase7-wave8.md §3.63), as a command that
 * carries a payment: the costs in force, the cards a "discard N cards" cost picks, what may be spent and the wallets
 * to try. The payments that generate exactly the total come first, so `example` spends no more than the cost asks
 * ("2 resources of the same type" from a hand of three cards), then everything the player holds (overpaying is
 * legal). Null for a free change.
 */
function formChangeWithCost(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  to: ChangeFormTo | undefined,
  given?: CostChoices,
  /** Cards an each-player discard trial holds back from the payment (`eachPlayerDiscardTrials`; #1235). */
  held: readonly InstanceId[] = [],
): {
  readonly costs: readonly FormChangeCost[];
  readonly costChoices: CostChoices | undefined;
  readonly reserved: ReadonlySet<InstanceId>;
  readonly spend: readonly Payment[];
  readonly requirement: ResolvedRequirement | null;
  /** The cards in play the costs take (`priceOf`'s `taken`). */
  readonly takes: TakenCards;
  readonly tryWallets: readonly (readonly Payment[])[];
  readonly build: (payment: readonly Payment[]) => Command;
} | null {
  const costs = formChangeCostsFor(state, deps, playerId, formChangeDestination(state, playerId, to));
  if (costs.length === 0) return null;
  const picks =
    given?.discard ??
    costs.flatMap(({ sourceInstanceId, cost }) => discardPicks(state, deps, playerId, sourceInstanceId, cost));
  const costChoices = mergeChoices(picks.length > 0 ? { discard: picks } : undefined, given);
  const reserved = new Set([...picks, ...held]);
  const taken = new Map<InstanceId, CostTake>();
  let requirement: ResolvedRequirement | null = combineRequirements(0, 0);
  for (const { sourceInstanceId, cost } of costs) {
    const plan = planCost(state, deps, sourceInstanceId, playerId, cost, costChoices ?? {}, NO_RESERVED);
    requirement = requirement && "requirement" in plan ? combineRequirements(requirement, plan.requirement) : null;
    if ("requirement" in plan) addTaken(taken, plan.spentInPlay);
  }
  const spend = spendOrder(state, deps, playerId, reserved, null, undefined, taken);
  const total = requirement ? requirementTotal(requirement) : 0;
  const exact =
    total > 0
      ? chosenSizeWallets(state, deps, playerId, spend, { min: total, max: total }, null, FORM_CHANGE_WALLETS)
      : [];
  return {
    costs,
    costChoices,
    reserved,
    spend,
    requirement,
    takes: taken,
    tryWallets: [...exact, ...walletsWithWhenSpent(state, deps, playerId, reserved, null, spend, taken)],
    build: (payment) => ({
      type: "changeForm",
      playerId,
      ...(to === undefined ? {} : { to }),
      payment,
      ...(costChoices ? { costChoices } : {}),
    }),
  };
}

/** A basic attack or thwart, as an `ActionRef`. */
export type BasicPowerRef = Extract<ActionRef, { kind: "basicAttack" | "basicThwart" }>;

/**
 * A basic attack or thwart whose additional costs ask for resources: the power's own (`basicPowerCosts`, "that hero
 * must spend 1 of any resource") and a rule's over the character (`RuleSpec additionalPowerCost`,
 * docs/phase7-wave9.md §3.31). As `formChangeWithCost`: the command carries the payment, the payments that generate
 * exactly the total are tried first, then everything the player holds. Null when the power asks for no resources.
 */
function basicPowerWithCost(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: BasicPowerRef,
  given?: CostChoices,
): {
  readonly costChoices: CostChoices | undefined;
  readonly reserved: ReadonlySet<InstanceId>;
  readonly requirement: ResolvedRequirement;
  /** The cards in play the power's costs take, the character included (`priceOf`'s `taken`). */
  readonly takes: TakenCards;
  readonly tryWallets: readonly (readonly Payment[])[];
} | null {
  const power = action.kind === "basicAttack" ? "attack" : "thwart";
  const character = action.instanceId;
  const picks =
    given?.discard ?? discardPicks(state, deps, playerId, character, basicPowerCost(state, deps, character, power));
  const costChoices = mergeChoices(picks.length > 0 ? { discard: picks } : undefined, given);
  const needs = basicPowerCostNeeds(state, deps, playerId, character, power, picks.length > 0 ? picks : undefined);
  if (!needs || "fault" in needs) return null;
  const total = requirementTotal(needs.requirement);
  if (total === 0) return null;
  const reserved = new Set(picks);
  // The character exhausts to use the power, so it cannot be exhausted to pay for it too.
  const taken = cardsTakenBy({ spentInPlay: needs.takes }, takenAs("exhausts", [character]));
  const spend = spendOrder(state, deps, playerId, reserved, null, undefined, taken);
  const exact = chosenSizeWallets(state, deps, playerId, spend, { min: total, max: total }, null, FORM_CHANGE_WALLETS);
  return {
    costChoices,
    reserved,
    requirement: needs.requirement,
    takes: taken,
    tryWallets: [...exact, ...walletsWithWhenSpent(state, deps, playerId, reserved, null, spend, taken)],
  };
}

/** The basic attack or thwart command with its cost picks and payment filled in. */
function basicPowerCommandWith(
  playerId: PlayerId,
  action: BasicPowerRef,
  target: InstanceId,
  costChoices: CostChoices | undefined,
  payment: readonly Payment[],
): Command {
  const command = mustBasicCommand(playerId, action, target);
  if (command.type !== "basicAttack" && command.type !== "basicThwart") return command;
  return {
    ...command,
    ...(costChoices ? { costChoices } : {}),
    ...(payment.length > 0 ? { payment } : {}),
  };
}

/** A `changeForm` action: free, or with its additional cost paid (`formChangeWithCost`). */
function evaluateChangeForm(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: Extract<ActionRef, { kind: "changeForm" }>,
): Evaluated {
  const costed = formChangeWithCost(state, deps, playerId, action.to);
  if (!costed) return simple(state, deps, playerId, action);
  const withSources = (evaluated: Evaluated): Evaluated =>
    "legal" in evaluated
      ? { legal: { ...evaluated.legal, formChangeCost: { sourceInstanceIds: formChangeCostSources(costed.costs) } } }
      : evaluated;
  const judge = (held: readonly InstanceId[]): Evaluated => {
    const trial =
      held.length > 0 ? (formChangeWithCost(state, deps, playerId, action.to, undefined, held) ?? costed) : costed;
    return withSources(evaluate(state, deps, action, [{ target: null, build: trial.build }], trial.tryWallets));
  };
  // Each player's discard from hand in a cost (#1235): priced with each trial's picks held back from the payment, as a
  // play's is, so the payment does not spend the cards the players discard. With several such costs, every cost's
  // trials in turn in the costs' order, none taking a card an earlier one holds back (`jointSearch`, capped as there);
  // a search cut short at its cap offers the change unverified (`firstLegalTrial`).
  const variants: readonly Variant[] = [{ target: null, build: costed.build }];
  const asking = costed.costs.filter(({ cost }) => cost.eachPlayer?.discardFromHand);
  const [first, ...rest] = asking;
  if (!first) return judge([]);
  const trialsOf = (source: InstanceId, cost: AbilityCost, held: readonly InstanceId[]): EachPlayerDiscardSearch =>
    eachPlayerDiscardTrials(state, deps, playerId, source, cost, [...costed.reserved, ...held], false, variants);
  const search = rest.reduce<EachPlayerDiscardSearch>(
    (before, { sourceInstanceId, cost }) => jointSearch(before, (held) => trialsOf(sourceInstanceId, cost, held)),
    trialsOf(first.sourceInstanceId, first.cost, []),
  );
  return firstLegalTrial(search, judge, 0, (illegal, keep) => withSources(unverifiedVerdict(illegal, variants, keep)));
}

/**
 * docs/phase7-wave5.md §4.1 Q28: with an additional thwart cost in play, a "(thwart)" play or ability is judged after
 * it is paid for, so paying with the whole wallet (overpaying is legal) can spend what the scheme's cost needed. Its
 * first wallet's shorter prefixes (from paying nothing up) and each single source in it are tried as well, after the
 * usual wallets.
 */
function withThwartCostWallets(
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition | undefined,
  tryWallets: readonly (readonly Payment[])[],
): readonly (readonly Payment[])[] {
  const [first] = tryWallets;
  if (!first || !definition || !anyThwartCost(state, deps)) return tryWallets;
  if (!JSON.stringify(definition.effects).includes('"kind":"thwart"')) return tryWallets;
  const seen = new Set(tryWallets.map((wallet) => JSON.stringify(wallet)));
  const extra: (readonly Payment[])[] = [];
  for (const wallet of [...first.map((_, i) => first.slice(0, i)), ...first.map((payment) => [payment])]) {
    const key = JSON.stringify(wallet);
    if (seen.has(key)) continue;
    seen.add(key);
    extra.push(wallet);
  }
  return [...tryWallets, ...extra];
}

/**
 * "Discard N cards at random from your hand →" needs N cards the payment leaves in hand, so each wallet is also tried
 * with its last N hand cards kept back. The unchanged wallet is tried first; costs without the component are untouched.
 *
 * Then the first wallet tried (the widest the caller lists) with fewer hand cards, its resource abilities kept: every
 * shorter run of its hand cards, the longest first, the cards the draw can take (`discardRandomFromHandFilter`, read
 * from `playerId`'s hand) spent last (#1235). Keeping back only N cards is not enough when other cards must stay in hand
 * too: an each-player discard's picks the draw must not take, or a [gem] draw whose only [gem] the plain order spends
 * while a card of the same value is left. Overpaying is legal (RRG 1.8 "Cost", p. 13), but it can spend the cards
 * these discards need, so the payments spending fewer cards are tried as well.
 */
function leavingCardsToDiscard(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  tryWallets: readonly (readonly Payment[])[],
  cost: AbilityCost | undefined,
): readonly (readonly Payment[])[] {
  const keep = cost?.discardRandomFromHand ?? 0;
  if (keep <= 0) return tryWallets;
  const keptBack = tryWallets.flatMap((wallet) => {
    const handIndexes = wallet.flatMap((entry, index) => ("fromHand" in entry ? [index] : []));
    const last = new Set(handIndexes.slice(-keep));
    return [wallet, wallet.filter((_, index) => !last.has(index))];
  });
  const [first] = tryWallets;
  if (!first) return keptBack;
  const drawable = new Set(
    randomDiscardPool(state, deps, source, playerId, cost?.discardRandomFromHandFilter, new Set()),
  );
  const drawn = (p: Payment): boolean => "fromHand" in p && drawable.has(p.fromHand);
  const handCards = first.filter((p) => "fromHand" in p);
  const spareLast = [...handCards.filter((p) => !drawn(p)), ...handCards.filter(drawn)];
  const abilities = first.filter((p) => !("fromHand" in p));
  const seen = new Set(keptBack.map((wallet) => JSON.stringify(wallet)));
  const shorter: (readonly Payment[])[] = [];
  for (let size = spareLast.length - 1; size >= 0; size--) {
    const wallet = [...abilities, ...spareLast.slice(0, size)];
    const key = JSON.stringify(wallet);
    if (seen.has(key)) continue;
    seen.add(key);
    shorter.push(wallet);
  }
  return [...keptBack, ...shorter];
}

/**
 * "Choose and discard N cards" cost picks: the cards worth the fewest resources, keeping resource cards for paying.
 *
 * A `filter` ("Discard a [physical] resource from your hand →", docs/phase7-wave2.md §19) narrows the candidates
 * first, so a hand with too few matching cards yields fewer than `min` picks and `planCost` refuses the cost — which
 * is what makes `legalActions` gray the ability out rather than offer an unpayable one.
 */
function discardPicks(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  written: AbilityCost | undefined,
): readonly InstanceId[] {
  // A "change form →" cost's hand discard may be an additional cost to change form (`change-form-cost.ts`).
  const cost = costWithChangeForm(state, deps, source, playerId, written);
  const min = cost?.discardFromHand?.min ?? 0;
  const combined = cost?.discardFromHand?.combined;
  if (min === 0 && !combined) return [];
  const filter = cost?.discardFromHand?.filter;
  const context: EffectContext = { selfInstanceId: source, controllerId: playerId, event: null, bindings: {}, deps };
  // A cost any player may help pay (`RuleSpec costsPayableByAnyPlayer`, hero-packs H3.19): the user's own cards
  // first, then the other players' in player order, so a helper's card is picked only when the user's run out.
  // Not a discard folded in from an additional cost to change form: that one is the changing player's own hand.
  const hands =
    costsPayableByAnyPlayer(state, deps, source) && !cost?.changeFormFolded?.includes("discardFromHand")
      ? [playerId, ...playerOrder(state).flatMap((p) => (p.playerId === playerId ? [] : [p.playerId]))]
      : [playerId];
  const matching = (owner: PlayerId): InstanceId[] =>
    (getPlayer(state, owner)?.hand ?? [])
      .filter((id) => id !== source)
      .filter((id) => !filter || matchesQuery(state, id, filter, context))
      // "You cannot choose to discard this card from your hand" (System Shock, 21185): `planCost` refuses it as a pick,
      // so a default that picked it would make the whole action look unpayable (`handDiscardCandidates` agrees).
      .filter((id) => !cannotChooseToDiscard(state, deps, id));
  const hand = hands.flatMap(matching);
  if (combined) {
    // "… with a combined resource cost of 3 or more" (`DiscardCombined`): the fewest cards that reach it, largest
    // share first. A hand whose matching cards can't reach it yields all of them, which the engine refuses — so
    // `legalActions` never offers the ability. The player may pick any other subset that reaches it.
    const largest = [...hand].sort(
      (a, b) => discardCombinedValue(state, b, combined) - discardCombinedValue(state, a, combined),
    );
    const picks: InstanceId[] = [];
    let total = 0;
    for (const id of largest) {
      if (total >= combined.atLeast && picks.length >= min) break;
      picks.push(id);
      total += discardCombinedValue(state, id, combined);
    }
    return picks;
  }
  const cheapest = hands.flatMap((owner) =>
    matching(owner).sort(
      (a, b) =>
        resourceCount(state, a) - resourceCount(state, b) || isResourceCard(state, a) - isResourceCard(state, b),
    ),
  );
  return cheapest.slice(0, min);
}

type CostChoiceSet = { readonly costChoices: CostChoices | undefined; readonly target: InstanceId | null };

/**
 * The cost-choice sets a regular `useAbility` of `source`'s ability is tried with (`costChoiceSets`, its hand discard
 * defaulted as `legalActions` defaults it): one per legal pick of a chosen card, a card whose printed cost is paid, an
 * attach host, a character a cost damages or heals, a target or a Special to resolve. For an effect that initiates
 * an Action itself (`EffectSpec useActionAbility`, PR #903 review), so it judges and asks the same choices.
 */
export function abilityCostChoiceSets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
): readonly CostChoiceSet[] {
  return costChoiceSets(state, deps, playerId, source, cost, discardPicks(state, deps, playerId, source, cost));
}

/**
 * The `costChoices` to try: one per candidate for a "pay the printed cost of …" or "choose a card …" pick, each then
 * once per host an attach cost may pick ("attach it to a character other than Rogue →", `AbilityCost.attach`,
 * docs/phase7-wave6.md §3.49). With no card to attach or no host, the variants are left as they are and the engine's
 * own check (`planCost`) refuses them, so the ability is not offered.
 */
function costChoiceSets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  picks: readonly InstanceId[],
): readonly CostChoiceSet[] {
  const sets = searchChoiceSets(
    state,
    deps,
    playerId,
    source,
    cost,
    resolveChoiceSets(state, deps, playerId, source, cost, pickChoiceSets(state, deps, playerId, source, cost, picks)),
  );
  const attach = cost?.attach;
  if (!attach) return damageChoiceSets(state, deps, playerId, source, cost, sets);
  const card = attachCostCard(state, deps, source, playerId, attach);
  const hosts = card === null ? [] : attachCostHosts(state, deps, source, playerId, attach, card);
  if (hosts.length === 0) return sets;
  return damageChoiceSets(
    state,
    deps,
    playerId,
    source,
    cost,
    sets.flatMap(({ costChoices, target }) =>
      hosts.map((host) => ({ costChoices: { ...costChoices, [attach.to.slot]: [host] }, target: target ?? host })),
    ),
  );
}

/**
 * "Search the encounter deck and discard pile for a minion and put it into play engaged with you" as a cost
 * (`AbilityCost.searchEncounterIntoPlay`, docs/phase7-wave10-box-heroes.md B3.1): each variant once per card the payer
 * may search out, which is the variant's target. With no candidate the variants are left as they are and the engine's
 * own check (`planCost`) refuses them, so the play is listed illegal with its reason.
 */
function searchChoiceSets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  sets: readonly CostChoiceSet[],
): readonly CostChoiceSet[] {
  const search = cost?.searchEncounterIntoPlay;
  if (!search) return sets;
  const candidates = encounterSearchCostCandidates(state, deps, source, playerId, search);
  if (candidates.length === 0) return sets;
  return sets.flatMap(({ costChoices, target }) =>
    candidates.map((card) => ({ costChoices: { ...costChoices, [search.slot]: [card] }, target: target ?? card })),
  );
}

/**
 * "Deal 1 damage to another friendly character →" (`AbilityCost.dealDamage.choose`, docs/phase7-wave8.md §3.74): each
 * variant once per card the payer may pick. With no candidate the variants are left as they are and the engine's own
 * check (`planCost`) refuses them, so the ability is not offered.
 */
function damageChoiceSets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  given: readonly CostChoiceSet[],
): readonly CostChoiceSet[] {
  const base = chooseTargetChoiceSets(
    state,
    deps,
    playerId,
    source,
    cost,
    healChoiceSets(state, deps, playerId, source, cost, dealToChoiceSets(state, cost, given)),
  );
  // "Remove 3 threat from a scheme →" (`AbilityCost.removeThreat.choose`): one variant per card that can pay.
  const threat = cost?.removeThreat;
  const threatCards = threat?.choose ? removeThreatCostChoices(state, deps, source, playerId, threat) : [];
  const sets =
    threat?.choose && threatCards.length > 0
      ? base.flatMap(({ costChoices, target }) =>
          threatCards.map((card) => ({
            costChoices: { ...costChoices, [threat.choose!.slot]: [card] },
            target: target ?? card,
          })),
        )
      : base;
  const choose = cost?.dealDamage?.choose;
  if (!choose) return sets;
  const candidates = dealDamageCostChoices(state, deps, source, playerId, choose);
  if (candidates.length === 0) return sets;
  return sets.flatMap(({ costChoices, target }) =>
    candidates.map((card) => ({ costChoices: { ...costChoices, [choose.slot]: [card] }, target: target ?? card })),
  );
}

/**
 * "Heal 2 damage from an enemy →" (`AbilityCost.healCharacter`, docs/phase7-wave10-hero-packs.md H3.17): each variant
 * once per character the payer may pick, which is the variant's target. With no candidate the variants are left as
 * they are and the engine's own check (`planCost`) refuses them, so the ability is not offered.
 */
function healChoiceSets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  sets: readonly CostChoiceSet[],
): readonly CostChoiceSet[] {
  const heal = cost?.healCharacter;
  if (!heal) return sets;
  const candidates = healCostChoices(state, deps, source, playerId, heal);
  if (candidates.length === 0) return sets;
  return sets.flatMap(({ costChoices, target }) =>
    candidates.map((card) => ({ costChoices: { ...costChoices, [heal.slot]: [card] }, target: target ?? card })),
  );
}

/**
 * "Choose a non-Elite minion" before the arrow (`AbilityCost.chooseTarget`, hero-pack spec H3.5): each variant once per
 * card the payer may pick, which is the variant's target. A pick the rest of the cost cannot be paid for (a counter
 * cost read off it) is dropped by the engine's own check (`planCost`). With no candidate the variants are left as they
 * are, and that check refuses them, so the ability is not offered.
 */
function chooseTargetChoiceSets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  sets: readonly CostChoiceSet[],
): readonly CostChoiceSet[] {
  const choose = cost?.chooseTarget;
  if (!choose) return sets;
  const candidates = chooseTargetCostChoices(state, deps, source, playerId, choose);
  if (candidates.length === 0) return sets;
  return sets.flatMap(({ costChoices, target }) =>
    candidates.map((card) => ({ costChoices: { ...costChoices, [choose.slot]: [card] }, target: target ?? card })),
  );
}

/**
 * "Deal a player 1 facedown encounter card →" (`AbilityCost.dealEncounterCardsTo`): each variant once per player the
 * payer may pick, named by that player's identity card (the variant's target). With one player the pick is forced
 * and the variants are left as they are.
 */
function dealToChoiceSets(
  state: GameState,
  cost: AbilityCost | undefined,
  sets: readonly CostChoiceSet[],
): readonly CostChoiceSet[] {
  const deal = cost?.dealEncounterCardsTo;
  if (!deal) return sets;
  const candidates = dealToCostChoices(state);
  if (candidates.length < 2) return sets;
  return sets.flatMap(({ costChoices, target }) =>
    candidates.map((identity) => ({
      costChoices: { ...costChoices, [deal.slot]: [identity] },
      target: target ?? identity,
    })),
  );
}

/**
 * "Resolve the 'Special' ability on the [SETTING] environment →" with several such cards in play
 * (`AbilityCost.resolveAbility.choose`, docs/phase7-wave8.md §3.24, §4.1 Q15 = A): each variant once per card the cost
 * could name. `planCost` drops the ones whose abilities would change nothing. With one card or none the variants are
 * left as they are: the pick is forced, or the engine's own check says why the cost cannot be paid.
 */
function resolveChoiceSets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  sets: readonly CostChoiceSet[],
): readonly CostChoiceSet[] {
  const resolve = cost?.resolveAbility;
  const slot = resolve?.choose;
  if (!resolve || !slot) return sets;
  const candidates = resolveAbilityCostCandidates(state, deps, source, playerId, resolve, {});
  if (candidates.length < 2) return sets;
  return sets.flatMap(({ costChoices, target }) =>
    candidates.map((card) => ({ costChoices: { ...costChoices, [slot]: [card] }, target: target ?? card })),
  );
}

/**
 * The cards a cost's each-player hand discard (`eachPlayer.discardFromHand`, #1218) is judged with, held back from the
 * payment so it is priced with enough cards left (`eachPlayerDiscardSearch`): each paying hand's first ones first, then
 * the picks that could leave a payment the defaults do not, which together settle whether any pick pays (#1242). Not
 * named in the example command, since each player picks their own as the cost is paid (`payEachPlayerDiscard`; #1218
 * review). `picks` are the cost's own hand discard picks (`discardPicks`), never an each-player discard too. A cost with
 * no such discard has one empty trial.
 *
 * What each hand card adds to the payment (`handCardRoles`) is worked out only once the defaults have fallen short.
 * `keyworded`: the payment is narrowed to the cards a "Spend N Focus resources" cost takes (`keywordCostSources`), as
 * `judgeAbility` narrows it. Every card the `variants` name (a target, any cost pick) is searched as its own class
 * (`eachPlayerDiscardSearch`'s `named`), since a variant keeps it out of its payment and its twin need not be.
 */
function eachPlayerDiscardTrials(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  picks: readonly InstanceId[],
  keyworded: boolean,
  variants: readonly Variant[],
): EachPlayerDiscardSearch {
  const count = cost?.eachPlayer?.discardFromHand;
  if (!count) return { defaults: [], more: null };
  const roles = () => handCardRoles(state, deps, playerId, source, cost, picks, keyworded);
  const named = new Set(
    variants.flatMap((v) => [...(v.target === null ? [] : [v.target]), ...Object.values(v.costChoices ?? {}).flat()]),
  );
  return eachPlayerDiscardSearch(state, deps, source, count, new Set(picks), roles, cost.eachPlayer?.heroesOnly, named);
}

/**
 * One search over each-player hand discards paid together (a card's own and its play cost reductions', or a form
 * change's costs; #1235), as `firstLegalTrial` takes it: `first`'s trials, each with each of the trials `then` gives
 * for it (its search with that trial's cards held back, so none takes a card an earlier cost holds back), the cards of
 * both held back. The defaults are `first`'s defaults with `then`'s for them. The other trials list `first`'s trials in
 * turn (its defaults first), each with `then`'s defaults and then its own other trials, at most
 * `EACH_PLAYER_DISCARD_JUDGE_CAP - 1` in all; nested for more than two costs. `exhaustive` once listed to the end: every
 * search it asked was exhaustive and the cap cut nothing, so with no legal trial the action is rightly hidden; else
 * `firstLegalTrial` offers it unverified (`LegalAction.costUnverified`).
 */
export function jointSearch(
  first: EachPlayerDiscardSearch,
  then: (held: readonly InstanceId[]) => EachPlayerDiscardSearch,
): EachPlayerDiscardSearch {
  const second = then(first.defaults);
  const defaults = [...first.defaults, ...second.defaults];
  if (!first.more && !second.more) return { defaults, more: null };
  return {
    defaults,
    more: (): EachPlayerDiscardMore => {
      const listing = { complete: true };
      // A search's own trials past its defaults, listed lazily; its `exhaustive` is read only once they have all been
      // listed, since a nested joint search knows it only then.
      function* moreOf(search: EachPlayerDiscardSearch): Generator<readonly InstanceId[], void, undefined> {
        if (!search.more) return;
        const more = search.more();
        yield* more.trials;
        if (!more.exhaustive) listing.complete = false;
      }
      function* firstTrials(): Generator<readonly InstanceId[], void, undefined> {
        yield first.defaults;
        yield* moreOf(first);
      }
      function* ownTrials(after: EachPlayerDiscardSearch): Generator<readonly InstanceId[], void, undefined> {
        yield after.defaults;
        yield* moreOf(after);
      }
      function* trials(): Generator<readonly InstanceId[], void, undefined> {
        let offered = 0;
        const budget = EACH_PLAYER_DISCARD_JUDGE_CAP - 1;
        for (const held of firstTrials()) {
          // The defaults' pairing is the joint defaults, judged already: only `second`'s other trials go with them.
          const own = held === first.defaults ? moreOf(second) : ownTrials(then(held));
          for (const more of own) {
            if (offered++ >= budget) {
              listing.complete = false;
              return;
            }
            yield [...held, ...more];
          }
        }
      }
      return {
        trials: trials(),
        // Read once the trials are listed as far as the caller went (`firstLegalTrial`).
        get exhaustive() {
          return listing.complete;
        },
      };
    },
  };
}

/**
 * What each hand card adds to a payment for `source`'s cost (`HandCardRole`), priced as the wallets `judgeAbility` and
 * `judgePlay` try price it: a card with a "When you spend this card" use is special; one that is no payment source for
 * this cost (another player's hand under no "any player may help pay" rule, a card a Focus cost does not take) is
 * inert, and so is one the card being paid for refuses outright (`paymentOnlyFilter`: the filtered wallets leave it
 * out); any other is what it pays spent alone (`priceOrNull`), inert when that is nothing, special when it cannot be
 * priced alone. Exported for its tests.
 */
export function handCardRoles(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  picks: readonly InstanceId[],
  keyworded: boolean,
): (id: InstanceId) => HandCardRole {
  const ctx = createCtx(state, deps);
  const listed = paymentsFromOptionIds(paymentOptions(ctx, playerId, null, source).map((o) => o.optionId));
  const order = spendOrder(state, deps, playerId, new Set([source, ...picks]), source, listed);
  const spend = keyworded ? keywordCostSources(state, deps, order, cost) : order;
  const spendable = new Set(spend.flatMap((p) => ("fromHand" in p ? [p.fromHand] : [])));
  const special = new Set(listed.flatMap((p) => ("fromHand" in p && isWhenSpentUse(p) ? [p.fromHand] : [])));
  const accepts = paymentOnlyFilter(ctx, playerId, source);
  return (id) => {
    if (special.has(id)) return SPECIAL_ROLE;
    if (!spendable.has(id) || (accepts && !accepts({ fromHand: id }))) return INERT_ROLE;
    const pool = priceOrNull(ctx, playerId, [{ fromHand: id }], null, source);
    if (!pool) return SPECIAL_ROLE;
    return poolTotal(pool) === 0 ? INERT_ROLE : { kind: "pays", pool };
  };
}

const INERT_ROLE: HandCardRole = { kind: "inert" };
const SPECIAL_ROLE: HandCardRole = { kind: "special" };

/**
 * `judge` over an each-player discard's trials (`eachPlayerDiscardTrials`). A cost with no each-player discard is
 * judged once, and so is one whose defaults fail for nothing another trial's held cards can change (`TRIAL_DEPENDENT`:
 * a short wallet, or a hand discard left without its cards): a limit reached, the wrong form or no target fails under
 * every trial alike, and `legalActions` is hot. Judging stops once the trials so far settle every variant (its target,
 * controller, branch and payers; `VariantOutcome`): each paid under some trial, or refused for a reason no trial changes.
 * So a cost the defaults pay under every variant is judged once; otherwise the search's other trials are judged in
 * turn, merging every legal trial's verdict (`mergeTrialVerdicts`): an either/or branch, a target or a helper that pays
 * only under one pick and another that pays only under another are both offered, and `combos` says which go together
 * when the lists alone would pair them wrongly. A pairing the defaults leave unpaid (A on branch 1, when the defaults
 * pay A on branch 0 and B on branch 1) keeps the search going, though every target and branch is already listed
 * (Codex review of PR #1285). A judge that reports no variants is read from its lists instead (`mayGrow`).
 *
 * The search goes past the defaults when any variant of theirs was refused for such a reason (`anyOpen`), not only the
 * first. With no legal trial: the defaults' verdict, so the reason given is theirs, when the search was exhaustive (no
 * pick of discards leaves a payment that covers the cost, so the action is rightly hidden). Otherwise the search was cut
 * short at its cap, and one rule covers every such case (`stillOpen`; Codex reviews of PR #1285): the widest wallet
 * (nothing held back) is judged once, merged in when it pays, and every variant still open after it (refused under
 * every trial judged only for a reason another trial could change) is offered unverified unless that wallet leaves it
 * short, since then every pick does too. With some trial legal the open variants join its lists (`withOpenVariants`);
 * with none, the action is offered unverified (`unverified`, `LegalAction.costUnverified`) with them alone, and hidden
 * when none is left. Either way the engine judges the command when it is sent (#1242).
 *
 * Known engine limits (no card combines these yet):
 * - Complete over the each-player discard only: the cost's own "discard N cards from your hand" picks are fixed first
 *   (`discardPicks`, the cards worth the fewest resources) and not varied jointly with it, so a cost with both, where
 *   only other own picks leave the payment covered, can be hidden.
 * - A variant no trial can pay, refused for a short wallet, keeps the search going to its end (at most
 *   `EACH_PLAYER_DISCARD_JUDGE_CAP` judgements). A search cut short with some trial legal but a variant still open
 *   judges the widest wallet too, then offers the open variants beside the paid ones, unverified (`withOpenVariants`):
 *   no `combos`, and the engine judges the command it is sent.
 * - Joint searches (`jointSearch`) use up the cap on the last cost's trials first, so the earlier costs are tried only
 *   at their defaults once the last cost offers the whole cap.
 * - The merged verdict's limits are on `mergeTrialVerdicts`.
 */
export function firstLegalTrial(
  search: EachPlayerDiscardSearch,
  judge: (held: readonly InstanceId[]) => Evaluated,
  /** How many either/or branches the cost has (`AbilityCost.either`), 0 for none. */
  branches: number,
  /** The verdict offering the action unverified: the defaults' illegal verdict, and the variants worth offering. */
  unverified?: (defaults: IllegalAction, keep: (variant: Variant) => boolean) => Evaluated,
): Evaluated {
  const first = judge(search.defaults);
  // No each-player discard (`more` null): nothing else to try, and nothing more to work out on the hot path.
  if (!search.more) return first;
  let merged = "legal" in first ? first.legal : undefined;
  const outcomes = new Map<string, VariantOutcome>();
  const judged = new Map<string, Variant>();
  const known = recordOutcomes(outcomes, first, judged);
  // Settled when no variant could still pay under another trial (`VariantOutcome`); a judge that reports no variants
  // (`tried`, `failures`) is read from its lists: settled when no branch or target is left unpaid for a short wallet.
  const settled = (): boolean =>
    known ? ![...outcomes.values()].includes("open") : merged ? !mayGrow(merged, branches) : !anyOpen(first);
  if (settled()) return first;
  const more = search.more();
  if (!more) return first;
  for (const held of more.trials) {
    const evaluated = judge(held);
    if (known) recordOutcomes(outcomes, evaluated, judged);
    if (!("legal" in evaluated)) continue;
    merged = merged ? mergeTrialVerdicts(merged, evaluated.legal) : evaluated.legal;
    if (settled()) break;
  }
  if (more.exhaustive || settled()) return merged ? { legal: merged } : first;
  // Cut short with some variant still open: a trial past the cap may pay it (target B, or A on branch 1), so it is
  // offered unverified unless the widest wallet settles it. Nothing held back is the widest wallet there is: accepted, it
  // is a real witness (the engine judged the whole command, discards included); short of resources for a variant, every
  // pick is too, so that variant is not offered. Any other refusal settles nothing: `planCost` checks the discards before
  // the payment, so a wallet that spends a hand down below the count is refused for the discard (`card_not_in_zone`)
  // whatever the resources.
  const widest = judge([]);
  if (known) recordOutcomes(outcomes, widest, judged);
  const shortWidest = shortKeys(widest);
  // The one rule for every cut-short case: open under every trial judged, and not short with nothing held back. A judge
  // that reports no variants is read from the defaults' own reason.
  const stillOpen = (key: string): boolean =>
    (known ? outcomes.get(key) === "open" : anyOpen(first)) && !shortWidest(key);
  if ("legal" in widest) {
    const before = merged;
    merged = before ? mergeTrialVerdicts(before, widest.legal) : widest.legal;
    // The widest wallet alone pays, and leaves nothing open: its own verdict, `tried` and all.
    if (!before && settled()) return widest;
  }
  if (merged) {
    if (settled()) return { legal: merged };
    const open = [...judged].flatMap(([key, variant]) => (stillOpen(key) ? [variant] : []));
    return { legal: withOpenVariants(merged, open) };
  }
  if (!unverified || !("illegal" in first)) return first;
  const verdict = unverified(first.illegal, (variant) => stillOpen(variantKey(variant)));
  return "legal" in verdict ? verdict : first;
}

const SHORT: EngineErrorCode = "insufficient_resources";

/**
 * What the trials so far settle about one variant (`firstLegalTrial`): `paid` under some trial; `refused` for a reason
 * every trial shares (a limit, the form, no target, a player who cannot take the damage); `open` while refused only for
 * a reason another trial's held cards can change: a short wallet, or a hand discard left without its cards
 * (`card_not_in_zone`, which `planCost` checks before the payment).
 */
type VariantOutcome = "paid" | "refused" | "open";

/** Refusals another each-player discard trial can change (`VariantOutcome`). */
const TRIAL_DEPENDENT: ReadonlySet<EngineErrorCode> = new Set<EngineErrorCode>([SHORT, "card_not_in_zone"]);

/**
 * Adds one trial's outcome for each variant to `outcomes`, by its identity (`variantKey`: its listed choices and cost picks): paid stays paid, and a
 * refusal another trial can change stays open until one pays. False when the verdict names no variants.
 */
function recordOutcomes(
  outcomes: Map<string, VariantOutcome>,
  evaluated: Evaluated,
  /** Each variant judged, by its key, so an open one can still be offered (`withOpenVariants`). */
  judged: Map<string, Variant>,
): boolean {
  const tried = refusalsOf(evaluated);
  if (!tried) return false;
  for (const { variant, reason } of tried) {
    const key = variantKey(variant);
    if (!judged.has(key)) judged.set(key, variant);
    const outcome: VariantOutcome = reason === null ? "paid" : TRIAL_DEPENDENT.has(reason) ? "open" : "refused";
    // Paid beats open, open beats refused: a variant is closed only when no trial could still pay it.
    const seen = outcomes.get(key);
    if (seen === "paid" || (seen === "open" && outcome === "refused")) continue;
    outcomes.set(key, outcome);
  }
  return true;
}

/**
 * Each variant's outcome in a verdict, as the search reads it: null when paid, else its `searchReason` (a legal
 * verdict's `tried`, a missing refusal read as a short wallet) or its `failures` entry. Undefined when the verdict names
 * no variants. A variant may appear more than once (a play judged into its own area and into another; `judgePlay`).
 */
function refusalsOf(
  evaluated: Evaluated,
): readonly { readonly variant: Variant; readonly reason: EngineErrorCode | null }[] | undefined {
  return "legal" in evaluated
    ? evaluated.tried?.map((t) => ({
        variant: t.variant,
        reason: t.wallet ? null : (t.searchReason ?? t.failure?.reason ?? SHORT),
      }))
    : evaluated.failures;
}

/**
 * An illegal verdict with some variant refused for a reason another trial could change (`TRIAL_DEPENDENT`; `evaluate`'s
 * `failures`, else its own reason).
 */
const anyOpen = (evaluated: Evaluated): boolean =>
  "illegal" in evaluated &&
  (evaluated.failures
    ? evaluated.failures.some((failure) => TRIAL_DEPENDENT.has(failure.reason))
    : TRIAL_DEPENDENT.has(evaluated.illegal.reason));

/**
 * The variants (by `variantKey`) an illegal verdict refuses only for a reason another trial or a play cost reduction
 * could change (`TRIAL_DEPENDENT`), as a test; with no variants named, every one when the verdict's own reason is such.
 */
function openIn(evaluated: Evaluated): (key: string) => boolean {
  if (!("illegal" in evaluated)) return () => false;
  const failures = evaluated.failures;
  if (!failures) return () => anyOpen(evaluated);
  // Open beats refused, as in `recordOutcomes`: a variant listed twice (into two areas) is open if either listing is.
  const open = new Set(
    failures.flatMap(({ variant, reason }) => (TRIAL_DEPENDENT.has(reason) ? [variantKey(variant)] : [])),
  );
  return (key) => open.has(key);
}

/**
 * `firstLegalTrial`'s `unverified`: the action offered with `costUnverified`, `example` the first kept variant paying
 * nothing, and the targets, branches, controllers and part payers (`costHelp`, the user and the helpers alike, as
 * `evaluate` lists them; Codex review of PR #1285) the kept variants name, so the player can still pick a helper who
 * might make the cost payable. Kept are the variants `keep` passes (`firstLegalTrial`'s `stillOpen`: refused under
 * every trial judged only for a reason another trial could change, and not shown short with nothing held back): a
 * target, branch or controller refused for anything else (no valid target, an "exhaust your hero" branch with the hero
 * exhausted) is not offered. The defaults' verdict when none is kept. Exported for its tests.
 */
export function unverifiedVerdict(
  illegal: IllegalAction,
  variants: readonly Variant[],
  keep: (variant: Variant) => boolean,
): Evaluated {
  const kept = variants.filter(keep);
  const [first] = kept;
  if (!first) return { illegal };
  const distinct = <T>(pick: (v: Variant) => T | null | undefined): T[] => [
    ...new Set(
      kept.flatMap((v) => {
        const value = pick(v);
        return value === null || value === undefined ? [] : [value];
      }),
    ),
  ];
  const targets = distinct((v) => v.target);
  const costBranches = distinct((v) => v.branch).sort((a, b) => a - b);
  const controllers = distinct((v) => v.controllerId);
  const costHelp: readonly CostHelp[] = DELEGABLE_COST_PARTS.flatMap((part) => {
    const payers = distinct((v) => v.partPayers?.[part]);
    return payers.length > 0 ? [{ part, payers }] : [];
  });
  return {
    legal: {
      action: illegal.action,
      example: first.build([]),
      targets,
      blockedTargets: illegal.blockedTargets.filter((blocked) => !targets.includes(blocked.instanceId)),
      needsPayment: true,
      ...(controllers.length > 0 ? { controllers } : {}),
      ...(costBranches.length > 0 ? { costBranches } : {}),
      ...(costHelp.length > 0 ? { costHelp } : {}),
      // Which of the kept variants' choices go together: none other can pay.
      ...withCombos(overOfferedCombos(kept)),
      costUnverified: true,
    },
  };
}

/**
 * The keys (`variantKey`) a verdict leaves short and nothing else (`refusalsOf`), as a test: a variant listed more than
 * once is short only when no entry pays it and its refusals together read as short (`searchReasonOf`). With no
 * variants named, every key when the verdict was itself refused for a short wallet.
 */
function shortKeys(evaluated: Evaluated): (key: string) => boolean {
  const refusals = refusalsOf(evaluated);
  if (!refusals) return () => "illegal" in evaluated && evaluated.illegal.reason === SHORT;
  const byKey = new Map<string, EngineErrorCode[] | null>();
  for (const { variant, reason } of refusals) {
    const key = variantKey(variant);
    const seen = byKey.get(key);
    if (seen === null) continue;
    if (reason === null) byKey.set(key, null);
    else byKey.set(key, [...(seen ?? []), reason]);
  }
  return (key) => {
    const reasons = byKey.get(key);
    return !!reasons && searchReasonOf(reasons) === SHORT;
  };
}

/**
 * A merged verdict from a search cut short with variants still open (`firstLegalTrial`): marked `costUnverified`, with
 * no `combos` (not known to be complete), and the targets, controllers, branches and helpers the `open` variants name
 * added to the lists, an added target no longer blocked, so the player can still pick a choice only a trial past the
 * cap pays; the engine judges the command when it is sent. `example` stays the paid one. An open variant's X values
 * are not known, so `costX` and `costXByBranch` list only the paid ones (no card reaches this). A judge that reports
 * no variants (no `tried` or `failures`) leaves `open` empty and adds nothing: the lists stand as they are, unverified
 * all the same.
 */
function withOpenVariants(legal: LegalAction, open: readonly Variant[]): LegalAction {
  const { combos: _unsettled, ...flat } = legal;
  const add = <T>(list: readonly T[] | undefined, pick: (v: Variant) => T | null | undefined): T[] | undefined => {
    const values = open.flatMap((v) => {
      const value = pick(v);
      return value === null || value === undefined ? [] : [value];
    });
    return list || values.length > 0 ? [...new Set([...(list ?? []), ...values])] : undefined;
  };
  const targets = add(flat.targets, (v) => v.target) ?? [];
  const controllers = add(flat.controllers, (v) => v.controllerId);
  const costBranches = add(flat.costBranches, (v) => v.branch)?.sort((a, b) => a - b);
  const parts = new Map<DelegableCostPart, PlayerId[]>(flat.costHelp?.map((h) => [h.part, [...h.payers]]));
  for (const variant of open) {
    for (const [part, payer] of Object.entries(variant.partPayers ?? {})) {
      if (payer === undefined) continue;
      const payers = parts.get(part as DelegableCostPart) ?? [];
      if (!payers.includes(payer)) payers.push(payer);
      parts.set(part as DelegableCostPart, payers);
    }
  }
  return {
    ...flat,
    targets,
    blockedTargets: flat.blockedTargets.filter((blocked) => !targets.includes(blocked.instanceId)),
    ...(controllers ? { controllers } : {}),
    ...(costBranches ? { costBranches } : {}),
    ...(parts.size > 0 ? { costHelp: [...parts].map(([part, payers]) => ({ part, payers })) } : {}),
    costUnverified: true,
  };
}

/**
 * A legal verdict that another trial might add to: a branch left unpaid, or a target blocked for a reason another
 * trial could change (`TRIAL_DEPENDENT`). Read only for a judge that reports no variants.
 */
const mayGrow = (legal: LegalAction, branches: number): boolean =>
  (branches > 0 && (legal.costBranches?.length ?? 0) < branches) ||
  legal.blockedTargets.some((blocked) => TRIAL_DEPENDENT.has(blocked.reason));

/** The sorted union of two optional number lists, absent when both are. */
function unionSorted(
  a: readonly number[] | undefined,
  b: readonly number[] | undefined,
): readonly number[] | undefined {
  if (!a && !b) return undefined;
  return [...new Set([...(a ?? []), ...(b ?? [])])].sort((x, y) => x - y);
}

/**
 * Two legal trial verdicts for one action as one: `example` and the fields that describe it (destinations, the event's
 * abilities, …) from `a`, the earlier; the targets, controllers, payable branches, X values and helpers of either; and
 * the blocked targets of either that neither pays. Each value listed is paid under some trial, the one the player's own
 * picks then have to match; the players still pick as the cost is paid.
 *
 * The lists are merged one at a time, so a pairing no single trial pays (branch 0 with a target only branch 1's trial
 * pays) is in them; `combos` then lists the pairings each trial does pay (`mergedCombos`), so a client offers only
 * those (#1242).
 *
 * Known engine limits (no card combines these yet):
 * - X values are those each trial's `withChosenX` finds for its paying variants (`withVariantX`), judged without the
 *   trial's held cards.
 * - `abilities`, `destinations`, `destinationHosts`, `destinationOnly`, `costCounters`, `encounterDeckDiscard` and
 *   `chosenResources` are the first legal trial's alone.
 */
function mergeTrialVerdicts(a: LegalAction, b: LegalAction): LegalAction {
  const targets = [...new Set([...a.targets, ...b.targets])];
  const blockedTargets = [...a.blockedTargets, ...b.blockedTargets].filter(
    (blocked, i, all) =>
      !targets.includes(blocked.instanceId) && all.findIndex((x) => x.instanceId === blocked.instanceId) === i,
  );
  const controllers =
    a.controllers || b.controllers ? [...new Set([...(a.controllers ?? []), ...(b.controllers ?? [])])] : undefined;
  const costBranches = unionSorted(a.costBranches, b.costBranches);
  const costX = unionSorted(a.costX, b.costX);
  const byBranch = a.costXByBranch ?? b.costXByBranch;
  const costXByBranch = byBranch?.map((_, i) => unionSorted(a.costXByBranch?.[i], b.costXByBranch?.[i]));
  const parts = [...(a.costHelp ?? []), ...(b.costHelp ?? [])].map((help) => help.part);
  const costHelp = [...new Set(parts)].map((part) => ({
    part,
    payers: [
      ...new Set(
        [...(a.costHelp ?? []), ...(b.costHelp ?? [])].filter((h) => h.part === part).flatMap((h) => h.payers),
      ),
    ],
  }));
  const { combos: _combos, ...first } = a;
  const merged: LegalAction = {
    ...first,
    targets,
    blockedTargets,
    needsPayment: a.needsPayment || b.needsPayment,
    ...(controllers ? { controllers } : {}),
    ...(costBranches ? { costBranches } : {}),
    ...(costX ? { costX } : {}),
    ...(costXByBranch ? { costXByBranch } : {}),
    ...(costHelp.length > 0 ? { costHelp } : {}),
  };
  return { ...merged, ...withCombos(mergedCombos(a, b, merged)) };
}

/** The `costChoices` to try, one per candidate for a "pay the printed cost of …" pick. */
function pickChoiceSets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  source: InstanceId,
  cost: AbilityCost | undefined,
  picks: readonly InstanceId[],
): readonly CostChoiceSet[] {
  const discard = costWithChangeForm(state, deps, source, playerId, cost)?.discardFromHand ? { discard: picks } : {};
  const base: CostChoices = {
    ...defaultInPlayPicks(state, deps, source, playerId, cost, { choices: discard }),
    ...discard,
  };
  const baseChoices = Object.keys(base).length > 0 ? base : undefined;
  // "Choose an ATTACK event in your hand … →" (`chooseCard`, docs/phase7-wave6.md §3.42): one variant per card of the
  // payer's own zone; the engine's own check (`planCost`) drops the ones that cannot be chosen.
  const pick = cost?.chooseCard;
  if (pick) {
    const context = { selfInstanceId: source, controllerId: playerId, event: null, bindings: {}, deps };
    const query = pick.from.query;
    const candidates = cardZoneCandidates(state, { ...pick.from, player: "you" }, playerId).filter(
      (id) => id !== source && (!query || matchesQuery(state, id, query, context)),
    );
    if (candidates.length === 0) return [{ costChoices: baseChoices, target: null }];
    return candidates.map((candidate) => ({ costChoices: { ...base, [pick.slot]: [candidate] }, target: candidate }));
  }
  const pay = cost?.payPrintedCostOf;
  if (!pay) return [{ costChoices: baseChoices, target: null }];
  const owners = pay.from.player === "you" ? [playerId] : playerOrder(state).map((p) => p.playerId);
  const candidates = owners.flatMap((owner) => cardZoneCandidates(state, pay.from, owner));
  // With nothing to pick, one bare variant lets the engine say why.
  if (candidates.length === 0) return [{ costChoices: baseChoices, target: null }];
  return candidates.map((candidate) => ({ costChoices: { ...base, [pay.slot]: [candidate] }, target: candidate }));
}

/** The shortest prefix of `wallet` the engine accepts: the payment `example` and `suggested` both carry. */
function smallestPayment(
  state: GameState,
  deps: EngineDeps,
  build: Variant["build"],
  wallet: readonly Payment[],
): readonly Payment[] {
  for (let size = 0; size < wallet.length; size++) {
    const payment = wallet.slice(0, size);
    if (probe(state, deps, build(payment)).ok) return payment;
  }
  return wallet;
}

function evaluate(
  state: GameState,
  deps: EngineDeps,
  action: ActionRef,
  variants: readonly Variant[],
  /** The payments tried, in order: one list for every variant, or each variant's own (`walletsByTaken`). */
  walletsOf: Wallets | WalletsByVariant,
  /** Stop at the first variant that works (`LegalAction.targetsPending`); when none does, every variant is tried. */
  firstLegalOnly = false,
): Evaluated {
  // Each variant's refusal by each wallet, in `tryWallets`' order, when none paid it (read for sampled wallets below).
  const refusedBy = new Map<Variant, readonly EngineErrorCode[]>();
  const walletsFor = (variant: Variant): Wallets =>
    "walletsFor" in walletsOf ? walletsOf.walletsFor(variant) : walletsOf;
  const tryVariant = (variant: Variant): TriedVariant & { readonly failure: Extract<Probe, { ok: false }> | null } => {
    let failure: Extract<Probe, { ok: false }> | null = null;
    // Every wallet's refusal, for the search (`searchReasonOf`): the first alone may be one no trial changes while
    // another wallet was only short.
    const reasons: EngineErrorCode[] = [];
    refusedBy.set(variant, reasons);
    for (const wallet of walletsFor(variant)) {
      const result = probe(state, deps, variant.build(wallet));
      if (result.ok) return { variant, wallet, failure: null };
      failure ??= result;
      reasons.push(result.reason);
    }
    return { variant, wallet: null, failure, searchReason: searchReasonOf(reasons) };
  };
  const tried: ReturnType<typeof tryVariant>[] = [];
  let pending = false;
  /** `variant`, or when it is only short of resources, the first of its other picks that pays (`walletsByTaken`). */
  const tryPicks = (variant: Variant): ReturnType<typeof tryVariant> => {
    const result = tryVariant(variant);
    if (result.wallet || result.searchReason !== SHORT || !("othersOf" in walletsOf)) return result;
    for (const other of walletsOf.othersOf(variant)) {
      const retried = tryVariant(other);
      if (retried.wallet) return retried;
    }
    return result;
  };
  for (const [index, variant] of variants.entries()) {
    const result = tryPicks(variant);
    tried.push(result);
    if (firstLegalOnly && result.wallet && index < variants.length - 1) {
      pending = true;
      break;
    }
  }
  const blockedTargets: BlockedTarget[] = [];
  for (const { variant, wallet, failure } of tried) {
    if (wallet || !failure || variant.target === null) continue;
    if (tried.some((t) => t.wallet && t.variant.target === variant.target)) continue;
    if (blockedTargets.some((b) => b.instanceId === variant.target)) continue;
    blockedTargets.push({ instanceId: variant.target, reason: failure.reason, message: failure.message });
  }
  const working = tried.filter((t) => t.wallet !== null);
  const [first] = working;
  if (!first?.wallet) {
    const failure = tried[0]?.failure;
    const illegal: IllegalAction = {
      action,
      reason: failure?.reason ?? "no_valid_target",
      message: failure?.message ?? "nothing to aim this at",
      blockedTargets,
    };
    const failures = tried.flatMap(({ variant, failure: f, searchReason }) =>
      f ? [{ variant, reason: searchReason ?? f.reason }] : [],
    );
    // The status-giver wallets were a sample (`SAMPLED_STATUS_WALLETS`): a set of sources left out may pay, so a
    // variant refused only for a short wallet (or a hand discard without its cards) is offered unverified, as a cut-short
    // each-player discard search is (`unverifiedVerdict`), unless the wallet the sample was drawn from, every source at
    // once, was itself refused as short: then no smaller set pays either (overpaying is legal, RRG 1.8 "Cost", p. 13).
    // That wallet is found by identity, not position: some lists put exact or chosen-size wallets first
    // (`formChangeWithCost`, `basicPowerWithCost`, `evaluateAbility`). One refused for anything else stays hidden.
    // Known limit: every source at once refused for room reads as not short (the room is checked before the price),
    // so a cost no set covers is offered unverified too, and the engine refuses the command.

    // Whether a set the sample left out may pay for this variant: its wallets hold a sample, and the wallet the sample
    // was drawn from was not itself refused as short.
    const mayPay = (variant: Variant): boolean => {
      const tryWallets = walletsFor(variant);
      const sources = new Set(tryWallets.map((wallet) => SAMPLED_STATUS_WALLETS.get(wallet)));
      sources.delete(undefined);
      if (sources.size === 0) return false;
      const at = tryWallets.flatMap((wallet, index) => (sources.has(wallet) ? [index] : []));
      return at.length === 0 || at.some((index) => refusedBy.get(variant)?.[index] !== SHORT);
    };
    const open = new Set(
      tried.flatMap(({ variant, failure: f, searchReason }) =>
        f && TRIAL_DEPENDENT.has(searchReason ?? f.reason) && mayPay(variant) ? [variantKey(variant)] : [],
      ),
    );
    if (open.size > 0) {
      const verdict = unverifiedVerdict(illegal, variants, (variant) => open.has(variantKey(variant)));
      if ("legal" in verdict) return verdict;
    }
    return { illegal, failures };
  }
  const payment = smallestPayment(state, deps, first.variant.build, first.wallet);
  const example = first.variant.build(payment);
  const targets = [...new Set(working.flatMap((t) => (t.variant.target === null ? [] : [t.variant.target])))];
  const controllers = variants.some((v) => v.controllerId !== undefined)
    ? [...new Set(working.flatMap((t) => (t.variant.controllerId ? [t.variant.controllerId] : [])))]
    : undefined;
  const costBranches = variants.some((v) => v.branch !== undefined)
    ? [...new Set(working.flatMap((t) => (t.variant.branch === undefined ? [] : [t.variant.branch])))].sort(
        (a, b) => a - b,
      )
    : undefined;
  // Who can pay each delegable part (`LegalAction.costHelp`), from the variants that work, in the order tried.
  const helpParts = DELEGABLE_COST_PARTS.filter((part) => variants.some((v) => v.partPayers?.[part] !== undefined));
  const costHelp: readonly CostHelp[] = helpParts.map((part) => ({
    part,
    payers: [...new Set(working.flatMap((t) => t.variant.partPayers?.[part] ?? []))],
  }));
  return {
    legal: {
      action,
      example,
      targets,
      blockedTargets,
      ...(controllers ? { controllers } : {}),
      needsPayment:
        payment.length > 0 ||
        printsX(state, action) ||
        ("playerId" in example && choosesSpendSize(state, deps, example.playerId, action)) ||
        ("playerId" in example && overpayMatters(state, deps, example.playerId, action, targets)),
      ...(costBranches ? { costBranches } : {}),
      ...(costHelp.length > 0 ? { costHelp } : {}),
      ...withCombos(overOfferedCombos(working.map((t) => t.variant))),
      ...(pending ? { targetsPending: true as const } : {}),
    },
    tried,
  };
}

/** `{ combos }` when there are any, else nothing: a spread for a `LegalAction`. */
const withCombos = (combos: readonly CostCombo[] | undefined): { readonly combos?: readonly CostCombo[] } =>
  combos ? { combos } : {};

/**
 * RRG 1.8 "Event" (p. 18): "If an event has more than one triggered ability on it, the player playing it chooses one of
 * those abilities to trigger when playing that event." So an event that prints several Action abilities is judged one
 * ability at a time, each on its own form, condition, targets and cost: the play is legal when any of them is, and
 * `LegalAction.abilities` lists the ones that are. Every other card is judged once, with a command that names none.
 */
/**
 * The cards outside the player's hand that an "as if it was in your hand" permission stands over: the top card of their
 * deck (`playableTopOfDeck`, docs/phase7-wave8.md §3.49) and each covered tucked card (`playableAsIfInHand`,
 * docs/phase7-wave11.md §3.8), as a list: listed legal while the limit is unused, and illegal with `limit_reached`
 * once it is used ("once per phase"). A card that is never played (a resource, an encounter card, a "—" cost) is not
 * listed at all, and with no permission in force (the other form, a blank text box) neither is anything else.
 */
function asIfInHandToList(state: GameState, deps: EngineDeps, playerId: PlayerId): readonly InstanceId[] {
  return asIfInHandPermissions(state, deps, playerId).flatMap(({ instanceId }) => {
    const card = cardOf(state, instanceId);
    if (!card || card.type === "resource" || !("cost" in card)) return [];
    if (neverPlayedFault(card)) return [];
    return [instanceId];
  });
}

function evaluatePlay(state: GameState, deps: EngineDeps, playerId: PlayerId, id: InstanceId): Evaluated | null {
  const card = cardOf(state, id);
  if (!card) return null;
  const ctx = createCtx(state, deps);
  const actions = eventActions(ctx, card);
  if (actions.length < 2) return evaluatePlayOf(state, deps, playerId, id, card, actions[0]?.definition, undefined);
  // Only the abilities usable now are offered; with none, the one in the current form says why the card cannot be
  // played (an Alter-Ego/Hero Action pair is always half in the wrong form; issue #378).
  const usable = usableEventActions(ctx, card, id, playerId);
  const explaining = eventActionToExplain(ctx, card, id, playerId);
  const judged = (usable.length > 0 ? usable : explaining ? [explaining] : []).map((action) => ({
    abilityId: action.abilityId,
    evaluated: evaluatePlayOf(state, deps, playerId, id, card, action.definition, action.abilityId),
  }));
  const legal = judged.filter((entry) => "legal" in entry.evaluated);
  const [first] = legal;
  if (!first || !("legal" in first.evaluated)) return judged[0]?.evaluated ?? null;
  return { legal: { ...first.evaluated.legal, abilities: legal.map((entry) => entry.abilityId) } };
}

/**
 * A play's cost with its counted pick (`InPlayCostPick.count`) sized at the X paid, so the picks offered and checked
 * are as many as the play at that X chooses (`sizeCostPicks`). A count that reads 0 leaves the cost as written, for
 * `planCost` to refuse with its reason.
 */
export function sizedAtX(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost | undefined,
  x: number,
): AbilityCost | undefined {
  if (!cost?.chooseTargets?.count) return cost;
  const sized = sizeCostPicks(state, deps, id, playerId, cost, { [PRINTED_X_VAR]: x });
  return "code" in sized ? cost : sized;
}

function evaluatePlayOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  id: InstanceId,
  card: AnyCard,
  /** The event's Action ability this play triggers, and its id when the command must name it. */
  ability: AbilityDefinition | undefined,
  abilityId: AbilityId | undefined,
): Evaluated {
  // A printed X cost is probed at the least X the card may be played with (`AbilityDefinition.minX`; 0 for most).
  const leastX = minimumChosenX(state, deps, id, abilityId);
  // With the card's additional cost to play (`playCostWith`, box-heroes B3.1), as the play command plans it, and a pick
  // sized by the X paid ("remove all flame counters from X enemies →", `InPlayCostPick.count`) sized at that X.
  const cost = sizedAtX(
    state,
    deps,
    id,
    playerId,
    costAsDetermined(state, deps, id, playerId, playCostWith(state, deps, id, playerId, ability?.cost)),
    leastX,
  );
  const picks = discardPicks(state, deps, playerId, id, cost);
  // A host at the card's own maximum stays a candidate, so the play command's refusal reaches `blockedTargets`.
  const candidateHosts = attachToHostCandidates(state, deps, id, playerId, { ignoreAttachLimits: true });
  // With no candidate host, one host-less variant lets the engine say why.
  const hosts: readonly (InstanceId | null)[] = candidateHosts.length > 0 ? candidateHosts : [null];
  const restrictions = "playRestrictions" in card ? card.playRestrictions : undefined;
  const controllers: readonly (PlayerId | undefined)[] = restrictions?.anyPlayerControl
    ? playerOrder(state).map((p) => p.playerId)
    : [undefined];
  // Each usable "reduce the cost to play that card" ability is its own variant, after the unreduced ones, so a card
  // that is affordable anyway is offered without it and one that is only affordable with it is still offered
  // (docs/phase7-wave3.md §3.20). The client decides whether to use it; this only makes the play reachable.
  const reducers = playCostReducers(state, deps, playerId, id);
  const reductionSets: readonly (readonly { instanceId: InstanceId; abilityId: AbilityId }[])[] = [
    [],
    ...reducers.map((reducer) => [reducer]),
  ];
  const variantsOver = (over: readonly (InstanceId | null)[]): Variant[] => {
    const variants: Variant[] = [];
    for (const reductions of reductionSets) for (const host of over) variants.push(...variantsOn(reductions, host));
    return variants;
  };
  const variantsOn = (
    reductions: readonly { instanceId: InstanceId; abilityId: AbilityId }[],
    host: InstanceId | null,
  ): Variant[] => {
    const variants: Variant[] = [];
    for (const { costChoices, target } of costChoiceSets(state, deps, playerId, id, cost, picks)) {
      for (const controllerId of controllers) {
        for (const branch of branchSelections(cost)) {
          // An alliance card's delegable cost parts (RRG 1.8 "Alliance", p. 6; owner answer 48B): one variant per
          // way of sharing them out, the user paying everything first. One `undefined` entry for every other card.
          for (const partPayers of partPayerSets(state, deps, playerId, id, delegableParts(cost, branch)))
            variants.push({
              target: host ?? target,
              ...(controllerId ? { controllerId } : {}),
              ...(branch === undefined ? {} : { branch }),
              ...(partPayers ? { partPayers } : {}),
              ...(costChoices ? { costChoices } : {}),
              build: (payment) => ({
                type: "playCard",
                playerId,
                cardInstanceId: id,
                payment,
                attachToInstanceId: host,
                ...withChoices(onBranch(state, deps, id, playerId, cost, costChoices, branch)),
                ...(controllerId && controllerId !== playerId ? { controllerId } : {}),
                ...(reductions.length > 0 ? { costReductionAbilities: reductions } : {}),
                ...withBranch(branch, paidByOf(playerId, partPayers)),
                ...(abilityId ? { abilityId } : {}),
                ...(leastX > 0 ? { x: leastX } : {}),
              }),
            });
        }
      }
    }
    return variants;
  };
  const variants = variantsOver(hosts);
  const asIfInHand = getPlayer(state, playerId)?.hand.includes(id)
    ? undefined
    : asIfInHandPermissions(state, deps, playerId).find((p) => p.instanceId === id);
  const action: ActionRef = {
    kind: "playCard",
    instanceId: id,
    ...(asIfInHand ? { from: asIfInHand.from } : {}),
  };
  const ranged = (evaluated: Evaluated): Evaluated =>
    withEncounterDiscard(
      withCounterRange(evaluated, counterRange(state, deps, playerId, id, cost, evaluated)),
      encounterDiscardRange(state, cost),
    );
  // Priced with each each-player discard trial held back in turn (`eachPlayerDiscardTrials`), until one pays.
  const played = firstLegalTrial(
    eachPlayerDiscardTrials(state, deps, playerId, id, cost, picks, false, variants),
    (held) =>
      judgePlay(held, { state, deps, playerId, id, cost, ability, action, variants, variantsOver, ranged, picks }),
    cost?.either?.length ?? 0,
    (illegal, keep) => unverifiedVerdict(illegal, variants, keep),
  );
  // Paid as it is: offered. Offered unverified (its own discard search cut short), it is held like an unverified set
  // below, so a set of reductions that does pay wins.
  if ("legal" in played && !played.legal.costUnverified) return played;
  // Reductions whose own costs have each player discard from hand (#1235): the variants naming a set of them, priced
  // with each one's discard trials held back from the payment beside the card's own each-player discard's, since all
  // are paid together (RRG 1.8 "Cost", pp. 13-14); none takes the card played, its own picks or an earlier trial's
  // cards (`jointSearch`). Sets of every size with at least one such reduction, smallest first, the largest total
  // reduction first within a size, ties in the order `playCostReducers` lists them (`reducerSubsetSearch`), so a play
  // only several reductions pay for together is offered. A set whose reductions and the player's whole wallet cannot
  // reach the card's cost is skipped (`cannotReach`) and does not count toward the search's cap.
  const discardShare = (reducer: (typeof reducers)[number]) =>
    !!deps.abilities[reducer.abilityId]?.cost?.eachPlayer?.discardFromHand;
  // Built on the first set that needs it: most unaffordable cards have no reducer that asks each player to discard.
  let cannotReach: ((set: Parameters<ReturnType<typeof reachFilter>>[0]) => boolean) | undefined;
  const search = reducerSubsetSearch(
    reducers,
    (reducer) => deps.abilities[reducer.abilityId]?.playCostReduction?.amount ?? 0,
    (set) => set.some(discardShare) && !(cannotReach ??= reachFilter(state, deps, playerId, id, picks, hosts))(set),
  );
  // The first verdict offered unverified (the card's own, or a set's whose joint search was cut short at its cap), kept
  // while a later set may yet pay.
  let unsure: Evaluated | undefined = "legal" in played ? played : undefined;
  for (const set of search.sets) {
    const reducedOver = (over: readonly (InstanceId | null)[]): Variant[] =>
      over.flatMap((host) => variantsOn(set, host));
    const reducedVariants = reducedOver(hosts);
    // The card's own search, then each reduction's in turn, none taking a card an earlier one holds back.
    const joint = set.reduce<EachPlayerDiscardSearch>(
      (before, reducer) =>
        jointSearch(before, (held) =>
          eachPlayerDiscardTrials(
            state,
            deps,
            playerId,
            reducer.instanceId,
            deps.abilities[reducer.abilityId]?.cost,
            [id, ...picks, ...held],
            false,
            reducedVariants,
          ),
        ),
      eachPlayerDiscardTrials(state, deps, playerId, id, cost, picks, false, reducedVariants),
    );
    const reduced = firstLegalTrial(
      joint,
      (held) =>
        judgePlay(held, {
          state,
          deps,
          playerId,
          id,
          cost,
          ability,
          action,
          variants: reducedVariants,
          variantsOver: reducedOver,
          ranged,
          picks,
        }),
      0,
      (illegal, keep) => unverifiedVerdict(illegal, reducedVariants, keep),
    );
    if (!("legal" in reduced)) continue;
    if (!reduced.legal.costUnverified) return reduced;
    unsure ??= reduced;
  }
  if (unsure) return unsure;
  // Some sets of reductions went unjudged (`search.cutShort`) and none judged paid, so "not offered" is not known: the
  // play is offered unverified (`LegalAction.costUnverified`, as `firstLegalTrial` offers a cut-short discard search)
  // with the variants its own verdict left open, those refused only for a reason a reduction or another trial could
  // change (a short wallet, or a hand discard without its cards). The player names the reductions as they pay, and the
  // engine judges the command when it is sent.
  if (search.cutShort && "illegal" in played) {
    const open = openIn(played);
    const verdict = unverifiedVerdict(played.illegal, variants, (variant) => open(variantKey(variant)));
    if ("legal" in verdict) return verdict;
  }
  return played;
}

/**
 * How many sets of play cost reductions `reducerSubsetSearch` hands out to be judged for one play. Only judged sets
 * count (a set `keep` turns down costs nothing to skip); each is judged over up to `EACH_PLAYER_DISCARD_JUDGE_CAP`
 * trials and `legalActions` is hot, so a board with more candidate sets than this (none in the card pool comes near)
 * has the rest left unjudged, and a play none of the judged sets pays is offered unverified (`costUnverified`); the
 * command still accepts any set the player names.
 */
export const REDUCER_SUBSET_CAP = 64;

/**
 * How many sets `reducerSubsetSearch` looks at in all, the ones `keep` turns down included: a bound on the work of
 * listing them (every non-empty set of twelve reductions), past which the search is cut short too.
 */
const REDUCER_SUBSET_LOOK_CAP = 4095;

/** `reducerSubsetSearch`'s answer: the sets to judge, and whether a cap stopped it with sets left over. */
export interface ReducerSubsetSearch<T> {
  readonly sets: Iterable<readonly T[]>;
  /**
   * Read after `sets` has been iterated as far as the caller went: true when a cap stopped the listing with a set
   * still to judge (or unlisted), so a "not offered" verdict was not checked against every set: the play is then offered
   * unverified (`LegalAction.costUnverified`).
   */
  readonly cutShort: boolean;
}

/**
 * The non-empty subsets of `reducers` that `keep` accepts, smallest first; within a size, the largest total reduction
 * (`amountOf`) first, so the sets likeliest to reach the cost are judged first, ties in lexicographic order of their
 * positions in `reducers` (each subset keeps that order, as the command names them). At most `REDUCER_SUBSET_CAP` sets
 * are handed out, and at most `REDUCER_SUBSET_LOOK_CAP` looked at; `cutShort` says whether either stopped it early.
 */
export function reducerSubsetSearch<T>(
  reducers: readonly T[],
  amountOf: (reducer: T) => number,
  keep: (set: readonly T[]) => boolean,
): ReducerSubsetSearch<T> {
  const search = { cutShort: false };
  function* sets(): Generator<readonly T[], void, undefined> {
    let looked = 0;
    let judged = 0;
    for (let size = 1; size <= reducers.length; size++) {
      const kept: { readonly set: readonly T[]; readonly total: number }[] = [];
      for (const set of combinationsOf(reducers, size)) {
        if (looked++ >= REDUCER_SUBSET_LOOK_CAP) {
          search.cutShort = true;
          break;
        }
        if (keep(set)) kept.push({ set, total: set.reduce((sum, reducer) => sum + amountOf(reducer), 0) });
      }
      // `Array.prototype.sort` is stable: ties keep the lexicographic order they were listed in.
      kept.sort((a, b) => b.total - a.total);
      for (const { set } of kept) {
        if (judged++ >= REDUCER_SUBSET_CAP) {
          search.cutShort = true;
          return;
        }
        yield set;
      }
      if (search.cutShort) return;
    }
  }
  return {
    sets: sets(),
    get cutShort() {
      return search.cutShort;
    },
  };
}

/** The `size`-element subsets of `items`, in lexicographic order of position, each in `items`' order. */
function* combinationsOf<T>(items: readonly T[], size: number): Generator<readonly T[], void, undefined> {
  const at = Array.from({ length: size }, (_, i) => i);
  for (;;) {
    yield at.map((i) => items[i] as T);
    let i = size - 1;
    while (i >= 0 && at[i] === items.length - size + i) i--;
    if (i < 0) return;
    at[i] = (at[i] as number) + 1;
    for (let j = i + 1; j < size; j++) at[j] = (at[j - 1] as number) + 1;
  }
}

/**
 * A test for `reducerSubsetSearch`: true when a set of play cost reductions cannot pay for the card however the player pays,
 * because their amounts and the most the player's whole wallet is worth fall short of the least the card can cost (its
 * play requirement over every host, X at 0, the largest scenario-area reduction taken). Both bounds lean toward
 * keeping a set: the wallet is every payment source at its largest amount, and a wallet that cannot be priced whole or
 * holds a "When you spend this card" use (worth more than its printed resources) prunes nothing.
 */
function reachFilter(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  id: InstanceId,
  picks: readonly InstanceId[],
  hosts: readonly (InstanceId | null)[],
): (set: readonly { readonly abilityId: AbilityId }[]) => boolean {
  const ctx = createCtx(state, deps);
  const listed = paymentsFromOptionIds(paymentOptions(ctx, playerId, null, id).map((o) => o.optionId));
  const spend = spendOrder(state, deps, playerId, new Set([id, ...picks]), id);
  const pool = listed.some(isWhenSpentUse)
    ? null
    : priceOrNull(ctx, playerId, withLargestAmounts(spend, listed), null, id);
  if (!pool) return () => false;
  const wallet = poolTotal(pool);
  const area = Math.max(
    0,
    ...playDestinationsOf(state, deps, id).map((into) => areaCostReductionFor(state, deps, playerId, id, into)),
  );
  const least = Math.min(
    ...hosts.map((host) =>
      requirementTotal(playRequirement(state, playerId, id, combineRequirements(0, 0), deps, host, 0, area)),
    ),
  );
  return (set) =>
    set.reduce((sum, { abilityId }) => sum + (deps.abilities[abilityId]?.playCostReduction?.amount ?? 0), 0) + wallet <
    least;
}

/** `evaluatePlayOf`'s verdict with `held` (one each-player discard trial's picks) kept out of the payment. */
function judgePlay(
  held: readonly InstanceId[],
  play: {
    readonly state: GameState;
    readonly deps: EngineDeps;
    readonly playerId: PlayerId;
    readonly id: InstanceId;
    readonly cost: AbilityCost | undefined;
    readonly ability: AbilityDefinition | undefined;
    readonly action: ActionRef;
    readonly variants: readonly Variant[];
    readonly variantsOver: (over: readonly (InstanceId | null)[]) => Variant[];
    readonly ranged: (evaluated: Evaluated) => Evaluated;
    /** The cost's own hand discard picks (`discardPicks`), never a payment either. */
    readonly picks: readonly InstanceId[];
  },
): Evaluated {
  const { state, deps, playerId, id, cost, ability, action, variants, variantsOver, ranged, picks } = play;
  const reserved = new Set([id, ...picks, ...held]);
  const tryWallets = walletsByTaken(state, deps, playerId, id, cost, (taken) => {
    const spend = spendOrder(state, deps, playerId, reserved, id, undefined, taken);
    const usual = walletsWithWhenSpent(state, deps, playerId, reserved, id, spend, taken);
    return withThwartCostWallets(state, deps, ability, leavingCardsToDiscard(state, deps, playerId, id, usual, cost));
  });
  const own = evaluate(state, deps, action, variants, tryWallets);
  if ("legal" in own) return withDestinations(state, deps, id, ranged(own));
  // How each variant fared into every area judged so far, for the each-player discard search (`refusalsOf`): a variant
  // refused in its own area for a reason no trial changes may be refused in another only for one a trial can change.
  const refusals: VariantFailure[] = [...(own.failures ?? [])];
  // Not playable to the player's own area. A reduction that reads the destination may still pay for it there
  // (docs/phase7-wave8.md §3.35): the same variants, each naming the area. An upgrade with "attach to" text has other
  // hosts there (`hostsInArea`), so it may be playable into the area with no legal host anywhere else.
  for (const area of playDestinationsOf(state, deps, id)) {
    const hostsThere = hostsInArea(state, deps, id, playerId, area, { ignoreAttachLimits: true });
    if (hostsThere === null && areaCostReductionFor(state, deps, playerId, id, area) <= 0) continue;
    if (hostsThere?.length === 0) continue;
    const there = (hostsThere === null ? variants : variantsOver(hostsThere)).map((variant) => ({
      ...variant,
      build: (payment: readonly Payment[]): Command => {
        const command = variant.build(payment);
        return command.type === "playCard" ? { ...command, into: { scenarioPlayArea: area } } : command;
      },
    }));
    const evaluated = withDestinations(state, deps, id, ranged(evaluate(state, deps, action, there, tryWallets)));
    if ("legal" in evaluated) {
      const earlier = refusals.map((f) => ({
        variant: f.variant,
        wallet: null,
        failure: null,
        searchReason: f.reason,
      }));
      return {
        ...evaluated,
        legal: { ...evaluated.legal, destinationOnly: true },
        ...(evaluated.tried ? { tried: [...evaluated.tried, ...earlier] } : {}),
      };
    }
    refusals.push(...(evaluated.failures ?? []));
  }
  return own.failures ? { ...own, failures: refusals } : own;
}

/**
 * The cards in an in-play scenario area that an upgrade with "attach to" text may take as its host when it is played
 * into that area (`playCard.into`), read as the play command reads them: its own text, reaching into the area. Null
 * for any other card, which is played into an area with no host.
 */
function hostsInArea(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  playerId: PlayerId,
  area: string,
  opts: { readonly ignoreAttachLimits?: true } = {},
): readonly InstanceId[] | null {
  const card = cardOf(state, id);
  if (card?.type !== "upgrade" || !card.attachesTo) return null;
  return attachToHostCandidates(state, deps, id, playerId, { ...opts, into: area });
}

/**
 * Adds `destinations` to a legal play that may also go to an in-play scenario area (`RuleSpec playDestination`,
 * docs/phase7-wave8.md §3.34): each area the same command is accepted for with `into` naming it. An upgrade with
 * "attach to" text is attached to a card in the area it is played into, so for it the command also names one of the
 * hosts there, listed in `destinationHosts`.
 */
function withDestinations(state: GameState, deps: EngineDeps, id: InstanceId, evaluated: Evaluated): Evaluated {
  if (!("legal" in evaluated) || evaluated.legal.example.type !== "playCard") return evaluated;
  const example = evaluated.legal.example;
  // The example pays for the play it names. Another area may price the card lower, never higher, and overpaying is
  // legal (RRG 1.8 "Cost", p. 13), so the same payment is accepted wherever the play itself is.
  const destinations: string[] = [];
  const destinationHosts: Record<string, readonly InstanceId[]> = {};
  for (const area of playDestinationsOf(state, deps, id)) {
    const into = { scenarioPlayArea: area };
    const hostsThere = hostsInArea(state, deps, id, example.playerId, area);
    if (hostsThere === null) {
      if (probe(state, deps, { ...example, into }).ok) destinations.push(area);
      continue;
    }
    const legal = hostsThere.filter((host) => probe(state, deps, { ...example, attachToInstanceId: host, into }).ok);
    if (legal.length === 0) continue;
    destinations.push(area);
    destinationHosts[area] = legal;
  }
  if (destinations.length === 0) return evaluated;
  const hosted = Object.keys(destinationHosts).length > 0 ? { destinationHosts } : {};
  return { ...evaluated, legal: { ...evaluated.legal, destinations, ...hosted } };
}

/** Adds `costCounters` to a legal action whose cost removes "up to N" counters (docs/phase7-wave3.md §3.32). */
const withCounterRange = (
  evaluated: Evaluated,
  range: { readonly min: number; readonly max: number } | undefined,
): Evaluated =>
  "legal" in evaluated && range ? { ...evaluated, legal: { ...evaluated.legal, costCounters: range } } : evaluated;

/**
 * Adds `costX` to a legal action whose cost has the player choose X (`AbilityCost.chooseX`; #1172), and, for an
 * either/or cost with a `chooseX` in it (its own or a branch's), `costXByBranch`: the X values each payable branch can
 * pay (review of PR #1204). Each is judged with `example`'s picks as that branch takes them (`onBranch`), less the pick
 * the X counts (`withoutCountedPick`): the example's is a default (`defaultCountedPick`, made for the least X), not the
 * player's, so each X is judged with trial picks of its own size (`payableCostX`). Kept, it fixed the pick for every X
 * it matched in size: "choose X, then choose an ally; remove X charge counters from it" listed only the X its first
 * ally could pay.
 */
function withChosenX(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  cost: AbilityCost | undefined,
  evaluated: Evaluated,
): Evaluated {
  if (!("legal" in evaluated) || !cost) return evaluated;
  const legal = evaluated.legal;
  const example = legal.example;
  const named = "costSelection" in example ? example.costSelection : undefined;
  const given = ("costChoices" in example ? example.costChoices : undefined) ?? {};
  const choices = withoutCountedPick(state, deps, instanceId, playerId, cost, named?.branch, given);
  const paidBy = named?.paidBy;
  const helped: CostSelection = paidBy ? { paidBy } : {};
  // `costX` as before: the cost's own X, judged on the branch a command naming none would take.
  const own = cost.chooseX ? { costX: payableCostX(state, deps, instanceId, playerId, cost, choices, helped) } : {};
  const either = cost.either;
  if (!either || !(cost.chooseX || either.some((branch) => branch.chooseX))) {
    return cost.chooseX
      ? withVariantX(state, deps, playerId, instanceId, cost, evaluated, { ...legal, ...own })
      : evaluated;
  }
  const payable = new Set(legal.costBranches ?? []);
  const costXByBranch = either.map((branch, index) => {
    if (!payable.has(index) || !(cost.chooseX || branch.chooseX)) return undefined;
    const onIt = withoutCountedPick(
      state,
      deps,
      instanceId,
      playerId,
      cost,
      index,
      onBranch(state, deps, instanceId, playerId, cost, choices, index) ?? {},
    );
    return payableCostX(state, deps, instanceId, playerId, cost, onIt, { ...helped, branch: index });
  });
  return withVariantX(state, deps, playerId, instanceId, cost, evaluated, { ...legal, ...own, costXByBranch });
}

/**
 * `legal` (`withChosenX`'s, its X lists judged on `example`'s choices) with X judged for each variant that pays, when
 * more than one does (#1242): each with its own target, branch and payers (its command's `costChoices` and
 * `costSelection`, less the pick X counts, as `withChosenX` judges the example's). An X another variant pays is added to
 * the lists (`costX`, or that branch's `costXByBranch`), and the variants' choices with their X become `combos` when
 * the lists alone would pair an X with choices that do not pay it. With one paying variant, `legal` as it is.
 *
 * Known engine limit: X is judged without an each-player discard trial's held cards (`payableCostX` judges the
 * non-resource parts with no payment), as the example's X always was.
 */
function withVariantX(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  cost: AbilityCost,
  evaluated: Extract<Evaluated, { legal: LegalAction }>,
  legal: LegalAction,
): Evaluated {
  const working = evaluated.tried?.filter((t) => t.wallet !== null) ?? [];
  if (working.length < 2) return { ...evaluated, legal };
  const either = cost.either;
  const combos = unitedCombos(
    working.map(({ variant }) => {
      const command = variant.build([]);
      const given = ("costChoices" in command ? command.costChoices : undefined) ?? {};
      const selection = ("costSelection" in command ? command.costSelection : undefined) ?? {};
      const branch = variant.branch;
      const xed = branch === undefined ? cost.chooseX : cost.chooseX || either?.[branch]?.chooseX;
      if (!xed) return comboOf(variant);
      const choices = withoutCountedPick(state, deps, instanceId, playerId, cost, branch, given);
      const { x: _x, ...named } = selection;
      return comboOf(variant, payableCostX(state, deps, instanceId, playerId, cost, choices, named));
    }),
  );
  const union = (branch: number | undefined): readonly number[] =>
    [...new Set(combos.flatMap((c) => (c.branch === branch && c.x ? c.x : [])))].sort((a, b) => a - b);
  const widened: LegalAction = legal.costXByBranch
    ? { ...legal, costXByBranch: legal.costXByBranch.map((xs, branch) => (xs ? union(branch) : xs)) }
    : legal.costX
      ? { ...legal, costX: union(undefined) }
      : legal;
  const { combos: _own, ...flat } = widened;
  const kept = combosIfOverOffered(combos, flat);
  return { ...evaluated, legal: kept ? { ...flat, combos: kept } : flat };
}

/**
 * `choices` less the picks of the pick its cost's X counts (`InPlayCostPick.count`), on the cost as the board determines
 * it (a `conditional` component's branch, `costAsDetermined`) and paid on either/or branch `branch`: the slot is the
 * counted pick's only there, so a pick of the same slot on another branch, or on a cost read with no branch, is kept.
 */
function withoutCountedPick(
  state: GameState,
  deps: EngineDeps,
  instanceId: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost,
  branch: number | undefined,
  choices: CostChoices,
): CostChoices {
  const determined = costAsDetermined(state, deps, instanceId, playerId, cost);
  if (!determined) return choices;
  const { either, ...common } = determined;
  const paid = either && branch !== undefined ? { ...common, ...either[branch] } : common;
  const pick = paid.chooseTargets;
  if (pick?.count === undefined || !(pick.slot in choices)) return choices;
  return Object.fromEntries(Object.entries(choices).filter(([slot]) => slot !== pick.slot));
}

/** Adds `encounterDeckDiscard` to a legal action whose cost discards from the encounter deck (wave 9 §3.43 (a)). */
const withEncounterDiscard = (evaluated: Evaluated, range: LegalAction["encounterDeckDiscard"]): Evaluated =>
  "legal" in evaluated && range
    ? { ...evaluated, legal: { ...evaluated.legal, encounterDeckDiscard: range } }
    : evaluated;

/** The `playCostReduction` abilities `playerId` could use on playing this card right now (docs/phase7-wave3.md §3.20). */
function playCostReducers(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  cardInstanceId: InstanceId,
): readonly { readonly instanceId: InstanceId; readonly abilityId: AbilityId }[] {
  const found: { instanceId: InstanceId; abilityId: AbilityId }[] = [];
  for (const instanceId of cardsInPlay(state)) {
    if (controllerOf(state, instanceId) !== playerId) continue;
    for (const ref of activeAbilityRefs(state, instanceId, deps)) {
      if (!deps.abilities[ref.id]?.playCostReduction) continue;
      if (playCostReductionFault(state, deps, instanceId, ref.id, playerId, cardInstanceId)) continue;
      found.push({ instanceId, abilityId: ref.id });
    }
  }
  return found;
}

function evaluateAbility(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  abilityId: AbilityId,
): Evaluated {
  const cost = costAsDetermined(state, deps, instanceId, playerId, deps.abilities[abilityId]?.cost);
  const picks = discardPicks(state, deps, playerId, instanceId, cost);
  // The ability's own card never pays its cost: Slingshot (50013) spent from the hand is no longer there to put into
  // play (issue #634). Only a card in a hand is ever a hand payment, so this reserves nothing for a card in play.
  // Nor do the cards an each-player hand discard holds back (`eachPlayer.discardFromHand`, #1218): each trial of them
  // in turn (`eachPlayerDiscardTrials`), until one leaves a wallet that pays (#1218 review).
  const variants = abilityVariants(state, deps, playerId, instanceId, abilityId, cost, picks);
  return firstLegalTrial(
    eachPlayerDiscardTrials(state, deps, playerId, instanceId, cost, picks, true, variants),
    (held) => judgeAbility(state, deps, playerId, instanceId, abilityId, cost, picks, held, variants),
    cost?.either?.length ?? 0,
    (illegal, keep) => unverifiedVerdict(illegal, variants, keep),
  );
}

/** The `useAbility` commands `evaluateAbility` judges: one per cost pick set, either/or branch and part payers. */
function abilityVariants(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  abilityId: AbilityId,
  cost: AbilityCost | undefined,
  picks: readonly InstanceId[],
): Variant[] {
  return costChoiceSets(state, deps, playerId, instanceId, cost, picks).flatMap(({ costChoices, target }) =>
    branchSelections(cost).flatMap((branch) =>
      partPayerSets(state, deps, playerId, instanceId, delegableParts(cost, branch)).map((partPayers) => ({
        target,
        ...(branch === undefined ? {} : { branch }),
        ...(partPayers ? { partPayers } : {}),
        ...(costChoices ? { costChoices } : {}),
        build: (payment: readonly Payment[]): Command => ({
          type: "useAbility",
          playerId,
          cardInstanceId: instanceId,
          abilityId,
          // A hand card a `chooseCard` cost picks, or a branch's hand discard picks, cannot also pay (RRG 1.8 "Cost",
          // p. 13: one card, one cost).
          payment: payment.filter(
            (p) =>
              !("fromHand" in p) ||
              ((!cost?.chooseCard || p.fromHand !== target) &&
                !(
                  branch !== undefined &&
                  onBranch(state, deps, instanceId, playerId, cost, costChoices, branch)?.discard?.includes(p.fromHand)
                )),
          ),
          ...withChoices(onBranch(state, deps, instanceId, playerId, cost, costChoices, branch)),
          ...withBranch(branch, paidByOf(playerId, partPayers)),
        }),
      })),
    ),
  );
}

/**
 * `evaluateAbility`'s verdict with its own card, the cost's hand discard picks (`picks`) and one each-player discard
 * trial's picks (`held`) kept out of the payment, judged over `variants` (`abilityVariants`).
 */
function judgeAbility(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  abilityId: AbilityId,
  cost: AbilityCost | undefined,
  picks: readonly InstanceId[],
  held: readonly InstanceId[],
  variants: readonly Variant[],
): Evaluated {
  const reserved = new Set([instanceId, ...picks, ...held]);
  // `useAbility` pays for the ability's own card, so the wallets are priced for it too: a resource ability that only
  // generates for that card (Ruby Quartz Visor 33003, "for your 'Optic Blast' ability") is a source, and a cost any
  // player may help pay (`RuleSpec costsPayableByAnyPlayer`, hero-packs H3.19) has the other players' hand cards and
  // resource abilities as sources (`paymentOptions`). Priced for no card, the Visor was left out, so Optic Blast with an
  // empty hand read as unaffordable ("need 1, paid 0", #349).
  const payingFor = instanceId;
  const chosenSize = resourcesChoiceOf(cost);
  const evaluated = evaluate(
    state,
    deps,
    { kind: "useAbility", instanceId, abilityId },
    variants,
    walletsByTaken(state, deps, playerId, payingFor, cost, (taken) => {
      // "Spend 3 Focus resources →" (`AbilityCost.resourcesWithKeyword`, #1169): only cards with the keyword are spent.
      const order = spendOrder(state, deps, playerId, reserved, payingFor, undefined, taken);
      const spend = keywordCostSources(state, deps, order, cost);
      const usual = [
        ...chosenSizeWallets(state, deps, playerId, spend, chosenSize, instanceId),
        ...walletsWithWhenSpent(state, deps, playerId, reserved, payingFor, spend, taken),
      ];
      return withThwartCostWallets(
        state,
        deps,
        deps.abilities[abilityId],
        leavingCardsToDiscard(state, deps, playerId, instanceId, usual, cost),
      );
    }),
  );
  const ranged = withChosenX(
    state,
    deps,
    playerId,
    instanceId,
    cost,
    withEncounterDiscard(
      withCounterRange(evaluated, counterRange(state, deps, playerId, instanceId, cost, evaluated)),
      encounterDiscardRange(state, cost),
    ),
  );
  return "legal" in ranged && chosenSize
    ? { ...ranged, legal: { ...ranged.legal, chosenResources: chosenSize } }
    : ranged;
}

/**
 * Action abilities the player could trigger, as candidates for `evaluateAbility` to probe through the `useAbility`
 * command: on cards they control, on cards nobody controls (encounter cards), and on any card in play, another
 * player's included, whose ability names them (`triggerableBy`: "Any player may trigger this ability"). Who is named
 * comes from `triggeringPlayers`, which the command reads too. The command stays the judge of the rest (an attachment
 * on another player's card, an obligation, a "cannot", the form, the limit, the cost), so a candidate it refuses is
 * listed as illegal with its reason, never as legal.
 */
function actionAbilities(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
): readonly { readonly instanceId: InstanceId; readonly abilityId: AbilityId }[] {
  const found: { instanceId: InstanceId; abilityId: AbilityId }[] = [];
  // The cards in play, then the player's own hand for abilities that work in hand (docs/phase7-wave4.md §3.13).
  const hand = getPlayer(state, playerId)?.hand ?? [];
  for (const id of [...cardsInPlay(state), ...hand]) {
    const inHand = hand.includes(id);
    const controller = inHand ? playerId : controllerOf(state, id);
    for (const ref of activeAbilityRefs(state, id, deps)) {
      const definition = deps.abilities[ref.id];
      const trigger = definition?.trigger;
      if (trigger?.kind !== "action") continue;
      if ((definition?.activeIn === "hand") !== inHand) continue;
      // "Any player whose alter-ego has the [MUTANT] trait may trigger this ability" names who may (§3.11 of wave 6);
      // otherwise the card's controller, or any player on a card nobody controls (an encounter card).
      const named = inHand ? null : triggeringPlayers(state, deps, id, trigger, null);
      if (named ? !named.includes(playerId) : controller !== null && controller !== playerId) continue;
      // An ally under no player's control is used by nobody (docs/phase7-wave9.md §3.19; `isCaptiveAlly`).
      if (!named && isCaptiveAlly(state, id)) continue;
      // "First Player Action" (docs/phase7-wave3.md §3.13).
      if (trigger.firstPlayerOnly === true && playerId !== state.firstPlayerId) continue;
      // RRG 1.8 "Peril" (p. 32): nobody but the player whose play area holds a peril card triggers its abilities.
      if (perilBarsTrigger(state, deps, playerId, id)) continue;
      found.push({ instanceId: id, abilityId: ref.id });
    }
  }
  return found;
}

/** A "Forced Action" its player could trigger right now, with a command that does (`outstandingForcedActions`). */
export interface OutstandingForcedAction {
  readonly playerId: PlayerId;
  readonly instanceId: InstanceId;
  readonly abilityId: AbilityId;
  /** A complete `useAbility` command the engine accepts for it on that player's turn: the smallest payment found. */
  readonly example: Command & { readonly type: "useAbility" };
}

/** The option id of one forced action in a `chooseOption { forcedAction }` prompt. */
export const forcedActionOptionId = (instanceId: InstanceId, abilityId: AbilityId): string =>
  `forcedAction:${instanceId}:${abilityId}`;

/**
 * The player a card's "Forced Action" is put to (docs/phase7-wave9.md §3.53): its controller, else the "you" of a
 * card nobody controls (the player whose card an encounter attachment is on, RRG 1.8 "Attachment", p. 8; the holder of
 * an obligation, p. 30). A card that is nobody's in that sense (an encounter card in the villain's play area) may be
 * triggered by any player and is put to the first player.
 */
const forcedActionPlayer = (state: GameState, id: InstanceId): PlayerId =>
  controllerOf(state, id) ?? uncontrolledYouOf(state, id) ?? firstPlayerOfCard(state, id);

/**
 * The "Forced Action" abilities `playerId` must still resolve before the player phase can end (RRG 1.8 "Action", p. 6;
 * "Forced Action", p. 20; docs/phase7-wave9.md §3.53): those on cards in play that are theirs to trigger and that the
 * `useAbility` command would accept from them on their turn, so the card is in play and its text box is not blank,
 * the cost can be paid now and each target the ability requires exists (the two outs the RRG gives). An ability whose
 * effect would change nothing is still outstanding (MC55 p. 22).
 *
 * A pure query over a state at any moment: it asks about the cards as they stand, as if it were that player's moment
 * to act, so what is on the stack or which step the game is in does not matter. An eliminated player has none.
 */
export function outstandingForcedActions(
  state: GameState,
  playerId: PlayerId,
  deps: EngineDeps = DEFAULT_DEPS,
): readonly OutstandingForcedAction[] {
  const player = getPlayer(state, playerId);
  if (!player || player.eliminated || state.outcome) return [];
  const candidates: { instanceId: InstanceId; abilityId: AbilityId }[] = [];
  for (const id of cardsInPlay(state)) {
    for (const ref of activeAbilityRefs(state, id, deps)) {
      const trigger = deps.abilities[ref.id]?.trigger;
      if (trigger?.kind !== "action" || trigger.forced !== true) continue;
      if (forcedActionPlayer(state, id) !== playerId) continue;
      candidates.push({ instanceId: id, abilityId: ref.id });
    }
  }
  if (candidates.length === 0) return [];
  // That player's moment to act: their turn, with nothing resolving and nothing asked.
  const asTheirTurn: GameState = {
    ...state,
    stack: [],
    pendingChoice: null,
    step: { phase: "player", kind: "turn", activePlayerId: playerId, remainingPlayerIds: [] },
  };
  return candidates.flatMap(({ instanceId, abilityId }) => {
    const evaluated = evaluateAbility(asTheirTurn, deps, playerId, instanceId, abilityId);
    if (!("legal" in evaluated) || evaluated.legal.example.type !== "useAbility") return [];
    return [{ playerId, instanceId, abilityId, example: evaluated.legal.example }];
  });
}

/**
 * Whether `playerId` could use the Action `abilityId` of `instanceId` were it their moment to act, as
 * `outstandingForcedActions` asks it: `evaluateAbility` on the state as their turn, with nothing resolving and nothing
 * asked, so the cost, its choices, its branches and the payment are judged exactly as for a regular use (the same
 * wallets, the same "when spent" and chosen-amount handling). For an effect that initiates an Action itself out of turn
 * (`EffectSpec useActionAbility`, #890 item 6; PR #903 reviews). The `LegalAction` (its `costBranches`, `costCounters`
 * and `example`) or null.
 */
export function abilityUsableAsTheirMoment(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  abilityId: AbilityId,
): LegalAction | null {
  const asTheirTurn: GameState = {
    ...state,
    stack: [],
    pendingChoice: null,
    step: { phase: "player", kind: "turn", activePlayerId: playerId, remainingPlayerIds: [] },
  };
  const evaluated = evaluateAbility(asTheirTurn, deps, playerId, instanceId, abilityId);
  return "legal" in evaluated && evaluated.legal.example.type === "useAbility" ? evaluated.legal : null;
}

const NO_PAYMENT: readonly (readonly Payment[])[] = [[]];

/**
 * The command for an action that costs no resources. `target` is the attack's
 * or thwart's target; the rest take none. Returns null for `playCard` and
 * `useAbility`, which are built by `payableFor` because they carry a payment.
 */
function basicCommand(playerId: PlayerId, action: ActionRef, target: InstanceId | null): Command | null {
  switch (action.kind) {
    case "basicAttack":
      return target === null
        ? null
        : { type: "basicAttack", playerId, attackerInstanceId: action.instanceId, targetInstanceId: target };
    case "basicThwart":
      return target === null
        ? null
        : { type: "basicThwart", playerId, thwarterInstanceId: action.instanceId, schemeInstanceId: target };
    case "basicRecover":
      return { type: "basicRecover", playerId };
    case "changeForm":
      return action.to === undefined
        ? { type: "changeForm", playerId }
        : { type: "changeForm", playerId, to: action.to };
    case "endTurn":
      return { type: "endTurn", playerId };
    default:
      return null;
  }
}

/** `basicCommand` where a command is certain: an untargeted action, or a target that was just enumerated. */
function mustBasicCommand(playerId: PlayerId, action: ActionRef, target: InstanceId | null): Command {
  const command = basicCommand(playerId, action, target);
  if (!command) throw new EngineInvariantError(`${action.kind} has no command for target ${target}`);
  return command;
}

const simple = (state: GameState, deps: EngineDeps, playerId: PlayerId, action: ActionRef): Evaluated =>
  evaluate(state, deps, action, [{ target: null, build: () => mustBasicCommand(playerId, action, null) }], NO_PAYMENT);

/** The characters that may use a basic power on their controller's turn: the hero (or alter-ego) and their allies. */
const basicPowerCharacters = (state: GameState, player: PlayerState): readonly InstanceId[] => [
  player.identity.instanceId,
  ...player.playArea.filter((id) => isAlly(state, id)),
];

/** What a basic attack may be aimed at, before any rule narrows it (`legalActions` probes each). */
function basicAttackTargets(state: GameState, deps: EngineDeps): readonly InstanceId[] {
  return [
    // Any undefeated villain, not only the active one (The Wrecking Crew insert: "Players may attack any villain").
    ...undefeatedVillains(state).map((villain) => villain.instanceId),
    // Not a minion in a closed in-play scenario area (the mission area): `inClosedScenarioPlayArea`.
    ...cardsInPlay(state).filter((id) => isMinion(state, id) && !inClosedScenarioPlayArea(state, id)),
    // A card any player can attack "as if it were a minion" (`RuleSpec attackableAsMinion`, wave 9 §3.50).
    ...cardsInPlay(state).filter((id) => !isMinion(state, id) && attackableAsMinion(state, id, deps)),
  ];
}

/** What a basic thwart may be aimed at, before any rule narrows it: every main scheme and side scheme. */
function basicThwartTargets(state: GameState): readonly InstanceId[] {
  return [
    ...mainSchemeStates(state).map((scheme) => scheme.instanceId),
    ...state.villainArea.filter((id) => {
      const type = cardOf(state, id)?.type;
      return type === "side_scheme" || type === "player_side_scheme";
    }),
  ];
}

/**
 * One basic attack or thwart, probed against each target in turn (or up to the first legal one, `firstOnly`). A basic
 * power with an additional "discard N cards" cost gets the cheapest picks filled in (`basicPowerCosts`); one whose
 * additional costs ask for resources is tried with a payment (`basicPowerWithCost`).
 */
function evaluateBasicPower(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: BasicPowerRef,
  targets: readonly InstanceId[],
  firstOnly: boolean,
): Evaluated {
  const character = action.instanceId;
  const power = action.kind === "basicAttack" ? "attack" : "thwart";
  const costed = basicPowerWithCost(state, deps, playerId, action);
  const picks = discardPicks(state, deps, playerId, character, basicPowerCost(state, deps, character, power));
  const costChoices = costed?.costChoices ?? (picks.length > 0 ? { discard: picks } : undefined);
  const variants: Variant[] = targets.map((target) => ({
    target,
    build: (payment) => basicPowerCommandWith(playerId, action, target, costChoices, costed ? payment : []),
  }));
  return evaluate(state, deps, action, variants, costed?.tryWallets ?? NO_PAYMENT, firstOnly);
}

/**
 * The whole `legalActions` entry for one basic attack or thwart (#1365): what a full list (`basicPowerTargets:
 * "all"`) gives for it, every target checked, so a client that listed the actions with `"first"` can fill in an entry
 * marked `targetsPending`. Null when the action is not one of this player's to list right now: not their turn (or the
 * turn has ended, or a choice is open), or the character is not their hero or one of their allies.
 */
export function legalTargets(
  state: GameState,
  playerId: PlayerId,
  action: BasicPowerRef,
  deps: EngineDeps = DEFAULT_DEPS,
): LegalAction | IllegalAction | null {
  // The checks `legalActions` makes before it lists any basic power.
  const step = state.step;
  if (state.outcome || state.pendingChoice || step.phase !== "player" || step.kind !== "turn" || step.ended)
    return null;
  if (step.activePlayerId !== playerId || onInactiveTeam(state, playerId)) return null;
  const player = getPlayer(state, playerId);
  if (!player || player.eliminated || !basicPowerCharacters(state, player).includes(action.instanceId)) return null;
  const targets = action.kind === "basicAttack" ? basicAttackTargets(state, deps) : basicThwartTargets(state);
  const evaluated = evaluateBasicPower(state, deps, playerId, action, targets, false);
  return "legal" in evaluated ? evaluated.legal : evaluated.illegal;
}

export interface LegalActionsOptions {
  /**
   * `"first"`: a basic attack or thwart is checked only up to its first legal target, and listed with
   * `targetsPending` when more targets were left unchecked (#1365): the probes behind each target are most of the cost
   * of the list on a crowded board. `legalTargets` then gives the whole entry for one action. Everything else, and
   * every action with no legal target, is listed exactly as with `"all"`, the default.
   */
  readonly basicPowerTargets?: "all" | "first";
}

/**
 * Every action `playerId` could take right now, split into legal (with an
 * example command and legal targets) and illegal (with the engine's reason).
 * Outside the player's own turn it says what the game is waiting on instead, with the Action abilities the player
 * may still offer during another player's turn. `options.basicPowerTargets` may leave basic powers' targets pending.
 */
export function legalActions(
  state: GameState,
  playerId: PlayerId,
  deps: EngineDeps = DEFAULT_DEPS,
  options: LegalActionsOptions = {},
): LegalActions {
  if (state.outcome) return { kind: "gameOver" };
  if (state.pendingChoice) return { kind: "choice", choice: state.pendingChoice };
  const step = state.step;
  const waiting = (activePlayerId: PlayerId | null): LegalActions => ({
    kind: "notYourTurn",
    activePlayerId,
    legal: [],
    illegal: [],
  });
  if (step.phase !== "player" || step.kind !== "turn") return waiting(null);
  // The turn has ended and the phase waits on a forced action (`GameStep turn.ended`): nothing is anyone's to take.
  if (step.ended) return waiting(null);
  const player = getPlayer(state, playerId);
  if (!player || player.eliminated) return waiting(step.activePlayerId);
  // The other team's phase: this side of the table is inactive and has nothing to take (MC56 p. 16; Q11 A).
  if (onInactiveTeam(state, playerId)) return waiting(step.activePlayerId);
  const ownTurn = step.activePlayerId === playerId;

  const results: Evaluated[] = [];
  // Hand cards, and discard pile cards whose own permission allows playing them from there (RRG 1.8 "Play Restrictions
  // and Permissions", p. 33).
  // Cards attached to a card that lets its controller play them from there (Hawkeye's Quiver; docs/phase7-wave2.md §3.10).
  const attached = attachmentsPlayableBy(state, deps, playerId);
  const probeCtx = createCtx(state, deps);
  for (const id of [
    ...player.hand,
    ...player.discard.filter((id) => playableFromDiscard(state, deps, playerId, id)),
    ...attached,
    ...asIfInHandToList(state, deps, playerId),
  ]) {
    // During another player's turn only an event whose play is its Action can be played (RRG 1.8 "Action", p. 6).
    const card = cardOf(state, id);
    if (!ownTurn && !(card && isActionEvent(probeCtx, card))) continue;
    const evaluated = evaluatePlay(state, deps, playerId, id);
    if (evaluated) results.push(evaluated);
  }
  for (const { instanceId, abilityId } of actionAbilities(state, deps, playerId)) {
    results.push(evaluateAbility(state, deps, playerId, instanceId, abilityId));
  }
  // That is all another player's turn allows: Action abilities, offered as on the player's own turn.
  if (!ownTurn) {
    return {
      kind: "notYourTurn",
      activePlayerId: step.activePlayerId,
      legal: results.flatMap((r) => ("legal" in r ? [r.legal] : [])),
      illegal: results.flatMap((r) => ("illegal" in r ? [r.illegal] : [])),
    };
  }

  const characters = basicPowerCharacters(state, player);
  const enemies = basicAttackTargets(state, deps);
  const schemes = basicThwartTargets(state);
  const firstOnly = options.basicPowerTargets === "first";
  for (const attacker of characters) {
    const action: BasicPowerRef = { kind: "basicAttack", instanceId: attacker };
    results.push(evaluateBasicPower(state, deps, playerId, action, enemies, firstOnly));
  }
  for (const thwarter of characters) {
    const action: BasicPowerRef = { kind: "basicThwart", instanceId: thwarter };
    results.push(evaluateBasicPower(state, deps, playerId, action, schemes, firstOnly));
  }
  results.push(simple(state, deps, playerId, { kind: "basicRecover" }));
  const identityCard = cardOf(state, player.identity.instanceId);
  const faces = identityCard?.type === "hero_identity" ? heroFacesOf(identityCard).length : 1;
  if (faces > 1) {
    // A three-sided identity: each form it is not in right now is its own action.
    if (player.identity.form === "hero")
      results.push(evaluateChangeForm(state, deps, playerId, { kind: "changeForm", to: "alterEgo" }));
    for (let heroForm = 0; heroForm < faces; heroForm++) {
      if (player.identity.form === "hero" && player.identity.heroFormIndex === heroForm) continue;
      results.push(evaluateChangeForm(state, deps, playerId, { kind: "changeForm", to: { heroForm } }));
    }
  } else {
    results.push(evaluateChangeForm(state, deps, playerId, { kind: "changeForm" }));
  }
  results.push(simple(state, deps, playerId, { kind: "endTurn" }));

  return {
    kind: "turn",
    legal: results.flatMap((r) => ("legal" in r ? [r.legal] : [])),
    illegal: results.flatMap((r) => ("illegal" in r ? [r.illegal] : [])),
  };
}

// ---------------------------------------------------------------------------
// Payment query
// ---------------------------------------------------------------------------
//
// `legalActions` only answers "can this be afforded at all?", and its `example`
// carries the smallest working payment. The Payment overlay (PLAN.md Phase 4)
// lets the player pick instead, so it needs the cost, what may be spent, and a
// way to ask the engine whether a selection works. The engine stays the judge:
// `tryPayment` builds the same command `legalActions` would and runs it through
// `applyCommand`, so `ok: true` means "this exact command is accepted right now".

/** One thing the player can spend toward a cost. */
export interface PaymentSource {
  /**
   * The option-id shape `paymentOptions` produces: "hand:<id>" | "hand:<id>:<abilityId>" (`spendsHandCard`) |
   * "ability:<id>:<abilityId>", with ":<n>" for a
   * repeated use and "@<slot>=<id>,…" for the cards a resource ability's own cost picks (`resourceAbilityOptionId`).
   */
  readonly optionId: string;
  readonly kind: "handCard" | "resourceAbility";
  readonly instanceId: InstanceId;
  /** Card name, as `paymentOptions` labels it. */
  readonly label: string;
  /**
   * What spending this source contributes, by icon type, so the overlay can
   * draw pips. A hand card's pool already accounts for "double the resources
   * on this card while paying for an [aspect] card". A resource ability's pool
   * is what its `generates` says; for "equal to the top card of your discard
   * pile" (Pepper Potts) that top card can change during a payment, so this is
   * the pool as of the current discard pile, not a promise. A resource ability whose cost picks a card is one source
   * per legal pick, each with what that pick generates ("generate that upgrade's resources", Sync Ratio).
   */
  readonly pool: Readonly<Record<ResourceIconType, number>>;
  /**
   * What this hand-card source contributes when it is the card a waiting "treat the next card you spend as if it has
   * double the resources" doubles (`RuleSpec doubleNextCardSpent`): `pool` with the card's own resources multiplied
   * (2 per grant). Absent when no grant waits for the card's spender. Only one card of a payment is doubled, the first
   * spent: `doubledPaymentSource` names it for a selection, and every other picked source counts its `pool`.
   */
  readonly doubledPool?: Readonly<Record<ResourceIconType, number>>;
  /** The cards this source's own cost picks, by slot (a resource ability's `ResourceAbilityUse.costChoices`). */
  readonly costChoices?: CostChoices;
  /**
   * The cards in play this source's own cost takes: its card when that exhausts itself, and the cards its cost picks,
   * less a character it only damages. A payment may hold one source per card taken (RRG 1.8 "Cost", p. 13). Absent:
   * none.
   */
  readonly takes?: readonly InstanceId[];
  /**
   * The amount this source's own cost removes when the source is one amount of several ("remove up to 2 threat from …
   * → generate a resource for each": a resource ability's `ResourceAbilityUse.costSelection`; docs/phase7-wave9.md
   * §3.7 (b)). The source for the most it can remove has none. A payment may hold one source of the same ability.
   *
   * Also the damage this source's own cost takes ("take up to 3 damage → … for each damage taken this way":
   * `CostSelection.damageSelf`; docs/phase7-wave10-hero-packs.md H3.14): one source per amount, each with what that
   * amount generates in `pool`. A `spendsHandCard` source carries it for the card's own ability
   * (`SpentCardAbilityUse.costSelection`); the option id holds it too ("#damageSelf=<n>").
   */
  readonly costSelection?: CostSelection;
  /**
   * Its ability's cost picks a set of cards to exhaust, one source per set (issues #326, #966): the cards it may pick
   * and how many. With many cards ready only some sets are listed; `paymentSourceWith` gives the source of any other.
   */
  readonly pick?: CardSetPick;
  /**
   * This `resourceAbility` source is a card in hand spent with its own "Interrupt: When you spend this card, [cost] →
   * generate …" (`Payment.whenSpent`; option id "hand:<id>:<abilityId>…"): `instanceId` is the hand card, choosing it
   * discards that card, and `pool` is the card's resources and the ability's together. The card's plain `handCard`
   * source is listed as well, and a payment holds one of the two (one card is spent once).
   */
  readonly spendsHandCard?: true;
  /**
   * This `handCard` source is not in the player's hand: it is tucked under this card, whose rule lets the player
   * spend it "as if it were in their hand" (`RuleSpec spendableFromTucked`, Resource Reserve; docs/phase7-wave9.md
   * §3.46 (c)). Its option id is a hand card's; choosing it discards it from under its host. Absent for a card in hand.
   */
  readonly tuckedUnder?: InstanceId;
  /**
   * This `resourceAbility` source generates "to overpay for a card" (`AbilityDefinition.overpayOnly`, Mr. Hollywood;
   * docs/phase7-wave10-hero-packs.md H3.14): its `pool` never counts toward `requirement`, so the other sources
   * selected must cover the cost by themselves, and everything in `pool` is overpaid. Listed only while a card is
   * being played. `suggested` never holds it (the smallest working payment has no use for it); a selection that needs
   * it to reach the cost is refused by `tryPayment` with `insufficient_resources`.
   */
  readonly overpayOnly?: true;
}

/** One `overpaid.*` value a card can read: `overpaid.total`, or the overpaid resources of one type. */
export type OverpaidKind = "total" | ResourceType;

export interface PaymentQuery {
  /** What the action costs, as the engine computes it (generic plus typed). */
  readonly requirement: ResolvedRequirement;
  readonly sources: readonly PaymentSource[];
  /**
   * The engine's own smallest working payment, as option ids: the overlay's
   * initial selection. Empty when no payment at all works right now (the
   * player cannot afford it) — `tryPayment` then reports the engine's reason.
   */
  readonly suggested: readonly string[];
  /**
   * The cost is a number of resources the player chooses (`LegalAction.chosenResources`): the selection must generate
   * at least `min` resources, and what it generates beyond `max` is overpaid (owner decision, 2026-10-08).
   * `requirement` is then what the rest of the cost asks (0).
   */
  readonly chosenResources?: { readonly min: number; readonly max: number };
  /**
   * Overpaying matters for this play: the card reads an `overpaid.*` value, or a resource that can only be overpaid
   * (`PaymentSource.overpayOnly`) is on offer for it. Set only on a play with nothing to pay, where it is the whole
   * reason the query exists; the cost is 0, so paying nothing is a legal default and anything spent is overpaid.
   */
  readonly overpayMatters?: true;
  /**
   * The `overpaid.*` values the card being paid for reads in its printed abilities (`total`, or a resource type), so
   * the pay step can say from the start what overpaying is for. The card is `overpayCard`: the card played, or the
   * card whose printed cost this action's cost pays and that it puts into play (`payPrintedCostOf.entersPlay`). Set
   * for any such card, costed or free; absent for every other payment. What a selection overpays of each is
   * `overpaidBy`.
   */
  readonly overpayReads?: readonly OverpaidKind[];
  /** The card `overpayReads` is read from; present exactly when that is. */
  readonly overpayCard?: InstanceId;
  /**
   * The player's resource abilities that cannot pay for this card only because they generate for another kind of card
   * (`resourcesNotFor`: Finesse's "for an aspect card" while paying for a hero card). Never sources; listed so the pay
   * step can show them as unusable, with the reason (issue #292).
   */
  readonly notForThisCard?: readonly PaymentNotFor[];
}

/** A resource ability that generates only for another kind of card than the one being paid for (`notForThisCard`). */
export interface PaymentNotFor {
  readonly instanceId: InstanceId;
  readonly abilityId: AbilityId;
  /** Card name. */
  readonly label: string;
}

export type PaymentAttempt =
  | { readonly ok: true; readonly command: Command }
  | { readonly ok: false; readonly reason: EngineErrorCode; readonly message: string };

/** The picks already made for an action, named exactly as `legalActions` reports them. */
export interface PaymentContext {
  /** One of `LegalAction.targets`: an upgrade's host, or the card a cost picks. */
  readonly target?: InstanceId | null;
  /** One of `LegalAction.controllers`, for "play under any player's control". */
  readonly controllerId?: PlayerId;
  /**
   * Overrides the cost picks the engine would fill in itself: its plain defaults, which may take a card the payment
   * needs where `LegalAction.example` picks others, so a caller with no picks of the player's passes the example's.
   */
  readonly costChoices?: CostChoices;
  /** The either/or branch and "up to N" counter count (`CostSelection`; docs/phase7-wave3.md §3.32, §3.36). */
  readonly costSelection?: CostSelection;
  /** One of `LegalAction.abilities`: the event's Action ability being triggered. Absent: the first of them. */
  readonly abilityId?: AbilityId;
  /**
   * One of `LegalAction.destinations`: the in-play scenario area the card is played into, which the price may read
   * (docs/phase7-wave8.md §3.35). Absent: the player's own play area.
   */
  readonly into?: string;
  /**
   * The X the player names for a cost printed "X" (`playCard.x`; RRG 1.8 "Non-Numerical Variable", p. 30). Absent:
   * the least X the card may be played with (`minimumChosenX`: 0 unless its ability sets `minX`), which is also what
   * `legalActions` probes the play at. Ignored by a card with no printed X.
   */
  readonly x?: number;
}

/** An action that carries a payment, resolved down to a single command shape. */
interface Payable {
  readonly build: (payment: readonly Payment[]) => Command;
  /** The card being paid for: it cannot pay for itself (RRG "Cost"). */
  readonly excludeInstanceId: InstanceId | null;
  /** Hand cards the cost has already claimed (a "discard N cards" cost), so they cannot also pay. */
  readonly reserved: ReadonlySet<InstanceId>;
  /** The cards in play the action's own cost takes: exhausting one for a resource would pay two costs with it. */
  readonly takes: TakenCards;
  /** What the resources are being spent on, for "while paying for an [aspect] card". */
  readonly payingFor: InstanceId | null;
  /** The card this payment is for the printed cost of, whose abilities may read what is overpaid. Absent: none. */
  readonly paidCardId?: InstanceId | undefined;
  /** Null when the engine refuses the cost as configured; `tryPayment` then says why. */
  readonly requirement: ResolvedRequirement | null;
  /** True when there is something to decide: a non-zero cost, or "spend X resources". */
  readonly spendable: boolean;
  /** The range of a chosen-size resource cost (`ResourcesChoice`), for an ability that has one. */
  readonly chosenResources?: { readonly min: number; readonly max: number };
  /** The wallets to try for `suggested`, in place of the usual ones (a form change's exact-size payments first). */
  readonly preferred?: readonly (readonly Payment[])[];
}

const NO_RESERVED: ReadonlySet<InstanceId> = new Set();

const mergeChoices = (auto: CostChoices | undefined, given: CostChoices | undefined): CostChoices | undefined => {
  const merged = { ...auto, ...given };
  return Object.keys(merged).length > 0 ? merged : undefined;
};

/**
 * The cost-choice set a payment is priced with: the one for the pick the player made (`PaymentContext.target`), else
 * the first one the engine can plan. With no pick, the first candidate is not necessarily one the cost may take: Make
 * the Call (01071) lists every card in every discard pile, and pricing it on an event left the pay step with no
 * requirement, so the board sent the engine's own sample payment instead of asking (#419).
 */
function chosenCostChoiceSet(
  state: GameState,
  deps: EngineDeps,
  instanceId: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost | undefined,
  sets: readonly CostChoiceSet[],
  options: PaymentContext,
  /** The X paid for a card printed with cost X, which the plan reads (`planCost`). */
  printedX?: number,
): CostChoiceSet | undefined {
  const picked = sets.find((set) => set.target !== null && set.target === options.target);
  if (picked || sets.length < 2) return picked ?? sets[0];
  const plannable = sets.find((set) => {
    const choices = mergeChoices(set.costChoices, options.costChoices) ?? {};
    const selection = options.costSelection;
    return (
      "requirement" in
      planCost(state, deps, instanceId, playerId, cost, choices, NO_RESERVED, selection, null, printedX)
    );
  });
  return plannable ?? sets[0];
}

/** The inverse of `paymentsFromOptionIds`: a repeated resource ability's n-th use is "…:<n>" (§3.25 of wave 5). */
const optionIdsOf = (payment: readonly Payment[]): readonly string[] => {
  const uses = new Map<string, number>();
  return payment.map((entry) => {
    if ("fromHand" in entry) return spentCardOptionId(entry);
    const id = resourceAbilityOptionId(entry.ability);
    const n = (uses.get(id) ?? 0) + 1;
    uses.set(id, n);
    return n === 1 ? id : resourceAbilityOptionId(entry.ability, n);
  });
};

/** True when the player may still choose to spend even though the fixed cost is 0 ("Spend X resources…", a chosen size). */
const isSpendable = (requirement: ResolvedRequirement | null, cost: AbilityCost | undefined): boolean =>
  requirement !== null &&
  (requirementTotal(requirement) > 0 || cost?.resourcesX !== undefined || resourcesChoiceOf(cost) !== null);

/**
 * The one command `legalActions` would build for this action with these picks,
 * plus everything the payment step needs to know about its cost. Returns null
 * for actions that carry no payment at all (the basic actions).
 */
function payableFor(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: ActionRef,
  options: PaymentContext,
): Payable | null {
  if (action.kind === "playCard") {
    const id = action.instanceId;
    const card = cardOf(state, id);
    // The event's Action ability being paid for (RRG 1.8 "Event", p. 18): the one the player chose, else the first
    // usable one, which is what `LegalAction.example` triggers.
    const query = card ? eventActionForQuery(createCtx(state, deps), card, id, playerId, options.abilityId) : null;
    const abilityId = query?.named ? query.action?.abilityId : undefined;
    // The X of a printed X cost: the player's (`PaymentContext.x`), else the least the card may be played with. A pick
    // the X sizes is sized at it (`sizedAtX`) and the plan reads it (`planCost`'s `printedX`).
    const x = options.x ?? minimumChosenX(state, deps, id, abilityId);
    const printedX = card && "specialCost" in card && card.specialCost === "X" ? x : undefined;
    const cost = sizedAtX(
      state,
      deps,
      id,
      playerId,
      costAsDetermined(
        state,
        deps,
        id,
        playerId,
        playCostWith(state, deps, id, playerId, query?.action?.definition.cost),
      ),
      x,
    );
    const picks = options.costChoices?.discard ?? discardPicks(state, deps, playerId, id, cost);
    const sets = costChoiceSets(state, deps, playerId, id, cost, picks);
    const chosen = chosenCostChoiceSet(state, deps, id, playerId, cost, sets, options, printedX);
    const costChoices = mergeChoices(chosen?.costChoices, options.costChoices);
    const controllerId = options.controllerId;
    // The hosts the listing offered (`evaluatePlayOf`, `withDestinations`), so the target the player picked is the one
    // the command names: in the area the card is played into, or else any its text reaches ("Players may attach upgrades
    // to allies in the mission area").
    const under = controllerId ?? playerId;
    const hosts =
      card?.type !== "upgrade" || !card.attachesTo
        ? []
        : options.into !== undefined
          ? (hostsInArea(state, deps, id, under, options.into) ?? [])
          : upgradeHostCandidates(state, deps, id, under);
    const host = options.target && hosts.includes(options.target) ? options.target : (hosts[0] ?? null);
    const selection = options.costSelection;
    const plan = planCost(state, deps, id, playerId, cost, costChoices ?? {}, NO_RESERVED, selection, null, printedX);
    const planned = "requirement" in plan ? plan : null;
    const requirement =
      card && planned
        ? playRequirement(
            state,
            playerId,
            id,
            planned.requirement,
            deps,
            host,
            x,
            asIfInHandCostReduction(state, deps, playerId, id) +
              Math.max(0, areaCostReductionFor(state, deps, playerId, id, options.into ?? null)),
          )
        : null;
    return {
      build: (payment) => ({
        type: "playCard",
        playerId,
        cardInstanceId: id,
        payment,
        attachToInstanceId: host,
        ...(costChoices ? { costChoices } : {}),
        ...(controllerId && controllerId !== playerId ? { controllerId } : {}),
        ...(selection ? { costSelection: selection } : {}),
        ...(abilityId ? { abilityId } : {}),
        ...(options.into !== undefined ? { into: { scenarioPlayArea: options.into } } : {}),
        ...(x > 0 ? { x } : {}),
      }),
      excludeInstanceId: id,
      reserved: new Set([id, ...picks]),
      takes: planned?.spentInPlay ?? NONE_TAKEN,
      payingFor: planned?.payingFor ?? id,
      paidCardId: planned?.bindings[PRINTED_COST_PAID_SLOT]?.[0] ?? id,
      requirement,
      spendable: isSpendable(requirement, cost),
    };
  }
  if (action.kind === "useAbility") {
    const { instanceId, abilityId } = action;
    const cost = costAsDetermined(state, deps, instanceId, playerId, deps.abilities[abilityId]?.cost);
    const picks = options.costChoices?.discard ?? discardPicks(state, deps, playerId, instanceId, cost);
    const sets = costChoiceSets(state, deps, playerId, instanceId, cost, picks);
    const chosen = chosenCostChoiceSet(state, deps, instanceId, playerId, cost, sets, options);
    const costChoices = mergeChoices(chosen?.costChoices, options.costChoices);
    const selection = options.costSelection;
    const chosenResources = resourcesChoiceOf(cost);
    const plan = planCost(state, deps, instanceId, playerId, cost, costChoices ?? {}, NO_RESERVED, selection);
    // What a rule adds to an ally's own labeled ability is paid with it (`labeled-power-cost.ts`, §4.1 Q53 = A).
    const planned =
      "requirement" in plan ? withLabeledPowerCost(plan, labeledPowerCostOf(state, deps, instanceId, abilityId)) : null;
    return {
      build: (payment) => ({
        type: "useAbility",
        playerId,
        cardInstanceId: instanceId,
        abilityId,
        payment,
        ...(costChoices ? { costChoices } : {}),
        ...(selection ? { costSelection: selection } : {}),
      }),
      excludeInstanceId: null,
      // The ability's own card is not offered to pay for it (`evaluateAbility`).
      reserved: new Set([instanceId, ...picks]),
      takes: planned?.spentInPlay ?? NONE_TAKEN,
      payingFor: planned?.payingFor ?? instanceId,
      paidCardId: planned?.bindings[PRINTED_COST_PAID_SLOT]?.[0],
      requirement: planned?.requirement ?? null,
      spendable: isSpendable(planned?.requirement ?? null, cost),
      ...(chosenResources ? { chosenResources } : {}),
    };
  }
  if (action.kind === "basicAttack" || action.kind === "basicThwart") {
    // Only a basic power whose additional costs ask for resources carries a payment (docs/phase7-wave9.md §3.31).
    const costed = basicPowerWithCost(state, deps, playerId, action, options.costChoices);
    const target = options.target;
    if (!costed || !target) return null;
    return {
      build: (payment) => basicPowerCommandWith(playerId, action, target, costed.costChoices, payment),
      excludeInstanceId: null,
      reserved: costed.reserved,
      takes: costed.takes,
      payingFor: null,
      requirement: costed.requirement,
      spendable: true,
      preferred: costed.tryWallets,
    };
  }
  if (action.kind === "changeForm") {
    // Only a change with an additional cost carries a payment (docs/phase7-wave8.md §3.63); a free one is a basic action.
    const costed = formChangeWithCost(state, deps, playerId, action.to, options.costChoices);
    if (!costed) return null;
    return {
      build: costed.build,
      excludeInstanceId: null,
      reserved: costed.reserved,
      takes: costed.takes,
      payingFor: null,
      requirement: costed.requirement,
      spendable: costed.requirement !== null && requirementTotal(costed.requirement) > 0,
      preferred: costed.tryWallets,
    };
  }
  return null;
}

/**
 * A play with nothing to pay that still has a pay step: overpaying means something for it. The card reads an
 * `overpaid.*` value, so does a card among `targets` whose printed cost this play pays (Make the Call 01071 with a
 * 0-cost Ant-Man), or a resource that can only be overpaid is on offer (`PaymentSource.overpayOnly`).
 */
function overpayMatters(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: ActionRef,
  targets: readonly InstanceId[],
): boolean {
  if (action.kind !== "playCard") return false;
  if (overpaidReads(state, deps, action.instanceId).length > 0) return true;
  const paidFor = targets.some(
    (target) =>
      overpaidReads(state, deps, target).length > 0 &&
      payableFor(state, deps, playerId, action, { target })?.paidCardId === target,
  );
  if (paidFor) return true;
  return paymentOptions(createCtx(state, deps), playerId, action.instanceId, action.instanceId).some(
    (option) => option.ref.kind === "ability" && deps.abilities[option.ref.abilityId]?.overpayOnly === true,
  );
}

/**
 * An ability whose cost spends a number of resources the player chooses ("spend X", "spend up to N"): the pay step is
 * where that number is chosen, so it opens even when the least payment is empty (issue #174, Nebula's Ship).
 */
function choosesSpendSize(state: GameState, deps: EngineDeps, playerId: PlayerId, action: ActionRef): boolean {
  if (action.kind !== "useAbility") return false;
  const cost = costAsDetermined(state, deps, action.instanceId, playerId, deps.abilities[action.abilityId]?.cost);
  return cost?.resourcesX !== undefined || resourcesChoiceOf(cost) !== null;
}

/** Whether the played card prints an X cost (`specialCost: "X"`), which the player names in the pay step (`PaymentContext.x`). */
function printsX(state: GameState, action: ActionRef): boolean {
  if (action.kind !== "playCard") return false;
  const card = cardOf(state, action.instanceId);
  return !!card && "specialCost" in card && card.specialCost === "X";
}

/** The `overpaid.*` values a card's printed abilities read anywhere in their text, in the order first met. */
function overpaidReads(state: GameState, deps: EngineDeps, instanceId: InstanceId): readonly OverpaidKind[] {
  const card = cardOf(state, instanceId);
  if (!card) return [];
  const found = new Set<OverpaidKind>();
  for (const ref of printedAbilityRefs(card)) collectOverpaid(deps.abilities[ref.id], found);
  return [...found];
}

function collectOverpaid(value: unknown, found: Set<OverpaidKind>): void {
  if (Array.isArray(value)) return value.forEach((entry) => collectOverpaid(entry, found));
  if (value === null || typeof value !== "object") return;
  const record = value as Readonly<Record<string, unknown>>;
  const name = record.kind === "var" || record.kind === "varAtLeast" ? record.name : undefined;
  if (typeof name === "string" && name.startsWith("overpaid.")) found.add(name.slice(9) as OverpaidKind);
  Object.values(record).forEach((entry) => collectOverpaid(entry, found));
}

/**
 * What this command would overpay, as `paidCardId` will read it (`overpaid.total` and `overpaid.<type>`, a wild
 * counting as the engine counts it): the card played, or the card whose printed cost the command pays
 * (`PaymentQuery.overpayCard`). The command is priced on a copy of the state by the engine's own handler, and nothing
 * resolves. Null for a command the engine refuses.
 */
export function overpaidBy(
  state: GameState,
  command: Extract<Command, { readonly type: "playCard" | "useAbility" }>,
  deps: EngineDeps = DEFAULT_DEPS,
  paidCardId: InstanceId = command.cardInstanceId,
): Readonly<Record<OverpaidKind, number>> | null {
  const ctx = createCtx(state, deps);
  if (command.type === "playCard" ? playCard(ctx, command) : useAbility(ctx, command)) return null;
  return overpaidAmounts(ctx, paidCardId);
}

/**
 * For the payment an effect asks for while it plays a card (`EffectSpec playFromHand`, Med Lab 38028): what that card
 * reads of an overpayment, and what these picks would overpay. The play is made on a copy of the state as far as the
 * card's play frame and no further. Null for any other choice, or a card that reads nothing.
 */
export function effectPlayOverpay(
  state: GameState,
  selectedOptionIds: readonly string[],
  deps: EngineDeps = DEFAULT_DEPS,
): {
  readonly cardId: InstanceId;
  readonly reads: readonly OverpaidKind[];
  readonly overpaid: Readonly<Record<OverpaidKind, number>>;
} | null {
  const choice = state.pendingChoice;
  if (choice?.prompt.kind !== "spendResources" || choice.prompt.shortfall || choice.frameId === null) return null;
  const frame = state.stack.find((entry) => entry.frameId === choice.frameId);
  const cardId = frame && "bindings" in frame ? frame.bindings["_play.card"]?.[0] : undefined;
  if (cardId === undefined) return null;
  const reads = overpaidReads(state, deps, cardId);
  if (reads.length === 0) return null;
  const ctx = createCtx(state, deps);
  clearChoice(ctx);
  updateFrame(ctx, choice.frameId, (asking) => ({ ...asking, answer: selectedOptionIds }));
  executeFrame(ctx);
  return { cardId, reads, overpaid: overpaidAmounts(ctx, cardId) };
}

const overpaidAmounts = (ctx: Ctx, paidCardId: InstanceId): Readonly<Record<OverpaidKind, number>> => {
  const vars = playPaymentVars(ctx.state.stack, paidCardId);
  const of = (kind: OverpaidKind): number => vars[`overpaid.${kind}`] ?? 0;
  return {
    total: of("total"),
    physical: of("physical"),
    mental: of("mental"),
    energy: of("energy"),
    wild: of("wild"),
  };
};

/** A pick of cards to exhaust (`cardSetPickOf`) without those the cost paid for already takes. */
function withoutTaken(pick: CardSetPick, taken: TakenCards): CardSetPick {
  const candidates = pick.candidates.filter((id) => !paysTwice(taken, id, "exhausts"));
  return { ...pick, candidates, max: Math.min(pick.max, candidates.length) };
}

/** What each payment option contributes to this cost: a source, or none for a card the cost already claims. */
function sourcesOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  payable: Payable,
): (option: Pick<ChoiceOption, "optionId" | "label" | "ref" | "picksMany">) => readonly PaymentSource[] {
  // Read as the player whose card it is, as the payment itself reads it (`resourceSpender`): a teammate helping to pay
  // for an alliance card exhausts their own cards, and "your discard pile" is theirs.
  const topOf = (id: PlayerId): InstanceId | null => getPlayer(state, id)?.discard[0] ?? null;
  const holderOf = (id: InstanceId): PlayerId => {
    const at = locateCard(state, id);
    return at?.kind === "hand" ? at.playerId : playerId;
  };
  // Cards the cost already takes (Nebula's Ship exhausts the Milano): a resource ability that takes one as well is not
  // offered (RRG 1.8 "Cost", p. 13: one card cannot pay two parts of a cost). One that doesn't still is: Peter Parker's
  // Scientist pays for a cost that exhausts him.
  const taken = payable.takes;
  // "Treat the next card you spend as if it has double the resources" (`RuleSpec doubleNextCardSpent`): a waiting grant
  // doubles one card of the payment, whichever is spent first (`doubledSpentCard`), so a source's `pool` is its plain
  // value and `doubledPool` the value it has as that card. Which one it is follows the picks (`doubledPaymentSource`).
  const doubledPoolOf = (id: InstanceId, hand: ResourcePool, rest: ResourcePool = EMPTY_POOL) => {
    const factor = spentCardDoublingFactor(state, deps, playerId, id);
    return factor > 1 ? { doubledPool: addPools(scalePool(hand, factor), rest) } : {};
  };
  // One ability has a source per set, all with the same pick.
  const picks = new Map<string, CardSetPick | undefined>();
  const pickOf = (id: InstanceId, abilityId: string, spender: PlayerId): CardSetPick | undefined => {
    const key = `${id}:${abilityId}`;
    if (!picks.has(key)) picks.set(key, cardSetPickOf(state, deps, id, spender, abilityId));
    return picks.get(key);
  };
  return (option) => {
    if (option.ref.kind === "card") {
      // A card the cost already claims cannot also be spent (RRG "Cost": each card pays once).
      if (payable.reserved.has(option.ref.instanceId)) return [];
      // A card spent "as if it were in their hand" from under its host (`RuleSpec spendableFromTucked`).
      const at = locateCard(state, option.ref.instanceId);
      // Priced as its owner's: "you" on another player's card spent for this one ("each Defender character you
      // control", The Defenders 64033) is the player whose hand it is in, as the payment itself reads it.
      const pool = handCardResources(
        state,
        deps,
        option.ref.instanceId,
        holderOf(option.ref.instanceId),
        payable.payingFor,
      );
      return [
        {
          optionId: option.optionId,
          kind: "handCard",
          instanceId: option.ref.instanceId,
          label: option.label,
          pool,
          ...doubledPoolOf(option.ref.instanceId, pool),
          ...(at?.kind === "tucked" ? { tuckedUnder: at.hostInstanceId } : {}),
        },
      ];
    }
    if (option.ref.kind !== "ability") return [];
    const [spending] = paymentsFromOptionIds([option.optionId]);
    // A hand card spent with its own "When you spend this card" ability (`Payment.whenSpent`): the card's resources
    // and the ability's together, since choosing this source is choosing both.
    if (spending && "fromHand" in spending && spending.whenSpent) {
      if (payable.reserved.has(spending.fromHand)) return [];
      // One card to exhaust leaves no choice, so its option names none; the source still says which card it takes.
      const holder = holderOf(spending.fromHand);
      const all = pickOf(spending.fromHand, spending.whenSpent.abilityId, holder);
      const forced = all?.candidates.length === all?.min ? all : undefined;
      const chosen = spending.whenSpent.costChoices ?? (forced ? { [forced.slot]: forced.candidates } : undefined);
      const pick = all && withoutTaken(all, taken);
      const amounts = spending.whenSpent.costSelection;
      const use = {
        instanceId: spending.fromHand,
        abilityId: spending.whenSpent.abilityId,
        ...(chosen ? { costChoices: chosen } : {}),
        ...(amounts ? { costSelection: amounts } : {}),
      };
      const takes = cardsResourceUseTakes(state, deps, use, holder);
      if (anyPaysTwice(taken, takes)) return [];
      const hand = handCardResources(state, deps, spending.fromHand, holder, payable.payingFor);
      const generated = paidForMultiplied(
        state,
        deps,
        payable.payingFor,
        resourceAbilityGenerates(state, deps, use, holder, topOf(holder), payable.payingFor),
        holder,
      );
      return [
        {
          optionId: option.optionId,
          kind: "resourceAbility",
          instanceId: spending.fromHand,
          label: option.label,
          pool: addPools(hand, generated),
          // Only the card's own resources double; what its ability generates is not the card's (`priceOf`).
          ...doubledPoolOf(spending.fromHand, hand, generated),
          spendsHandCard: true,
          ...(takes.size > 0 ? { takes: [...takes.keys()] } : {}),
          ...(chosen ? { costChoices: chosen } : {}),
          ...(pick ? { pick } : {}),
          ...(amounts ? { costSelection: amounts } : {}),
        },
      ];
    }
    const use = paymentsFromOptionIds([option.optionId]).find((entry) => "ability" in entry);
    const costChoices = use && "ability" in use ? use.ability.costChoices : undefined;
    const costSelection = use && "ability" in use ? use.ability.costSelection : undefined;
    const spender = resourceSpender(state, deps, option.ref.instanceId, option.ref.abilityId, playerId);
    const ability = {
      instanceId: option.ref.instanceId,
      abilityId: option.ref.abilityId,
      ...(costChoices ? { costChoices } : {}),
      ...(costSelection ? { costSelection } : {}),
    };
    const takes = cardsResourceUseTakes(state, deps, ability, spender);
    if (anyPaysTwice(taken, takes)) return [];
    const all = option.picksMany ? pickOf(option.ref.instanceId, option.ref.abilityId, spender) : undefined;
    const pick = all && withoutTaken(all, taken);
    return [
      {
        optionId: option.optionId,
        kind: "resourceAbility",
        instanceId: option.ref.instanceId,
        label: option.label,
        pool: paidForMultiplied(
          state,
          deps,
          payable.payingFor,
          resourceAbilityGenerates(state, deps, ability, spender, topOf(spender), payable.payingFor),
          spender,
        ),
        ...(takes.size > 0 ? { takes: [...takes.keys()] } : {}),
        ...(costChoices ? { costChoices } : {}),
        ...(costSelection ? { costSelection } : {}),
        ...(deps.abilities[option.ref.abilityId]?.overpayOnly ? { overpayOnly: true as const } : {}),
        ...(pick ? { pick } : {}),
      },
    ];
  };
}

/**
 * What the player must pay for `action`, what they may pay it with, and the
 * payment the engine itself would make. Null when there is nothing to decide:
 * a basic action with no additional resource cost (a basic attack or thwart
 * that has one is asked with its `target`), a card that costs nothing and has no "spend X" cost, or a
 * cost the engine refuses as configured (`tryPayment` then reports why).
 *
 * Pure, and cheap enough for the main thread: it prices the cost once, then
 * probes prefixes of the player's resources for `suggested` (the same search
 * `legalActions` already runs per action). Measured at 0.3 ms worst case across
 * the Rhino solo game, against 5–8 ms for a whole `legalActions` call.
 */
export function paymentFor(
  state: GameState,
  playerId: PlayerId,
  action: ActionRef,
  options: PaymentContext,
  deps: EngineDeps = DEFAULT_DEPS,
): PaymentQuery | null {
  if (!getPlayer(state, playerId)) return null;
  const payable = payableFor(state, deps, playerId, action, options);
  if (!payable || payable.requirement === null) return null;
  // A play with nothing to pay still has a pay step when overpaying means something for the card (checked below,
  // once the sources are known).
  if (!payable.spendable && action.kind !== "playCard") return null;
  const ctx = createCtx(state, deps);
  const taken = payable.takes;
  const sources = paymentOptions(ctx, playerId, payable.excludeInstanceId, payable.payingFor, false, taken).flatMap(
    sourcesOf(state, deps, playerId, payable),
  );
  let suggested: readonly string[] = [];
  const spend = spendOrder(state, deps, playerId, payable.reserved, payable.payingFor, undefined, taken);
  const sized = payable.payingFor
    ? chosenSizeWallets(state, deps, playerId, spend, payable.chosenResources ?? null, payable.payingFor)
    : [];
  const usual = walletsWithWhenSpent(state, deps, playerId, payable.reserved, payable.payingFor, spend, taken);
  for (const wallet of payable.preferred ?? [...sized, ...usual]) {
    if (!probe(state, deps, payable.build(wallet)).ok) continue;
    suggested = optionIdsOf(smallestPayment(state, deps, payable.build, wallet));
    break;
  }
  const { paidCardId } = payable;
  const reads = paidCardId === undefined ? [] : overpaidReads(state, deps, paidCardId);
  const overpayMatters = !payable.spendable && (sources.some((source) => source.overpayOnly) || reads.length > 0);
  // A card printed with an X cost always has a pay step: the player names the X there, even when the least X costs 0.
  if (!payable.spendable && !overpayMatters && !printsX(state, action)) return null;
  const notFor = payable.payingFor
    ? resourcesNotFor(state, deps, playerId, payable.payingFor).map((use) => ({
        ...use,
        label: displayNameOf(state, use.instanceId),
      }))
    : [];
  return {
    requirement: payable.requirement,
    sources,
    suggested,
    ...(notFor.length > 0 ? { notForThisCard: notFor } : {}),
    ...(overpayMatters ? { overpayMatters: true as const } : {}),
    ...(reads.length > 0 && paidCardId !== undefined ? { overpayReads: reads, overpayCard: paidCardId } : {}),
    ...(payable.chosenResources ? { chosenResources: payable.chosenResources } : {}),
  };
}

/**
 * The source that pays as `source` does with `cards` as the set its cost picks (`PaymentSource.pick`), whether or not
 * the query listed that set: any set in the pick's range is legal, and `tryPayment` takes its option id. Null for cards
 * outside the pick, or more or fewer than it allows.
 */
export function paymentSourceWith(
  state: GameState,
  playerId: PlayerId,
  action: ActionRef,
  options: PaymentContext,
  source: PaymentSource,
  cards: readonly InstanceId[],
  deps: EngineDeps = DEFAULT_DEPS,
): PaymentSource | null {
  const { pick } = source;
  const payable = payableFor(state, deps, playerId, action, options);
  const [entry] = paymentsFromOptionIds([source.optionId]);
  if (!pick || !payable || !entry) return null;
  // In the pick's own order, as the listed sets are, so one set has one option id.
  const chosen = pick.candidates.filter((id) => cards.includes(id));
  if (chosen.length !== cards.length || chosen.length < pick.min || chosen.length > pick.max) return null;
  const costChoices = { [pick.slot]: chosen };
  const label = `${displayNameOf(state, source.instanceId)} (${chosen.map((id) => displayNameOf(state, id)).join(", ")})`;
  const optionOf = (optionId: string, abilityId: AbilityId) => ({
    optionId,
    label,
    ref: { kind: "ability" as const, instanceId: source.instanceId, abilityId },
    picksMany: true as const,
  });
  const option =
    "fromHand" in entry && entry.whenSpent
      ? optionOf(
          spentCardOptionId({ ...entry, whenSpent: { ...entry.whenSpent, costChoices } }),
          entry.whenSpent.abilityId,
        )
      : "ability" in entry
        ? optionOf(resourceAbilityOptionId({ ...entry.ability, costChoices }), entry.ability.abilityId)
        : null;
  return option ? (sourcesOf(state, deps, playerId, payable)(option)[0] ?? null) : null;
}

/**
 * Builds the command the player's selection describes and asks the engine to
 * judge it. `ok: true` carries the exact command that was accepted, for the
 * client to issue; `ok: false` carries the engine's own code and message
 * ("insufficient_resources", "a card cannot pay for itself", …).
 */
/**
 * The hand card of a selection (option ids in payment order, as `tryPayment` takes them) that a waiting "treat the next
 * card you spend as if it has double the resources" doubles (`RuleSpec doubleNextCardSpent`), or null when none does.
 * The pay step counts that source's `doubledPool` and every other picked source's `pool`, which is what the payment
 * generates (`doubledSpentCard`, read by `priceOf` and `payPayment` alike). Cheap: no grant waiting, no work.
 */
export function doubledPaymentSource(
  state: GameState,
  playerId: PlayerId,
  selectedOptionIds: readonly string[],
  deps: EngineDeps = DEFAULT_DEPS,
): InstanceId | null {
  return doubledSpentCard(state, deps, playerId, paymentsFromOptionIds(selectedOptionIds))?.instanceId ?? null;
}

export function tryPayment(
  state: GameState,
  playerId: PlayerId,
  action: ActionRef,
  selectedOptionIds: readonly string[],
  options: PaymentContext,
  deps: EngineDeps = DEFAULT_DEPS,
): PaymentAttempt {
  const payable = payableFor(state, deps, playerId, action, options);
  // A basic action carries no payment, so a selection is simply not part of its command.
  const command = payable
    ? payable.build(paymentsFromOptionIds(selectedOptionIds))
    : basicCommand(playerId, action, options.target ?? null);
  if (!command) return { ok: false, reason: "no_valid_target", message: "this action needs a target" };
  const result = applyCommand(state, command, deps);
  return result.ok ? { ok: true, command } : { ok: false, reason: result.error.code, message: result.error.message };
}

/** The cost a play of `id` pays besides its resource cost: its additional cost to play and its event Action's cost. */
function playCostAsQueried(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  id: InstanceId,
  abilityId: AbilityId | undefined,
): AbilityCost | undefined {
  const card = cardOf(state, id);
  const query = card ? eventActionForQuery(createCtx(state, deps), card, id, playerId, abilityId) : null;
  return costAsDetermined(
    state,
    deps,
    id,
    playerId,
    playCostWith(state, deps, id, playerId, query?.action?.definition.cost),
  );
}

/** Whether `helperId` can pay one delegable part of a cost for another player, and the engine's reason when not. */
export type CostHelpAnswer =
  | { readonly part: DelegableCostPart; readonly ok: true }
  | {
      readonly part: DelegableCostPart;
      readonly ok: false;
      readonly reason: EngineErrorCode;
      readonly message: string;
    };

/**
 * "Why can't I help pay that?", asked for the helper: for each delegable part (`DelegableCostPart`) of the cost of
 * `playerId`'s ability `action`, whether `helperId` could pay it in their place right now (`CostSelection.paidBy`),
 * with the engine's own reason when they cannot: no rule lets another player pay ("only the player using this ability
 * can pay its costs"), or the part cannot be taken from them (their identity holds a tough status card, their deck is
 * short). Each part is judged alone, so the answer does not depend on what else the user can or cannot pay. Empty for a
 * cost with no such part, and for anything but a `useAbility` or a `playCard` (the cost of playing the card with the
 * event Action `options.abilityId` names, else its first; an alliance card's is the one a helper may pay, RRG 1.8
 * "Alliance", p. 6, owner answer 48B). The parts that name the user's own card are never listed: no player can take
 * those over (RRG 1.8 "Cost", p. 14; owner answer 21B).
 */
export function costHelpFor(
  state: GameState,
  playerId: PlayerId,
  action: ActionRef,
  helperId: PlayerId,
  options: Pick<PaymentContext, "costSelection" | "abilityId"> = {},
  deps: EngineDeps = DEFAULT_DEPS,
): readonly CostHelpAnswer[] {
  if (!getPlayer(state, playerId)) return [];
  if (action.kind !== "useAbility" && action.kind !== "playCard") return [];
  const { instanceId } = action;
  const cost =
    action.kind === "useAbility"
      ? costAsDetermined(state, deps, instanceId, playerId, deps.abilities[action.abilityId]?.cost)
      : playCostAsQueried(state, deps, playerId, instanceId, options.abilityId);
  return delegableParts(cost, options.costSelection?.branch).map((part): CostHelpAnswer => {
    const paid = { ...cost, ...cost?.either?.[options.costSelection?.branch ?? -1] };
    const { branch: _branch, ...amounts } = options.costSelection ?? {};
    const selection: CostSelection = { ...amounts, paidBy: { [part]: helperId } };
    const plan = planCost(state, deps, instanceId, playerId, { [part]: paid[part] }, {}, NO_RESERVED, selection);
    return "requirement" in plan ? { part, ok: true } : { part, ok: false, reason: plan.code, message: plan.message };
  });
}
