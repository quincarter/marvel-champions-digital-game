/**
 * What a payment had to cover, kept beside the resource abilities it used so a resource ability whose own cost turns
 * out unpaid can be taken back out of it (issue #1235, owner ruling B, 2026-12-06): `PaymentCoverage` is recorded when
 * the payment is priced, and `coverageHolds` is asked again, with the lost resources taken off, once the held cost has
 * resolved (`resource-cost-settle.ts`).
 *
 * The same coverage rules as pricing: `satisfies` for an ordinary cost, `satisfiesPrinted` for a printed-resources one
 * (RRG 1.8 "Printed", p. 35), `payableWithOneType` for "N resources of the same type", `distinctTypeCount` for "N
 * different resources". The requirement is the one the cost took (`paidRequirementOf`): an X or a chosen size included,
 * a Focus reduction applied as priced. Plain data, kept on the stack in the settle step.
 */

import type { KeywordName } from "@mc/content";
import type { FrameId, InstanceId, PlayerId } from "./ids.js";
import {
  addPools,
  distinctTypeCount,
  payableWithOneType,
  RESOURCE_TYPES,
  satisfies,
  satisfiesPrinted,
  TYPED_RESOURCES,
  type ResolvedRequirement,
  type ResourcePool,
} from "./resources.js";

/** The rule a cost's resources are judged by beyond `satisfies`, as `resourceVars` judges them when priced. */
export interface CoverageRule {
  /** "Spend N printed resources": no wild backfills a typed slot (`AbilityCost.printedResourcesOnly`). */
  readonly printed?: true;
  /** "Spend N resources of the same type" (`AbilityCost.sameResourceType`): N of them one type. */
  readonly sameType?: number;
  /** "Spend N different resources" (`AbilityCost.distinctResourceTypes`). */
  readonly distinctTypes?: number;
}

/** What a payment covered when it was priced, and the frame it paid for (marked unpaid if it no longer does). */
export interface PaymentCoverage {
  /** The card or ability's frame the payment paid for: a `playCard` or an `ability` frame. */
  readonly frameId: FrameId;
  /** The card paid for, which "while paying for X" resources are priced against (`priceOf`). */
  readonly payingFor: InstanceId | null;
  readonly purpose: "playCard" | "ability" | "effect";
  /**
   * The player paying (`announceResourcesSpent`'s), who is asked to cover a shortfall and pays it: in an alliance
   * payment another player's resource ability may be the one that failed. Absent until announced.
   */
  readonly payer?: PlayerId;
  /**
   * For a "spend resources" effect's payment (`executeSpendResources`): left unpaid, these deltas are added to the
   * effect's own frame vars (`<bind>.made` back to 0, an X back to 0) instead of marking it `COST_NOT_PAID_VAR`, so the
   * text that reads whether the spend was made reads that it was not. Absent: the frame is marked unpaid.
   */
  readonly onUnpaid?: Readonly<Record<string, number>>;
  /**
   * The name the running tallies on the paid-for frame are kept under (`talliesOf`): a "spend resources" effect's bind,
   * since its frame is an effects frame that can hold several spends (two in one text, a loop's passes), each with its
   * own tallies, cleared when the next spend of that bind is made (`withoutTallies`). Absent: one payment per frame.
   */
  readonly tallyKey?: string;
  /**
   * A payment priced with a keyword's reduction ("If you pay for a card using only Focus resources, reduce its resource
   * cost by 1"; the "reduced" allocation of `pricePlay`): `requirement` above is then the full one, which the whole
   * payment may meet, and this is the reduced one, which only the sources with `keyword` (`pool`) may meet. A lost
   * source named in `sources` (`<instanceId>:<abilityId>`) comes off this pool too, and a shortfall's cover with the
   * keyword joins it (`Tallies.coveredKeyword`): the reduction is judged again on what finally pays
   * (`resource-cost-settle.ts`, `reducedHolds`).
   */
  readonly reduced?: {
    readonly keyword: KeywordName;
    readonly pool: ResourcePool;
    readonly requirement: ResolvedRequirement;
    readonly sources: readonly string[];
  };
  /** Everything the payment generated that could pay (overpay-only resources left out), as priced. */
  readonly pool: ResourcePool;
  /** The resources the cost took (`paidRequirementOf`). */
  readonly requirement: ResolvedRequirement;
  readonly rule?: CoverageRule;
}

/**
 * The paid-for frame's running tallies, by resource type: `lost`, resources lost to unpaid resource-ability costs;
 * `lostKeyword`, the same for the keyword sources alone (`PaymentCoverage.reduced`); `covered`, those paid to cover a
 * shortfall; `coveredKeyword`, the part of those from sources with the reduction's keyword. `unpaid` is set on a frame
 * left unpaid through `PaymentCoverage.onUnpaid`, so a later failed source of the same payment does nothing more. Kept
 * under `PaymentCoverage.tallyKey` when it has one.
 */
export interface Tallies {
  readonly lost: (type: string) => string;
  readonly lostKeyword: (type: string) => string;
  readonly covered: (type: string) => string;
  readonly coveredKeyword: (type: string) => string;
  readonly unpaid: string;
}

const TALLY_PREFIXES = ["cost.lost.", "cost.lostKeyword.", "cost.covered.", "cost.coveredKeyword."] as const;
const UNPAID_TALLY = "cost.shortfallUnpaid";

export function talliesOf(coverage: Pick<PaymentCoverage, "tallyKey">): Tallies {
  const key = coverage.tallyKey === undefined ? "" : `${coverage.tallyKey}.`;
  return {
    lost: (type) => `${TALLY_PREFIXES[0]}${key}${type}`,
    lostKeyword: (type) => `${TALLY_PREFIXES[1]}${key}${type}`,
    covered: (type) => `${TALLY_PREFIXES[2]}${key}${type}`,
    coveredKeyword: (type) => `${TALLY_PREFIXES[3]}${key}${type}`,
    unpaid: coverage.tallyKey === undefined ? UNPAID_TALLY : `${UNPAID_TALLY}.${coverage.tallyKey}`,
  };
}

/**
 * `vars` without the tallies kept under `key`: a new spend of that bind starts its own (`PaymentCoverage.tallyKey`).
 */
export function withoutTallies(vars: Readonly<Record<string, number>>, key: string): Record<string, number> {
  const tallies = talliesOf({ tallyKey: key });
  const names = new Set([
    tallies.unpaid,
    ...RESOURCE_TYPES.flatMap((type) => [
      tallies.lost(type),
      tallies.lostKeyword(type),
      tallies.covered(type),
      tallies.coveredKeyword(type),
    ]),
  ]);
  return Object.fromEntries(Object.entries(vars).filter(([name]) => !names.has(name)));
}

/** The key a resource ability use is named by in `PaymentCoverage.reduced.sources`. */
export const resourceUseKey = (instanceId: string, abilityId: string): string => `${instanceId}:${abilityId}`;

/** A pool read from a frame's tally vars (`Tallies`). */
export const poolFromVars = (vars: Readonly<Record<string, number>>, name: (type: string) => string): ResourcePool => ({
  physical: vars[name("physical")] ?? 0,
  mental: vars[name("mental")] ?? 0,
  energy: vars[name("energy")] ?? 0,
  wild: vars[name("wild")] ?? 0,
});

/** A pool as tally vars, to add to a frame's (`addFrameVars` adds each as a delta). */
export function poolAsVars(pool: ResourcePool, name: (type: string) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const type of RESOURCE_TYPES) if (pool[type] > 0) out[name(type)] = pool[type];
  return out;
}

/**
 * `pool` less `lost`, each type never below 0. A lost type the pool no longer holds as itself was counted as a wild
 * the payer declared as it; those come off the wilds.
 */
export function withoutLost(pool: ResourcePool, lost: ResourcePool): ResourcePool {
  const out = { ...pool };
  let fromWilds = 0;
  for (const type of TYPED_RESOURCES) {
    const off = Math.min(out[type], lost[type]);
    out[type] -= off;
    fromWilds += lost[type] - off;
  }
  out.wild = Math.max(0, out.wild - lost.wild - fromWilds);
  return out;
}

/**
 * What the payment holds now: as priced plus what covered a shortfall, less what was lost (a covering source can be
 * lost in turn, so the loss comes off both).
 */
export const poolNow = (coverage: PaymentCoverage, lost: ResourcePool, covered: ResourcePool): ResourcePool =>
  withoutLost(addPools(coverage.pool, covered), lost);

/** Whether `pool` still pays `coverage`'s requirement under its rule, as pricing judged it. */
export function coverageHolds(pool: ResourcePool, coverage: Pick<PaymentCoverage, "requirement" | "rule">): boolean {
  const { requirement, rule } = coverage;
  if (rule?.printed ? !satisfiesPrinted(pool, requirement) : !satisfies(pool, requirement)) return false;
  if (rule?.sameType !== undefined && !payableWithOneType(pool, rule.sameType, requirement)) return false;
  if (rule?.distinctTypes !== undefined && distinctTypeCount(pool) < rule.distinctTypes) return false;
  return true;
}

/**
 * The part of `requirement` that `pool` leaves unpaid, filled as `satisfies` fills it: wild slots from wilds, typed
 * slots from their own type, the wilds left over backfilling typed slots, and what remains toward the generic part.
 * What the shortfall prompt asks for (`spendResources.requirement`); the answer itself is judged by `coverageHolds` on
 * the whole pool, so a rule this cannot express (same type, different types, printed) is still applied.
 */
export function residualRequirement(pool: ResourcePool, requirement: ResolvedRequirement): ResolvedRequirement {
  let wilds = pool.wild;
  const wildSlots = requirement.wild ?? 0;
  const wildLeft = Math.max(0, wildSlots - wilds);
  wilds = Math.max(0, wilds - wildSlots);
  const typedLeft: Record<string, number> = {};
  let spare = 0;
  for (const type of TYPED_RESOURCES) {
    typedLeft[type] = Math.max(0, requirement[type] - pool[type]);
    spare += Math.max(0, pool[type] - requirement[type]);
  }
  for (const type of TYPED_RESOURCES) {
    const fill = Math.min(wilds, typedLeft[type]!);
    typedLeft[type] = typedLeft[type]! - fill;
    wilds -= fill;
  }
  spare += wilds;
  const generic = Math.max(0, requirement.generic - spare);
  return {
    generic,
    physical: typedLeft.physical!,
    mental: typedLeft.mental!,
    energy: typedLeft.energy!,
    ...(wildLeft > 0 ? { wild: wildLeft } : {}),
  };
}
