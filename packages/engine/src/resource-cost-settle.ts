/**
 * The `settleResourceCost` step (issue #1235): a resource ability's own cost, held and resolved above the card or
 * ability its payment is for (`announceResourcesSpent`), turned out unpaid.
 *
 * RRG 1.8 "Cost" p.14: a take-damage cost is unpaid if any damage is prevented (resource not generated); a deal-damage
 * cost stays paid (FFG 2026-06-25 R6, 2026-07-09 R2). The same holds for a status card a replacement keeps from being
 * given and threat not removed: the cost was not paid, so the ability's effect, generating its resources, did not
 * happen. A deal-damage cost never marks this step (`pickedCostDamageEffects` is never settled).
 *
 * What then happens to the payment is an engine interpretation, not an official ruling (owner ruling B, 2026-12-06):
 * the failed ability does not end the payment. Its resources come off it (a running `cost.lost.<type>` tally on the
 * frame paid for, so several failing sources add up). If what is left still covers the cost (`coverageHolds`, the
 * pricing rules), the play or ability goes on. If not, the payment stays open: the payer may cover the shortfall from
 * other legal sources (a `spendResources` choice with `shortfall`), whose resources join a `cost.covered.<type>` tally.
 * Only if they cannot or decline is the frame paid for marked unpaid (`COST_NOT_PAID_VAR`): a card is not played
 * (`abandonUnpaidPlay`), an ability's effects do not resolve, and nothing spent is refunded and responses that resolved
 * stand (#1217 A).
 */

import {
  announceResourcesSpent,
  paymentOptions,
  paymentsFromOptionIds,
  payPayment,
  priceOrNull,
  resourceUseKeysOf,
} from "./actions.js";
import type { Payment } from "./commands.js";
import { COST_NOT_PAID_VAR, markCostNotPaid } from "./cost-damage.js";
import { type Ctx, emit, requestChoice, setFrame } from "./ctx.js";
import type { PlayerId } from "./ids.js";
import { sourcesWithKeyword } from "./keyword-resources.js";
import { canPaySpend } from "./payable.js";
import {
  coverageHolds,
  type PaymentCoverage,
  poolAsVars,
  poolFromVars,
  poolNow,
  residualRequirement,
  resourceUseKey,
  talliesOf,
  withoutLost,
} from "./payment-coverage.js";
import { addFrameVars, type Frame } from "./resolve/frames.js";
import { addPools, EMPTY_POOL, requirementTotal, type ResolvedRequirement, type ResourcePool } from "./resources.js";
import type { EffectSpec } from "./spec.js";

/** This step's own var: the shortfall prompt was asked, so the loss is already on the tally. */
const ASKED_VAR = "_shortfall.asked";

type SettleEffect = Extract<EffectSpec, { kind: "settleResourceCost" }>;

export function executeSettleResourceCost(ctx: Ctx, frame: Frame<"effects">, effect: SettleEffect): void {
  const finish = (): void => setFrame(ctx, { ...frame, answer: null, cursor: frame.cursor + 1 });
  if ((frame.vars[ASKED_VAR] ?? 0) > 0) return settleShortfall(ctx, frame, effect, finish);
  if ((frame.vars[COST_NOT_PAID_VAR] ?? 0) === 0) return finish();
  const spender = frame.controllerId;
  const { coverage } = effect;
  const playerId = coverage?.payer ?? spender;
  const paidFor = coverage ? frameVarsOf(ctx, coverage) : undefined;
  // Tracked by nothing, or what it paid for is gone or already unpaid: the loss is only logged.
  const tallies = coverage ? talliesOf(coverage) : null;
  const alreadyUnpaid =
    (paidFor?.[COST_NOT_PAID_VAR] ?? 0) > 0 || (tallies !== null && (paidFor?.[tallies.unpaid] ?? 0) > 0);
  if (!coverage || !tallies || !paidFor || alreadyUnpaid || playerId === null || spender === null) {
    if (spender !== null) lostLogged(ctx, effect, spender, coverage, null);
    return finish();
  }
  const keyword = coverage.reduced?.sources.includes(resourceUseKey(effect.instanceId, effect.abilityId)) === true;
  addFrameVars(ctx, coverage.frameId, {
    ...poolAsVars(effect.pool, tallies.lost),
    ...(keyword ? poolAsVars(effect.pool, tallies.lostKeyword) : {}),
    ...paidVarDeltas(coverage, paidFor, effect.pool, -1),
  });
  const now = poolStanding(ctx, coverage);
  const holds = coverageHolds(now, coverage) || reducedHolds(ctx, coverage, EMPTY_POOL);
  lostLogged(ctx, effect, spender, coverage, holds);
  if (holds) return finish();
  const owed = residualRequirement(now, coverage.requirement);
  const options = paymentOptions(ctx, playerId, coverage.payingFor);
  // Asked only when something the payer holds covers it, judged as the answer will be: with what is left, under the
  // cost's rule (same type, different types, printed), and with a keyword reduction judged again with the cover.
  const keywordCovers = (_pool: ResourcePool, payment: readonly Payment[]): boolean =>
    reducedHolds(ctx, coverage, keywordPart(ctx, playerId, coverage, payment));
  const covers = (pool: ResourcePool, payment: readonly Payment[]): boolean =>
    coverageHolds(addPools(now, pool), coverage) || keywordCovers(pool, payment);
  if (options.length === 0 || !canPaySpend(ctx.state, ctx.deps, playerId, owed, 0, coverage.payingFor, covers)) {
    shortfallLogged(ctx, playerId, coverage, false, EMPTY_POOL);
    leaveUnpaid(ctx, coverage);
    return finish();
  }
  // The prompt names the smaller amount a keyword cover owes, when the payer holds such a cover: at least 1 when no
  // keyword resource is left paying, as the reduction needs one even at a reduced cost of 0 (`reducedHolds`).
  const keywordOwed = coverage.reduced ? keywordResidual(ctx, coverage, coverage.reduced.requirement) : null;
  const asked =
    keywordOwed && canPaySpend(ctx.state, ctx.deps, playerId, keywordOwed, 0, coverage.payingFor, keywordCovers)
      ? keywordOwed
      : owed;
  setFrame(ctx, { ...frame, answer: null, vars: { ...frame.vars, [ASKED_VAR]: 1 } });
  requestChoice(ctx, {
    playerId,
    prompt: {
      kind: "spendResources",
      requirement: asked,
      shortfall: { payingFor: coverage.payingFor, lost: effect.pool },
    },
    options,
    minSelections: 0,
    maxSelections: options.length,
    frameId: frame.frameId,
  });
}

/**
 * The shortfall prompt's answer: a payment that, with what is left, covers the cost is spent; anything else declines.
 */
function settleShortfall(ctx: Ctx, frame: Frame<"effects">, effect: SettleEffect, finish: () => void): void {
  const { coverage } = effect;
  const playerId = coverage?.payer ?? frame.controllerId;
  if (!coverage || playerId === null) return finish();
  const payment = paymentsFromOptionIds(frame.answer ?? []);
  const pool = payment.length > 0 ? priceOrNull(ctx, playerId, payment, null, coverage.payingFor) : null;
  const keyword = pool !== null ? keywordPart(ctx, playerId, coverage, payment) : EMPTY_POOL;
  const covers =
    pool !== null &&
    (coverageHolds(addPools(poolStanding(ctx, coverage), pool), coverage) || reducedHolds(ctx, coverage, keyword));
  finish();
  shortfallLogged(ctx, playerId, coverage, covers, covers && pool ? pool : EMPTY_POOL);
  if (!covers || !pool) {
    leaveUnpaid(ctx, coverage);
    return;
  }
  const paidForVars = frameVarsOf(ctx, coverage) ?? {};
  addFrameVars(ctx, coverage.frameId, {
    ...poolAsVars(pool, talliesOf(coverage).covered),
    ...poolAsVars(keyword, talliesOf(coverage).coveredKeyword),
    ...paidVarDeltas(coverage, paidForVars, pool, 1),
  });
  // Paid as any payment is: its own resource abilities' costs are held and settled against the same coverage, so one
  // of them failing in turn takes its resources off again, a keyword source's off the keyword sources too.
  const spent = payPayment(ctx, playerId, payment, coverage.payingFor);
  const { reduced } = coverage;
  const keywordUses = reduced
    ? resourceUseKeysOf(sourcesWithKeyword(ctx.state, ctx.deps, payment, reduced.keyword))
    : [];
  const announced: PaymentCoverage =
    reduced && keywordUses.length > 0
      ? { ...coverage, reduced: { ...reduced, sources: [...reduced.sources, ...keywordUses] } }
      : coverage;
  announceResourcesSpent(ctx, playerId, spent, coverage.payingFor, coverage.purpose, announced);
}

/**
 * The payment ultimately failed: the frame it paid for is marked unpaid (a card is not played, an ability's effects do
 * not resolve, a basic power or change of form does not happen), or a "spend resources" effect reads it was not made.
 */
function leaveUnpaid(ctx: Ctx, coverage: PaymentCoverage): void {
  if (!coverage.onUnpaid) return markCostNotPaid(ctx, coverage.frameId);
  addFrameVars(ctx, coverage.frameId, { ...coverage.onUnpaid, [talliesOf(coverage).unpaid]: 1 });
}

/**
 * What the frame's own reading of its payment (`paid.<type>`, `paid.total`, `overpaid.total`: `resourceVars`) gains or
 * loses with `pool`: what was lost was not generated, and what covered the shortfall was. Only for a frame that reads
 * them; `paid.count`, the resources the cost took, does not change. The per-type `overpaid.<type>` and a declared
 * wild's `paid.as.<type>` are not re-read.
 */
function paidVarDeltas(
  coverage: PaymentCoverage,
  vars: Readonly<Record<string, number>>,
  pool: ResourcePool,
  sign: 1 | -1,
): Record<string, number> {
  // A "spend resources" effect's frame may carry its ability's own `paid.*` vars, which this spend did not pay.
  if (coverage.onUnpaid || vars["paid.total"] === undefined) return {};
  const total = pool.physical + pool.mental + pool.energy + pool.wild;
  const out: Record<string, number> = { "paid.total": sign * total };
  if (vars["overpaid.total"] !== undefined) out["overpaid.total"] = sign * total;
  for (const type of ["physical", "mental", "energy", "wild"] as const)
    if (pool[type] > 0) out[`paid.${type}`] = sign * pool[type];
  return out;
}

/** The vars of the frame `coverage` paid for, or undefined once it is off the stack. */
function frameVarsOf(ctx: Ctx, coverage: PaymentCoverage): Readonly<Record<string, number>> | undefined {
  const frame = ctx.state.stack.find((entry) => entry.frameId === coverage.frameId);
  return frame && "vars" in frame ? frame.vars : undefined;
}

// Focus after a failed resource ability (#1235 B): the failed source generated nothing, so "only Focus" and the
// reduction are re-judged on the resources that finally pay, the cover included (RRG v1.8 "Cost" p.13: overpaid
// resources "were not paid for that cost"; "Initiating Abilities" p.24 steps 3-5; FFG ruling #187 Drop Kick: paid vs
// overpaid is declared over the whole payment step). Focus is community content (brainstorm-dh), so this is an engine
// reading.
//
// So the reduced cost holds while the keyword sources that pay, those left and a cover's with the keyword
// (`extraKeyword`), meet the reduced requirement: a Focus cover keeps the reduced cost, and anything else paid beside
// them, a spare already overpaid or a cover's other resources, is overpaid. Failing that, the payment is judged on its
// whole against the full cost (`coverageHolds` on `PaymentCoverage.requirement`), so a non-Focus resource that counts
// toward the cost brings the full cost back.
function reducedHolds(ctx: Ctx, coverage: PaymentCoverage, extraKeyword: ResourcePool): boolean {
  const { reduced } = coverage;
  if (!reduced) return false;
  const left = reducedLeft(ctx, coverage, extraKeyword);
  // No keyword resource left paying is no payment "using only Focus resources" (`keywordsOfEverySource`: an empty
  // payment has no keyword), even when the reduced cost is 0.
  if (left.physical + left.mental + left.energy + left.wild === 0) return false;
  return coverageHolds(left, { requirement: reduced.requirement, ...(coverage.rule ? { rule: coverage.rule } : {}) });
}

/** What a keyword cover owes toward the reduced `requirement`: 1 at least while no keyword resource is left paying. */
function keywordResidual(ctx: Ctx, coverage: PaymentCoverage, requirement: ResolvedRequirement): ResolvedRequirement {
  const left = reducedLeft(ctx, coverage, EMPTY_POOL);
  const owed = residualRequirement(left, requirement);
  const leftTotal = left.physical + left.mental + left.energy + left.wild;
  return leftTotal === 0 && requirementTotal(owed) === 0 ? { ...owed, generic: 1 } : owed;
}

/** The keyword sources' resources that pay now: as priced, less those lost, plus the keyword covers and `extra`. */
function reducedLeft(ctx: Ctx, coverage: PaymentCoverage, extra: ResourcePool): ResourcePool {
  const reduced = coverage.reduced;
  if (!reduced) return EMPTY_POOL;
  const vars = frameVarsOf(ctx, coverage) ?? {};
  const tallies = talliesOf(coverage);
  const covered = addPools(poolFromVars(vars, tallies.coveredKeyword), extra);
  return withoutLost(addPools(reduced.pool, covered), poolFromVars(vars, tallies.lostKeyword));
}

/** What the sources of a shortfall's `payment` with the reduction's keyword generate (none without a reduction). */
function keywordPart(
  ctx: Ctx,
  playerId: PlayerId,
  coverage: PaymentCoverage,
  payment: readonly Payment[],
): ResourcePool {
  if (!coverage.reduced) return EMPTY_POOL;
  const subset = sourcesWithKeyword(ctx.state, ctx.deps, payment, coverage.reduced.keyword);
  if (subset.length === 0) return EMPTY_POOL;
  return priceOrNull(ctx, playerId, subset, null, coverage.payingFor) ?? EMPTY_POOL;
}

/** What the payment for `coverage`'s frame holds now: as priced, less the lost tally, plus the covered tally. */
function poolStanding(ctx: Ctx, coverage: PaymentCoverage): ResourcePool {
  const vars = frameVarsOf(ctx, coverage) ?? {};
  const tallies = talliesOf(coverage);
  return poolNow(coverage, poolFromVars(vars, tallies.lost), poolFromVars(vars, tallies.covered));
}

function lostLogged(
  ctx: Ctx,
  effect: SettleEffect,
  playerId: PlayerId,
  coverage: PaymentCoverage | null,
  stillCovered: boolean | null,
): void {
  emit(ctx, {
    type: "resourceCostNotPaid",
    playerId,
    instanceId: effect.instanceId,
    abilityId: effect.abilityId,
    lost: effect.pool,
    payingForInstanceId: coverage?.payingFor ?? null,
    stillCovered,
  });
}

function shortfallLogged(
  ctx: Ctx,
  playerId: PlayerId,
  coverage: PaymentCoverage,
  covered: boolean,
  pool: ResourcePool,
): void {
  emit(ctx, {
    type: "paymentShortfallSettled",
    playerId,
    payingForInstanceId: coverage.payingFor,
    covered,
    pool,
  });
}
