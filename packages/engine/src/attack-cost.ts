/**
 * "As an additional cost to attack [an enemy], you must discard 1 card from your hand." (`RuleSpec
 * additionalAttackCost`, docs/phase7-wave10-hero-packs.md H3.16): a cost a rule adds to every attack a player makes
 * against a matching enemy. Whether it can be paid, when it is charged, and how it is paid.
 *
 * RRG 1.8 "Cost" (p. 14): "Some card abilities may reference an 'additional cost.' A player must pay all additional
 * costs simultaneously with the cost that is being added to … if they cannot pay for all of the costs at once, then
 * they do not pay any of the costs and the effect associated with the costs does not occur." "Attack (Player Ability
 * Type)" (p. 10): "Hero and ally attacks can target any enemy, unless a card ability … is preventing that enemy from
 * being attacked", and "If a triggered ability is labeled as an attack … resolving that ability is considered to
 * attack the specified target." "Labeled Ability" (p. 26): the attack is made by the player's identity.
 *
 * - **Who pays.** The controller of the attacking character: the player whose hero or ally makes a basic attack, and
 *   the player resolving an "(attack)" ability, whose identity attacks (p. 26). An attack no player makes (one enemy
 *   attacking another) owes nothing.
 * - **An enemy the attacker's controller cannot pay for cannot be attacked** (`attackCostBars`, read by `canAttack`),
 *   as the owner ruled for the additional cost to thwart a scheme (docs/phase7-wave5.md §4.1 Q18): it is no legal
 *   target of a basic attack, is not offered to an "(attack)" ability's choice, and is skipped by an instruction that
 *   names it with others ("each enemy"), exactly as a villain behind a guard minion is. So the character does not
 *   exhaust and no card is spent on an attack that could not be paid for.
 * - **A basic attack pays them with its own costs** (#1235): above its `characterWouldAct`, before its events are
 *   pushed (`basicAttackPaying`), so one left unpaid stops the attack before anything of it (consequential damage,
 *   "after … uses a basic power") is on the stack, and its attack events are marked charged. A divided basic attack
 *   (Giant Wasp) skips only the share of the enemy left unpaid (`basicShare`, marked on the `characterWouldAct` as
 *   `attackCostsUnpaid`): the other shares are made with their declared damage, the skipped share's damage is not
 *   dealt to anyone, and the attack is stopped whole only when every share is unpaid (owner ruling #1235
 *   (2026-12-06), A). Every other attack:
 * - **An "(attack)" ability's instruction naming an enemy whose cost is left unpaid** (#1235): the enemy is marked on
 *   the attack (`markAbilityAttackUnpaid`), the attack's damage and defeat aimed at it are cancelled before their
 *   windows and it is not attacked; the rest of the attack goes on (owner decision 46A), a division's other shares
 *   included (owner ruling #1235 (2026-12-06), A). Text after a "then" does not resolve. The costs of one
 *   instruction's enemies are all paid before any of its damage; costs already known to be unpayable are not paid.
 * - **When it is paid: as the attack is made against that enemy, before anything of the attack resolves**
 *   (`chargeAttackCosts`, looked at before every frame the stack runs). A basic attack and an `attack` effect are an
 *   `attack` event: the cost is paid before that event's "when … attacks" window. An "(attack)" ability's damage or
 *   defeat instruction names its enemies as it resolves: the cost is paid before that damage or defeat. The engine asks
 *   an ability's "choose an enemy" as it resolves, after the card's own costs, so "simultaneously" (p. 14) is read as
 *   "with nothing in between": the hand that pays is the hand left once the card's own costs are paid, which is the
 *   hand a simultaneous payment would have had to find both costs in. See the report with HT13 for the alternative.
 * - **Once per attack per enemy.** An "(attack)" ability is one attack however many instances of damage it deals
 *   (p. 10), so an enemy two of its instructions name is paid for once (`attackCostsCharged` on the attack's event
 *   frames, shared by the events of one ability). A second attack pays again.
 * - **Mandatory once the enemy is attacked.** The text is "you must": a player who can pay and attacks the enemy pays.
 *   With a choice of enemy the player declines by choosing another; an instruction that names the enemy among others
 *   attacks it whenever it can be paid for.
 * - **A stunned character's basic attack still pays** (with its own costs, as above): RRG 1.8 "Stun, Stunned"
 *   (p. 41), "Costs associated with the attack attempt, including exhausting the character, must still be paid", as
 *   the owner ruled for a confused thwart (wave 5 §4.1 Q40). Unpaid, the attempt never reaches the step where the
 *   stunned card replaces it, and the card stays (FFG ruling April 30, 2026 - Ruling 5). A stunned identity's
 *   "(attack)" ability is cancelled as it is triggered, before it names an enemy, and pays nothing.
 * - **Not charged:** damage that is not an attack on the enemy (an unlabeled ability's damage, an overkill spill,
 *   retaliate, an instruction marked `fromAttack: false`), and an enemy an attack was moved onto in its own window
 *   (`retargetAttack`): the player did not choose to attack it.
 *
 * What the cost may be: any `AbilityCost` that `planCost` checks and `payCost` pays at once without resources: a
 * discard from hand above all. `@mc/cards`' validator refuses the rest.
 */

import type { EngineDeps } from "./abilities.js";
import { handDiscardCandidates, isPriceFault, payCost, planCost } from "./actions.js";
import { type Ctx, emit, requestChoice, setFrame, updateFrame } from "./ctx.js";
import { COST_NOT_PAID_VAR } from "./cost-damage.js";
import type { FrameId, InstanceId, PlayerId } from "./ids.js";
import { getInstance, mustPlayer } from "./query.js";
import { addFrameVars, type Frame, pushEffects } from "./resolve/frames.js";
import { markPreThenUnresolved } from "./resolve/then.js";
import { requirementTotal } from "./resources.js";
import { additionalAttackCostsFor, type AttackCostOwed } from "./rules.js";
import { activeRules, cardsInPlay, controllerOf } from "./select.js";
import type { EffectSpec } from "./spec.js";
import type { StackFrame } from "./stack.js";
import type { GameState } from "./state.js";
import { displayNameOf } from "./visibility.js";

type AttackFrame = Frame<"event"> & { readonly event: { readonly kind: "attack" } };

const isAttackFrame = (frame: StackFrame): frame is AttackFrame =>
  frame.kind === "event" && frame.event.kind === "attack";

/** Whether any additional attack cost is in force at all (the cheap guard for every reader below). */
const anyAttackCost = (state: GameState, deps: EngineDeps): boolean =>
  activeRules(state, deps, "additionalAttackCost").length > 0;

/**
 * The additional costs `attackerId`'s controller owes to attack `targetId` now, one per rule that names it; none for
 * an attacker no player controls.
 */
export function attackCostsOwed(
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  targetId: InstanceId,
): readonly AttackCostOwed[] {
  const payer = controllerOf(state, attackerId);
  if (payer === null) return [];
  return additionalAttackCostsFor(state, deps, targetId, payer);
}

/**
 * Whether `attackerId`'s controller owes any additional cost to attack one of `targetIds` now: a basic attack pays them
 * with its own costs, before its events are pushed (`basicAttackPaying`, #1235).
 */
export const owesAttackCosts = (
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  targetIds: readonly InstanceId[],
): boolean =>
  anyAttackCost(state, deps) && targetIds.some((id) => attackCostsOwed(state, deps, attackerId, id).length > 0);

/** The hand cards a cost's "discard N cards from your hand" part would take by default, leaving out `taken`. */
function defaultDiscards(
  state: GameState,
  deps: EngineDeps,
  owed: AttackCostOwed,
  playerId: PlayerId,
  taken: ReadonlySet<InstanceId>,
): readonly InstanceId[] {
  const part = owed.cost.discardFromHand;
  if (!part) return [];
  return handDiscardCandidates(state, deps, owed.sourceInstanceId, playerId, owed.cost)
    .filter((id) => !taken.has(id))
    .slice(0, part.min);
}

/**
 * Whether `playerId` could pay all of `owed` at once, now, with none of the cards in `spending` (cards the attack's
 * own costs take from the hand): each cost is planned by `planCost`, the planner every cost is paid through, with the
 * discards the costs before it would take set aside (RRG 1.8 "Cost", p. 13: one card cannot pay two costs).
 */
function payable(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  owed: readonly AttackCostOwed[],
  spending: ReadonlySet<InstanceId>,
): boolean {
  const taken = new Set(spending);
  for (const each of owed) {
    const picks = defaultDiscards(state, deps, each, playerId, taken);
    const plan = planCost(
      state,
      deps,
      each.sourceInstanceId,
      playerId,
      each.cost,
      each.cost.discardFromHand ? { discard: picks } : {},
      taken,
    );
    if (isPriceFault(plan) || requirementTotal(plan.requirement) > 0) return false;
    for (const id of picks) taken.add(id);
  }
  return true;
}

/**
 * Whether the additional costs to attack every one of `targetIds` with `attackerId` could be paid together now, by
 * the attacker's controller, without the hand cards in `spending`. True when nothing is owed.
 */
export function attackCostsPayable(
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  targetIds: readonly InstanceId[],
  spending: ReadonlySet<InstanceId> = new Set(),
): boolean {
  if (!anyAttackCost(state, deps)) return true;
  const playerId = controllerOf(state, attackerId);
  if (playerId === null) return true;
  const owed = [...new Set(targetIds)].flatMap((targetId) => attackCostsOwed(state, deps, attackerId, targetId));
  return owed.length === 0 || payable(state, deps, playerId, owed, spending);
}

/** The attack frames that are one attack with `frame`: itself, and the other events of the same "(attack)" ability. */
const sameAttack = (state: GameState, frame: AttackFrame): readonly AttackFrame[] =>
  state.stack.filter(
    (other): other is AttackFrame =>
      isAttackFrame(other) &&
      (other.frameId === frame.frameId || (frame.attackOf !== undefined && other.attackOf === frame.attackOf)),
  );

/** Whether an attack by `attackerId` now on the stack has already been charged for `targetId`. */
const alreadyCharged = (state: GameState, attackerId: InstanceId, targetId: InstanceId): boolean =>
  state.stack.some(
    (frame) =>
      isAttackFrame(frame) &&
      frame.event.attackerInstanceId === attackerId &&
      frame.attackCostsCharged?.includes(targetId) === true,
  );

/**
 * Whether an additional attack cost keeps `attackerId` from attacking `targetId` right now: a cost is owed that its
 * controller cannot pay, and no attack by that character under way has already been charged for the enemy (an
 * "(attack)" ability's later instruction naming an enemy its first one paid for). Read by `canAttack`.
 */
export function attackCostBars(
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  targetId: InstanceId,
): boolean {
  if (!anyAttackCost(state, deps)) return false;
  if (attackCostsPayable(state, deps, attackerId, [targetId])) return false;
  return !alreadyCharged(state, attackerId, targetId);
}

/** The step that pays one additional attack cost (`EffectSpec payAttackCost`), as its own frame for `playerId`. */
function pushPayment(
  ctx: Ctx,
  playerId: PlayerId,
  attackerId: InstanceId,
  targetId: InstanceId,
  owed: AttackCostOwed,
  attackFrameId: FrameId | undefined,
  abilityAttackFrameId: FrameId | undefined,
  firstOfEnemy: boolean,
  basicShare: boolean,
): void {
  const step: EffectSpec = {
    kind: "payAttackCost",
    attackerInstanceId: attackerId,
    targetInstanceId: targetId,
    cost: owed.cost,
    ...(attackFrameId !== undefined ? { attackFrameId } : {}),
    ...(abilityAttackFrameId !== undefined ? { abilityAttackFrameId } : {}),
    ...(firstOfEnemy ? { firstOfEnemy: true as const } : {}),
    ...(basicShare && attackFrameId !== undefined ? { basicShare: true as const } : {}),
  };
  pushEffects(ctx, { effects: [step], selfInstanceId: owed.sourceInstanceId, controllerId: playerId });
}

/**
 * Pushes the payment of every additional cost to attack `targetIds` with `attackerId`, on top of the stack, so each
 * is paid before whatever was about to resolve (the first target's first). For an attack attempt that makes no
 * `attack` event: a stunned character's basic attack. Returns whether anything was pushed.
 *
 * `attackFrameId`: the `attack` event, not yet initiated, the costs are paid for; one left unpaid cancels it.
 * `abilityAttackFrameId`: the waiting attack of an "(attack)" ability whose instruction named the enemies; one left
 * unpaid marks its enemy there (`attackCostsUnpaid`), and the attack is not made against it.
 * `basicShares`: `attackFrameId` is the `characterWouldAct` of a divided basic attack, `targetIds` its shares' enemies;
 * one left unpaid marks its enemy there (`attackCostsUnpaid`), and only that share is skipped (owner ruling #1235
 * (2026-12-06), A).
 */
export function pushAttackCosts(
  ctx: Ctx,
  attackerId: InstanceId,
  targetIds: readonly InstanceId[],
  attackFrameId?: FrameId,
  abilityAttackFrameId?: FrameId,
  basicShares = false,
): boolean {
  if (!anyAttackCost(ctx.state, ctx.deps)) return false;
  const playerId = controllerOf(ctx.state, attackerId);
  if (playerId === null) return false;
  const due = [...new Set(targetIds)].flatMap((targetId) =>
    attackCostsOwed(ctx.state, ctx.deps, attackerId, targetId).map((owed) => ({ targetId, owed })),
  );
  for (const [index, { targetId, owed }] of [...due.entries()].reverse()) {
    const firstOfEnemy = due.findIndex((other) => other.targetId === targetId) === index;
    pushPayment(
      ctx,
      playerId,
      attackerId,
      targetId,
      owed,
      attackFrameId,
      abilityAttackFrameId,
      firstOfEnemy,
      basicShares,
    );
  }
  return due.length > 0;
}

/**
 * The enemies this attack is being made against that it has not been charged for (file header, "When it is paid"):
 *
 * - **its own target**, as the event comes to the top of the stack for the first time (before its "when … attacks"
 *   window), or as an attack begun with its ability is taken over by the `attack` instruction that names its enemy
 *   (`resumeBegunAttack`). Not the target a label-only or begun attack was read ahead to: its instructions name the
 *   enemies it attacks.
 * - **each enemy an instruction of its ability attacked** (`attacked`).
 *
 * Never the character the attack was moved onto in its window (`attackRetarget`).
 */
function uncharged(state: GameState, frame: AttackFrame, top: boolean): readonly InstanceId[] {
  if (frame.cancelled) return [];
  const event = frame.event;
  const made = event.labeled !== true && frame.attackBegun !== true;
  const arriving = frame.stage === "interrupts" || (frame.stage === "apply" && event.begun === true);
  const own = top && made && arriving && event.targetInstanceId !== null ? [event.targetInstanceId] : [];
  const named = (frame.attacked ?? []).map((attacked) => attacked.targetInstanceId);
  const charged = new Set(sameAttack(state, frame).flatMap((other) => other.attackCostsCharged ?? []));
  const inPlay = cardsInPlay(state);
  return [...new Set([...own, ...named])].filter(
    (id) => !charged.has(id) && id !== frame.attackRetarget?.to && inPlay.includes(id),
  );
}

/**
 * Looked at before each frame the stack runs: every player attack on the stack that is being made against an enemy
 * it has not been charged for is charged now (`uncharged`), the payment pushed on top so it is made first. The enemy
 * is marked on the attack's frame whether or not a cost is owed, so it is looked at once. Returns whether a payment
 * was pushed (the caller then runs the stack again).
 */
export function chargeAttackCosts(ctx: Ctx): boolean {
  if (!ctx.state.stack.some(isAttackFrame) || !anyAttackCost(ctx.state, ctx.deps)) return false;
  const due: {
    readonly attackerId: InstanceId;
    readonly targetId: InstanceId;
    readonly frameId?: FrameId;
    readonly abilityFrameId?: FrameId;
  }[] = [];
  ctx.state.stack.forEach((frame, index) => {
    if (!isAttackFrame(frame)) return;
    // Read from the live stack: an earlier frame of the same attack may just have been marked.
    const live = ctx.state.stack.find((other) => other.frameId === frame.frameId);
    if (!live || !isAttackFrame(live)) return;
    const targets = uncharged(ctx.state, live, index === 0);
    if (targets.length === 0) return;
    setFrame(ctx, { ...live, attackCostsCharged: [...(live.attackCostsCharged ?? []), ...targets] });
    // An attack not yet initiated (its own target, arriving) is held back by its costs: one left unpaid cancels it
    // before its window (#1235). An enemy an "(attack)" ability's instruction named mid-resolution (or a begun
    // attack's own, as its instruction takes it over) is marked on the attack instead, and its damage and defeat from
    // the attack, pushed beneath the payment, are cancelled (`attackCostUnpaidStops`).
    const made = live.event.labeled !== true && live.attackBegun !== true;
    const holds = made && live.stage === "interrupts" ? { frameId: live.frameId } : { abilityFrameId: live.frameId };
    for (const targetId of targets) due.push({ attackerId: live.event.attackerInstanceId, targetId, ...holds });
  });
  let pushed = false;
  for (const { attackerId, targetId, frameId, abilityFrameId } of [...due].reverse()) {
    pushed = pushAttackCosts(ctx, attackerId, [targetId], frameId, abilityFrameId) || pushed;
  }
  return pushed;
}

/**
 * The `payAttackCost` step: the cost is planned and paid by the frame's player, with the rule's card as its source.
 * A "discard N cards from your hand" part with more candidates than it takes asks which (a `chooseTarget` choice on
 * slot `discard`, as an effect's discard asks); a forced pick pays itself. Logged `additionalAttackCostPaid`.
 *
 * `canAttack` let the attack name this enemy only while the cost could be paid, so a cost that cannot be paid here
 * means the hand changed in between (two costly enemies named by one instruction and a hand that pays for one).
 * Logged `additionalAttackCostNotPaid` with the reason, for the replay to show.
 *
 * An unpaid cost (that, or a status card the cost gives replaced in its window) stops an attack not yet initiated
 * (`attackFrameId`): it is cancelled before its window (RRG 1.8 "Cost", p. 14: "the effect associated with the costs
 * does not occur"; #1235), and what was paid stays paid. An attack already under way (an "(attack)" ability's
 * instruction naming another enemy) is not undone. A share of a divided basic attack (`basicShare`) marks its enemy on
 * the held `characterWouldAct` instead (`markBasicShareUnpaid`): only that share is skipped.
 */
export function executePayAttackCost(
  ctx: Ctx,
  frame: Frame<"effects">,
  effect: Extract<EffectSpec, { kind: "payAttackCost" }>,
): void {
  const playerId = frame.controllerId;
  const sourceId = frame.selfInstanceId;
  const { attackerInstanceId, targetInstanceId, cost } = effect;
  const done = (): void => setFrame(ctx, { ...frame, answer: null, cursor: frame.cursor + 1 });
  if (playerId === null || sourceId === null) return done();
  // Paid, with a status card's "would be given" window above this frame (an "(attack)" ability's named enemy): back
  // on top once it has resolved, the enemy is marked if the card was not given (`COST_NOT_PAID_VAR` on this frame).
  if ((frame.vars[SETTLING_VAR] ?? 0) > 0) {
    done();
    if ((frame.vars[COST_NOT_PAID_VAR] ?? 0) > 0) {
      if (effect.basicShare) markBasicShareUnpaid(ctx, effect);
      else markAbilityAttackUnpaid(ctx, effect, playerId);
    }
    return;
  }
  const log = { playerId, attackerInstanceId, targetInstanceId, sourceInstanceId: sourceId };
  // An "(attack)" ability's named enemy logs one line, `unpaidCostStopped` naming it (`markAbilityAttackUnpaid`); an
  // attack held back logs the cost's own line here and `unpaidCostStopped` once, when the attack is cancelled.
  const notPaid = (reason: string): void => {
    done();
    if (effect.abilityAttackFrameId === undefined) emit(ctx, { type: "additionalAttackCostNotPaid", ...log, reason });
    if (effect.basicShare) return markBasicShareUnpaid(ctx, effect);
    addFrameVars(ctx, effect.attackFrameId, { [COST_NOT_PAID_VAR]: 1 });
    markAbilityAttackUnpaid(ctx, effect, playerId);
  };
  // Another cost to attack this enemy was not paid: the enemy is not attacked, so none of the rest is paid either.
  if (effect.abilityAttackFrameId !== undefined && abilityAttackUnpaidFor(ctx.state, effect)) return done();
  if (effect.basicShare && basicShareUnpaidFor(ctx.state, effect)) return done();
  // An attack held back whole, already marked unpaid by an earlier cost (or a status card one gave replaced): it will be
  // cancelled, so nothing more is asked or paid for it (RRG 1.8 "Cost", p. 14; #1235).
  if (effect.abilityAttackFrameId === undefined && !effect.basicShare && heldAttackUnpaid(ctx.state, effect))
    return done();
  // Known before any is paid that the costs to attack this enemy cannot all be paid (the hand changed since the enemy
  // was named): none of them is paid (RRG 1.8 "Cost", p. 14: "they do not pay any of the costs"). A cost that fails
  // as it is paid (a status card replaced) keeps what was paid instead (FFG ruling October 12, 2026 - Ruling 5; the
  // owner's decision on #1217, A).
  if (effect.firstOfEnemy && !attackCostsPayable(ctx.state, ctx.deps, attackerInstanceId, [targetInstanceId]))
    return notPaid("its additional costs to attack cannot all be paid");
  const part = cost.discardFromHand;
  let choices: { discard?: readonly InstanceId[] } = {};
  if (part) {
    const candidates = handDiscardCandidates(ctx.state, ctx.deps, sourceId, playerId, cost);
    if (candidates.length < part.min) return notPaid("not enough cards in hand to discard");
    const forced = candidates.length === part.min;
    if (!forced && frame.answer === null) {
      requestChoice(ctx, {
        playerId,
        prompt: {
          kind: "chooseTarget",
          slot: "discard",
          abilityId: null,
          purpose: "discard",
          cost: true,
          ...(candidates.every((id) => mustPlayer(ctx.state, playerId).hand.includes(id)) ? { ownHand: true } : {}),
        },
        options: candidates.map((id) => ({
          optionId: id,
          label: displayNameOf(ctx.state, id),
          ref: { kind: "card", instanceId: id } as const,
        })),
        minSelections: part.min,
        maxSelections: Math.min(candidates.length, part.max ?? candidates.length),
        frameId: frame.frameId,
      });
      return;
    }
    choices = { discard: forced ? candidates : candidates.filter((id) => frame.answer?.includes(id)) };
  }
  const plan = planCost(ctx.state, ctx.deps, sourceId, playerId, cost, choices, new Set());
  if (isPriceFault(plan)) return notPaid(plan.message);
  if (requirementTotal(plan.requirement) > 0) return notPaid("an additional attack cost has no resource part");
  if (effect.abilityAttackFrameId !== undefined || effect.basicShare) {
    // The attack is under way, or held for one share of several, so the cost does not stop it whole: this frame stays,
    // marked by a status card not given, and passes the mark on to the attack's enemy when it comes back (above).
    setFrame(ctx, { ...frame, answer: null, vars: { ...frame.vars, [SETTLING_VAR]: 1 } });
    payCost(ctx, sourceId, playerId, cost, plan, undefined, undefined, undefined, undefined, frame.frameId);
  } else {
    done();
    payCost(ctx, sourceId, playerId, cost, plan, undefined, undefined, undefined, undefined, effect.attackFrameId);
  }
  emit(ctx, { type: "additionalAttackCostPaid", ...log });
}

/** `executePayAttackCost`'s frame var: the cost was paid, and a status card it gave may still be replaced above. */
const SETTLING_VAR = "attackCost.settling";

/** Whether the enemy `effect` pays for is already marked as not attacked by its "(attack)" ability's attack. */
function abilityAttackUnpaidFor(state: GameState, effect: Extract<EffectSpec, { kind: "payAttackCost" }>): boolean {
  const attack = state.stack.find((frame) => frame.frameId === effect.abilityAttackFrameId);
  if (!attack || !isAttackFrame(attack)) return false;
  return sameAttack(state, attack).some((other) => other.attackCostsUnpaid?.includes(effect.targetInstanceId));
}

/** Whether the attack held back whole (`attackFrameId`) is already marked unpaid (`COST_NOT_PAID_VAR`). */
function heldAttackUnpaid(state: GameState, effect: Extract<EffectSpec, { kind: "payAttackCost" }>): boolean {
  const held = state.stack.find((frame) => frame.frameId === effect.attackFrameId);
  return !!held && "vars" in held && (held.vars[COST_NOT_PAID_VAR] ?? 0) > 0;
}

/** Whether the enemy `effect` pays for is already marked unpaid on its divided basic attack's `characterWouldAct`. */
function basicShareUnpaidFor(state: GameState, effect: Extract<EffectSpec, { kind: "payAttackCost" }>): boolean {
  const held = state.stack.find((frame) => frame.frameId === effect.attackFrameId);
  return held?.kind === "event" && held.attackCostsUnpaid?.includes(effect.targetInstanceId) === true;
}

/**
 * An additional cost to attack the enemy of one share of a divided basic attack (Giant Wasp) was left unpaid: the enemy
 * is marked on the attack's held `characterWouldAct` (`attackCostsUnpaid`). Owner ruling #1235 (2026-12-06), A, with
 * owner decisions 46A and #1217 A: only that share is skipped, as for an "(attack)" ability's division; the other shares
 * are made, the skipped damage is not dealt to the others, and what was paid stays paid. The share is dropped as the
 * attack is made (`makeBasicAttack`, logging `unpaidCostStopped` naming the enemy); with every share unpaid the attack
 * is stopped whole (`everyBasicShareUnpaid`).
 */
function markBasicShareUnpaid(ctx: Ctx, effect: Extract<EffectSpec, { kind: "payAttackCost" }>): void {
  const frameId = effect.attackFrameId;
  if (frameId === undefined) return;
  const target = effect.targetInstanceId;
  updateFrame(ctx, frameId, (f) =>
    f.kind === "event" && !(f.attackCostsUnpaid ?? []).includes(target)
      ? { ...f, attackCostsUnpaid: [...(f.attackCostsUnpaid ?? []), target] }
      : f,
  );
}

/**
 * Whether `frame` is a divided basic attack's held `characterWouldAct` whose every share's enemy was left unpaid
 * (`markBasicShareUnpaid`): nothing of the attack is made, as for an undivided one (`resolve/event.ts`).
 */
export function everyBasicShareUnpaid(frame: Frame<"event">): boolean {
  const event = frame.event;
  if (event.kind !== "characterWouldAct" || event.basic?.power !== "attack") return false;
  const unpaid = frame.attackCostsUnpaid ?? [];
  return unpaid.length > 0 && event.basic.shares.every((share) => unpaid.includes(share.targetInstanceId));
}

/**
 * The innermost effects frame of the "(attack)" ability `attack` belongs to (`attackOf`): the frame whose instruction
 * named the enemy, above the ability's root frame, and the one a later "then" of that text reads.
 */
function attackInstructionFrame(state: GameState, attack: AttackFrame): FrameId | undefined {
  const rootAt = state.stack.findIndex((frame) => frame.frameId === attack.attackOf);
  const root = state.stack[rootAt];
  if (root?.kind !== "effects") return undefined;
  let innermost = root.frameId;
  for (let index = rootAt - 1; index >= 0; index--) {
    const above = state.stack[index];
    if (above?.kind !== "effects" || above.abilityId !== root.abilityId) break;
    if (above.selfInstanceId !== root.selfInstanceId) break;
    innermost = above.frameId;
  }
  return innermost;
}

/**
 * An additional cost to attack an enemy an "(attack)" ability's instruction named was left unpaid (#1235): the enemy is
 * marked on the waiting attack (`attackCostsUnpaid`), so the damage and defeat the attack aims at it, already pushed
 * beneath the payment, are cancelled before their windows (`attackCostUnpaidStops`) and it is not attacked (no
 * retaliate, no "after you attack" naming it).
 *
 * Owner decision 46A (wave 10, Brother vs. Brother 58027): an unpaid additional cost to attack one enemy skips only
 * that enemy; RRG 1.8 "Cost" p.14 ("the effect associated with the costs does not occur"), read per enemy. The other
 * enemies' costs stay paid, and so does what was paid toward this one (FFG ruling October 12, 2026 - Ruling 5; the
 * owner's decision on #1217, A). The ability's other instructions still resolve (RRG 1.8 "Ability", p. 4; owner
 * decisions 49A and #1217 A), except text after a "then": the attack did not fully resolve, so it does not (RRG 1.8
 * "'Then'", p. 44; `preThenUnresolved`, cause `attackCostNotPaid`).
 */
function markAbilityAttackUnpaid(
  ctx: Ctx,
  effect: Extract<EffectSpec, { kind: "payAttackCost" }>,
  playerId: PlayerId,
): void {
  const frameId = effect.abilityAttackFrameId;
  if (frameId === undefined) return;
  const target = effect.targetInstanceId;
  updateFrame(ctx, frameId, (f) =>
    f.kind === "event" && !(f.attackCostsUnpaid ?? []).includes(target)
      ? { ...f, attackCostsUnpaid: [...(f.attackCostsUnpaid ?? []), target] }
      : f,
  );
  const attack = ctx.state.stack.find((frame) => frame.frameId === frameId);
  if (attack && isAttackFrame(attack))
    markPreThenUnresolved(ctx, attackInstructionFrame(ctx.state, attack), "attackCostNotPaid", target);
  emit(ctx, {
    type: "unpaidCostStopped",
    playerId,
    instanceId: effect.attackerInstanceId,
    stopped: "attack",
    targetInstanceId: target,
  });
}

/**
 * Whether the damage or defeat `frame` holds, not yet initiated, is an "(attack)" ability's attack aimed at an enemy it
 * is not made against after all (`markAbilityAttackUnpaid`): the event is then cancelled before its window. A share of
 * a division of the attack's damage is skipped like any other instruction's damage (owner decision 46A): only the share
 * for the enemy left unpaid is not dealt, the rest of the division goes on and the skipped damage is not dealt to the
 * other enemies (owner ruling #1235 (2026-12-06), A).
 */
export function attackCostUnpaidStops(ctx: Ctx, frame: Frame<"event">): boolean {
  const event = frame.event;
  if (event.kind !== "dealDamage" && event.kind !== "characterDefeated") return false;
  if (event.fromAttack !== true || event.parentFrameId == null) return false;
  // An overkill spill and damage moved off the attacked character are not an attack on whom they reach.
  if (event.kind === "dealDamage" && (event.spilledFromFrameId != null || event.notAttacked === true)) return false;
  // A defeat instruction's own defeat, not one the attack's damage caused (a spill may defeat an enemy not attacked).
  if (event.kind === "characterDefeated" && event.byEffect !== true) return false;
  const parentId = event.parentFrameId;
  const attack = ctx.state.stack.find((other) => other.frameId === parentId);
  if (!attack || !isAttackFrame(attack)) return false;
  const unpaid = new Set(sameAttack(ctx.state, attack).flatMap((other) => other.attackCostsUnpaid ?? []));
  if (unpaid.size === 0) return false;
  const target = event.kind === "dealDamage" ? event.targetInstanceId : event.instanceId;
  return unpaid.has(target);
}

/** The card whose rule asks an additional cost to attack `targetId` that `attackerId`'s controller cannot pay. */
export function unpayableAttackCostSource(
  state: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  targetId: InstanceId,
): InstanceId | null {
  if (!attackCostBars(state, deps, attackerId, targetId)) return null;
  const [first] = attackCostsOwed(state, deps, attackerId, targetId);
  return first && getInstance(state, first.sourceInstanceId) ? first.sourceInstanceId : null;
}
