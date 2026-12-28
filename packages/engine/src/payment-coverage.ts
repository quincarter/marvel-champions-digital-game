/**
 * What a payment had to cover, kept beside the resource abilities it used so a resource ability whose own cost turns
 * out unpaid can be taken back out of it (issue #1235, owner ruling B, 2026-12-06): `PaymentCoverage` is recorded when
 * the payment is priced, and `coverageHolds` is asked again, with the lost resources taken off, once the held cost has
 * resolved (`resource-cost-settle.ts`).
 *
 * The same coverage rules as pricing: `satisfies` for an ordinary cost, `satisfiesPrinted` for a printed-resources one
 * (RRG 1.8 "Printed", p. 35), `payableWithOneType` for "N resources of the same type", `distinctTypeCount` for "N
 * different resources". The requirement is the one the cost took (`paidRequirementOf`): an X or a chosen size included,
 * a Focus reduction applied as priced. Plain data, kept on the stack in the payment's settlement ledger
 * (`settlePayment`).
 */

import type { AbilityId, KeywordName } from "@mc/content";
import type { FrameId, InstanceId, PlayerId } from "./ids.js";
import {
  distinctTypeCount,
  payableWithOneType,
  satisfies,
  satisfiesPrinted,
  TYPED_RESOURCES,
  type PaidTypesRead,
  type ResolvedRequirement,
  type ResourcePool,
  type ResourceType,
  type TypedResource,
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

/**
 * One rule holding every rule in `rules`, for a payment several costs are judged against together (a form change's
 * costs, `planFormChangeCosts`, each checked by `resourceVars` on the one pool against the costs' total). Each field is
 * its own test in `coverageHolds`, and each test only gets harder as its number grows (`payableWithOneType` needs N of
 * one type, `distinctTypeCount` N types), so the strictest of each (printed if any is, the largest same-type and
 * different-types counts) holds exactly when every rule does. Undefined when none sets anything.
 */
export function mergeCoverageRules(rules: readonly (CoverageRule | undefined)[]): CoverageRule | undefined {
  const most = (values: readonly (number | undefined)[]): number | undefined => {
    const set = values.filter((value): value is number => value !== undefined);
    return set.length > 0 ? Math.max(...set) : undefined;
  };
  const sameType = most(rules.map((rule) => rule?.sameType));
  const distinctTypes = most(rules.map((rule) => rule?.distinctTypes));
  const merged: CoverageRule = {
    ...(rules.some((rule) => rule?.printed) ? { printed: true as const } : {}),
    ...(sameType !== undefined ? { sameType } : {}),
    ...(distinctTypes !== undefined ? { distinctTypes } : {}),
  };
  return Object.keys(merged).length > 0 ? merged : undefined;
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
   * The cards the action's own costs take that are not spent yet as the payment settles (`EffectSpec
   * spendResources.taken`: the character thwarting a scheme with an additional cost), which cannot pay a shortfall's
   * cover either. Absent: none.
   */
  readonly taken?: readonly InstanceId[];
  /** Resource abilities those costs use up (`EffectSpec spendResources.usedUp`), kept from a cover for the same reason. */
  readonly usedUp?: readonly string[];
  /**
   * For a "spend resources" effect's payment (`executeSpendResources`): left unpaid, these deltas are added to the
   * effect's own frame vars (`<bind>.made` back to 0, an X back to 0) instead of marking it `COST_NOT_PAID_VAR`, so the
   * text that reads whether the spend was made reads that it was not. Absent: the frame is marked unpaid.
   */
  readonly onUnpaid?: Readonly<Record<string, number>>;
  /**
   * A payment priced for a card a keyword could reduce ("If you pay for a card using only Focus resources, reduce its
   * resource cost by 1"; `pricePlay`'s `withReduced`): `requirement` above is then the full one, which the whole
   * payment may meet, and this is the reduced one, which only the sources with `keyword` (`pool`, empty when none paid)
   * may meet. What finally pays decides (`resource-cost-settle.ts`, `reducedHolds`): a lost source with the keyword
   * comes off this pool, and a shortfall's cover with it joins it.
   */
  readonly reduced?: {
    readonly keyword: KeywordName;
    readonly pool: ResourcePool;
    readonly requirement: ResolvedRequirement;
    /**
     * The allocation the payment was priced with (`KeywordAllocation`, the player's declaration or the default): the
     * keyword sources at the reduced cost, or every source at the full cost. It stands while it still holds.
     */
    readonly allocation: "reduced" | "full";
  };
  /**
   * "Spend 3 Focus resources →" (`AbilityCost.resourcesWithKeyword`): only the sources with `keyword` pay the cost
   * (`keywordCostFault`), so it holds while they (`pool`, as priced), less those lost and with a cover's sources with
   * the keyword, meet `requirement` under `rule`. Anything else in the payment is overpaid.
   */
  readonly restrictedTo?: {
    readonly keyword: KeywordName;
    readonly pool: ResourcePool;
  };
  /**
   * What the paid-for frame's own reading of its payment is worked out from (`resourceVars`, `settlePaidTypes`), so it
   * is read again from the resources that finally pay once a source is lost or a shortfall covered
   * (`resource-cost-settle.ts`, `repricedPaymentVars`): everything generated (`generated`, the overpay-only resources
   * included), the types only this payment may be spent as (`only`), the readers of the paid types (`reads`), the
   * wilds as the command declared them (`wildAs`), and the cards that paid as priced (`paidCards`, `paidInPlayCards`:
   * `cardsThatPaid`, `cardsInPlayThatPaid`), absent where the frame does not read them; `readsSources` when the frame
   * reads what each resource ability generated (`paid.ability.<id>`, `paymentSourceVars`). Absent for a payment whose
   * frame reads none of it (a "spend resources" effect's, a basic power's, a form change's).
   */
  readonly repricing?: {
    readonly generated: ResourcePool;
    readonly only: readonly TypedResource[];
    readonly reads: readonly PaidTypesRead[];
    readonly wildAs?: readonly ResourceType[];
    readonly paidCards?: readonly PaidCardRecord[];
    readonly paidInPlayCards?: readonly InstanceId[];
    readonly readsSources?: true;
  };
  /** Everything the payment generated that could pay (overpay-only resources left out), as priced. */
  readonly pool: ResourcePool;
  /** The resources the cost took (`paidRequirementOf`). */
  readonly requirement: ResolvedRequirement;
  readonly rule?: CoverageRule;
}

/**
 * One resource ability used in a payment, as its settlement ledger (`settlePayment`, `resource-cost-settle.ts`) keeps
 * it: what it generated (`pool`), whether that counts as generated for "after you generate resources"
 * (`resourcesGenerated`; a counter spent as if it were a resource does not), whether it has effects of its own to
 * resolve once its cost is paid, and the keywords its card had when it was used (Focus).
 */
export interface ResourceUseRecord {
  readonly instanceId: InstanceId;
  readonly abilityId: AbilityId;
  readonly spender: PlayerId;
  readonly pool: ResourcePool;
  /** What the ability generated before any multiplier of the payment (`paid.ability.<abilityId>`). */
  readonly abilityAmount: number;
  /** A "When you spend this card" use, on a card spent from hand (`Payment.whenSpent`), not a card in play's. */
  readonly spentFromHand: boolean;
  /**
   * Whether what it generated counts toward the paying pool (`PaymentCoverage.pool`): false for a resource that can
   * only be overpaid (`overpayOnlyPool`), which pricing left out of that pool, so its loss leaves the coverage as it is.
   */
  readonly paysCost: boolean;
  /** Whether its card can be among the cards in play that paid (`mayPayInPlay`), read before paying. */
  readonly mayPayInPlay: boolean;
  readonly generates: boolean;
  readonly hasEffects: boolean;
  readonly keywords: readonly KeywordName[];
}

/** How many resources one player generated in a payment (`resourcesGenerated`; docs/phase7-wave5.md §3.25). */
export interface GeneratedAmount {
  readonly playerId: PlayerId;
  readonly amount: number;
}

/**
 * A card spent from a hand (or as if from one) in a payment, as its ledger keeps it: what spending it generated by the
 * rules of spending a card (its printed resources, any doubling; a "When you spend this card" use's resources are its
 * `ResourceUseRecord`'s), and the keywords it had as it was spent (Focus). Read before the card left the hand.
 */
export interface PaidCardSource {
  readonly instanceId: InstanceId;
  /** Its card type as read in hand (`cardTypeOf`); null for none `paid.cards` counts. */
  readonly type: string | null;
  readonly pool: ResourcePool;
  readonly keywords: readonly KeywordName[];
}

/** A card among the ones that paid (`paid.cards`, `cardsThatPaid`), with its card type as read in hand. */
export interface PaidCardRecord {
  readonly instanceId: InstanceId;
  readonly type: string;
}

/**
 * A shortfall's cover, as the ledger keeps it: what it generated, the part from sources with each keyword, and the
 * cards of it that paid (`cardsThatPaid`, `cardsInPlayThatPaid`, judged against the payment with the cover in it).
 */
export interface CoverRecord {
  readonly pool: ResourcePool;
  readonly byKeyword: Readonly<Partial<Record<KeywordName, ResourcePool>>>;
  readonly paidCards: readonly PaidCardRecord[];
  readonly paidInPlayCards: readonly InstanceId[];
  /** What the cover's sources generated that can only be overpaid (`overpayOnlyPool`): no part of `pool`. */
  readonly overpayOnly: ResourcePool;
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
