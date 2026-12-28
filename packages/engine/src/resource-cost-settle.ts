/**
 * The settlement of a payment whose resource abilities' own costs are still to resolve (issue #1235): one lifecycle per
 * payment, kept on the stack as its `settlePayment` step (the ledger), pushed by `announceResourcesSpent` beneath those
 * held costs and above the card or ability paid for.
 *
 * RRG 1.8 "Cost" p.14: a take-damage cost is unpaid if any damage is prevented (resource not generated); a deal-damage
 * cost stays paid (FFG 2026-06-25 R6, 2026-07-09 R2). The same holds for a status card a replacement keeps from being
 * given and threat not removed: the cost was not paid, so the ability's effect, generating its resources, did not
 * happen, nor did any other effect of that ability. A deal-damage cost never marks a use failed (`pickedCostDamageEffects`
 * is never settled).
 *
 * The ledger keeps together, for each resource ability used (`ResourceUseRecord`), what it generated, whether its cost
 * was paid (`settleResourceCost` records a failure as `use.failed.<index>`), the keywords its card had and whether it
 * has effects of its own; and, for the payment, its spending announcements, what each player generated and the covers
 * paid for a shortfall. Nothing that depends on a use's cost happens before the ledger settles: the use's own effects,
 * the payment's `resourcesGenerated` announcements, and the paid-for frame's reading of what was paid. Once the held
 * costs have resolved the ledger:
 *
 * 1. takes each failed use's resources off the payment and logs it (`resourceCostNotPaid`);
 * 2. judges the payment again from what is left with the covers (`coverageHolds`, the pricing rules; the keyword rules
 *    `reducedHolds` and `PaymentCoverage.restrictedTo`);
 * 3. short, asks the payer to cover the shortfall from other sources (a `spendResources` choice with `shortfall`); a
 *    cover is paid and joins the ledger, its own held costs pushed above it, and the ledger judges again once they have
 *    resolved. Declined or impossible, the frame paid for is left unpaid (`COST_NOT_PAID_VAR`): a card is not played
 *    (`abandonUnpaidPlay`), an ability's effects do not resolve;
 * 4. covered, reads the paid-for frame's `paid.*` / `overpaid.*` / `paid.as.*` / `paid.onlyKeyword.*` vars and its
 *    paid cards (`paid.cards`, `paid.cards.<type>`, `paid.inPlayCards`) again from what finally paid (`reprice`);
 * 5. pushes, as `announceResourcesSpent` would have, the effects of the uses whose costs were paid (a failed use's
 *    never resolve) and the payment's announcements, built once from everything spent, a cover included: its
 *    `resourcesSpent` and `resourcesGenerated` for what each player finally generated (none for a use that generated
 *    nothing).
 *
 * What happens to the payment is an engine interpretation, not an official ruling (owner ruling B, 2026-12-06): the
 * failed ability does not end the payment; what was spent stays spent and responses that already resolved stand
 * (#1217 A). The engine's readings where the ruling is silent are recorded where they are applied: `complete` (an
 * abandoned play still resolves the effects of uses whose costs were paid; a cover joins the payment's one
 * `resourcesSpent` / `resourcesGenerated` occurrence), `reprice` (an X keeps the value the player gave it; a failed
 * source is not a card that paid).
 */

import type { KeywordName } from "@mc/content";
import {
  addGenerated,
  cardsInPlayThatPaid,
  cardsThatPaid,
  overpayOnlyPool,
  paidCardRecords,
  paidCardTypeVars,
  paymentSheetOptions,
  resourceAbilityKey,
  paymentsFromOptionIds,
  payPayment,
  priceOrNull,
  pushHeldCostSteps,
  pushPaymentAnnouncements,
  pushResourceAbilityEffects,
  repricedPaymentVars,
  resourcesGeneratedEvents,
  savedOnPrintedCost,
  spentAnnouncements,
  takenAs,
} from "./actions.js";
import type { Payment } from "./commands.js";
import { COST_NOT_PAID_VAR, markCostNotPaid } from "./cost-damage.js";
import { EACH_PLAYER_DISCARD_SLOT, eachPlayerAsksShortFault, type EachPlayerDiscardAsk } from "./each-player-cost.js";
import { type Ctx, emit, requestChoice, setFrame, updateFrame } from "./ctx.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { PAID_ONLY_KEYWORD_PREFIX, sourcesWithKeyword } from "./keyword-resources.js";
import { canPaySpend, spendCover } from "./payable.js";
import {
  type CoverRecord,
  coverageHolds,
  type PaidCardRecord,
  type PaymentCoverage,
  residualRequirement,
  type ResourceUseRecord,
  withoutLost,
} from "./payment-coverage.js";
import { revertAbilityUse } from "./resolve/ability.js";
import { addFrameVars, type Frame } from "./resolve/frames.js";
import {
  addPools,
  canBePaidFor,
  EMPTY_POOL,
  poolTotal,
  requirementTotal,
  type ResolvedRequirement,
  type ResourcePool,
} from "./resources.js";
import type { EffectSpec } from "./spec.js";
import { type Bindings, PAID_CARDS_SLOT, PAID_IN_PLAY_CARDS_SLOT } from "./stack.js";

/** The ledger's var: the shortfall prompt was asked, so its answer is read next. */
const ASKED_VAR = "_shortfall.asked";
/** The ledger's var: use `index`'s cost was not paid (`settleResourceCost`). */
const failedVar = (index: number): string => `use.failed.${index}`;
/** The prefix of the `paid.ability.<abilityId>` vars (`paymentSourceVars`). */
const PAID_ABILITY_PREFIX = "paid.ability.";
/** The ledger's var: use `index`'s loss is logged. */
const loggedVar = (index: number): string => `use.logged.${index}`;

type UseSettleEffect = Extract<EffectSpec, { kind: "settleResourceCost" }>;

/** What pays a cost now (`Ledger.paying`). */
interface Paying {
  readonly pool: ResourcePool;
  readonly requirement: ResolvedRequirement;
  /** The keyword whose sources alone pay, for the `"reduced"` and `"restricted"` allocations. */
  readonly keyword?: KeywordName;
  readonly allocation: "reduced" | "full" | "restricted";
}

/** A requirement of nothing. */
const NO_REQUIREMENT: ResolvedRequirement = { generic: 0, physical: 0, mental: 0, energy: 0 };
type LedgerEffect = Extract<EffectSpec, { kind: "settlePayment" }>;

/**
 * One use's held costs have resolved: unpaid, the use is recorded failed on its payment's ledger and taken back off its
 * limit (`payPayment` counted it when it was paid, before its held costs resolved).
 */
export function executeSettleResourceCost(ctx: Ctx, frame: Frame<"effects">, effect: UseSettleEffect): void {
  const unpaid = (frame.vars[COST_NOT_PAID_VAR] ?? 0) > 0;
  setFrame(ctx, { ...frame, answer: null, cursor: frame.cursor + 1 });
  if (!unpaid) return;
  addFrameVars(ctx, effect.ledger, { [failedVar(effect.use)]: 1 });
  // A prevented "take damage" cost is unpaid (RRG "Cost" p.14), so initiation aborts at step 5 (p.24) and the use
  // does not count toward "Limit" (p.26; only a canceled ability counts).
  if (effect.limitKey !== undefined) revertAbilityUse(ctx, effect.limitKey, effect.instanceId, effect.abilityId);
}

/** The ledger step: see the header. */
export function executeSettlePayment(ctx: Ctx, frame: Frame<"effects">, effect: LedgerEffect): void {
  const ledger = new Ledger(ctx, frame, effect);
  if ((frame.vars[ASKED_VAR] ?? 0) > 0) return ledger.answered();
  ledger.logLosses();
  if (!ledger.tracked() || ledger.holds()) return ledger.complete(false);
  ledger.short();
}

class Ledger {
  constructor(
    private readonly ctx: Ctx,
    private frame: Frame<"effects">,
    private readonly effect: LedgerEffect,
  ) {}

  private get coverage(): PaymentCoverage | null {
    return this.effect.coverage;
  }

  /** While losses are logged one by one, only those logged so far count (`logLosses`). */
  private counted: ReadonlySet<number> | null = null;

  private failed(index: number): boolean {
    return (this.frame.vars[failedVar(index)] ?? 0) > 0 && (this.counted === null || this.counted.has(index));
  }

  private failedUses(): readonly ResourceUseRecord[] {
    return this.effect.uses.filter((_, index) => this.failed(index));
  }

  /**
   * What the failed uses generated toward the cost (with `keyword` only: those whose card had it). A use whose resources
   * can only be overpaid (`ResourceUseRecord.paysCost` false) is left out: pricing never counted it in the paying pool
   * (`PaymentCoverage.pool`, a cover's `pool`), so taking it off again would leave a paid play short (#1290 review).
   */
  private lost(keyword?: KeywordName): ResourcePool {
    return this.failedUses()
      .filter((use) => use.paysCost && (keyword === undefined || use.keywords.includes(keyword)))
      .reduce((all, use) => addPools(all, use.pool), EMPTY_POOL);
  }

  /** Everything the failed uses generated, overpay-only ones included: what comes off the generated total. */
  private lostGenerated(): ResourcePool {
    return this.failedUses().reduce((all, use) => addPools(all, use.pool), EMPTY_POOL);
  }

  /** What the covers generated (with `keyword` only: their sources with it). */
  private covered(keyword?: KeywordName): ResourcePool {
    return this.effect.covers.reduce(
      (all, cover) => addPools(all, keyword === undefined ? cover.pool : (cover.byKeyword[keyword] ?? EMPTY_POOL)),
      EMPTY_POOL,
    );
  }

  /**
   * The card a cover is priced as playing (`priceOf`'s `excludeInstanceId`): the card paid for when the frame paid for
   * plays it, else none. A cover was offered as a play's payment but priced as an ability's, so a resource that only
   * overpays for a card being played (`overpayOnly`) was offered and then refused the whole cover (#1290 review).
   */
  private playing(): InstanceId | null {
    const coverage = this.coverage;
    if (!coverage?.payingFor) return null;
    const frame = this.ctx.state.stack.find((entry) => entry.frameId === coverage.frameId);
    return frame?.kind === "playCard" ? coverage.payingFor : null;
  }

  /** The vars of the frame paid for, or undefined once it is off the stack. */
  private paidForVars(): Readonly<Record<string, number>> | undefined {
    const coverage = this.coverage;
    const frame = coverage ? this.ctx.state.stack.find((entry) => entry.frameId === coverage.frameId) : undefined;
    return frame && "vars" in frame ? frame.vars : undefined;
  }

  /**
   * Whether the payment is judged: it has a frame paid for, still on the stack and not already unpaid for another
   * reason. Otherwise a loss is only logged.
   */
  tracked(): boolean {
    const vars = this.paidForVars();
    return vars !== undefined && (vars[COST_NOT_PAID_VAR] ?? 0) === 0;
  }

  /** What the whole payment holds now: as priced, with the covers, less what failed uses generated. */
  private standing(): ResourcePool {
    return withoutLost(addPools(this.coverage?.pool ?? EMPTY_POOL, this.covered()), this.lost());
  }

  /** What the sources with `keyword` pay now: as priced (`priced`), with the covers', less the failed uses'. */
  private keywordStanding(keyword: KeywordName, priced: ResourcePool, extra: ResourcePool = EMPTY_POOL): ResourcePool {
    return withoutLost(addPools(addPools(priced, this.covered(keyword)), extra), this.lost(keyword));
  }

  /**
   * Whether the payment holds, with `extra` (a cover being judged) and its part from sources with each keyword. A
   * "Spend 3 Focus resources" cost is paid by the Focus sources alone (`restrictedTo`; `keywordCostFault`, the same
   * criterion as pricing); any other cost by the whole payment, or by the reduced cost (`reducedHolds`).
   */
  holds(extra: ResourcePool = EMPTY_POOL, byKeyword: CoverRecord["byKeyword"] = {}): boolean {
    const coverage = this.coverage;
    if (!coverage) return true;
    const { restrictedTo } = coverage;
    if (restrictedTo) {
      const paying = this.keywordStanding(restrictedTo.keyword, restrictedTo.pool, byKeyword[restrictedTo.keyword]);
      return coverageHolds(paying, coverage);
    }
    return coverageHolds(addPools(this.standing(), extra), coverage) || this.reducedHolds(byKeyword);
  }

  // Focus after a failed resource ability (#1235 B): the failed source generated nothing, so "only Focus" and the
  // reduction are re-judged on the resources that finally pay, the cover included (RRG v1.8 "Cost" p.13: overpaid
  // resources "were not paid for that cost"; "Initiating Abilities" p.24 steps 3-5; FFG ruling #187 Drop Kick: paid vs
  // overpaid is declared over the whole payment step). Focus is community content (brainstorm-dh), so this is an engine
  // reading.
  //
  // So the reduced cost holds while the keyword sources that pay, those left and a cover's with the keyword, meet the
  // reduced requirement: a Focus cover keeps the reduced cost, and anything else paid beside them, a spare already
  // overpaid or a cover's other resources, is overpaid. Failing that, the payment is judged on its whole against the
  // full cost (`coverageHolds` on `PaymentCoverage.requirement`), so a non-Focus resource that counts toward the cost
  // brings the full cost back.
  private reducedHolds(byKeyword: CoverRecord["byKeyword"] = {}): boolean {
    const reduced = this.coverage?.reduced;
    if (!reduced) return false;
    const left = this.keywordStanding(reduced.keyword, reduced.pool, byKeyword[reduced.keyword]);
    // No keyword resource left paying is no payment "using only Focus resources" (`keywordsOfEverySource`: an empty
    // payment has no keyword), even when the reduced cost is 0.
    if (poolTotal(left) === 0) return false;
    return coverageHolds(left, {
      requirement: reduced.requirement,
      ...(this.coverage?.rule ? { rule: this.coverage.rule } : {}),
    });
  }

  /**
   * The resources that pay the cost now, with `extra` (a cover being judged) and its part from sources with each
   * keyword, the requirement they pay, and the allocation that reads them: the keyword sources only for a "Spend 3
   * Focus resources" cost (`"restricted"`); for a card a keyword reduces, the allocation it was priced with while that
   * still holds, else the other one; otherwise the whole payment at the full cost. Whatever else was generated is
   * overpaid.
   *
   * The priced allocation is the player's declaration of which resources pay and which overpay (FFG ruling May 16,
   * 2024 #187, Drop Kick; `KeywordAllocation`), so a loss or a cover does not overturn it while it still pays the cost.
   */
  private paying(extra: ResourcePool = EMPTY_POOL, byKeyword: CoverRecord["byKeyword"] = {}): Paying {
    const coverage = this.coverage;
    if (!coverage) return { pool: EMPTY_POOL, requirement: NO_REQUIREMENT, allocation: "full" };
    const { restrictedTo, reduced } = coverage;
    if (restrictedTo) {
      const pool = this.keywordStanding(restrictedTo.keyword, restrictedTo.pool, byKeyword[restrictedTo.keyword]);
      return { pool, requirement: coverage.requirement, keyword: restrictedTo.keyword, allocation: "restricted" };
    }
    const whole = addPools(this.standing(), extra);
    if (reduced) {
      const viaReduced = this.reducedHolds(byKeyword);
      const viaFull = coverageHolds(whole, coverage);
      if (reduced.allocation === "reduced" ? viaReduced : viaReduced && !viaFull) {
        const pool = this.keywordStanding(reduced.keyword, reduced.pool, byKeyword[reduced.keyword]);
        return { pool, requirement: reduced.requirement, keyword: reduced.keyword, allocation: "reduced" };
      }
    }
    return { pool: whole, requirement: coverage.requirement, allocation: "full" };
  }

  /**
   * Each source of the payment now, a cover's included, by card: what it generated, less its failed uses' resources,
   * and the keywords it had when spent or used.
   */
  private sources(): ReadonlyMap<
    InstanceId,
    { readonly pool: ResourcePool; readonly keywords: readonly KeywordName[] }
  > {
    const out = new Map<InstanceId, { pool: ResourcePool; keywords: readonly KeywordName[] }>();
    const add = (instanceId: InstanceId, pool: ResourcePool, keywords: readonly KeywordName[]): void => {
      const was = out.get(instanceId);
      out.set(instanceId, {
        pool: addPools(was?.pool ?? EMPTY_POOL, pool),
        keywords: [...new Set([...(was?.keywords ?? []), ...keywords])],
      });
    };
    for (const card of this.effect.cards) add(card.instanceId, card.pool, card.keywords);
    this.effect.uses.forEach((use, index) =>
      add(use.instanceId, this.failed(index) ? EMPTY_POOL : use.pool, use.keywords),
    );
    return out;
  }

  /** The part of a cover's `payment` from sources with each keyword the coverage judges by. */
  private byKeyword(playerId: PlayerId, payment: readonly Payment[]): CoverRecord["byKeyword"] {
    const coverage = this.coverage;
    const keywords = [coverage?.reduced?.keyword, coverage?.restrictedTo?.keyword].filter(
      (keyword): keyword is KeywordName => keyword !== undefined,
    );
    const out: Partial<Record<KeywordName, ResourcePool>> = {};
    for (const keyword of keywords) {
      const subset = sourcesWithKeyword(this.ctx.state, this.ctx.deps, payment, keyword);
      out[keyword] =
        subset.length > 0
          ? (priceOrNull(this.ctx, playerId, subset, this.playing(), coverage?.payingFor ?? null) ?? EMPTY_POOL)
          : EMPTY_POOL;
    }
    return out;
  }

  /**
   * Logs each use found failed since the ledger last ran, in payment order, with whether the payment still holds
   * without it and the ones logged before it.
   */
  logLosses(): void {
    const fresh = this.effect.uses.flatMap((use, index) =>
      this.failed(index) && (this.frame.vars[loggedVar(index)] ?? 0) === 0 ? [{ use, index }] : [],
    );
    if (fresh.length === 0) return;
    const counted = new Set(
      this.effect.uses.flatMap((_, index) => ((this.frame.vars[loggedVar(index)] ?? 0) > 0 ? [index] : [])),
    );
    for (const { use, index } of fresh) {
      counted.add(index);
      this.counted = counted;
      const stillCovered = this.tracked() ? this.holds() : null;
      this.counted = null;
      emit(this.ctx, {
        type: "resourceCostNotPaid",
        playerId: use.spender,
        instanceId: use.instanceId,
        abilityId: use.abilityId,
        lost: use.pool,
        payingForInstanceId: this.effect.payingFor,
        stillCovered,
        spentFromHand: use.spentFromHand,
      });
    }
    this.setVars(Object.fromEntries(fresh.map(({ index }) => [loggedVar(index), 1])));
  }

  private setVars(vars: Readonly<Record<string, number>>, without: readonly string[] = []): void {
    const kept = Object.fromEntries(Object.entries(this.frame.vars).filter(([name]) => !without.includes(name)));
    this.frame = { ...this.frame, answer: null, vars: { ...kept, ...vars } };
    setFrame(this.ctx, this.frame);
  }

  /** The payment is short: the payer is asked to cover it, or the frame paid for is left unpaid. */
  short(): void {
    const coverage = this.coverage;
    if (!coverage) return this.complete(false);
    const playerId = coverage.payer ?? this.effect.playerId;
    const { restrictedTo, reduced } = coverage;
    const standing = restrictedTo ? this.keywordStanding(restrictedTo.keyword, restrictedTo.pool) : this.standing();
    const owed = residualRequirement(standing, coverage.requirement);
    // A hand card a hand discard still owed below needs (`pendingDiscards`) is not offered.
    const { held } = this.pendingDiscards();
    const taken = takenAs("other", coverage.taken ?? []);
    const options = paymentSheetOptions(this.ctx, playerId, this.playing(), coverage.payingFor, taken).filter(
      (option) =>
        !coverage.usedUp?.includes(resourceAbilityKey(option.optionId)) &&
        !paymentsFromOptionIds([option.optionId]).some((p) => "fromHand" in p && held.has(p.fromHand)),
    );
    const usesUp = (payment: readonly Payment[]): boolean =>
      payment.some(
        (p) => "ability" in p && coverage.usedUp?.includes(`ability:${p.ability.instanceId}:${p.ability.abilityId}`),
      );
    // Asked only when something the payer holds covers it, judged as the answer will be (`holds`), or when the search
    // for one was cut short at its caps (`spendCover`): a cover past them may pay, so the payer is asked and the cost
    // is left unpaid only if their answer does not cover it (owner ruling B, #1235). A cover that would leave a hand
    // discard still owed short (`starvesDiscards`) does not cover.
    const covers = (pool: ResourcePool, payment: readonly Payment[]): boolean =>
      !usesUp(payment) && !this.starvesDiscards(payment) && this.holds(pool, this.byKeyword(playerId, payment));
    if (
      options.length === 0 ||
      spendCover(
        this.ctx.state,
        this.ctx.deps,
        playerId,
        owed,
        0,
        coverage.payingFor,
        covers,
        this.playing(),
        // Not every larger payment covers what a smaller one does: it may leave a discard short, or use what `usesUp` bars.
        this.pendingDiscards().asks.length === 0 && !coverage.usedUp?.length,
        taken,
      ) === "none"
    ) {
      this.shortfallLogged(playerId, false, EMPTY_POOL);
      return this.complete(true);
    }
    // The prompt names the smaller amount a keyword cover owes, when the payer holds such a cover: at least 1 when no
    // keyword resource is left paying, as the reduction needs one even at a reduced cost of 0 (`reducedHolds`).
    const keywordOwed = reduced ? this.keywordResidual(reduced.keyword, reduced.pool, reduced.requirement) : null;
    const keywordCovers = (_pool: ResourcePool, payment: readonly Payment[]): boolean =>
      this.reducedHolds(this.byKeyword(playerId, payment));
    const asked =
      keywordOwed &&
      canPaySpend(
        this.ctx.state,
        this.ctx.deps,
        playerId,
        keywordOwed,
        0,
        coverage.payingFor,
        keywordCovers,
        this.playing(),
        true,
        taken,
      )
        ? keywordOwed
        : owed;
    this.setVars({ [ASKED_VAR]: 1 });
    requestChoice(this.ctx, {
      playerId,
      prompt: {
        kind: "spendResources",
        requirement: asked,
        shortfall: { payingFor: coverage.payingFor, lost: this.lostGenerated() },
      },
      options,
      minSelections: 0,
      maxSelections: options.length,
      frameId: this.frame.frameId,
    });
  }

  /**
   * The hand discards still owed beneath this ledger (#1290 review, Codex): each `payEachPlayerDiscard` step not yet
   * paid in a frame below it for the frame this ledger pays for (an each-player discard of the same play, asked as it
   * is paid), as the joint check reads them (`EachPlayerDiscardAsk`), and `held`, the hand cards they have already
   * named or picked and the cards their random draws spare (`CostPlan.drawSpares`). All the costs of one play are paid
   * together (RRG 1.8 "Cost", pp. 13-14), so a cover must leave them their cards, as the play's own costs hold back
   * each other's picks.
   */
  private pendingDiscards(): {
    readonly asks: readonly EachPlayerDiscardAsk[];
    readonly held: ReadonlySet<InstanceId>;
  } {
    const asks: EachPlayerDiscardAsk[] = [];
    const held = new Set<InstanceId>();
    const paidFor = this.coverage?.frameId;
    if (paidFor === undefined) return { asks, held };
    const at = this.ctx.state.stack.findIndex((frame) => frame.frameId === this.frame.frameId);
    for (const frame of this.ctx.state.stack.slice(at + 1)) {
      if (frame.kind !== "effects" || frame.selfInstanceId === null) continue;
      frame.effects.forEach((effect, index) => {
        if (index < frame.cursor || effect.kind !== "payEachPlayerDiscard") return;
        // Only the discards of the cost this ledger pays: a nested payment (an interrupt's) leaves an outer play's
        // pending discard alone, which holds back its own cards as it is paid (#1290 review, Codex). A basic power's
        // step names its frame only as its frame's `costFor`; a form change's may name an ability and its holder.
        if (effect.paidFor !== paidFor && effect.holdFor !== paidFor && frame.costFor !== paidFor) return;
        // A step already asking holds the picks made so far on its frame.
        const picked = index === frame.cursor ? (frame.bindings[EACH_PLAYER_DISCARD_SLOT] ?? []) : [];
        for (const id of [...effect.named, ...picked, ...(effect.random?.spare ?? [])]) held.add(id);
        asks.push({
          sourceId: frame.selfInstanceId!,
          count: effect.count,
          // Only the players the step asks ("each hero discards" asks no alter ego; #1218).
          payers: effect.players,
          named: [...effect.named, ...picked],
          ...(effect.random
            ? {
                random: {
                  count: effect.random.count,
                  playerId: effect.random.playerId,
                  ...(effect.random.filter ? { filter: effect.random.filter } : {}),
                },
              }
            : {}),
        });
      });
    }
    return { asks, held };
  }

  /**
   * Whether a cover `payment` spends a hand card a discard still owed holds (`pendingDiscards`), or leaves one of them
   * short where it was not short before (`eachPlayerAsksShortFault`, its spent cards taken out of the hands). A
   * discard already short without it is not this cover's doing, and is settled as it is paid.
   */
  private starvesDiscards(payment: readonly Payment[]): boolean {
    const { asks, held } = this.pendingDiscards();
    if (asks.length === 0) return false;
    const spent = payment.flatMap((p) => ("fromHand" in p ? [p.fromHand] : []));
    if (spent.some((id) => held.has(id))) return true;
    const { state, deps } = this.ctx;
    if (eachPlayerAsksShortFault(state, deps, asks, held)) return false;
    return eachPlayerAsksShortFault(state, deps, asks, new Set([...held, ...spent])) !== null;
  }

  /** What a keyword cover owes toward `requirement`: 1 at least while no keyword resource is left paying. */
  private keywordResidual(
    keyword: KeywordName,
    priced: ResourcePool,
    requirement: ResolvedRequirement,
  ): ResolvedRequirement {
    const left = this.keywordStanding(keyword, priced);
    const owed = residualRequirement(left, requirement);
    return poolTotal(left) === 0 && requirementTotal(owed) === 0 ? { ...owed, generic: 1 } : owed;
  }

  /**
   * The shortfall prompt's answer: a payment that, with what is left, covers the cost is spent and joins the ledger,
   * its own held costs resolving before the ledger judges again; anything else declines.
   */
  answered(): void {
    const coverage = this.coverage;
    const playerId = coverage?.payer ?? this.effect.playerId;
    const payment = paymentsFromOptionIds(this.frame.answer ?? []);
    this.setVars({}, [ASKED_VAR]);
    if (!coverage) return this.complete(false);
    const pool =
      payment.length > 0
        ? priceOrNull(
            this.ctx,
            playerId,
            payment,
            this.playing(),
            coverage.payingFor,
            takenAs("other", coverage.taken ?? []),
          )
        : null;
    const byKeyword = pool ? this.byKeyword(playerId, payment) : {};
    const covers = pool !== null && !this.starvesDiscards(payment) && this.holds(pool, byKeyword);
    this.shortfallLogged(playerId, covers, covers && pool ? pool : EMPTY_POOL);
    if (!covers || !pool) return this.complete(true);
    const paid = this.coverPaidCards(playerId, payment, pool, byKeyword);
    // Paid as any payment is: its spending joins the rest of the payment's, announced with it once the ledger settles
    // (`complete`), and its resource abilities' held costs resolve above the ledger, which records them as uses past
    // the ones it holds.
    const spent = payPayment(this.ctx, playerId, payment, coverage.payingFor);
    const { effect } = this;
    const cardSpenders = { ...effect.cardSpenders, ...spent.cardSpenders };
    const merged: LedgerEffect = {
      ...effect,
      uses: [...effect.uses, ...(spent.uses ?? [])],
      generated: spent.generated.reduce(
        (all, entry) => addGenerated(all, entry.playerId, entry.amount),
        effect.generated,
      ),
      cards: [...effect.cards, ...(spent.cardSources ?? [])],
      ...(Object.keys(cardSpenders).length > 0 ? { cardSpenders } : {}),
      countersRemoved: [...effect.countersRemoved, ...(spent.countersRemoved ?? [])],
      covers: [
        ...effect.covers,
        { pool, byKeyword, ...paid, overpayOnly: overpayOnlyPool(this.ctx, playerId, payment, coverage.payingFor) },
      ],
    };
    this.frame = {
      ...this.frame,
      effects: this.frame.effects.map((entry, index) => (index === this.frame.cursor ? merged : entry)),
    };
    setFrame(this.ctx, this.frame);
    pushHeldCostSteps(this.ctx, spent.costSteps ?? [], this.frame.frameId, effect.uses.length);
  }

  /**
   * What the cards that paid are judged against (`cardsThatPaid`): the keyword sources at the reduced cost under the
   * `"reduced"` allocation, as `priceAllocation` judges them; otherwise the whole payment, `extra` included, at the
   * full cost, as an ability's payment is judged (`useAbility`) even under "Spend 3 Focus resources".
   */
  private cardJudge(judged: Paying, extra: ResourcePool = EMPTY_POOL): Paying {
    if (judged.allocation === "reduced" || !this.coverage) return judged;
    return { pool: addPools(this.standing(), extra), requirement: this.coverage.requirement, allocation: "full" };
  }

  /**
   * The cards of a cover that paid (`cardsThatPaid`, `cardsInPlayThatPaid`), judged against the payment with the cover
   * in it (`paying`): only its keyword sources when the keyword sources pay. Read before the cover is paid, while its
   * cards are still in hand and in play; only where the frame paid for reads paid cards (`repricing.paidCards`).
   */
  private coverPaidCards(
    playerId: PlayerId,
    payment: readonly Payment[],
    pool: ResourcePool,
    byKeyword: CoverRecord["byKeyword"],
  ): Pick<CoverRecord, "paidCards" | "paidInPlayCards"> {
    const repricing = this.coverage?.repricing;
    if (!repricing?.paidCards) return { paidCards: [], paidInPlayCards: [] };
    const { ctx } = this;
    const payingFor = this.effect.payingFor;
    const judged = this.cardJudge(this.paying(pool, byKeyword), pool);
    const paying = judged.keyword ? sourcesWithKeyword(ctx.state, ctx.deps, payment, judged.keyword) : payment;
    // The requirement already holds an X or a chosen size (`PaymentCoverage.requirement`), so no cost is passed.
    const read = (judge: typeof cardsThatPaid) =>
      judge(ctx, playerId, paying, payingFor, judged.pool, judged.requirement, undefined, {});
    return {
      paidCards: paidCardRecords(ctx, read(cardsThatPaid)),
      paidInPlayCards: repricing.paidInPlayCards ? read(cardsInPlayThatPaid) : [],
    };
  }

  /**
   * The ledger settles: the frame paid for is left unpaid (`unpaid`) or its reading of the payment is worked out again,
   * then the effects of the uses whose costs were paid and the payment's announcements are pushed above it.
   */
  complete(unpaid: boolean): void {
    // Engine readings (owner ruling B is silent on them):
    // - The payment is one occurrence, a shortfall's cover included: its cards join the payment's one `resourcesSpent`
    //   per spender and its resources the payment's one `resourcesGenerated` per player (docs/phase7-wave5.md §4.1
    //   Q25; RRG 1.8 "Triggering Condition", p. 45), so "after you spend one or more cards" answers a covered play once.
    // - The effects of the uses whose costs were paid resolve even when the play is abandoned (`unpaid`): each is a
    //   resource ability fully paid for, and its effect is part of using it (RRG 1.8 "Resource Ability", p. 37), not of
    //   the card it paid for.
    const { ctx, effect } = this;
    setFrame(ctx, { ...this.frame, answer: null, cursor: this.frame.cursor + 1 });
    const coverage = this.coverage;
    if (coverage && unpaid) leaveUnpaid(ctx, coverage);
    else if (coverage && this.tracked() && (this.failedUses().length > 0 || effect.covers.length > 0))
      this.reprice(coverage);
    const generated = this.failedUses()
      .filter((use) => use.generates)
      .reduce((all, use) => addGenerated(all, use.spender, -poolTotal(use.pool)), effect.generated);
    const spent = {
      cards: effect.cards.map((card) => card.instanceId),
      countersRemoved: effect.countersRemoved,
      ...(effect.cardSpenders ? { cardSpenders: effect.cardSpenders } : {}),
    };
    pushPaymentAnnouncements(ctx, [
      ...spentAnnouncements(ctx, effect.playerId, spent, effect.payingFor, effect.purpose),
      ...resourcesGeneratedEvents(effect.playerId, generated, effect.payingFor, effect.purpose),
    ]);
    pushResourceAbilityEffects(
      ctx,
      effect.uses.flatMap((use, index) =>
        use.hasEffects && !this.failed(index)
          ? [{ instanceId: use.instanceId, abilityId: use.abilityId, spender: use.spender }]
          : [],
      ),
      effect.payingFor,
    );
  }

  /**
   * The frame paid for reads its payment again from what finally paid (`PaymentCoverage.repricing`): the keyword
   * sources at the reduced cost when they still pay it, else the whole payment at the full cost; the rest overpaid.
   *
   * Engine readings (owner ruling B is silent on them):
   * - An X or a chosen size keeps the value the player gave it (`repricedPaymentVars`): the requirement holds it, and a
   *   cover pays toward it rather than changing it.
   * - A failed source is not a card that paid: it generated nothing (ruling B), so it leaves `paid.cards` (and its
   *   `paid.cards.<type>` count) and `paid.inPlayCards` unless spending it still generated something (a card's own
   *   printed resources beside a failed "When you spend this card" use). The other cards keep the judgement made
   *   when the payment was priced (what was paid stays paid), and a cover's cards that paid join them.
   */
  private reprice(coverage: PaymentCoverage): void {
    const { repricing } = coverage;
    if (!repricing) return;
    const { pool: paying, requirement } = this.paying();
    // Everything generated, overpay-only resources included (the priced payment's and each cover's), less everything
    // the failed uses generated: what is not paying is overpaid.
    const coversOverpayOnly = this.effect.covers.reduce((all, cover) => addPools(all, cover.overpayOnly), EMPTY_POOL);
    const everything = withoutLost(
      addPools(addPools(repricing.generated, this.covered()), coversOverpayOnly),
      this.lostGenerated(),
    );
    const extra = withoutLost(everything, paying);
    // What a played card finally paid, for the readers of the log (`playPaymentSettled`): `cardPlayed` logged it priced.
    const paidFor = this.ctx.state.stack.find((frame) => frame.frameId === coverage.frameId);
    if (paidFor?.kind === "playCard" && this.effect.payingFor !== null)
      emit(this.ctx, {
        type: "playPaymentSettled",
        playerId: this.effect.playerId,
        instanceId: this.effect.payingFor,
        paid: paying,
        overpaid: extra,
        costReduced: savedOnPrintedCost(this.ctx.state, this.effect.payingFor, requirementTotal(requirement)),
      });
    const onlyKeyword = this.onlyKeywordVars();
    const cards = this.paidCards(repricing);
    const byAbility = repricing.readsSources ? this.paidByAbilityVars() : null;
    updateFrame(this.ctx, coverage.frameId, (frame) => {
      if (frame.kind !== "playCard" && frame.kind !== "ability") return frame;
      const read = repricedPaymentVars(paying, extra, requirement, repricing, frame.vars);
      // Cannot be null: `settlePaidTypes` faults only on an illegal wild declaration, and `repricedPaymentVars` keeps
      // the command's declaration only while `wildDeclarationFault` passes it for these same resources. Kept as a
      // guard: the frame then reads its payment as priced.
      if (!read) return frame;
      const { undeclaredWilds: _was, ...rest } = frame;
      const replaced = (name: string): boolean =>
        name.startsWith(PAID_ONLY_KEYWORD_PREFIX) ||
        (cards !== null && name.startsWith(`${PAID_CARDS_SLOT}.`)) ||
        (byAbility !== null && name.startsWith(PAID_ABILITY_PREFIX));
      const vars = {
        ...Object.fromEntries(Object.entries(read.vars).filter(([name]) => !replaced(name))),
        ...onlyKeyword,
        ...(cards ? paidCardTypeVars(cards.paid) : {}),
        ...byAbility,
      };
      const bindings =
        cards && frame.kind === "playCard"
          ? withSlots(frame.bindings, {
              [PAID_CARDS_SLOT]: cards.paid.map((card) => card.instanceId),
              ...(cards.inPlay ? { [PAID_IN_PLAY_CARDS_SLOT]: cards.inPlay } : {}),
            })
          : frame.bindings;
      return { ...rest, vars, bindings, ...(read.undeclared ? { undeclaredWilds: read.undeclared } : {}) };
    });
  }

  /**
   * The cards that finally paid (see `reprice`), or null when the frame paid for does not read them: those priced
   * that still generated something, then each cover's that still did. A cover's cards are judged as it is paid, so a
   * cover whose own resource ability fails afterwards (a later cover then paying) is filtered as the priced ones are
   * (#1290 review).
   */
  private paidCards(
    repricing: NonNullable<PaymentCoverage["repricing"]>,
  ): { readonly paid: readonly PaidCardRecord[]; readonly inPlay?: readonly InstanceId[] } | null {
    if (!repricing.paidCards) return null;
    const reduced = this.coverage?.reduced;
    const judged = this.paying();
    // The allocation that finally pays is not the one priced (a Focus loss brought the full cost back, or the full
    // cost no longer holds): the cards that paid are read again over that allocation, from every source that is left.
    if (reduced && judged.allocation !== reduced.allocation) return this.paidCardsJudged(this.cardJudge(judged));
    const sources = this.sources();
    const generated = (instanceId: InstanceId): boolean => poolTotal(sources.get(instanceId)?.pool ?? EMPTY_POOL) > 0;
    // Energy Siphon (58006): its "When you spend this card" interrupt is triggered by the spend, so the card has already
    // paid (RRG v1.8 "Cost" p.13). If its take-damage cost is unpaid ("Cost" p.14), only the additional [energy] is
    // lost; the card still counts as used to pay.
    const paid = [
      ...repricing.paidCards.filter((card) => generated(card.instanceId)),
      ...this.effect.covers.flatMap((cover) => cover.paidCards.filter((card) => generated(card.instanceId))),
    ];
    if (!repricing.paidInPlayCards) return { paid };
    const inPlay = [
      ...repricing.paidInPlayCards.filter(generated),
      ...this.effect.covers.flatMap((cover) => cover.paidInPlayCards.filter(generated)),
    ];
    return { paid, inPlay };
  }

  /**
   * The cards that paid read again against `judged` (`cardsThatPaid`, `cardsInPlayThatPaid`'s rules): each card
   * spent from a hand by what spending it generated, and each card in play that may pay (`mayPayInPlay`) by what its
   * uses whose costs were paid generated, each once, a cover's included; only the keyword sources under the
   * `"reduced"` allocation.
   */
  private paidCardsJudged(judged: Paying): { readonly paid: readonly PaidCardRecord[]; readonly inPlay: InstanceId[] } {
    const { keyword } = judged;
    const counts = (keywords: readonly KeywordName[], pool: ResourcePool): boolean =>
      (keyword === undefined || keywords.includes(keyword)) && canBePaidFor(judged.pool, pool, judged.requirement);
    const paid = this.effect.cards.flatMap((card) =>
      card.type !== null && counts(card.keywords, card.pool) ? [{ instanceId: card.instanceId, type: card.type }] : [],
    );
    const inPlay: InstanceId[] = [];
    this.effect.uses.forEach((use, index) => {
      if (this.failed(index) || !use.mayPayInPlay || inPlay.includes(use.instanceId)) return;
      if (counts(use.keywords, use.pool)) inPlay.push(use.instanceId);
    });
    return { paid, inPlay };
  }

  /**
   * `paid.ability.<abilityId>` (`paymentSourceVars`: "for each resource generated by … 'Sync Ratio' to pay for her")
   * read again from the uses that finally generated something, a cover's included: a failed use generated nothing.
   * Under the `"reduced"` allocation only the keyword sources' (`priceAllocation` reads its paying sources); otherwise
   * every use's, as a full allocation and an ability's payment (`useAbility`, a "Spend 3 Focus resources" one too) are
   * read.
   */
  private paidByAbilityVars(): Record<string, number> {
    const judged = this.paying();
    const keyword = judged.allocation === "reduced" ? judged.keyword : undefined;
    const vars: Record<string, number> = {};
    this.effect.uses.forEach((use, index) => {
      if (this.failed(index) || (keyword !== undefined && !use.keywords.includes(keyword))) return;
      const key = `${PAID_ABILITY_PREFIX}${use.abilityId}`;
      vars[key] = (vars[key] ?? 0) + use.abilityAmount;
    });
    return vars;
  }

  /**
   * `paid.onlyKeyword.<name>` read again from the sources that finally generated something (`keywordsPaidOnly`'s
   * rule): every such source has the keyword, or its sources with it pay the cost on their own (the reduced cost, for
   * the keyword that reduces it; `reducedHolds`). Absent for a keyword that no longer holds.
   */
  private onlyKeywordVars(): Record<string, number> {
    const coverage = this.coverage;
    const paying = [...this.sources().values()].filter((source) => poolTotal(source.pool) > 0);
    const vars: Record<string, number> = {};
    if (!coverage || paying.length === 0) return vars;
    for (const name of new Set(paying.flatMap((source) => source.keywords))) {
      const every = paying.every((source) => source.keywords.includes(name));
      const alone = (): boolean => {
        if (name === coverage.reduced?.keyword) return this.paying().allocation === "reduced";
        if (name === coverage.restrictedTo?.keyword) return this.holds();
        const pool = paying
          .filter((source) => source.keywords.includes(name))
          .reduce((all, source) => addPools(all, source.pool), EMPTY_POOL);
        return coverageHolds(pool, coverage);
      };
      if (every || alone()) vars[`${PAID_ONLY_KEYWORD_PREFIX}${name}`] = 1;
    }
    return vars;
  }

  private shortfallLogged(playerId: PlayerId, covered: boolean, pool: ResourcePool): void {
    emit(this.ctx, {
      type: "paymentShortfallSettled",
      playerId,
      payingForInstanceId: this.effect.payingFor,
      covered,
      pool,
    });
  }
}

/**
 * The payment ultimately failed: the frame it paid for is marked unpaid (a card is not played, an ability's effects do
 * not resolve, a basic power or change of form does not happen), or a "spend resources" effect reads it was not made.
 */
function leaveUnpaid(ctx: Ctx, coverage: PaymentCoverage): void {
  if (!coverage.onUnpaid) return markCostNotPaid(ctx, coverage.frameId);
  addFrameVars(ctx, coverage.frameId, coverage.onUnpaid);
}

/** `bindings` with each slot set to its cards, or removed when it has none. */
function withSlots(bindings: Bindings, slots: Readonly<Record<string, readonly InstanceId[]>>): Bindings {
  const out: Record<string, readonly InstanceId[]> = { ...bindings };
  for (const [slot, cards] of Object.entries(slots)) {
    if (cards.length > 0) out[slot] = cards;
    else delete out[slot];
  }
  return out;
}
