/**
 * Paying an additional cost to change form (`RuleSpec formChangeCost`, docs/phase7-wave8.md §3.63): "As an additional
 * cost to change to hero form during your turn, you must spend 2 resources of the same type."
 *
 * RRG 1.8 "Cost" (p. 14): "A player must pay all additional costs simultaneously with the cost that is being added to,
 * even if multiple cards or abilities are adding separate additional costs. [...] if they cannot pay for all of the
 * costs at once, then they do not pay any of the costs and the effect associated with the costs does not occur."
 *
 * There is no second cost model here. Each cost is an `AbilityCost`, checked by `planCost`, priced by `priceOf`, judged
 * by `resourceVars` (where "of the same type" and a chosen size are read off the payment) and paid by `payPayment` and
 * `payCost`: the steps `useAbility` takes for an ability's cost. Both ways a player changes form go through
 * `planFormChangeCosts`: the `changeForm` command, which carries the payment, and a `changeForm` effect of a player
 * card, which asks for it (`executeChangeForm`).
 *
 * - The payment is the changing player's alone and pays for no card (`payingFor` null): no alliance, no other
 *   player's hand, and no resource generated "for" a kind of card (`generatesFor`).
 * - Overpaying is legal (RRG 1.8 "Cost", p. 13), so [energy][energy][mental] pays "2 resources of the same type".
 * - **Several costs at once** are planned one by one and paid from one payment that must cover their total. Each
 *   cost's own shape ("of the same type") is judged against that total, not jointly with another cost's shape, and
 *   the costs share the command's `costChoices`: exact while at most one of the costs constrains the payment's shape
 *   or picks cards, which is every pairing the card pool prints.
 * - **Hand discards across costs** (#1235): one card pays one cost (RRG 1.8 "Cost", p. 13), so each cost is planned
 *   without the cards the costs before it picked, the shares each player is asked for as the costs are paid are
 *   counted together (`eachPlayerAsksShortFault`), and a cost's random draw spares the other costs' picks
 *   (`CostPlan.drawSpares`), as a play's costs are.
 */

import { displayNameOf } from "./visibility.js";
import type { AbilityCost, EngineDeps } from "./abilities.js";
import {
  announceResourcesSpent,
  coverageOfPricing,
  type CostPlan,
  eachPlayerDiscardAsk,
  holdsResourceCosts,
  isPriceFault as isFault,
  isWhenSpentUse,
  mostFromEachHandCard,
  payCost,
  paymentOptions,
  paymentsFromOptionIds,
  payPayment,
  planCost,
  priceOf,
  type PriceFault,
  resourceVars,
  type SpentPayment,
  statusCostsTogetherFault,
  type CostTake,
  NONE_TAKEN,
} from "./actions.js";
import type { CostChoices, Payment } from "./commands.js";
import { type Ctx, createCtx, emit } from "./ctx.js";
import type { FrameId, InstanceId, PlayerId } from "./ids.js";
import {
  EACH_PLAYER_DISCARD_ASK_VAR,
  EACH_PLAYER_DISCARD_NAMED_SLOT,
  EACH_PLAYER_DISCARD_SLOT,
  type EachPlayerDiscardAsk,
  eachPlayerAsksShortFault,
} from "./each-player-cost.js";
import { chosenSizePayments } from "./payable.js";
import { mergeCoverageRules, type PaymentCoverage } from "./payment-coverage.js";
import {
  combineRequirements,
  poolTotal,
  requirementTotal,
  satisfies,
  type ResolvedRequirement,
  type ResourcePool,
} from "./resources.js";
import type { FormChangeCost } from "./rules.js";
import type { Form, GameState } from "./state.js";

/** Every additional cost of one change of form, checked against one payment; nothing is paid yet. */
export interface FormChangeCostPlan {
  readonly costs: readonly FormChangeCost[];
  /** One per cost, in the same order. */
  readonly plans: readonly CostPlan[];
  /** The resources the payment must cover: every cost's requirement added together. */
  readonly requirement: ResolvedRequirement;
  /** What the payment generated, as priced (`PaymentCoverage.pool`; issue #1235). */
  readonly pool: ResourcePool;
}

/** The cards the costs are printed on, in order, each once. */
export const formChangeCostSources = (costs: readonly FormChangeCost[]): readonly InstanceId[] => [
  ...new Set(costs.map((entry) => entry.sourceInstanceId)),
];

/**
 * Checks every cost against `payment`: each cost's own components (`planCost`), then the payment against the total
 * and against each cost's shape (`resourceVars`). The first fault found is returned and nothing is paid.
 */
export function planFormChangeCosts(
  ctx: Ctx,
  playerId: PlayerId,
  costs: readonly FormChangeCost[],
  payment: readonly Payment[],
  costChoices: CostChoices,
): FormChangeCostPlan | PriceFault {
  const reserved = new Set(payment.flatMap((entry) => ("fromHand" in entry ? [entry.fromHand] : [])));
  const planned: CostPlan[] = [];
  const picks: (readonly InstanceId[])[] = [];
  const asks: EachPlayerDiscardAsk[] = [];
  let requirement: ResolvedRequirement = combineRequirements(0, 0);
  const taken = new Map<InstanceId, CostTake>();
  for (const { sourceInstanceId, cost } of costs) {
    const plan = planCost(ctx.state, ctx.deps, sourceInstanceId, playerId, cost, costChoices, reserved);
    if (isFault(plan)) return plan;
    for (const [id, how] of plan.spentInPlay ?? NONE_TAKEN) {
      if (taken.has(id)) return { code: "invalid_choice", message: "one card cannot pay two costs" };
      taken.set(id, how);
    }
    planned.push(plan);
    requirement = combineRequirements(requirement, plan.requirement);
    // The cards this cost discards from hand, kept from the costs after it.
    const own = [
      ...(plan.bindings.discard ?? []),
      ...(plan.bindings[EACH_PLAYER_DISCARD_SLOT] ?? []),
      ...(plan.bindings[EACH_PLAYER_DISCARD_NAMED_SLOT] ?? []),
    ];
    picks.push(own);
    for (const id of own) reserved.add(id);
    const ask = eachPlayerDiscardAsk(sourceInstanceId, playerId, plan.cost ?? cost, plan, true);
    if (ask) asks.push(ask);
  }
  // Every cost is planned before any is paid, so no draw comes before a later cost's picks are known.
  const short = costs.length > 1 ? eachPlayerAsksShortFault(ctx.state, ctx.deps, asks, reserved) : null;
  if (short) return short;
  const plans = planned.map((plan, index) => {
    const others = picks.flatMap((own, at) => (at === index ? [] : own));
    return others.length > 0 && (plan.cost ?? costs[index]?.cost)?.discardRandomFromHand
      ? { ...plan, drawSpares: others }
      : plan;
  });
  const pool = priceOf(ctx, playerId, payment, null, null, taken);
  if (isFault(pool)) return pool;
  // The status cards every cost and the payment's resource abilities give, checked for room together (#1235).
  const statuses = statusCostsTogetherFault(
    ctx.state,
    ctx.deps,
    playerId,
    payment,
    costs.map(({ sourceInstanceId, cost }, index) => ({
      sourceId: sourceInstanceId,
      playerId,
      cost: plans[index]?.cost ?? cost,
    })),
  );
  if (statuses) return statuses;
  if (!satisfies(pool, requirement)) {
    return {
      code: "insufficient_resources",
      message: `need ${requirementTotal(requirement)}, paid ${poolTotal(pool)}`,
    };
  }
  for (const [index, plan] of plans.entries()) {
    const vars = resourceVars(pool, plan.cost ?? (costs[index]?.cost as AbilityCost), requirement);
    if (isFault(vars)) return vars;
  }
  return { costs, plans, requirement, pool };
}

/**
 * Spends a checked payment and logs the cost as paid. The caller then changes the form and calls
 * `settleFormChangeCosts`, so the log reads cost, then change.
 */
export function payFormChangeCosts(
  ctx: Ctx,
  playerId: PlayerId,
  plan: FormChangeCostPlan,
  to: Form,
  payment: readonly Payment[],
): SpentPayment {
  const spent = payPayment(ctx, playerId, payment, null);
  emit(ctx, {
    type: "formChangeCostSettled",
    playerId,
    to,
    sourceInstanceIds: formChangeCostSources(plan.costs),
    outcome: "paid",
  });
  return spent;
}

/**
 * Whether paying these costs leaves a step that can still go unpaid as it resolves: a status card given, whose "would
 * be given" window an interrupt can replace it in, damage taken, which one can prevent, or each player's discard from
 * hand, which they pick as it is paid (#1235). The change then waits behind a frame that step marks unpaid
 * (`settleFormChangeCosts`' `holdingFrameId`).
 */
export const formChangeCostsHold = (plan: FormChangeCostPlan, spent?: SpentPayment): boolean =>
  // A resource ability's own cost in the payment can go unpaid as it resolves too (issue #1235).
  (spent !== undefined && holdsResourceCosts([spent])) ||
  plan.costs.some(({ cost }, index) => {
    const planned = plan.plans[index]?.cost ?? cost;
    // Damage taken as the cost, which an interrupt can prevent: not all of it taken, the cost is not paid (RRG 1.8
    // "Cost", p. 14, "If any of the damage is prevented, then the cost has not been paid").
    const damage = planned.damageSelf !== undefined || (planned.indirectDamage ?? 0) > 0;
    // Each player's own discard from hand, which players are asked for as it is paid (`payEachPlayerDiscard`): one
    // left with too few cards by then leaves the cost unpaid (#1235).
    const asked = (plan.plans[index]?.vars[EACH_PLAYER_DISCARD_ASK_VAR] ?? 0) > 0;
    return planned.giveStatus !== undefined || planned.giveStatuses !== undefined || damage || asked;
  });

/**
 * The rest of a paid cost: each cost's non-resource components (`payCost`), then the payment's "after you spend this
 * card" announcements. Called once whatever the cost pays for is on the stack (the `formChanged` event of the
 * command), so all of it sits above that and resolves first.
 *
 * `holdingFrameId`: the frame holding the change back (the command's `formChanging`, a `changeForm` effect's own
 * frame), which a status card the cost gives marks unpaid if it is not given (`COST_NOT_PAID_VAR`; #1235).
 */
export function settleFormChangeCosts(
  ctx: Ctx,
  playerId: PlayerId,
  plan: FormChangeCostPlan,
  spent: SpentPayment,
  holdingFrameId?: FrameId,
): void {
  for (const [index, entry] of plan.costs.entries()) {
    const planned = plan.plans[index];
    if (!planned) continue;
    payCost(ctx, entry.sourceInstanceId, playerId, entry.cost, planned, ...NO_COLLECTORS, holdingFrameId);
  }
  announceResourcesSpent(ctx, playerId, spent, null, "effect", formChangeCoverage(plan, holdingFrameId));
}

/**
 * The coverage of a form change's payment (issue #1235): the costs' total against the pool, under every cost's
 * resource rule ("of the same type", "different resources", printed), as `planFormChangeCosts` judged each of them on
 * the one pool (`mergeCoverageRules`). Keeping only the first let a loss that broke another cost's rule stand as paid
 * (#1290 review). A shortfall left uncovered marks the frame holding the change back, which then does not happen.
 */
function formChangeCoverage(
  plan: FormChangeCostPlan,
  holdingFrameId: FrameId | undefined,
): PaymentCoverage | undefined {
  if (holdingFrameId === undefined) return undefined;
  const costs = plan.costs.map((entry, index) => plan.plans[index]?.cost ?? entry.cost);
  const ruled = costs.find((cost) => cost.sameResourceType || cost.printedResourcesOnly || cost.distinctResourceTypes);
  const { rule: _first, ...covered } = coverageOfPricing(plan.pool, plan.requirement, ruled, {});
  const rule = mergeCoverageRules(costs.map((cost) => coverageOfPricing(plan.pool, plan.requirement, cost, {}).rule));
  return { frameId: holdingFrameId, payingFor: null, purpose: "effect", ...covered, ...(rule ? { rule } : {}) };
}

/** `payCost`'s four collectors, unused: the costs are paid onto the stack. */
const NO_COLLECTORS = [undefined, undefined, undefined, undefined] as const;

/** A cost in a few words, for the refusal: "2 resources of the same type". */
function describeCost(cost: AbilityCost): string {
  const fixed = typeof cost.resources === "object" && "choose" in cost.resources ? undefined : cost.resources;
  const total = requirementTotal(combineRequirements(fixed, 0));
  if (total === 0) return "an additional cost";
  return `${total} resource${total === 1 ? "" : "s"}${cost.sameResourceType ? " of the same type" : ""}`;
}

/** The refusal of an unpaid change: the cards that add the cost, what each asks, and the engine's own fault. */
export function formChangeCostMessage(
  state: GameState,
  costs: readonly FormChangeCost[],
  to: Form,
  fault: string,
): string {
  const parts = costs.map(
    ({ sourceInstanceId, cost }) => `${displayNameOf(state, sourceInstanceId)} (${describeCost(cost)})`,
  );
  const form = to === "hero" ? "hero" : "alter-ego";
  return `changing to ${form} form has an additional cost: ${parts.join(", ")}: ${fault}`;
}

/** Most exact-size payments tried by `canPayFormChangeCosts` (a cap, not a rule). */
const MAX_EXACT_PAYMENTS = 200;

/**
 * Whether `playerId` could pay these costs right now with some payment a `changeForm` effect's prompt would offer
 * them. Everything they hold is tried first (overpaying is legal, RRG 1.8 "Cost", p. 13), then their hand cards alone
 * (a resource ability can conflict with another), then each payment that generates exactly the total, for a cost
 * that cannot be overpaid.
 *
 * Costs are planned with no picks, so a cost that picks cards ("discard 1 card from your hand") reads as unpayable
 * here: the effect's prompt is a payment and cannot ask for a pick yet (see `executeChangeForm`).
 */
export function canPayFormChangeCosts(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  costs: readonly FormChangeCost[],
): boolean {
  const ctx = createCtx(state, deps);
  const pays = (payment: readonly Payment[]): boolean =>
    !isFault(planFormChangeCosts(ctx, playerId, costs, payment, {}));
  if (pays([])) return true;
  let total = 0;
  const taken = new Map<InstanceId, CostTake>();
  for (const { sourceInstanceId, cost } of costs) {
    const plan = planCost(state, deps, sourceInstanceId, playerId, cost, {}, new Set());
    // A fault of the cost itself (a pick not made, a card already exhausted) is not one a payment can fix.
    if (isFault(plan)) return false;
    total += requirementTotal(plan.requirement);
    for (const [id, how] of plan.spentInPlay ?? NONE_TAKEN) taken.set(id, how);
  }
  const every = paymentsFromOptionIds(
    paymentOptions(ctx, playerId, null, null, false, taken).map((option) => option.optionId),
  );
  // One card is spent once: plainly in `all`, or the way that generates the most (`mostFromEachHandCard`).
  const all = every.filter((payment) => !isWhenSpentUse(payment));
  if (all.length === 0) return false;
  const hand = all.filter((payment) => "fromHand" in payment);
  if (pays(all) || (hand.length > 0 && hand.length < all.length && pays(hand))) return true;
  if (every.length > all.length && pays(mostFromEachHandCard(ctx, playerId, every, null, null))) return true;
  if (total === 0) return false;
  let tried = 0;
  for (const payment of chosenSizePayments(state, deps, playerId, all, { min: total, max: total }, null)) {
    if (pays(payment)) return true;
    if (++tried >= MAX_EXACT_PAYMENTS) break;
  }
  return false;
}
