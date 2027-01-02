/**
 * Target validity: RRG 1.8 "Target" (pp. 42–43). "A target is valid for an ability or game function if any part of
 * that ability can affect that target", and "If an ability or game function has multiple effects on its target, the
 * target is valid if at least one of those effects can affect the target." In particular "A target that cannot be
 * thwarted is not a valid target for a thwart-labeled ability" (so the main scheme, for a player a patrol minion is
 * engaged with; RRG 1.8 "Patrol", p. 32), and a character that cannot take damage is not a valid target for an ability
 * whose only effect on it is dealing damage (ruling, Apr 30, 2026 (1)), an attack's damage included (`attackCanDamage`;
 * ruling Mar 19, 2026 (2) for a basic attack, which `basicAttack` in `actions.ts` refuses by the same reading).
 *
 * One place judges it, read three ways (docs/phase7-wave3.md §3.5, §4 Q5):
 *
 * - **at initiation** (`abilityLacksValidTarget`): a player ability whose opening required choice has no valid
 *   candidate, and nothing else of its own to do, cannot be initiated (RRG 1.8 "Initiating Abilities", p. 24, step 2;
 *   "Choose (Game Element)", p. 12), so `playCard`/`useAbility` refuse it with `no_valid_target`, `legalActions` does
 *   not offer it, and a window does not offer an optional interrupt/response;
 * - **at the choice** (`requestTargetChoice` in `effects-frame.ts`): only valid targets are offered;
 * - **"up to" divisions** (`divisionCanAffect`), through the same per-effect checks.
 *
 * The resolution-time check stays as the backstop: a target can become invalid between the choice and the effect
 * (a patrol minion engaging in between, the analogue of ruling Apr 30, 2026 (5)), and `threatRemovalBlocked` then
 * stops the removal as it applies.
 *
 * A move of threat is judged by its source (`canMoveThreatFrom`, `moveThreatLacksSource`): RRG 1.8 "Move" (p. 30), "If
 * there is no valid source or destination for a move, the move cannot be made", and threat moved off a scheme is
 * removed from it, so a scheme its threat cannot be removed from is no source (owner ruling 2026-10-06,
 * docs/phase7-wave7.md §4.1).
 *
 * "A target that cannot be attacked is not a valid target for an attack-labeled ability" (p. 43): an "(attack)" ability
 * whose attack names no enemy its player may attack cannot be initiated, whatever else it does
 * (`attackNamesNoAttackableEnemy`; owner decision, 2026-10-08), as a "(thwart)" ability with no scheme to thwart cannot
 * (`thwartNamesNoValidScheme`).
 *
 * **A scheme with no threat is no target for a removal of threat** (`holdsThreat`; rules QA finding F1,
 * docs/phase7-wave10-qa-players.md): "A target is valid for an ability or game function if any part of that ability can
 * affect that target" (p. 42), "removing threat" being one of the listed effects on a target, and the same page's
 * exception names the valid target of a basic thwart as "a scheme with threat on it" ("Thwart", p. 44: "A character can
 * only initiate a basic thwart if there is a scheme with at least one threat for the character to remove or if that
 * character is confused"). So `removeThreat` and `thwart` cannot affect a scheme holding none, a division of threat
 * offers only schemes holding some, and an ability whose every part is such a removal ("Hero Action (thwart): Remove 3
 * threat from a scheme", "Exhaust → remove 1 threat from a scheme", the same with "If this removes the last threat …"
 * after it) cannot be initiated while no scheme holds threat. An ability with another part of its own ("Remove 2
 * threat from a scheme and deal 1 damage to an enemy") still can: it has a valid target, and its removal finds nothing
 * to choose as it resolves (`hasIndependentPart`). A confused character's thwart is the exception the rules give
 * ("Confuse, Confused", p. 13) and is not judged. Threat removed as a cost is the cost's own rule ("Cost", p. 13).
 *
 * A branch that names the chosen slot (`if`, `then`, an option) is judged by the effects inside it: "if that scheme
 * has threat on it, remove 3 threat from it" affects the scheme only through its removal, and reading the scheme in a
 * condition does nothing to it (`partCanAffect`).
 *
 * **What can affect nothing is read inside a branch and an option as at the top of an ability** (rules QA of
 * 2026-10-13, docs/qa-wave10-engine-rules.md S2, S4, M2). An `if` is judged by the branch that would run now
 * (`branchesThatCouldRun`; owner answer 59A, 2026-10-13): a removal with no threat to take is a
 * lost part inside it too, a part of its own inside it keeps the ability initiable, and a branch whose condition is
 * false now is no part at all. A "choose one" does not offer an option that requires a target and has none (RRG 1.8
 * "Choose (Option)", p. 12; `optionLacksValidTarget`). A printed cost scripted as leading effects is no part of the
 * effect (`AbilityDefinition.costEffects`; RRG 1.8 "Cost", p. 13).
 *
 * A character that cannot be healed by the ability (`RuleSpec cannotBeHealed`) is no target for its heal: healing damage
 * is one of the listed effects on a target (p. 42), and moving damage off a character heals it (ruling, Dec 8, 2023,
 * Ruling 125: "you cannot target him with Tic-Tac-Toe while Protect the Senator is in play").
 *
 * **A card that is already ready, or cannot ready, is no target for a ready** (`canBeReadied`; #1461, #568). "Readying
 * the target" is one of the listed effects on a target (p. 42), and only an exhausted card is readied (RRG 1.8 "Ready",
 * p. 36); ruling Mar 19, 2026 (5): an ability known to have no effect cannot be triggered. So "Response: After X-23
 * takes any amount of damage, ready X-23" is not offered while she is ready, and its limit is not used. "Target"
 * (p. 43) says the same of "a character with an attachment that says 'attached character cannot ready'": "Hero Action:
 * Exhaust Cloak of Levitation → ready Doctor Strange" pays nothing under Unnatural Storm (FFG's ruling on it and What
 * Doesn't Kill Me, docs/rulings/rrg-1-0-to-1-4/43-sinister-motives-miles-and-gwen.md).
 *
 * - The target must exist before costs are paid ("Initiating Abilities", p. 24, step 2; "Cost", p. 14; ruling Dec 8,
 *   2023, #128): a Tech upgrade exhausted to pay for "Ready each Tech upgrade you control" does not make it playable.
 *   An option is chosen after the payment (ruling May 10, 2024, #175), so it does count for All Systems Go!'s.
 * - A ready beside a part of its own stays initiable, and "Ready an ally. That ally gets +2 THW" may name a ready ally:
 *   the "multiple effects" bullet (p. 43) and ruling Apr 30, 2026 (1), which withdrew the older reading of "that
 *   [target]", supersede the earlier answers on Psychic Kicker (docs/rulings/rrg-1-0-to-1-4/
 *   10-expansion-card-questions-part-6.md; June 15, 2023, #29).
 * - An undamaged character still counts as a target for a heal, so "ready a character and heal 1 damage from it" stays
 *   usable on a ready, undamaged one: whether a heal could heal anything is not judged yet.
 * - Forced abilities are not judged here, for a ready as for every other effect: one that only readies a ready card
 *   resolves to nothing (`readyOrAnnounce`), where RRG 1.8 "Forced" (p. 20) says it does not initiate.
 *
 * An effect that names the chosen slot and is not one of the judged kinds (`thwart`, `removeThreat`, `dealDamage`,
 * `attack`, `discardFromPlay`, `flipCard`, `defeat`, `heal`, `ready` aimed straight at the slot, `moveThreat` from it,
 * `addCounters` on it, `addCountersCanAffect`) is assumed able to affect the target: the "multiple effects" bullet
 * makes the target valid if any one effect can, so an effect this module cannot judge never makes a target invalid.
 * An `addCounters` is judged by the room its target has: under every `counterLimit` on the card, and under the
 * ability's own "(to a maximum of X)" (`upTo`) when it has one.
 *
 * A replacement of a status card (`giveStatus` with `replacing`) is one effect, judged as a whole: it can affect a
 * character holding the card to replace that has room for the new one (`replacesStatusOn`). So "Replace that status
 * card with a different status card" cannot take the tough card off a Stalwart enemy, which can be neither stunned nor
 * confused (ruling Jun 20, 2024, post-RRG 1.5 #215: "a Stalwart enemy with Tough is not a valid target for Vapors of
 * Valtorr's ability"). #215 is FFG's reading of the "Target" bullets (RRG 1.8 p. 43: valid "if any part of that ability
 * can affect that target"; with multiple effects, "if at least one of those effects can"), which are word for word the
 * same in RRG v1.6, under which it was answered: "replace" is one effect, not a discard plus a give. Older rulings read
 * it the same way (docs/rulings/rrg-1-0-to-1-4/17-doctor-strange.md, 18-ronan-kree-fanatic-modular-set.md). So the
 * authority order settles it (docs/phase7-wave6.md §4.0). A plain give or discard of a status card is not judged,
 * except a give that is the whole of a player card's option (`optionGivesOnlyUntakeableStatus`).
 * An attack that also stuns its target keeps a target that cannot take its damage, and so does a piercing attack on a
 * target with a tough card (`attackPiercesTough`; ruling Jul 11, 2025).
 */

import { discardedCardGone } from "./discarded-card.js";
import { DISCARD_MOVED_SLOT } from "../select.js";
import type { AbilityId } from "@mc/content";
import { type AbilityCost, type AbilityDefinition, type EngineDeps, inPlayPicksOf } from "../abilities.js";
import type { InstanceId, PlayerId } from "../ids.js";
import {
  ATTACK_KEYWORDS,
  attackKeywordsOf,
  canTakeStatus,
  hasKeyword,
  isPermanent,
  statusActive,
} from "../keywords.js";
import { ACCELERATION_COUNTER, permanentStopsLeaving } from "../effects.js";
import { areaOfPlayer, cardOf, getInstance, getPlayer, isScheme } from "../query.js";
import { tuckRoom } from "../tuck-limit.js";
import { counterRoom } from "../counter-limit.js";
import { ANY_COUNTER, landingCounterType } from "../counter-types.js";
import {
  canBeReadied,
  cannotBeHealed,
  canMoveDamageFrom,
  cannotFlip,
  cannotLeavePlay,
  cannotBeDealtDamage,
  cannotTakeDamage,
  type DamageAttackInfo,
  iconsInPlay,
  lostAttackKeywords,
  patrolledBy,
  schemeActivationDestination,
} from "../rules.js";
import {
  activeAbilityRefs,
  activeRules,
  attackBarOf,
  attackerForbiddenEveryAttack,
  canAttack,
  type AttackBar,
  evaluate,
  isAttackTarget,
  cardsInPlay,
  type EffectContext,
  printedAbilityRefs,
  resolveRef,
  resolveValue,
  selectTargets,
  attackIgnoringOf,
  reachOf,
} from "../select.js";
import type { AttackKeyword, CardSelector, EffectSpec, StatusName, TargetQuery, TargetRef } from "../spec.js";
import type { Bindings } from "../stack.js";
import { inPlayCostCandidates } from "../actions.js";
import { chooseTargetCostChoices } from "../choose-target-cost.js";
import type { GameState } from "../state.js";
import { carriedByEvent, type TriggerEvent } from "../trigger-events.js";
import { createCtx } from "../ctx.js";
import { hiddenPileSize } from "../hidden-pile-state.js";
import { selectCards } from "./cards.js";
import { alreadyDefeated, anyAlreadyDefeated } from "./defeat.js";
import { removalBlockOf, threatRemovalBlocked, thwartBlockOf, thwartForbiddenOn, type RemovalBlock } from "./event.js";
import { thwartCostPayable } from "../thwart-cost.js";
import { isAttackInstruction } from "./attack-ability.js";
import { decksToChoose } from "./deck-choice.js";
import { isEncounterCardType } from "../villain/authority.js";

/**
 * Whether this card can take damage from `source` (a `cannotTakeDamage` rule aside). `fromAttack`: the damage is an
 * attack's dealt by `source` itself (`EffectSpec dealDamage.fromAttack`), read as its event will be (`DamageAttackInfo`,
 * docs/phase7-wave7.md §3.30).
 */
export const canDealDamageTo = (
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  source: InstanceId | null,
  fromAttack = false,
): boolean =>
  !cannotTakeDamage(
    state,
    deps,
    id,
    [source],
    fromAttack
      ? {
          attackerInstanceId: source,
          cardInstanceId: null,
          keywords: source === null ? [] : ATTACK_KEYWORDS.filter((name) => hasKeyword(state, source, name, deps)),
        }
      : undefined,
  );

/** Whether threat can be removed from this scheme by an effect of `source` that is not a thwart. */
export const canRemoveThreatFrom = (
  state: GameState,
  deps: EngineDeps,
  schemeId: InstanceId,
  source: InstanceId | null,
  ignoreCrisis = false,
  /** The removing ability (`EffectContext.abilityId`), for `threatCannotBeRemoved.exceptAbility`. */
  abilityId: AbilityId | null = null,
): boolean =>
  threatRemovalBlocked(
    state,
    deps,
    schemeId,
    source,
    false,
    ignoreCrisis,
    null,
    null,
    false,
    false,
    null,
    false,
    abilityId,
  ) === null;

/**
 * Whether threat can be moved off this scheme by an effect of `source`: it holds threat, and that threat can be
 * removed. RRG 1.8 "Move" (p. 30): "If threat is moved off a scheme, the moved threat is considered to be removed from
 * that scheme", and "If there is no valid source or destination for a move, the move cannot be made." So a crisis icon,
 * a `threatCannotBeRemoved` rule and a scheme with no threat each leave no source; a scheme holding less than the
 * amount named is still one (the move takes what is there). `removingPlayerId`: the player using the ability, as
 * `moveThreat` reads it when it applies (`threatRemoverOf`); absent, the source's controller.
 */
export const canMoveThreatFrom = (
  state: GameState,
  deps: EngineDeps,
  schemeId: InstanceId,
  source: InstanceId | null,
  removingPlayerId: PlayerId | null = null,
  abilityId: AbilityId | null = null,
): boolean =>
  (getInstance(state, schemeId)?.threat ?? 0) > 0 &&
  threatRemovalBlocked(
    state,
    deps,
    schemeId,
    source,
    false,
    false,
    null,
    null,
    false,
    false,
    removingPlayerId,
    false,
    abilityId,
  ) === null;

/**
 * Whether damage can be moved to this character: whether a `dealDamage` of the same ability could affect it, since
 * damage moved to a character is dealt to it (RRG 1.8 "Move", p. 30) and one that cannot take damage is no target for
 * that ("Target", p. 43).
 */
export const canMoveDamageTo = (state: GameState, deps: EngineDeps, id: InstanceId, context: EffectContext): boolean =>
  judgedCanAffect(
    state,
    deps,
    { kind: "dealDamage", target: { kind: "self" }, amount: { kind: "const", value: 1 } },
    id,
    context,
  );

/**
 * Whether this card holds threat a removal could take: RRG 1.8 "Target" (p. 42), "A target is valid … if any part of
 * that ability can affect that target", and a removal of threat does nothing to a scheme with none on it.
 */
export const holdsThreat = (state: GameState, id: InstanceId): boolean => (getInstance(state, id)?.threat ?? 0) > 0;

/** Whether `value` names `slot` anywhere (a `{ kind: "slot" }` ref or an `inSlot` query). */
function refersToSlot(value: unknown, slot: string): boolean {
  if (Array.isArray(value)) return value.some((item) => refersToSlot(item, slot));
  if (value === null || typeof value !== "object") return false;
  const record = value as Readonly<Record<string, unknown>>;
  if (record.kind === "slot" && record.slot === slot) return true;
  if (record.inSlot === slot) return true;
  return Object.values(record).some((item) => refersToSlot(item, slot));
}

const isSlotRef = (ref: TargetRef, slot: string): boolean => ref.kind === "slot" && ref.slot === slot;

/** The `removeThreat` acting on the card chosen into `slot`, anywhere in these effects, or null. */
function removalOnSlot(value: unknown, slot: string): Extract<EffectSpec, { kind: "removeThreat" }> | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = removalOnSlot(item, slot);
      if (found) return found;
    }
    return null;
  }
  if (value === null || typeof value !== "object") return null;
  const effect = value as Partial<Extract<EffectSpec, { kind: "removeThreat" }>>;
  if (effect.kind === "removeThreat" && effect.target && isSlotRef(effect.target, slot))
    return effect as Extract<EffectSpec, { kind: "removeThreat" }>;
  return removalOnSlot(Object.values(value), slot);
}

/**
 * Why a choice of scheme for a "remove threat" found no valid target, scheme by scheme (`choiceFoundNothing.blocked`,
 * #1295): each candidate holding threat with the block that kept its threat there and the cards behind it, read as the
 * choice is made (the blocker may leave play later in the same resolution, as Taunting Presence does with its host).
 * Undefined unless every candidate holding threat is blocked, or for any choice that is not a plain removal's (a
 * "(thwart)"-labeled one is judged as a thwart, `canThwartScheme`).
 */
export function blockedRemovalsOf(
  state: GameState,
  deps: EngineDeps,
  rest: readonly EffectSpec[],
  slot: string,
  candidates: readonly InstanceId[],
  context: EffectContext,
):
  | readonly (RemovalBlock & {
      readonly schemeInstanceId: InstanceId;
      readonly hosts: readonly (InstanceId | null)[];
    })[]
  | undefined {
  if (context.thwartLabeled) return undefined;
  const removal = removalOnSlot(rest, slot);
  if (!removal) return undefined;
  const holding = candidates.filter((id) => isScheme(state, id) && holdsThreat(state, id));
  if (holding.length === 0) return undefined;
  const blocks: (RemovalBlock & {
    readonly schemeInstanceId: InstanceId;
    readonly hosts: readonly (InstanceId | null)[];
  })[] = [];
  for (const id of holding) {
    const block = removalBlockOf(
      state,
      deps,
      id,
      context.selfInstanceId,
      removal.ignoreCrisis === true,
      context.abilityId ?? null,
    );
    if (!block) return undefined;
    // The hosts are kept with the event: the log is read later, after the same resolution may have discarded the blocker.
    const hosts = block.sources.map((source) => state.instances[source]?.attachedTo ?? null);
    blocks.push({ schemeInstanceId: id, ...block, hosts });
  }
  return blocks;
}

type JudgedEffect =
  | Extract<
      EffectSpec,
      {
        kind:
          | "thwart"
          | "removeThreat"
          | "dealDamage"
          | "attack"
          | "discardFromPlay"
          | "flipCard"
          | "defeat"
          | "heal"
          | "ready";
      }
    >
  | ReplaceStatus;

/** A `giveStatus` that replaces a status card the target holds ("replace that status card with …"). */
type ReplaceStatus = Extract<EffectSpec, { kind: "giveStatus" }> & { readonly replacing: StatusName };

const isReplaceStatus = (effect: EffectSpec): effect is ReplaceStatus =>
  effect.kind === "giveStatus" && effect.replacing !== undefined;

/**
 * Whether a `replacing` status card on `id` can be replaced with a `status` card: `id` holds one and has room for the
 * other (`canTakeStatus`; RRG 1.8 "Status Cards", p. 41, "Stalwart", p. 40). The one check the replacement makes as it
 * resolves and target validity makes before (ruling Jun 20, 2024, post-RRG 1.5 #215).
 */
export const replacesStatusOn = (
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  replacing: StatusName,
  status: StatusName,
): boolean => (getInstance(state, id)?.statuses[replacing] ?? 0) > 0 && canTakeStatus(state, id, status, deps);

const isJudged = (effect: EffectSpec): effect is JudgedEffect =>
  effect.kind === "thwart" ||
  effect.kind === "removeThreat" ||
  effect.kind === "dealDamage" ||
  effect.kind === "attack" ||
  effect.kind === "discardFromPlay" ||
  effect.kind === "flipCard" ||
  effect.kind === "defeat" ||
  effect.kind === "heal" ||
  effect.kind === "ready" ||
  isReplaceStatus(effect);

/**
 * Whether this card can be discarded from play by an ability of `source`: no `cannotLeavePlay` (one limited to card
 * abilities counts when there is a `source`, docs/phase7-wave7.md §3.10; one limited to discards always counts,
 * docs/phase7-wave8.md §3.35), and not Permanent
 * unless `source` is of its own set (RRG 1.8 "Permanent", p. 32: "not valid targets for card effects that would cause
 * the permanent card to leave play", the constant ability limiting it to effects on cards not from this card's set;
 * `permanentStopsLeaving`, docs/phase7-wave5.md §4.1 Q46).
 */
export const canDiscardFromPlay = (
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  source: InstanceId | null = null,
): boolean => {
  const sourceCardId = source === null ? undefined : getInstance(state, source)?.cardId;
  return !permanentStopsLeaving(state, deps, id, sourceCardId) && !cannotLeavePlay(state, deps, id, sourceCardId, true);
};

/**
 * Whether an attack with these keywords would discard a tough status card from `id`, the character it attacks: it has
 * piercing (not lost against `id`, `attacksLoseKeywords`) and `id` has a tough card. RRG 1.8 "Piercing" (p. 32) discards
 * them "before this attack deals damage", so piercing is an effect of the attack on its target besides its damage, and
 * one the target "cannot take damage" does not stop: ruling July 11, 2025, "Piercing Strike's alteration
 * effect makes it so that an enemy with Tough can still be its target, even if that same enemy 'cannot take damage,'
 * resulting in the Tough status card being removed" (RRG 1.8 "Target", p. 43: valid if any part can affect it).
 */
export const attackPiercesTough = (
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  keywords: readonly AttackKeyword[],
): boolean =>
  keywords.includes("piercing") &&
  // `keywords` come from `attackKeywordsOf`, which already left out what the attacker's attacks lose.
  !lostAttackKeywords(state, deps, id, null).includes("piercing") &&
  statusActive(state, id, "tough", deps);

/** The character an `attack` effect attacks with: its `attacker`, else the controller's identity (`apply-effect.ts`). */
const attackerOf = (
  state: GameState,
  effect: Extract<EffectSpec, { kind: "attack" }>,
  context: EffectContext,
): InstanceId | null =>
  resolveRef(state, effect.attacker ?? { kind: "identityOf", player: { kind: "controller" } }, context)[0] ?? null;

/**
 * Whether the damage of this `attack` effect can be taken by `id`. RRG 1.8 "Target" (p. 43): "A target that 'cannot
 * take damage' is not a valid target for an ability or game function whose only effect on that target is to deal it
 * damage"; an attack's effect on the character it attacks is its damage (ruling Mar 19, 2026 (2) refuses a basic
 * attack on such a target whatever the attacker's own abilities would do after it). Read as the damage will be when it
 * lands (`DamageAttackInfo`, `canTakePlayerAttack`): its sources are the attacker and the card making the attack, with
 * the keywords the attack has now, so a rule scoped by source ("the X player cannot damage …") or by the attack
 * ("unless the attack has ranged") answers the same here and there. A keyword an interrupt grants once the attack is
 * declared (`modifyAttack.keywords`) is not known yet; the basic attack's check does not know it either.
 *
 * An attacker that cannot be told yet (a slot a later choice binds) is not judged: the target counts as valid.
 */
function attackCanDamage(
  state: GameState,
  deps: EngineDeps,
  effect: Extract<EffectSpec, { kind: "attack" }>,
  id: InstanceId,
  context: EffectContext,
): boolean {
  const attacker = attackerOf(state, effect, context);
  if (attacker === null) return true;
  const via = context.selfInstanceId;
  const has = attackKeywordsOf(state, deps, {
    attackerInstanceId: attacker,
    viaInstanceId: via,
    basic: false,
    ...(effect.keywords ? { keywords: effect.keywords } : {}),
    targetInstanceId: id,
  });
  const attack: DamageAttackInfo = {
    attackerInstanceId: attacker,
    cardInstanceId: via,
    keywords: effect.overkill === true && !has.includes("overkill") ? [...has, "overkill"] : has,
  };
  // Damage that is moved there needs a character that can take it, whatever piercing does (RRG 1.8 "Move", p. 30).
  if (effect.moveDamageFrom) return !cannotTakeDamage(state, deps, id, [attacker, via], attack);
  // Piercing that would discard the target's tough card affects it whether or not it can take the damage, but only
  // if the damage is dealt at all: "cannot be dealt damage" leaves piercing nothing to act on (RRG 1.8 "Piercing",
  // p. 32; docs/phase7-wave11-scenarios.md §S3.5).
  if (attackPiercesTough(state, deps, id, has) && !cannotBeDealtDamage(state, deps, id, [attacker, via], attack))
    return true;
  return !cannotTakeDamage(state, deps, id, [attacker, via], attack);
}

/**
 * The effects inside `value` through which an "(attack)" ability would attack the card bound to `slot`: an `attack`
 * aimed at it, a `dealDamage` instruction aimed at it that is the attack's damage (`isAttackInstruction`), and a
 * `defeat` aimed at it. A branch, an option and post-"then" text are read too.
 */
function attacksThroughSlot(value: unknown, slot: string, found: EffectSpec[] = []): EffectSpec[] {
  if (Array.isArray(value)) {
    for (const item of value) attacksThroughSlot(item, slot, found);
    return found;
  }
  if (value === null || typeof value !== "object") return found;
  const record = value as Readonly<Record<string, unknown>>;
  if (
    (record.kind === "attack" || record.kind === "dealDamage" || record.kind === "defeat") &&
    refersToSlot(record.target, slot)
  ) {
    const effect = value as Extract<EffectSpec, { kind: "attack" | "dealDamage" | "defeat" }>;
    // A defeat instruction of an "(attack)" ability attacks the enemy it names, as its damage does.
    if (effect.kind === "attack" || effect.kind === "defeat" || isAttackInstruction(effect)) found.push(effect);
  }
  for (const item of Object.values(record)) attacksThroughSlot(item, slot, found);
  return found;
}

/**
 * The context a target choice's query is read in. When an effect after the choice attacks the chosen card (an `attack`
 * instruction, or a damage instruction of an "(attack)"-labeled ability: `attacksThroughSlot`), the choice is that of
 * an attack's target, so a card players may attack "as if it were a minion" (`RuleSpec attackableAsMinion`,
 * docs/phase7-wave9.md §3.50) is read as one (`EffectContext.choosingAttackTarget`). Any other choice gets `context`
 * back: such a card is no candidate for an ability that is not an attack.
 */
export function attackChoiceContext(rest: readonly EffectSpec[], slot: string, context: EffectContext): EffectContext {
  const attacks = attacksThroughSlot(rest, slot).some((effect) => effect.kind === "attack" || context.attackLabeled);
  return attacks ? { ...context, choosingAttackTarget: true } : context;
}

/** The identity an "(attack)" ability's damage attacks with: its controller's (RRG 1.8 "Labeled Ability", p. 26). */
const labeledAttacker = (state: GameState, context: EffectContext): InstanceId | null =>
  context.controllerId == null ? null : (getPlayer(state, context.controllerId)?.identity.instanceId ?? null);

/** Every `attack` instruction inside `value`, whatever it targets (a branch, an option and post-"then" text too). */
function attackInstructions(value: unknown, found: Extract<EffectSpec, { kind: "attack" }>[] = []) {
  if (Array.isArray(value)) {
    for (const item of value) attackInstructions(item, found);
    return found;
  }
  if (value === null || typeof value !== "object") return found;
  const record = value as Readonly<Record<string, unknown>>;
  if (record.kind === "attack") found.push(value as Extract<EffectSpec, { kind: "attack" }>);
  for (const item of Object.values(record)) attackInstructions(item, found);
  return found;
}

/** The characters an "(attack)" ability's choice through `slot` is judged for (`attackTargetAllowed`). */
function slotAttackers(
  state: GameState,
  rest: readonly EffectSpec[],
  slot: string,
  context: EffectContext,
): (InstanceId | null)[] {
  const through = attacksThroughSlot(rest, slot);
  const attackers =
    through.length > 0
      ? through.map((effect) =>
          effect.kind === "attack" ? attackerOf(state, effect, context) : labeledAttacker(state, context),
        )
      : attackInstructions(rest).map((effect) => attackerOf(state, effect, context) ?? labeledAttacker(state, context));
  if (attackers.length === 0) attackers.push(labeledAttacker(state, context));
  return attackers;
}

/**
 * Whether the enemy `id` may be chosen for `slot` in an "(attack)" ability (`EffectContext.attackLabeled`): only an
 * enemy the attacking character may attack right now. RRG 1.8 "Attack (Player Ability Type)" (p. 10): "Hero and ally
 * attacks can target any enemy, unless a card ability (such as guard) is preventing that enemy from being attacked";
 * FFG ruling 197 (May 30, 2024): "Any enemy targeted by an Attack-labeled event or ability is considered 'attacked'",
 * so an enemy the ability only stuns or confuses (Tackle, Flurry of Blades, Unlikely Duo) is attacked too; owner ruling
 * Q49 (docs/phase7-wave8.md §4.1): guard is checked for every enemy the attack targets, and a chosen-target instruction
 * does not offer a guarded villain. Unlike `slotTargetValid` this is not "valid if any effect can affect it": whatever
 * the ability does to the chosen enemy, it may not be attacked. The attacker is the one an effect attacking through
 * the slot names (`attacksThroughSlot`); for a slot nothing attacks through, the attacker of the ability's `attack`
 * instructions that follow (the controller's identity while their attacker is not chosen yet), else the controller's
 * identity (`labeledAttacker`, as `noteTargetedByAbility` records it).
 * Anything that is not an enemy and an unlabeled ability are always allowed.
 */
export function attackTargetAllowed(
  state: GameState,
  deps: EngineDeps,
  rest: readonly EffectSpec[],
  slot: string,
  id: InstanceId,
  context: EffectContext,
): boolean {
  return barredSlotAttacker(state, deps, rest, slot, id, context) === null;
}

/** The first attacker of an "(attack)" ability's choice through `slot` that may not attack `id`, or null for none. */
export function barredSlotAttacker(
  state: GameState,
  deps: EngineDeps,
  rest: readonly EffectSpec[],
  slot: string,
  id: InstanceId,
  context: EffectContext,
): InstanceId | null {
  if (!context.attackLabeled || !isAttackTarget(state, id, deps)) return null;
  const barred = slotAttackers(state, rest, slot, context).find(
    (attacker) =>
      attacker !== null &&
      !canAttack(state, attacker, id, deps, false, context.attackIgnoresGuard === true, context.attackGuardFrom),
  );
  return barred ?? null;
}

/** Whether this judged effect can affect `id`, the same check its event makes as it applies. */
function judgedCanAffect(
  state: GameState,
  deps: EngineDeps,
  effect: JudgedEffect,
  id: InstanceId,
  context: EffectContext,
): boolean {
  if (effect.kind === "dealDamage") {
    // An "(attack)" ability's damage to an enemy attacks it (owner rulings Q48 and Q49): not one it may not attack.
    if (context.attackLabeled && isAttackInstruction(effect) && isAttackTarget(state, id, deps)) {
      const attacker = labeledAttacker(state, context);
      if (
        attacker !== null &&
        !canAttack(state, attacker, id, deps, false, context.attackIgnoresGuard === true, context.attackGuardFrom)
      )
        return false;
    }
    return canDealDamageTo(state, deps, id, context.selfInstanceId, effect.fromAttack === true);
  }
  if (effect.kind === "attack") return attackCanDamage(state, deps, effect, id, context);
  if (effect.kind === "discardFromPlay") return canDiscardFromPlay(state, deps, id, context.selfInstanceId);
  // "You cannot flip …" (docs/phase7-wave7.md §3.64): a card a `cannotFlip` rule names is no target for a flip.
  if (effect.kind === "flipCard") return !cannotFlip(state, deps, id, context.controllerId);
  // A card a `cannotBeHealed` rule names for this source is no target for its heal (Ruling 125, Dec 8, 2023).
  if (effect.kind === "heal") return !cannotBeHealed(state, deps, id, context.selfInstanceId);
  if (effect.kind === "ready") return canBeReadied(state, deps, id, context.selfInstanceId);
  if (effect.kind === "giveStatus") return replacesStatusOn(state, deps, id, effect.replacing, effect.status);
  // A card already defeated, in play only while its When Defeated abilities resolve, cannot be defeated again
  // (`alreadyDefeated`; RRG 1.8 "When Defeated Abilities", p. 48). The rules that stop a defeat as it applies
  // ("cannot be defeated", Permanent) are not judged here, as before.
  if (effect.kind === "defeat") {
    // An "(attack)" ability's defeat of an enemy attacks it (`attack-ability.ts`, "A defeat instruction").
    if (context.attackLabeled && isAttackTarget(state, id, deps)) {
      const attacker = labeledAttacker(state, context);
      if (
        attacker !== null &&
        !canAttack(state, attacker, id, deps, false, context.attackIgnoresGuard === true, context.attackGuardFrom)
      )
        return false;
    }
    return !alreadyDefeated(state, id);
  }
  if (effect.kind === "removeThreat") {
    // No threat, nothing for the removal to take (`holdsThreat`).
    if (!holdsThreat(state, id)) return false;
    // A "(thwart)"-labeled ability's removal is a thwart by its controller's identity (`EffectContext.thwartLabeled`).
    if (context.thwartLabeled && isScheme(state, id))
      return canThwartScheme(state, deps, id, context, { ignoreCrisis: effect.ignoreCrisis });
    return canRemoveThreatFrom(
      state,
      deps,
      id,
      context.selfInstanceId,
      effect.ignoreCrisis === true,
      context.abilityId ?? null,
    );
  }
  // A thwart of a scheme with no threat removes nothing. A confused thwarter's attempt needs no valid target (RRG 1.8
  // "Confuse, Confused", p. 13), so its schemes are judged as before.
  if (!holdsThreat(state, id) && !thwarterConfused(state, deps, effect, context)) return false;
  return canThwartScheme(state, deps, id, context, effect);
}

/** Whether the character a `thwart` effect names as thwarting (else the controller's identity) is confused. */
const thwarterConfused = (
  state: GameState,
  deps: EngineDeps,
  effect: Extract<EffectSpec, { kind: "thwart" }>,
  context: EffectContext,
): boolean =>
  resolveRef(state, effect.thwarter ?? { kind: "identityOf", player: { kind: "controller" } }, context).some((id) =>
    statusActive(state, id, "confused", deps),
  );

/**
 * Whether a thwart by `thwarter` (else the controller's identity) can remove threat from this scheme: the same
 * arguments `applyRemoveThreat` passes for the removal a thwart makes, so a crisis icon, patrol, a `cannotThwart` and
 * a `threatCannotBeRemoved` rule are all read. RRG 1.8 "Target" (p. 43): "A target that cannot be thwarted is not a
 * valid target for a thwart-labeled ability."
 */
export function canThwartScheme(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  context: EffectContext,
  thwart: {
    readonly thwarter?: TargetRef | undefined;
    readonly ignoreCrisis?: boolean | undefined;
    readonly ignorePatrol?: boolean | undefined;
  } = {},
): boolean {
  const thwarter =
    resolveRef(state, thwart.thwarter ?? { kind: "identityOf", player: { kind: "controller" } }, context)[0] ?? null;
  return (
    threatRemovalBlocked(
      state,
      deps,
      id,
      thwarter,
      true,
      thwart.ignoreCrisis === true,
      context.controllerId,
      thwarter,
      thwart.ignorePatrol === true,
      false,
      null,
      false,
      context.abilityId ?? null,
    ) === null &&
    // docs/phase7-wave5.md §4.1 Q18: not a target if its additional thwart cost cannot be paid (RRG 1.8 "Cost", p. 13).
    (context.controllerId === null || thwartCostPayable(state, deps, context.controllerId, id, context.selfInstanceId))
  );
}

/**
 * Whether this one effect can affect `id` bound to `slot`: true or false for a judged effect aimed at the slot, and
 * undefined for anything else (which the caller counts as able to affect it).
 */
function effectCanAffect(
  state: GameState,
  deps: EngineDeps,
  effect: EffectSpec,
  slot: string,
  id: InstanceId,
  context: EffectContext,
  rest: readonly EffectSpec[],
): boolean | undefined {
  if (effect.kind === "moveThreat") {
    // The scheme the threat leaves is the move's source; a slot it only arrives on is not judged.
    const { from, ...others } = effect;
    if (!isSlotRef(from, slot) || refersToSlot(others, slot)) return undefined;
    return canMoveThreatFrom(state, deps, id, context.selfInstanceId, null, context.abilityId ?? null);
  }
  if (isDamageMove(effect)) {
    const { moveDamageFrom: from, target: to, ...others } = effect;
    const leaves = isSlotRef(from, slot);
    if (leaves === isSlotRef(to, slot) || refersToSlot(others, slot)) return undefined;
    // An "(attack)" attacks the enemy chosen whether or not there is damage to move to it (Vibranium Suit resolved with
    // an undamaged hero; FFG ruling 197, May 30, 2024), so its source does not narrow that choice.
    if (effect.kind === "attack" && !leaves) return attackCanDamage(state, deps, effect, id, context);
    const before = effectsBefore(rest, effect);
    return damageMoveCanBeMade(state, deps, effect, before, context, leaves ? { from: id } : { to: id });
  }
  if (effect.kind === "addCounters") {
    const { target, ...others } = effect;
    if (!isSlotRef(target, slot) || refersToSlot(others, slot)) return undefined;
    return addCountersCanAffect(state, deps, effect, id, context);
  }
  if (!isJudged(effect)) return undefined;
  const { target, ...others } = effect;
  if (!isSlotRef(target, slot) || refersToSlot(others, slot)) return undefined;
  return judgedCanAffect(state, deps, effect, id, context);
}

/**
 * The effects of `list` that resolve before `effect` on its own path, in order: those before it in its own list and
 * before each list enclosing it, never another branch's or option's. Null when `effect` is not there exactly once.
 */
function effectsBefore(list: readonly EffectSpec[], effect: EffectSpec): readonly EffectSpec[] | null {
  const paths = (within: readonly EffectSpec[]): (readonly EffectSpec[])[] =>
    within.flatMap((each, index) => {
      if (each === effect) return [within.slice(0, index)];
      return nestedEffects(each)
        .flatMap(paths)
        .map((inner) => [...within.slice(0, index), ...inner]);
    });
  const found = paths(list);
  return found.length === 1 ? found[0]! : null;
}

/** An effect that moves damage: `moveDamage`, or an "(attack)" whose damage is moved (`attack.moveDamageFrom`). */
type DamageMove =
  | Extract<EffectSpec, { kind: "moveDamage" }>
  | (Extract<EffectSpec, { kind: "attack" }> & { readonly moveDamageFrom: TargetRef });
const isDamageMove = (effect: EffectSpec): effect is DamageMove =>
  effect.kind === "moveDamage" || (effect.kind === "attack" && effect.moveDamageFrom !== undefined);

/**
 * Whether this move of damage can be made, as far as can be told now: RRG 1.8 "Move" (p. 30), it needs a source and a
 * destination, two different characters, the first able to lose the damage (`canMoveDamageFrom`) and the second to take
 * it. The one answer for the ability (or option) that makes the move and for the choice of either end (`chosen`: the
 * candidate).
 *
 * It is judged before its time only when everything that resolves `before` it, a cost still to pay included
 * (`EffectContext.costMayChangeMoves`), is known to leave damage, healing and who is in play as they are
 * (`STILL_EFFECTS`; an earlier move that cannot be made). Otherwise, and when `before` cannot be told (null) or an end
 * is not known yet, it counts as possible, and is decided as it resolves.
 */
function damageMoveCanBeMade(
  state: GameState,
  deps: EngineDeps,
  move: DamageMove,
  before: readonly EffectSpec[] | null,
  context: EffectContext,
  chosen: { readonly from?: InstanceId; readonly to?: InstanceId } = {},
): boolean {
  const still = (effect: EffectSpec, index: number): boolean =>
    STILL_EFFECTS.has(effect.kind) ||
    (isDamageMove(effect) && !damageMoveCanBeMade(state, deps, effect, before!.slice(0, index), context));
  if (before === null || context.costMayChangeMoves || !before.every(still)) return true;
  const attacks = move.kind === "attack";
  const sources = (
    chosen.from !== undefined ? [chosen.from] : moveEndCandidates(state, move.moveDamageFrom, before, context)
  )?.filter((id) => canMoveDamageFrom(state, deps, id, context.selfInstanceId));
  const toward = attacks ? { ...context, choosingAttackTarget: true as const } : context;
  const targets = (
    chosen.to !== undefined ? [chosen.to] : moveEndCandidates(state, move.target, before, toward)
  )?.filter((id) =>
    attacks ? attackCanDamage(state, deps, move, id, context) : canMoveDamageTo(state, deps, id, context),
  );
  if (!sources || !targets) return sources?.length !== 0 && targets?.length !== 0;
  return sources.some((from) => targets.some((to) => to !== from));
}

/**
 * The effects after which a later move of damage can still be judged as the game stands now: they change no damage, no
 * healing, who is in play or who can take damage. Kept short on purpose: an effect missing here only means the move is
 * decided as it resolves. Left out on purpose, here and in `STILL_COSTS`: a card in play that answers one of these with
 * damage ("Forced Response: After your hero exhausts, take 1 damage"). The move is judged without it.
 */
const STILL_EFFECTS: ReadonlySet<EffectSpec["kind"]> = new Set<EffectSpec["kind"]>([
  "chooseTarget",
  "chooseCards",
  "choosePlayer",
  "chooseDeck",
  "chooseNumber",
  "chooseCardType",
  "draw",
  "addCounters",
  "setVar",
]);

/**
 * The parts of a cost that do the same (`STILL_EFFECTS`): exhausting, counters, cards in hand, a choice. Not resources:
 * the cards and abilities that pay can do anything ("take 1 damage → generate a [wild] resource", Grim Resolve 43010;
 * "after you spend this card, deal 1 damage to the villain", Audacity 21046).
 */
const STILL_COSTS: ReadonlySet<string> = new Set<keyof AbilityCost>([
  "exhaustSelf",
  "exhaustIdentity",
  "exhaustCards",
  "spendCounters",
  "placeCounters",
  "discardFromHand",
  "discardRandomFromHand",
  "discardRandomFromHandFilter",
  "chooseTarget",
  "chooseTargets",
  "chooseCard",
  "chooseX",
]);

/** `EffectContext.costMayChangeMoves` for an ability's printed cost, that of a card being played for it included. */
function costMayChangeMoves(state: GameState, cost: AbilityCost | undefined, sourceId: InstanceId): boolean {
  const source = cardOf(state, sourceId);
  const played = source !== undefined && "cost" in source && !cardsInPlay(state).includes(sourceId);
  return (played && source.cost !== 0) || !Object.keys(cost ?? {}).every((part) => STILL_COSTS.has(part));
}

/** `EffectContext.costPicks`. */
function costPicksOf(
  state: GameState,
  deps: EngineDeps,
  cost: AbilityCost | undefined,
  sourceId: InstanceId,
  playerId: PlayerId,
): Bindings {
  const choose = cost?.chooseTarget;
  return {
    ...Object.fromEntries(
      inPlayPicksOf(cost).map(({ mode, pick }) => [
        pick.slot,
        inPlayCostCandidates(state, deps, sourceId, playerId, mode, pick),
      ]),
    ),
    ...(choose ? { [choose.slot]: chooseTargetCostChoices(state, deps, sourceId, playerId, choose) } : {}),
  };
}

/**
 * Of the cards that match a pick of `sourceId`'s ability cost, those to offer where the ability moves damage from or to
 * the card picked ("exhaust an ally → move 1 damage from that ally to the villain"): the ones the ability has a target
 * with (`effectsTargetFault`), so every one of them when it can also do something else. All of them too when none that
 * `canPay` is one: the ability is then refused for it. The triggering event is not known here (`notKnownYet`).
 */
export function pickedToMoveDamage(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  pick: { readonly slot: string; readonly query: TargetQuery },
  matching: readonly InstanceId[],
  canPay: (id: InstanceId) => boolean = () => true,
): readonly InstanceId[] {
  const card = cardOf(state, sourceId);
  const definition = [...activeAbilityRefs(state, sourceId, deps), ...(card ? printedAbilityRefs(card) : [])]
    .map(({ id }) => deps.abilities[id])
    .find(
      (ability) =>
        ability?.cost !== undefined &&
        [ability.cost.chooseTarget, ...inPlayPicksOf(ability.cost).map((entry) => entry.pick)].some(
          (own) => own?.slot === pick.slot && own.query === pick.query,
        ),
    );
  if (!definition) return matching;
  const { effects } = definition;
  if (!flattenEffects(effects).some((effect) => isDamageMove(effect) && refersToSlot(effect, pick.slot)))
    return matching;
  const context = contextBeforePicks(state, deps, definition, sourceId, playerId, null);
  const serving = matching.filter((id) => {
    const picked = { ...context, bindings: { ...context.bindings, [pick.slot]: [id] } };
    return effectsTargetFault(state, deps, effects, picked, playerId, definition.costEffects ?? 0) === null;
  });
  return serving.some(canPay) ? serving : matching;
}

/**
 * The characters an end of a move of damage could be: the one it names (none when nobody in play is named), or, for a
 * slot, those the choice that fills it could offer: the last one `before` the move, else a pick of its unpaid cost
 * (`EffectContext.costPicks`), else what the slot holds now. Null when that cannot be told yet.
 */
function moveEndCandidates(
  state: GameState,
  end: TargetRef,
  before: readonly EffectSpec[],
  context: EffectContext,
): readonly InstanceId[] | null {
  if (end.kind !== "slot") return notKnownYet(end, context) ? null : inPlayFirst(state, end, context);
  const choice = before.filter((effect) => "slot" in effect && effect.slot === end.slot).at(-1);
  if (choice === undefined) {
    const picks = context.costPicks?.[end.slot];
    return picks ?? (context.bindings[end.slot] === undefined ? null : inPlayFirst(state, end, context));
  }
  if (choice.kind !== "chooseTarget") return null;
  // "Another character" leaves out the first one, which the caller does too (`damageMoveCanBeMade`).
  const { excludeSlots: _narrows, ...query } = choice.query;
  return notKnownYet(query, context) ? null : selectTargets(state, query, context);
}

/** Whether `value` reads what is not bound yet, or a triggering event this judgement was not given. */
const notKnownYet = (value: unknown, context: EffectContext): boolean =>
  readsBindings(value) || (!context.event && readsEvent(value));

/** The kinds that read the triggering event without "event" opening their name. */
const READS_EVENT: ReadonlySet<string> = new Set([
  "defeatExcessDamage",
  "defeatExcessThreat",
  "defeatingPlayer",
  "grantedTo",
  "attackUsedAtk",
  "exactlyDefeated",
  "basicPowerIs",
  "basicPowerStatIs",
]);

/** Whether `value` reads the triggering event ("the attacking enemy", "if that attack dealt damage"). */
function readsEvent(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(readsEvent);
  if (value === null || typeof value !== "object") return false;
  const { kind } = value as { readonly kind?: unknown };
  if (typeof kind === "string" && (kind.startsWith("event") || READS_EVENT.has(kind))) return true;
  return Object.values(value).some(readsEvent);
}

/** The character an end of a move of damage names in play: of several, the move takes the first (spec.ts). */
function inPlayFirst(state: GameState, end: TargetRef, context: EffectContext): readonly InstanceId[] {
  const inPlay = cardsInPlay(state);
  return resolveRef(state, end, context)
    .filter((id) => inPlay.includes(id))
    .slice(0, 1);
}

/**
 * Whether this `addCounters` can place at least one counter on `id`: under every `counterLimit` on it for the type the
 * counters land as (`counterRoom`, an all-purpose counter as the type the card defines; a "cannot have flame counters
 * placed on him" is a limit of 0). Combined with the target's other effects by `slotTargetValid`.
 *
 * Every source is judged, an encounter card's included: an encounter choice of "one of their Synergy environments" (The
 * Mangog, Door Between Worlds) no longer offers a full one while another has room, and with every one full it has no
 * valid target and places nothing (docs/phase7-wave9.md §3.61, its earlier engine reading superseded 2026-12-04 by RRG
 * 1.8 p. 42, PR #1204).
 *
 * The ability's own "(to a maximum of X)" (`upTo`) is read as `apply-effect.ts` reads it: against every counter of
 * the landing type the card holds, whoever placed them, so a card already holding X or more can take none from this
 * ability and is no target for it. Ruling March 30, 2026 – Ruling 1: the maximum is local to the ability, but it caps
 * the counters on the card ("If Groot had 10 growth counters on him, playing Root Stomp wouldn't add another"), and an
 * ability at its maximum cannot be used for nothing ("If [George Stacy] is already at 3 cards attached, he can't
 * trigger his own ability").
 */
function addCountersCanAffect(
  state: GameState,
  deps: EngineDeps,
  effect: Extract<EffectSpec, { kind: "addCounters" }>,
  id: InstanceId,
  context: EffectContext,
): boolean {
  const counterType = landingCounterType(state, id, effect.counterType, deps);
  const held = getInstance(state, id)?.counters[counterType] ?? 0;
  // A maximum read from what the ability's own resolution decides (a var it binds, how it was paid for) is not known
  // yet, and an unset var reads 0: it is taken as no maximum, as `branchesThatCouldRun` and `spentRemovals` do.
  const unknown = effect.upTo !== undefined && (readsBindings(effect.upTo) || readsPayment(effect.upTo));
  const upTo =
    effect.upTo === undefined || unknown ? Number.POSITIVE_INFINITY : resolveValue(state, effect.upTo, context, deps);
  // RRG 1.8 "Target" p. 42: valid only if some part of the ability can affect it; an enemy at its counter limit (or
  // barred from that counter) cannot take the counter, so where that is the only effect on it, it is not a valid
  // target. The attack label adds no effect (ruling March 19, 2026 – Ruling 2). With another effect that can affect it
  // (damage), it stays valid (ruling April 30, 2026 – Ruling 1).
  return Math.min(counterRoom(state, deps, id, counterType), upTo - held) > 0;
}

/** An `addCounters` with its own "(to a maximum of X)" on a chosen slot: one the fast path must judge. */
const isCappedSlotPlacement = (effect: EffectSpec): boolean =>
  effect.kind === "addCounters" && effect.upTo !== undefined && effect.target.kind === "slot";

/**
 * Whether `id` is a valid target for `slot`, given the effects that follow the choice (`rest`): valid if any effect
 * naming the slot can affect it, or if nothing judged names the slot at all.
 */
export function slotTargetValid(
  state: GameState,
  deps: EngineDeps,
  rest: readonly EffectSpec[],
  slot: string,
  id: InstanceId,
  context: EffectContext,
): boolean {
  let judged = false;
  for (const effect of rest) {
    if (!refersToSlot(effect, slot)) continue;
    const can = partCanAffect(state, deps, effect, slot, id, context, rest);
    if (can === true) return true;
    if (can === false) judged = true;
  }
  return !judged;
}

/** The keys of a branch that hold its effects, and the condition it reads. */
const BRANCH_KEYS: readonly string[] = ["then", "otherwise", "effects", "options", "condition"];

/**
 * Whether this effect, which names `slot`, can affect `id` bound to it: true, false, or null when it only reads the
 * card. A branch (`if`, `then`, `chooseOne`) acts on the card through the effects inside it, so it is judged by those:
 * able if one of them is, unable if those that name the slot are all judged unable, and null if only its condition
 * names the slot ("if that scheme has no threat on it, draw a card" does nothing to the scheme). Any other effect is
 * `effectCanAffect`'s, an effect this module cannot judge counting as able.
 */
function partCanAffect(
  state: GameState,
  deps: EngineDeps,
  effect: EffectSpec,
  slot: string,
  id: InstanceId,
  context: EffectContext,
  /** The effects after the choice, where the choice of a move's other end is read (`moveEndCandidates`). */
  rest: readonly EffectSpec[],
): boolean | null {
  if (effect.kind !== "if" && effect.kind !== "then" && effect.kind !== "sentence" && effect.kind !== "chooseOne")
    return effectCanAffect(state, deps, effect, slot, id, context, rest) ?? true;
  // A branch that names the slot some other way than in its condition or its effects is not judged.
  const outside = Object.entries(effect).filter(([key]) => !BRANCH_KEYS.includes(key));
  if (outside.some(([, value]) => refersToSlot(value, slot))) return true;
  let verdict: boolean | null = null;
  for (const inner of nestedEffects(effect).flat()) {
    if (!refersToSlot(inner, slot)) continue;
    const can = partCanAffect(state, deps, inner, slot, id, context, rest);
    if (can === true) return true;
    if (can === false) verdict = false;
  }
  return verdict;
}

/**
 * Whether anything in play could make a judged effect unable to affect its target right now: a patrol minion engaged
 * with `playerId`, a crisis icon in their game area, a `threatCannotBeRemoved`, `cannotThwart`, `cannotTakeDamage`,
 * `cannotLeavePlay`, `cannotFlip`, `cannotBeHealed` or `counterLimit` rule, a Permanent card in play,
 * or a defeated card still in play for its When Defeated abilities. The common case (none of them) skips judging each
 * candidate, which the offer paths (`legalActions`, every trigger window) ask about constantly.
 */
function targetsCanBeInvalid(state: GameState, deps: EngineDeps, playerId: PlayerId | null): boolean {
  if (playerId !== null && patrolledBy(state, deps, playerId) !== null) return true;
  if (iconsInPlay(state, deps, "crisis", playerId === null ? null : areaOfPlayer(state, playerId)) > 0) return true;
  return (
    activeRules(state, deps, "threatCannotBeRemoved").length > 0 ||
    activeRules(state, deps, "cannotThwart").length > 0 ||
    activeRules(state, deps, "additionalThwartCost").length > 0 ||
    activeRules(state, deps, "cannotTakeDamage").length > 0 ||
    activeRules(state, deps, "cannotLeavePlay").length > 0 ||
    activeRules(state, deps, "cannotFlip").length > 0 ||
    activeRules(state, deps, "cannotBeHealed").length > 0 ||
    activeRules(state, deps, "counterLimit").length > 0 ||
    anyAlreadyDefeated(state) ||
    cardsInPlay(state).some((id) => isPermanent(state, id, deps))
  );
}

/** The frame var a required choice that found nothing sets, read by `then` (RRG 1.8 "'Then'", p. 44). */
export { UNRESOLVED_VAR } from "./then.js";

type Choice = Extract<EffectSpec, { kind: "chooseTarget" | "chooseCards" }>;

/** Whether a card selector reads a deck: a search or a look at the top of a deck (RRG 1.8 "Target", p. 43). */
export function readsDeck(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(readsDeck);
  if (value === null || typeof value !== "object") return false;
  const record = value as Readonly<Record<string, unknown>>;
  // A `zone` selector names one zone or a list ("search your deck and discard pile"): a list naming the deck reads it.
  if (record.zone === "deck" || (Array.isArray(record.zone) && record.zone.includes("deck"))) return true;
  if (Array.isArray(record.zones) && record.zones.includes("deck")) return true;
  if ((record.kind === "scenarioDeck" || record.kind === "separateDeck") && record.zones === undefined) return true;
  if (record.kind === "encounter" && record.zones === undefined) return true;
  return Object.values(record).some(readsDeck);
}

/**
 * Whether a card selector names one card by its place rather than by what it is: "the top card of your deck", a
 * player's deck alone, its top 1, with no filter and nothing random. Nothing is searched or looked through, so it is
 * not a search ("Target", p. 43) but a card the ability names, and whether there is one is open information: the deck's
 * size. RRG 1.8 "Player Deck" (p. 33): "If a player deck empties, the player shuffles their discard pile to make a new
 * deck", at once (`resetPlayerDeckIfEmpty`), so a deck is empty only while the discard pile is too ("the deck does not
 * reset until there is at least one card in the player's discard pile"), and then it has no top card. RRG 1.8 "'Swap'"
 * (p. 42): "A swap cannot be completed if there is not a component in both locations."
 */
export function namesTopCardOfDeck(selector: CardSelector): boolean {
  if (selector.kind !== "zone" || selector.filter || selector.random) return false;
  const zones = typeof selector.zone === "string" ? [selector.zone] : selector.zone;
  return zones.length === 1 && zones[0] === "deck" && selector.top?.kind === "const" && selector.top.value === 1;
}

/** Whether a `chooseCards` looks through a deck's cards for its candidates: a search, or a look at its top cards. */
const choosesAmongDeck = (from: CardSelector): boolean => readsDeck(from) && !namesTopCardOfDeck(from);

/** Whether a `chooseCards` is a search: among a deck's cards, or one the card prints as a search (`search`). */
const isSearch = (effect: Extract<EffectSpec, { kind: "chooseCards" }>): boolean =>
  effect.search === true || choosesAmongDeck(effect.from);

/**
 * A choice the ability cannot resolve without (RRG 1.8 "Choose (Game Element)", p. 12): a `chooseTarget` of a fixed
 * count that is neither "up to" nor a printed "may", or a `chooseCards` with a minimum of at least 1. Not a choice
 * among a deck's cards: "An ability with a search effect requires only a searchable game area in order to initiate"
 * ("Target", p. 43); "the top card of your deck" is a card named by its place, not a search (`namesTopCardOfDeck`).
 * Nor a printed search of another area (`chooseCards.search`: "Search your discard pile for …", Ancient Rivalry; FFG
 * ruling, May 2025: a search is "exempt from 'valid target' rules", a discard pile's included). "Any number" (`min: 0`), "up to" and "may" choices never require a target.
 */
export function isRequiredChoice(effect: EffectSpec): effect is Choice {
  if (effect.kind === "chooseTarget") {
    if (effect.optional || effect.upTo) return false;
    return effect.count === undefined || (typeof effect.count === "number" && effect.count >= 1);
  }
  return effect.kind === "chooseCards" && effect.min >= 1 && !isSearch(effect);
}

/**
 * A search that must find a card for its text to fully resolve (RRG 1.8 "'Then'", p. 44): a `chooseCards` with a
 * minimum of at least 1 that is a search (`isSearch`). It never blocks initiation ("An ability with a search effect requires
 * only a searchable game area in order to initiate", RRG 1.8 "Target", p. 43), but finding nothing leaves the text
 * before a "then" not fully resolved.
 */
export function isRequiredSearch(effect: EffectSpec): boolean {
  return effect.kind === "chooseCards" && effect.min >= 1 && isSearch(effect);
}

/**
 * A search a player may come up empty from without anything failing: a `chooseCards` with a minimum of 0 among a
 * deck's cards ("may search your deck for X", "search the top 5 cards of your deck for X"). When it finds no card it can
 * take, the engine says so (`searchFoundNothing`) rather than passing silently. Not a look at a deck's top cards
 * (`looksAtTopCards`: "look at the top 2 cards of your deck"), which names cards by their place and searches nothing,
 * unless the effect says it is a search (`chooseCards.search`: "searches the top X cards of their deck for a card").
 */
export function isOptionalSearch(effect: EffectSpec): boolean {
  return effect.kind === "chooseCards" && effect.min === 0 && isDeckSearch(effect);
}

/** Whether a `chooseCards` searches a deck, alone or among other zones, rather than looking at its top cards. */
export function isDeckSearch(effect: Extract<EffectSpec, { kind: "chooseCards" }>): boolean {
  if (effect.search !== true && looksAtTopCards(effect.from)) return false;
  return readsDeck(effect.from) || listsDeckZone(effect.from);
}

/**
 * Whether a selector names a deck's top cards with nothing to look for among them: a `top` and no `filter` ("look at
 * the top N cards", "the top card of your deck"). Card text writes a search of the top N with what it is for ("search
 * the top 5 cards of your deck for an Arrow event", a `filter`), so the bare top N is a look. A list of selectors
 * (`anyOf`) is a look when each one is.
 */
function looksAtTopCards(selector: CardSelector): boolean {
  if (selector.kind === "anyOf") return selector.of.length > 0 && selector.of.every(looksAtTopCards);
  return "top" in selector && selector.top !== undefined && !("filter" in selector && selector.filter !== undefined);
}

/**
 * Whether a selector reads a deck among a list of zones (`zone: ["deck", "discard"]`, "your deck and discard pile"),
 * which `readsDeck` does not look at. Kept to `isOptionalSearch` so the required-choice / required-search split that
 * `readsDeck` drives is unchanged.
 */
function listsDeckZone(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(listsDeckZone);
  if (value === null || typeof value !== "object") return false;
  const record = value as Readonly<Record<string, unknown>>;
  if (Array.isArray(record.zone) && record.zone.includes("deck")) return true;
  return Object.values(record).some(listsDeckZone);
}

/** Whether a choice reads a value or a card the ability's cost binds (`var`, `slot`, `inSlot`, `excludeSlots`). */
function readsBindings(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(readsBindings);
  if (value === null || typeof value !== "object") return false;
  const record = value as Readonly<Record<string, unknown>>;
  if (record.kind === "var" || record.kind === "slot") return true;
  if (record.inSlot !== undefined || record.excludeSlots !== undefined) return true;
  return Object.values(record).some(readsBindings);
}

/**
 * "Choose an AVENGER character and a GUARDIAN character": the second choice's `excludeSlots` only narrows its
 * candidates, so with none in the wider set there is none in the narrower one either (issue #330). The choice is judged
 * without it.
 */
function withoutExclusions(choice: Choice): Choice {
  if (choice.kind !== "chooseTarget" || choice.query.excludeSlots === undefined) return choice;
  const { excludeSlots: _narrows, ...query } = choice.query;
  return { ...choice, query };
}

/**
 * "Ready up to 3 characters": an "up to" choice that nothing but readies use. With no card to ready the sentence has no
 * target and cannot be resolved (RRG 1.8 "Target", p. 42; ruling May 22, 2023, #9, answers 3-4, on "up to" 2 allies).
 * An "up to" choice another effect uses is not judged (`isRequiredChoice`).
 */
function readiesUpTo(choice: Choice, rest: readonly EffectSpec[]): boolean {
  if (choice.kind !== "chooseTarget" || !choice.upTo || choice.optional) return false;
  const uses = rest.filter((effect) => refersToSlot(effect, choice.slot));
  return uses.length > 0 && uses.every((effect) => effect.kind === "ready");
}

const isChoice = (effect: EffectSpec): effect is Choice =>
  effect.kind === "chooseTarget" || effect.kind === "chooseCards";

/**
 * A choice that opens an ability and binds what its effects act on: a target or card choice (`isChoice`), or the deck
 * of "the top card of any deck" (`EffectSpec chooseDeck`), which binds that deck's top cards. Like a target choice, it
 * is no part of its own: what it binds is.
 */
const isLeadingChoice = (effect: EffectSpec | undefined): boolean =>
  effect !== undefined && (isChoice(effect) || effect.kind === "chooseDeck");

/** What the judgment of an effect list reads: the game, and the context of the ability the list belongs to. */
interface Judging {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly context: EffectContext;
  /** Whether each candidate is judged by the effects naming it (`abilityTargetFault`'s `judge`). */
  readonly judge: boolean;
}

/**
 * Whether `value` reads what only the ability's own resolution decides, beyond the slots and vars `readsBindings`
 * finds: how the card was paid for ("if you paid for this card using a [mental] resource"), a var an effect binds.
 */
export function readsPayment(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(readsPayment);
  if (value === null || typeof value !== "object") return false;
  const record = value as Readonly<Record<string, unknown>>;
  if (typeof record.kind === "string" && (record.kind.startsWith("paid") || record.kind === "varAtLeast")) return true;
  return Object.values(record).some(readsPayment);
}

type Branching = Extract<EffectSpec, { kind: "if" }>;

/**
 * The branches of an `if` that could run, as far as can be told before the ability is initiated. A condition on the
 * game as it stands is read now (`known`): the branch it picks is the one that would run, an absent `otherwise` being
 * an empty one. A condition on what the ability's own resolution decides (how it was paid for, a value or a card one
 * of its effects binds) cannot be told yet, so either branch could run.
 */
function branchesThatCouldRun(
  judging: Judging,
  effect: Branching,
): { readonly known: boolean; readonly branches: readonly (readonly EffectSpec[])[] } {
  const otherwise = effect.otherwise ?? [];
  if (notKnownYet(effect.condition, judging.context) || readsPayment(effect.condition))
    return { known: false, branches: [effect.then, otherwise] };
  const holds = evaluate(judging.state, effect.condition, judging.context);
  return { known: true, branches: [holds ? effect.then : otherwise] };
}

/**
 * An effect that only moves the ability's own card ("return this card to your hand", "remove this card from the
 * game"). Beside a lost removal of threat it is no part of its own: "Hero Action (thwart): Remove 3 threat from the
 * main scheme. If this is the first card you have played this round, return this card to your hand" needs a scheme it
 * can thwart (owner decision, 2026-10-03; RRG 1.8 "Target", p. 43; `attackThreatRemovalInvalid` and
 * `moveThreatLacksSource` read such an effect the same way). Beside a ready it is a part (`losesOnlyReadies`).
 */
const movesOnlyItself = (effect: EffectSpec): boolean =>
  effect.kind === "moveCards" &&
  effect.cards.kind === "ref" &&
  effect.cards.ref.kind === "self" &&
  effect.cards.filter === undefined;

/**
 * Whether every part this list has lost is a ready, so the card's own move still makes the ability usable. RRG 1.8 FAQ,
 * Images of Ikonn (#33), p. 60: an effect that moves the ability's own card "always has a valid target (the card
 * itself)"; "Target", pp. 42-43; FFG ruling, November 2, 2023 (#109). So Breakthrough ("ready your identity. Shuffle
 * this card into your deck") can be played with a ready identity, and Triple Threat with every character ready. The
 * older Impede ruling (RRG 1.4 era, "you could not play it just to return it to your hand") used the replaced "change
 * the game state" test.
 */
const losesOnlyReadies = (
  effects: readonly EffectSpec[],
  dead: readonly string[],
  spent: readonly EffectSpec[],
): boolean =>
  spent.every((effect) => effect.kind === "ready") &&
  effects.every(
    (effect) => isChoice(effect) || effect.kind === "ready" || !dead.some((slot) => refersToSlot(effect, slot)),
  );

/**
 * The parts of an effect list that can affect nothing right now (RRG 1.8 "Target", p. 42; "Choose (Game Element)",
 * p. 12):
 *
 * - `dead`: the slots of its opening required choices with no valid candidate. Only the choices before the list's
 *   first other effect that can do something are read, and only when the list itself opens its ability (`opening`): a later one chooses
 *   among what the effects before it leave (a card one of them drew or discarded), which cannot be known until they
 *   resolve, so it is judged as it resolves. A choice that reads what the cost binds (a var, a slot: Shield Toss's X)
 *   is judged only as it resolves;
 * - `spent`: its removals of threat with no threat to take (`spentRemovals`), its readies with no card they can ready
 *   (`spentReadies`), its moves of damage with no source or destination (`spentDamageMoves`), each `if` whose every
 *   branch that could run is lost (`branchLost`), each "choose one" none of whose options can be chosen
 *   (`noOptionAvailable`), and each `repeatTimes` whose body is lost.
 */
function lostParts(
  judging: Judging,
  effects: readonly EffectSpec[],
  opening: boolean,
): { readonly dead: readonly string[]; readonly spent: readonly EffectSpec[] } {
  const { state, deps, context, judge } = judging;
  const dead: string[] = [];
  const spent: EffectSpec[] = judge
    ? [
        ...spentRemovals(state, deps, effects, context),
        ...spentReadies(state, deps, effects, context),
        ...spentDamageMoves(state, deps, effects, context),
      ]
    : [];
  let leading = opening ? effects.length : 0;
  for (let index = 0; index < leading; index++) {
    const effect = effects[index];
    // A part that can affect nothing leaves the game as it stands, so a choice after it is still an opening one:
    // "Ready your hero. Choose a Magik card in your discard pile …" with a ready hero (Stepping Disc, #1461).
    if (effect !== undefined && spent.includes(effect)) continue;
    if (!isLeadingChoice(effect)) {
      leading = index;
      break;
    }
    // "The top card of any deck" with no deck that has a top card to offer (issue #1289): nothing to look at, so the
    // ability has no target (RRG 1.8 "Target", p. 43; `decksToChoose`).
    if (effect?.kind === "chooseDeck") {
      const decks = decksToChoose(
        state,
        context.controllerId ?? null,
        context.selfInstanceId,
        effect.top,
        effect.encounter,
      );
      if (decks.length === 0) dead.push(effect.slot);
      continue;
    }
    if (effect?.kind !== "chooseTarget" && effect?.kind !== "chooseCards") continue;
    const rest = effects.slice(index + 1);
    if (!isRequiredChoice(effect) && !readiesUpTo(effect, rest)) continue;
    const judged = withoutExclusions(effect);
    if (readsBindings(judged)) continue;
    if (choiceCandidates(state, deps, judged, rest, context, judge).length === 0) dead.push(effect.slot);
  }
  // A branch opens its ability when nothing comes before it but choices and parts that can affect nothing: the game
  // is then as it stands now when the branch runs, so its own opening choices can be judged now ("Remove 3 threat
  // from a scheme. If you paid …, remove 3 threat from a scheme" with no threat anywhere: Rapid Deployment).
  const idle = (effect: EffectSpec) => spent.includes(effect) || dead.some((slot) => refersToSlot(effect, slot));
  effects.forEach((effect, index) => {
    const opens = opening && effects.slice(leading, index).every(idle);
    if (effect.kind === "if" && branchLost(judging, effect, opens)) spent.push(effect);
    else if (effect.kind === "chooseOne" && noOptionAvailable(judging, effect)) spent.push(effect);
    // A repeated instruction ("ready 1 character for each icon") whose first pass can affect nothing: no pass can.
    else if (effect.kind === "repeatTimes" && listLost(judging, effect.effects, opens)) spent.push(effect);
  });
  return { dead, spent };
}

/** Whether an effect list can do nothing right now: it has a lost part and no part of its own (`hasIndependentPart`). */
function listLost(judging: Judging, effects: readonly EffectSpec[], opening: boolean): boolean {
  const { dead, spent } = lostParts(judging, effects, opening);
  return dead.length + spent.length > 0 && !hasIndependentPart(judging, effects, dead, spent, opening);
}

/**
 * Whether an `if` is a part that can affect nothing right now: every branch that could run (`branchesThatCouldRun`)
 * holds effects and is lost. "Exhaust → remove 1 threat from a scheme (from each scheme instead if you have the Aerial
 * trait)" is a removal whichever branch runs, and "Remove 6 threat from the main scheme (ignoring the crisis icon if
 * you paid with a [mental] resource)" is one however it is paid for. A branch with nothing in it (a condition that is
 * false now, with no `otherwise`) is not a lost part: it is no part at all.
 *
 * Owner answer 59A (2026-10-13): the branch that would run is the one judged.
 */
function branchLost(judging: Judging, effect: Branching, opening: boolean): boolean {
  const { known, branches } = branchesThatCouldRun(judging, effect);
  if (known) return branches.every((branch) => branch.length > 0 && listLost(judging, branch, opening));
  // Not told yet which runs: the branches that hold effects are all lost, so nothing can come of it either way ("If
  // you paid for this card using a resource generated by Sync Ratio, remove 3 threat from a scheme": Rapid Deployment).
  const filled = branches.filter((branch) => branch.length > 0);
  return filled.length > 0 && filled.every((branch) => listLost(judging, branch, opening));
}

/**
 * Whether a "choose one" has options and none of them can be chosen right now, at least one for want of a valid target
 * (`optionLacksValidTarget`; RRG 1.8 "Choose (Option)", p. 12). An option whose condition reads the game as it stands
 * and is false is not offered either; one whose condition cannot be told yet counts as able.
 */
function noOptionAvailable(judging: Judging, effect: Extract<EffectSpec, { kind: "chooseOne" }>): boolean {
  // Not read here: an option `RuleSpec cannotChooseOption` bars (`executeChooseOne` drops it). Only encounter cards'
  // options are tagged so far, and this judges player abilities; read it here once a player card's option is tagged.
  let targetless = false;
  for (const option of effect.options) {
    const condition = option.condition;
    if (condition && !notKnownYet(condition, judging.context) && !readsPayment(condition)) {
      if (!evaluate(judging.state, condition, judging.context)) continue;
    }
    if (!optionLacksValidTarget(judging.state, judging.deps, option, judging.context)) return false;
    targetless = true;
  }
  return targetless;
}

/**
 * Whether the effect list has a part of its own left once the choices in `dead` have nothing to choose and the parts
 * in `spent` nothing to affect: an effect that names none of those slots and is not post-"then" text (`then`). "Shuffle
 * a Spell card from your discard pile into your deck and draw 1 card" (Sanctum Sanctorum) keeps its draw with no Spell
 * to choose (RRG 1.8 "Choose (Game Element)", p. 12: the ability cannot be initiated only if there are "no valid
 * targets for any part of the ability"; "Target", p. 42: a draw has a valid target while its deck holds a card).
 *
 * A choice is not a part by itself: choosing does nothing until an effect uses what was chosen, so "swap a card in
 * your hand with the top card of your deck" has one part, the swap, and it names both choices (RRG 1.8 "'Swap'",
 * p. 42: "you cannot 'swap a card in your hand with the top card of your deck' if you have no cards in hand"). An
 * effect that uses a later choice alone is still a part of its own. Nor is the card's own move (`movesOnlyItself`), unless
 * only readies are lost (`losesOnlyReadies`).
 *
 * An `if` is read by the branch that would run (`branchesThatCouldRun`; owner question 59, default A, not yet
 * answered): a branch whose condition is false now contributes no part, and one that would run is a part of its own
 * only if something inside it is. So "Change to Photon energy form and remove 4 threat from a scheme" written as a
 * branch keeps its change of form with no threat anywhere, and "If you control the ship, remove 1 threat from the main
 * scheme" adds nothing to a removal that has nothing to remove. An `if` whose condition cannot be told yet (how the
 * card was paid for) is a part of its own as a whole, as it was before branches were read, unless both its branches
 * are lost (`branchLost`): "If you paid for this card with a resource card, draw 1 card" keeps a removal-only card
 * playable (owner question 58, answer A).
 *
 * Engine reading: an effect that reads a value the choice's own effects bind (Into the Fray's excess damage) counts as
 * its own part, so such an ability still initiates and resolves to nothing, as it did before.
 */
function hasIndependentPart(
  judging: Judging,
  effects: readonly EffectSpec[],
  dead: readonly string[],
  spent: readonly EffectSpec[],
  opening: boolean,
  unboundOutside: readonly string[] = [],
  readiesOnlyOutside = true,
): boolean {
  // Whether the card's own move counts, here and in a branch: not once a part outside the branch lost more than a ready.
  const readiesOnly = readiesOnlyOutside && losesOnlyReadies(effects, dead, spent);
  // What a removal of threat with nothing to remove would have bound ("If this removes the last threat …" read from
  // the removal's own `bind`), or a move of damage that cannot be made: an effect reading it is part of that effect,
  // not a part of its own.
  const unbound = [
    ...unboundOutside,
    ...effects.flatMap((effect) => {
      if (
        effect.kind !== "removeThreat" &&
        effect.kind !== "thwart" &&
        effect.kind !== "divide" &&
        !isDamageMove(effect)
      )
        return [];
      if (effect.kind === "divide" && effect.what !== "threat") return [];
      const lost = spent.includes(effect) || dead.some((slot) => refersToSlot(effect, slot));
      return lost && effect.bind !== undefined ? [effect.bind] : [];
    }),
  ];
  const firstOther = effects.findIndex((effect) => !isLeadingChoice(effect) && !spent.includes(effect));
  return effects.some((effect, index) => {
    // Nor a var set for later effects (`setVar`): it changes no game element (#928 review).
    if (effect.kind === "then" || effect.kind === "setVar" || isLeadingChoice(effect) || spent.includes(effect))
      return false;
    if (movesOnlyItself(effect)) return readiesOnly;
    if (effect.kind === "if") {
      const { known, branches } = branchesThatCouldRun(judging, effect);
      const [branch] = branches;
      if (known && branch !== undefined) {
        const opens = opening && index === firstOther;
        const inner = lostParts(judging, branch, opens);
        return hasIndependentPart(judging, branch, [...dead, ...inner.dead], inner.spent, opens, unbound, readiesOnly);
      }
    }
    return !dead.some((slot) => refersToSlot(effect, slot)) && !readsVarOf(effect, unbound);
  });
}

/** Whether `value` reads a var one of these `bind` names holds (`<bind>` or `<bind>.…`). */
function readsVarOf(value: unknown, binds: readonly string[]): boolean {
  if (binds.length === 0) return false;
  if (Array.isArray(value)) return value.some((item) => readsVarOf(item, binds));
  if (value === null || typeof value !== "object") return false;
  const record = value as Readonly<Record<string, unknown>>;
  const name = record.kind === "var" || record.kind === "varAtLeast" ? record.name : undefined;
  if (typeof name === "string" && binds.some((bind) => name === bind || name.startsWith(`${bind}.`))) return true;
  return Object.values(record).some((item) => readsVarOf(item, binds));
}

const THREAT_REMOVAL = new WeakMap<readonly EffectSpec[], boolean>();

/** Whether the ability removes threat anywhere in its text (`holdsThreatRemoval`), remembered per effect list. */
function removesThreat(effects: readonly EffectSpec[]): boolean {
  let known = THREAT_REMOVAL.get(effects);
  if (known === undefined) {
    known = holdsThreatRemoval(effects);
    THREAT_REMOVAL.set(effects, known);
  }
  return known;
}

/**
 * The ability's own removals of threat that name their schemes and have none to take threat from right now: "remove 1
 * threat from the main scheme" with none on it, "remove 3 threat divided among schemes" with none on any (RRG 1.8
 * "Target", p. 42; `holdsThreat`). Each is a part of the ability that can affect no target, as a required choice with
 * nothing to choose is (`abilityTargetFault`'s `dead`). Only the ability's own effect list is read (a branch or
 * post-"then" text may not resolve), and only what can be told now: a removal aimed at a slot is its choice's to
 * judge, one that reads a binding is judged as it resolves, and a ref that names nothing is left alone. A confused
 * thwarter's thwart is never spent ("Confuse, Confused", p. 13).
 *
 * "Remove 1 threat from each scheme" with no threat on any scheme is spent like "from a scheme" (owner answer 57A,
 * 2026-10-13: an ability affecting each element of a type needs at least one valid target; RRG 1.8 "Target", p. 42).
 * Every shape of it is read the same way here: alone, behind a cost, and with a conditional removal after it
 * (`hasIndependentPart`).
 */
function spentRemovals(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): readonly EffectSpec[] {
  return effects.filter((effect) => {
    if (effect.kind === "divide") {
      if (effect.what !== "threat" || readsBindings(effect.among)) return false;
      return !selectTargets(state, effect.among, context).some((id) =>
        divisionCanRemoveThreat(state, deps, id, context),
      );
    }
    if (effect.kind !== "removeThreat" && effect.kind !== "thwart") return false;
    if (effect.target.kind === "slot" || readsBindings(effect.target)) return false;
    if (effect.kind === "thwart" && effect.thwarter && readsBindings(effect.thwarter)) return false;
    const named = resolveRef(state, effect.target, context);
    return named.length > 0 && !named.some((id) => judgedCanAffect(state, deps, effect, id, context));
  });
}

/**
 * The ability's own readies that name their cards and can ready none of them right now (`canBeReadied`): each is a part
 * of the ability that can affect no target, read as `spentRemovals` reads a removal. A ready aimed at a slot is its
 * choice's to judge, and one that reads a binding is judged as it resolves. One that names no card at all ("ready each
 * TECH upgrade you control" with none) has no target either (RRG 1.8 "Target", p. 43); an effect before it that would
 * bring one into play is a part of its own (`hasIndependentPart`), so nothing is refused on a guess.
 */
function spentReadies(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): readonly EffectSpec[] {
  return effects.filter((effect) => {
    if (effect.kind !== "ready" || effect.target.kind === "slot" || readsBindings(effect.target)) return false;
    const named = resolveRef(state, effect.target, context);
    return !named.some((id) => canBeReadied(state, deps, id, context.selfInstanceId));
  });
}

/**
 * The ability's own moves of damage, an "(attack)"'s included, that can be told now to have no source or no destination
 * (`damageMoveCanBeMade`): "move 1 damage from your hero to an enemy" with no damage on your hero. Read as
 * `spentRemovals` reads a removal. An end that names nobody in play ("the attacking enemy" once it is gone) is no
 * source or destination, as in `spentReadies`.
 */
const spentDamageMoves = (
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): readonly EffectSpec[] =>
  effects.filter(
    (effect, index) =>
      isDamageMove(effect) && !damageMoveCanBeMade(state, deps, effect, effects.slice(0, index), context),
  );

/**
 * Whether a point of a division of threat could do anything to this scheme (RRG 1.8 "Target", pp. 42–43): it holds
 * threat, and this removal is allowed to take it (the same check `removeThreat` makes as it applies; a "(thwart)"
 * ability's division is a thwart, so patrol and `cannotThwart` count too).
 */
export function divisionCanRemoveThreat(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  context: EffectContext,
): boolean {
  if (!holdsThreat(state, id)) return false;
  return context.thwartLabeled
    ? canThwartScheme(state, deps, id, context)
    : canRemoveThreatFrom(state, deps, id, context.selfInstanceId, false, context.abilityId ?? null);
}

/** The targets a choice could choose right now: its candidates, less any the rest of the ability cannot affect. */
function choiceCandidates(
  state: GameState,
  deps: EngineDeps,
  effect: Choice,
  rest: readonly EffectSpec[],
  context: EffectContext,
  judge: boolean,
): readonly InstanceId[] {
  if (effect.kind === "chooseCards") return selectCards(createCtx(state, deps), effect.from, context);
  const candidates = selectTargets(state, effect.query, attackChoiceContext(rest, effect.slot, context)).filter((id) =>
    attackTargetAllowed(state, deps, rest, effect.slot, id, context),
  );
  return judge ? candidates.filter((id) => slotTargetValid(state, deps, rest, effect.slot, id, context)) : candidates;
}

/**
 * Why an ability cannot be initiated: `target`, no valid target for it; `moveSource`, no scheme its move of threat
 * could take the threat from (`moveThreatLacksSource`); `counterSource`, no card its move of counters takes them from
 * holds any (`moveCountersNamesEmptySource`); `tuckFull`, the card it tucks under holds its maximum
 * (`tuckUnderFullHost`).
 */
export type TargetFault = "target" | "moveSource" | "counterSource" | "tuckFull";

/**
 * The id of the ability being judged, when an active `threatCannotBeRemoved` rule excepts it (`exceptAbility`, issue
 * #1168), so the removal it would make is judged as that ability's. A definition does not carry its id, so the rule's
 * id is looked up in the registry; with no such rule nothing is read and nothing changes.
 */
function exceptedAbilityOf(
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition,
): { readonly abilityId?: AbilityId } {
  for (const { rule } of activeRules(state, deps, "threatCannotBeRemoved")) {
    if (rule.exceptAbility !== undefined && deps.abilities[rule.exceptAbility] === definition) {
      return { abilityId: rule.exceptAbility };
    }
  }
  return {};
}

/**
 * Why this player-initiated ability cannot be initiated for want of a valid target, or null: RRG 1.8 "Target" (p. 42),
 * "If an ability or game function requires one or more targets, that ability or game function can only be initiated
 * if it has at least one valid target", and "Choose (Game Element)" (p. 12), "If a player card ability requires the
 * choosing of one or more targets, and there are no valid targets for any part of the ability, the ability cannot be
 * initiated."
 *
 * Read from the choices that open the ability's effects, where printed text chooses its targets: each required choice
 * (`isRequiredChoice`) with no valid candidate is counted, the second and later ones as the first, and the ability is
 * blocked unless some effect that uses none of them is a part of its own (`hasIndependentPart`). A candidate is valid if some effect naming it can affect it (`slotTargetValid`), so the main
 * scheme is no target for a "(thwart)" while patrolled. The resolving side of the same rule is the choice itself
 * (`requestTargetChoice`, `executeChooseCards`) and `then`.
 *
 * Only abilities a player initiates ask this (`playCard`, `useAbility`, the play-from-hand effects and optional
 * interrupts and responses): an encounter card or a forced ability resolves as far as it can.
 */
export function abilityTargetFault(
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition | undefined,
  sourceId: InstanceId,
  playerId: PlayerId | null,
  event: TriggerEvent | null = null,
): TargetFault | null {
  if (!definition) return null;
  const context = abilityContext(state, deps, definition, sourceId, playerId, event);
  // A character that cannot attack at all makes no attack, stunned or confused or not (an ability labeled both attack
  // and thwart, as Multitalented is, is an attack whatever it resolves), and the stun read below is the hero's even
  // when the ability attacks with an ally (#1211): judge the ability's own attacker before either waiver (#1246).
  if (context.attackLabeled && labeledAttackBarred(state, deps, definition.effects, context)) return "target";
  // RRG 1.8 "Confuse, Confused" (p. 13): "A confused character can attempt to thwart or use a thwart ability even if it
  // has no valid target for a thwart." The attempt discards the confused card (`labelCancels`, `resolve/ability.ts`).
  if (definition.label?.includes("thwart") && playerId !== null) {
    const identity = getPlayer(state, playerId)?.identity.instanceId;
    if (identity && statusActive(state, identity, "confused", deps)) return null;
  }
  // RRG 1.8 "Stun, Stunned" (p. 41): "A stunned character can attempt to attack or use an attack ability even if it has
  // no valid target for an attack." The attempt discards the stunned card (`labelCancels`, `resolve/ability.ts`). Only
  // the target is waived: a character that cannot attack at all makes no attempt (RRG 1.8 "'Cannot'", p. 11; FFG ruling
  // Jan 18, 2023, Vision in Intangible form), so its ability is judged as any other. A basic-only rule does not bind it.
  if (definition.label?.includes("attack") && playerId !== null) {
    const identity = getPlayer(state, playerId)?.identity.instanceId;
    if (
      identity &&
      statusActive(state, identity, "stunned", deps) &&
      attackerForbiddenEveryAttack(state, identity, deps) === null
    ) {
      return null;
    }
  }
  return effectsTargetFault(state, deps, definition.effects, context, playerId, definition.costEffects ?? 0);
}

/** The context an ability a player initiates is judged in before it resolves (`abilityTargetFault`). */
function abilityContext(
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition,
  sourceId: InstanceId,
  playerId: PlayerId | null,
  event: TriggerEvent | null,
): EffectContext {
  const context = contextBeforePicks(state, deps, definition, sourceId, playerId, event);
  // Only a move of damage reads the cost's picks.
  if (playerId === null || !flattenEffects(definition.effects).some(isDamageMove)) return context;
  return { ...context, costPicks: costPicksOf(state, deps, definition.cost, sourceId, playerId) };
}

/** `abilityContext` without `costPicks`, which are read with it (`pickedToMoveDamage`). */
function contextBeforePicks(
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition,
  sourceId: InstanceId,
  playerId: PlayerId | null,
  event: TriggerEvent | null,
): EffectContext {
  return {
    selfInstanceId: sourceId,
    controllerId: playerId,
    event,
    // A discarded card another response has moved: "that card" names nothing here either (#928), so a "choose one"
    // option or a part acting on it is judged as having no target.
    bindings: {
      ...carriedByEvent(event).bindings,
      ...(event && discardedCardGone(state, event) ? { [DISCARD_MOVED_SLOT]: [] } : {}),
    },
    vars: carriedByEvent(event).vars,
    deps,
    ...reachOf(definition),
    ...attackIgnoringOf(definition),
    ...(definition.label?.includes("thwart") && playerId !== null ? { thwartLabeled: true } : {}),
    ...(definition.label?.includes("attack") && playerId !== null ? { attackLabeled: true } : {}),
    ...exceptedAbilityOf(state, deps, definition),
    ...(costMayChangeMoves(state, definition.cost, sourceId) ? { costMayChangeMoves: true as const } : {}),
  };
}

/**
 * Why each enemy an "(attack)" ability's required target choices would offer is barred to its attacker (issue #1241),
 * or null when the ability is not one the hand can explain that way: not an attack, no required choice of its enemy,
 * or more than one choice with some candidate that may be attacked (#1246). Each entry is `attackBarOf` for one
 * candidate a choice's own query matches with its attack clause left out (so a "minion" choice asks only about
 * minions), read for the same attacker and guard context as `attackTargetAllowed` (each candidate's first bar among
 * them); null for a candidate that may be attacked. Face the Past ("You cannot attack the villain this phase") with no
 * minion in play refuses Press the Advantage, and the hand names the card that does.
 */
export function attackTargetBars(
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition | undefined,
  sourceId: InstanceId,
  playerId: PlayerId,
): readonly (AttackBar | null)[] | null {
  if (!definition?.label?.includes("attack")) return null;
  const context = abilityContext(state, deps, definition, sourceId, playerId, null);
  const costs = definition.costEffects ?? 0;
  const leading = costs > 0 ? inlineSentences(definition.effects.slice(0, costs)).length : 0;
  const effects = inlineSentences(definition.effects).slice(leading);
  const choices = effects.filter((effect) => effect.kind === "chooseTarget" && isRequiredChoice(effect));
  if (choices.length === 0) return null;
  const perChoice = choices.map((choice) =>
    choice.kind === "chooseTarget"
      ? (choiceAttackBars(state, deps, context, effects, choice)?.map((each) => each.bar) ?? null)
      : null,
  );
  if (perChoice.some((bars) => bars === null)) return null;
  if (choices.length === 1) return perChoice[0]!;
  // More than one choice of enemy (Ricochet Beam, 33009: "Deal 3 damage to an enemy. Deal 3 damage to another enemy
  // with an upgrade attached"): explained only when no candidate of any choice may be attacked, as when Lost Visor says
  // Cyclops cannot attack (#1246). Otherwise the refusal has some other cause.
  const all = perChoice.flatMap((bars) => bars!);
  return all.length > 0 && all.every((bar) => bar !== null) ? all : null;
}

/** `attackTargetBars` for one required choice of an "(attack)" ability, or null when it cannot be read here. */
function choiceAttackBars(
  state: GameState,
  deps: EngineDeps,
  context: EffectContext,
  effects: readonly EffectSpec[],
  choice: Extract<EffectSpec, { kind: "chooseTarget" }>,
): readonly { readonly instanceId: InstanceId; readonly bar: AttackBar | null }[] | null {
  if (readsBindings(choice.query)) return null;
  const { attackableBy, ...open } = choice.query;
  const rest = effects.slice(effects.indexOf(choice) + 1);
  // The query's own attacker and those `attackTargetAllowed` judges the choice for, as the choice itself reads them.
  const attackers = [
    ...(attackableBy ? [resolveRef(state, attackableBy, context)[0] ?? null] : []),
    ...slotAttackers(state, rest, choice.slot, context),
  ];
  if (attackers.some((attacker) => attacker === null)) return null;
  const candidates = selectTargets(state, open, { ...context, choosingAttackTarget: true }).filter((id) =>
    isAttackTarget(state, id, deps),
  );
  return candidates.map((id) => ({
    instanceId: id,
    bar:
      attackers
        .map((attacker) =>
          attackBarOf(state, attacker!, id, deps, context.attackIgnoresGuard === true, context.attackGuardFrom),
        )
        .find((bar) => bar !== null) ?? null,
  }));
}

/**
 * What an ability's target choices would offer now, and the enemies an attack's choice leaves out for a bar: each
 * `chooseTarget` the ability lists at its top level that does not wait on its own bindings (`playTargets`). Choices
 * nested in other effects (Berserker Barrage, Arctic Attack) are left out.
 */
export function openingTargetsOf(
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition,
  sourceId: InstanceId,
  playerId: PlayerId,
): {
  readonly targets: readonly InstanceId[];
  readonly barred: readonly { readonly instanceId: InstanceId; readonly bar: AttackBar }[];
} {
  const context = abilityContext(state, deps, definition, sourceId, playerId, null);
  const costs = definition.costEffects ?? 0;
  const leading = costs > 0 ? inlineSentences(definition.effects.slice(0, costs)).length : 0;
  const effects = inlineSentences(definition.effects).slice(leading);
  const targets: InstanceId[] = [];
  const barred: { readonly instanceId: InstanceId; readonly bar: AttackBar }[] = [];
  for (const [at, effect] of effects.entries()) {
    if (effect.kind !== "chooseTarget" || readsBindings(effect.query)) continue;
    targets.push(...choiceCandidates(state, deps, effect, effects.slice(at + 1), context, true));
    if (!context.attackLabeled) continue;
    for (const { instanceId, bar } of choiceAttackBars(state, deps, context, effects, effect) ?? [])
      if (bar) barred.push({ instanceId, bar });
  }
  return { targets: [...new Set(targets)], barred };
}

/** What an ability that opens by choosing one card in play, or by affecting every card of a kind, could reach now. */
export interface FirstTargets {
  readonly targets: readonly InstanceId[];
  /** True: nothing is chosen, every one of `targets` is affected ("remove 1 threat from each scheme"). */
  readonly each: boolean;
  /** Enemies the choice would offer but for what bars the attacker from them. */
  readonly barred: readonly { readonly instanceId: InstanceId; readonly bar: AttackBar }[];
  /** Schemes with threat the choice would offer but that threat cannot be removed from now, and what keeps it there. */
  readonly unremovable: readonly { readonly instanceId: InstanceId; readonly block: RemovalBlock | null }[];
}

type Removal = Extract<EffectSpec, { kind: "thwart" | "removeThreat" | "moveThreat" }>;

/** What keeps this removal's threat on `id`, judged as the removal itself is (`judgedCanAffect`); null for a cost. */
function blockOfRemoval(
  state: GameState,
  deps: EngineDeps,
  removal: Removal,
  id: InstanceId,
  context: EffectContext,
): RemovalBlock | null {
  const ignoreCrisis = removal.kind !== "moveThreat" && removal.ignoreCrisis === true;
  const abilityId = context.abilityId ?? null;
  const thwarts = removal.kind === "thwart" || (removal.kind === "removeThreat" && context.thwartLabeled);
  if (!thwarts) return removalBlockOf(state, deps, id, context.selfInstanceId, ignoreCrisis, abilityId);
  const named = removal.kind === "thwart" ? removal : undefined;
  const thwarter = named?.thwarter ?? { kind: "identityOf" as const, player: { kind: "controller" as const } };
  const thwarterInstanceId = resolveRef(state, thwarter, context)[0];
  const playerId = context.controllerId;
  if (!thwarterInstanceId || playerId === null) return null;
  const ignorePatrol = named?.ignorePatrol === true;
  const thwart = { thwarterInstanceId, playerId, ignoreCrisis, ignorePatrol, basic: false };
  return thwartBlockOf(state, deps, { ...thwart, ...(context.abilityId ? { abilityId: context.abilityId } : {}) }, id);
}

/**
 * The first thing an ability does once its cost is paid, when that is its controller choosing exactly one card in play
 * or an attack, thwart, damage or removal on each card of a kind; null for any other ability. An opening `if` is read
 * as the game stands ("1 threat from a scheme, or from each scheme instead if you have the Aerial trait", Mark V
 * Helmet 01037), and one that waits on how the cost is paid is not read at all. A cost scripted as leading effects
 * comes before the choice, so such an ability is left out.
 */
export function firstTargetsOf(
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition,
  sourceId: InstanceId,
  playerId: PlayerId,
): FirstTargets | null {
  if ((definition.costEffects ?? 0) > 0) return null;
  const context = abilityContext(state, deps, definition, sourceId, playerId, null);
  let effects = inlineSentences(definition.effects);
  while (effects[0]?.kind === "if") {
    const [opening, ...after] = effects as readonly [Branching, ...EffectSpec[]];
    if (readsBindings(opening.condition) || readsPayment(opening.condition)) return null;
    const branch = evaluate(state, opening.condition, context) ? opening.then : (opening.otherwise ?? []);
    effects = branch.length > 0 ? branch : after;
  }
  const [first, ...rest] = effects;
  const isRemoval = (effect: EffectSpec): effect is Removal =>
    effect.kind === "thwart" || effect.kind === "removeThreat" || effect.kind === "moveThreat";
  const heldSchemes = (removal: Removal, reachable: readonly InstanceId[], targets: readonly InstanceId[]) =>
    reachable
      .filter((id) => !targets.includes(id) && isScheme(state, id) && (getInstance(state, id)?.threat ?? 0) > 0)
      .map((instanceId) => ({ instanceId, block: blockOfRemoval(state, deps, removal, instanceId, context) }));
  if (first?.kind === "chooseTarget") {
    const one = isRequiredChoice(first) && (first.count ?? 1) === 1 && first.chooser.kind === "controller";
    if (!one || readsBindings(first.query)) return null;
    const targets = choiceCandidates(state, deps, first, rest, context, true);
    // Threat moved off a scheme is removed from it (Beat Cop, 10029; RRG 1.8 p. 30).
    const removal = flattenEffects(rest)
      .filter(isRemoval)
      .find((effect) => refersToSlot(effect, first.slot));
    return {
      targets,
      each: false,
      barred: context.attackLabeled
        ? (choiceAttackBars(state, deps, context, effects, first) ?? []).flatMap(({ instanceId, bar }) =>
            bar ? [{ instanceId, bar }] : [],
          )
        : [],
      unremovable: removal
        ? heldSchemes(removal, choiceCandidates(state, deps, first, rest, context, false), targets)
        : [],
    };
  }
  const each =
    first?.kind === "thwart" ||
    first?.kind === "removeThreat" ||
    first?.kind === "attack" ||
    first?.kind === "dealDamage";
  if (!each || first.target.kind !== "each" || readsBindings(first.target)) return null;
  const all = resolveRef(state, first.target, context);
  const targets = all.filter((id) => judgedCanAffect(state, deps, first, id, context));
  return { targets, each: true, barred: [], unremovable: isRemoval(first) ? heldSchemes(first, all, targets) : [] };
}

/**
 * `abilityTargetFault` for an effect list read in the context it resolves in: an ability's own effects, or those of
 * one option of a "choose one" (`optionLacksValidTarget`). `costEffects`: how many of the leading effects are the
 * ability's printed cost (`AbilityDefinition.costEffects`).
 */
function effectsTargetFault(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
  playerId: PlayerId | null,
  costEffects = 0,
): TargetFault | null {
  // A sentence (spec.ts `sentence`) is its effects, inline: it changes only when its responses open.
  const leading = costEffects > 0 ? inlineSentences(effects.slice(0, costEffects)).length : 0;
  return inlinedTargetFault(state, deps, inlineSentences(effects), context, playerId, leading);
}

/**
 * `effects` with every `sentence` replaced by its effects, in place, at the top level and inside `if` branches and
 * post-"then" text: what the ability does, read as one list.
 */
function inlineSentences(effects: readonly EffectSpec[]): readonly EffectSpec[] {
  if (!effects.some(holdsSentence)) return effects;
  return effects.flatMap((effect): readonly EffectSpec[] => {
    if (effect.kind === "sentence") return inlineSentences(effect.effects);
    if (effect.kind === "then") return [{ ...effect, effects: inlineSentences(effect.effects) }];
    if (effect.kind === "if") {
      return [
        {
          ...effect,
          then: inlineSentences(effect.then),
          ...(effect.otherwise ? { otherwise: inlineSentences(effect.otherwise) } : {}),
        },
      ];
    }
    return [effect];
  });
}

/** What an option does once its own cost is paid, read as one list (`inlineSentences`). */
export const optionEffectsAfterCost = (option: ChoiceOption): readonly EffectSpec[] =>
  inlineSentences(option.effects.slice(option.costEffects ?? 0));

/** Whether this effect is a sentence or holds one where `inlineSentences` looks. */
function holdsSentence(effect: EffectSpec): boolean {
  if (effect.kind === "sentence") return true;
  if (effect.kind === "then") return effect.effects.some(holdsSentence);
  if (effect.kind === "if") return effect.then.some(holdsSentence) || (effect.otherwise ?? []).some(holdsSentence);
  return false;
}

/** `effectsTargetFault` once its sentences are inline (`inlineSentences`). */
function inlinedTargetFault(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
  playerId: PlayerId | null,
  costEffects: number,
): TargetFault | null {
  // The same rule for an unlabeled ability whose thwart effect names a confused character as thwarting (an ally's own
  // "it thwarts", "your identity thwarts"): the attempt discards the card instead (`thwart` in `apply-effect.ts`,
  // docs/phase7-wave5.md §4.1 Q48, Q50).
  if (playerId !== null && namesConfusedThwarter(state, deps, effects, context)) return null;
  // And for an unlabeled ability whose attack effect names a stunned character as attacking (an ally's own "it
  // attacks"): the attempt discards the stunned card instead (`attack` in `apply-effect.ts`).
  if (playerId !== null && namesStunnedAttacker(state, deps, effects, context)) return null;
  // A move's source is judged whatever is in play: a scheme with no threat is no source.
  const moves = effects.some((effect) => effect.kind === "moveThreat");
  // An "(attack)" ability's named enemy can be one its player may not attack (guard): judged whatever else is in play.
  // A removal of threat is judged whatever is in play: a scheme with no threat is no target for it.
  const flat = flattenEffects(effects);
  const judge =
    moves ||
    context.attackLabeled === true ||
    removesThreat(effects) ||
    flat.some(isReplaceStatus) ||
    // An "(to a maximum of X)" placement on a chosen card is judged whatever is in play: a card at X takes none.
    flat.some(isCappedSlotPlacement) ||
    // So is a ready: a card that is already ready is no target for it (`canBeReadied`).
    flat.some((effect) => effect.kind === "ready") ||
    // And a move of damage: a character with no damage is no source for it.
    flat.some(isDamageMove) ||
    targetsCanBeInvalid(state, deps, playerId);
  const paid = effects.slice(0, costEffects);
  const still = paid.every(({ kind }) => STILL_EFFECTS.has(kind));
  const judging: Judging = { state, deps, context: still ? context : { ...context, costMayChangeMoves: true }, judge };
  // What follows the printed cost is the effect (RRG 1.8 "Cost", p. 13: "An ability's cost cannot be paid if that
  // ability's effect requires one or more targets and there is not at least one valid target"): a cost scripted as
  // leading effects is no part of it, and its opening choices are read as if the cost had been paid.
  const effect = costEffects > 0 ? effects.slice(costEffects) : effects;
  // The opening choices that are required and have nothing to choose, and the parts with nothing to affect.
  const { dead, spent } = lostParts(judging, effect, true);
  // Read before the dead choices so a move with no source says so (`TARGET_FAULT_MESSAGE`).
  if (moves && moveThreatLacksSource(state, deps, effects, context)) return "moveSource";
  if (dead.length + spent.length > 0 && !hasIndependentPart(judging, effect, dead, spent, true)) return "target";
  if (tuckNamesNoCard(state, deps, effects, context)) return "target";
  if (tuckUnderFullHost(state, deps, effects, context)) return "tuckFull";
  if (gainNamesEmptyPile(state, effects)) return "target";
  if (moveCountersNamesEmptySource(state, effect, context)) return "counterSource";
  if (judge && attackThreatRemovalInvalid(state, deps, effects, context)) return "target";
  if (judge && context.thwartLabeled && thwartNamesNoValidScheme(state, deps, effects, context)) return "target";
  if (context.attackLabeled && labeledAttackBarred(state, deps, effects, context)) return "target";
  if (context.attackLabeled && attackNamesNoAttackableEnemy(state, deps, effects, context)) return "target";
  return judge && fixedTargetsAllInvalid(state, deps, effects, context) ? "target" : null;
}

type ChoiceOption = Extract<EffectSpec, { kind: "chooseOne" }>["options"][number];

/**
 * Whether one option of a "choose one" cannot be chosen for want of a valid target, read as the option would resolve
 * (`context`: the resolving ability's, with what it has bound so far). RRG 1.8 "Choose (Option)" (p. 12): "When a
 * player card requires a player to choose an option, they cannot choose an option that cannot be at least partially
 * resolved. This includes options that … Require one or more targets and there are no valid targets", and "When an
 * encounter card requires a player to choose an option, they cannot choose an option that requires one or more targets
 * if there are no valid targets for that option." So "Remove 2 threat from a scheme" is no option while no scheme
 * holds threat (`holdsThreat`).
 *
 * The option's effects are judged as a whole ability's are (`abilityTargetFault`), its printed cost (`costEffects`) left
 * out of them: an option with a part of its own
 * can be partially resolved and stays, for an encounter card as for a player card (the encounter sentence does not
 * say "partially"; an option that still does something is kept rather than hidden on that silence). Nothing is hidden
 * on a guess: an effect this module cannot judge counts as able, and so does a choice that reads what the ability has
 * bound.
 */
export function optionLacksValidTarget(
  state: GameState,
  deps: EngineDeps,
  option: ChoiceOption,
  context: EffectContext,
): boolean {
  const { effects, costEffects = 0 } = option;
  return effectsTargetFault(state, deps, effects, context, context.controllerId ?? null, costEffects) !== null;
}

/**
 * Whether an option of a player card does nothing but give status cards no named character has room for: "Confuse the
 * villain" while the villain has stalwart or is already confused (Professor X, `mut_gen` 32019; #1655). Such an option
 * "cannot be at least partially resolved" (RRG 1.8 "Choose (Option)", p. 12; "Stalwart", p. 40; "Status Cards", p. 41),
 * so a player card's may not be chosen. An encounter card's is barred only for want of a target. An option that chooses
 * its character ("Stun a minion") is not read here: its script asks for one with room (`TargetQuery.canTakeStatus`), so
 * one without is never offered either.
 *
 * Asked only as the choice is made, the ability's costs paid, never to refuse the ability itself: the tough status card
 * spent as the cost of "Give your hero 2 tough status cards" (Bulletproof Protector, 32009) is what makes the room.
 */
export function optionGivesOnlyUntakeableStatus(
  state: GameState,
  deps: EngineDeps,
  option: ChoiceOption,
  context: EffectContext,
): boolean {
  if (isEncounterCardType(state, context.selfInstanceId)) return false;
  let named = false;
  for (const effect of optionEffectsAfterCost(option)) {
    if (effect.kind !== "giveStatus" || effect.replacing !== undefined) return false;
    const ids = resolveRef(state, effect.target, context);
    if (ids.some((id) => canTakeStatus(state, id, effect.status, deps, context.selfInstanceId))) return false;
    // A choice made before that found nobody ("choose a character" with none that has room) leaves nobody to give it
    // to.
    const nobodyChosen = effect.target.kind === "slot" && context.bindings[effect.target.slot]?.length === 0;
    if (ids.length > 0 || nobodyChosen) named = true;
  }
  return named;
}

/** Whether this player-initiated ability cannot be initiated for want of a valid target (`abilityTargetFault`). */
export const abilityLacksValidTarget = (
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition | undefined,
  sourceId: InstanceId,
  playerId: PlayerId | null,
  event: TriggerEvent | null = null,
): boolean => abilityTargetFault(state, deps, definition, sourceId, playerId, event) !== null;

/**
 * Whether an ability that readies cards lacks a valid target (`abilityLacksValidTarget`) only because those cards are
 * already ready: with every card in play exhausted it would have one. The table shows a ready card, so `unofferedAbilities`
 * says nothing of it. One stopped by a "cannot ready" rule, or with no card to ready, still lacks a target then.
 */
export function lacksOnlyExhaustedCard(
  state: GameState,
  deps: EngineDeps,
  definition: AbilityDefinition,
  sourceId: InstanceId,
  playerId: PlayerId | null,
  event: TriggerEvent | null,
): boolean {
  if (!flattenEffects(definition.effects).some((effect) => effect.kind === "ready")) return false;
  const instances = { ...state.instances };
  for (const id of cardsInPlay(state)) instances[id] = { ...instances[id]!, exhausted: true };
  return !abilityLacksValidTarget({ ...state, instances }, deps, definition, sourceId, playerId, event);
}

/** What a refused ability is told (`EngineError.message`, `legalActions`' "Why illegal?"), per fault. */
export const TARGET_FAULT_MESSAGE: Readonly<Record<TargetFault, string>> = {
  target: "that ability has no valid target",
  moveSource: "there is no scheme this could move threat from: threat cannot be removed from it, or it has none",
  counterSource: "there are no counters of that type to move",
  tuckFull: "no more cards can be tucked under that card: it holds its maximum",
};

/**
 * "That attack removes threat from the main scheme instead of dealing damage" (`modifyAttack.removesThreatFrom`,
 * Determined Defense): the scheme the ability names is its target, so the ability cannot be initiated while that
 * scheme cannot be affected. RRG 1.8 "Target" (p. 43): "A target that cannot be thwarted is not a valid target for a
 * thwart-labeled ability", and the FAQ on Wasp's Giant form (RRG 1.8, p. 61) treats an engaged patrol minion and a
 * crisis icon alike as making the main scheme no target for a thwart. So a "(thwart)" one is not offered under a
 * crisis icon, an engaged patrol minion or a `cannotThwart` rule, and an unlabeled one under a crisis icon or a
 * `threatCannotBeRemoved` rule. Whatever else the ability does (the card removing itself from the game) has no target
 * of its own and does not make the scheme valid. A scheme ref that names nothing is not judged here.
 */
function attackThreatRemovalInvalid(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  return effects.some((effect) => {
    if (effect.kind !== "modifyAttack" || !effect.removesThreatFrom) return false;
    const schemes = resolveRef(state, effect.removesThreatFrom.scheme, context);
    const asThwart = effect.removesThreatFrom.thwart === true || context.thwartLabeled === true;
    return (
      schemes.length > 0 &&
      !schemes.some((id) =>
        asThwart
          ? canThwartScheme(state, deps, id, context)
          : canRemoveThreatFrom(state, deps, id, context.selfInstanceId, false, context.abilityId ?? null),
      )
    );
  });
}

/**
 * "… → move 4 threat from the main scheme to that side scheme": an ability that moves threat has the scheme the threat
 * leaves as its target, and cannot be initiated while no move it makes has a source (owner ruling 2026-10-06,
 * docs/phase7-wave7.md §4.1). RRG 1.8 "Move" (p. 30): "If there is no valid source or destination for a move, the move
 * cannot be made", the moved threat being "considered to be removed from that scheme"; "Cost" (p. 13): the cost cannot
 * be paid without a valid target, so nothing is spent. As for `attackThreatRemovalInvalid`, whatever else the ability
 * does (the card removing itself from the game, the destination entering play) does not make the source valid: those
 * are the printed cost, scripted as effects.
 *
 * Only the moves the ability always makes are read (its own effect list, not a branch, an option or post-"then" text):
 *
 * - **a named source** ("the main scheme", "that scheme"): valid if `canMoveThreatFrom` it, the first card in play the
 *   ref names being the source, as `moveThreat` applies it; a ref that names nothing right now, or reads a binding, is
 *   not judged;
 * - **a chosen source** (a required `chooseTarget` among the choices that open the ability): valid if one of the
 *   candidates is a source, and only those are offered as it resolves (`requestTargetChoice`). A later choice chooses
 *   among what the effects before it leave, so it is judged as it resolves.
 *
 * The ability cannot be initiated when at least one of its moves can be judged and none of the judged ones has a
 * source. The destination is not judged here: it is often chosen or put into play as the ability resolves.
 */
function moveThreatLacksSource(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  const verdicts: boolean[] = [];
  const inPlay = cardsInPlay(state);
  const isSource = (id: InstanceId): boolean =>
    canMoveThreatFrom(state, deps, id, context.selfInstanceId, context.controllerId, context.abilityId ?? null);
  const firstOther = effects.findIndex((effect) => !isChoice(effect));
  const opening = effects.slice(0, firstOther === -1 ? effects.length : firstOther);
  for (const effect of effects) {
    if (effect.kind !== "moveThreat") continue;
    if (effect.from.kind === "slot") {
      const slot = effect.from.slot;
      const choice = opening.find((other) => other.kind === "chooseTarget" && other.slot === slot);
      if (choice?.kind !== "chooseTarget" || !isRequiredChoice(choice) || readsBindings(choice.query)) continue;
      verdicts.push(selectTargets(state, choice.query, context).some(isSource));
    } else if (!readsBindings(effect.from)) {
      const [named] = resolveRef(state, effect.from, context).filter((id) => inPlay.includes(id));
      if (named !== undefined) verdicts.push(isSource(named));
    }
  }
  return verdicts.length > 0 && !verdicts.some(Boolean);
}

/** Whether a "(thwart)" ability's threat removal has a scheme this player can thwart, where that can be told now. */
type ThwartVerdict = "valid" | "invalid" | "unknown";

/** The effect lists nested in this effect that resolve as part of the same resolution of the ability. */
export function nestedEffects(effect: EffectSpec): readonly (readonly EffectSpec[])[] {
  switch (effect.kind) {
    case "if":
      return [effect.then, effect.otherwise ?? []];
    case "then":
    case "sentence":
    case "repeatWhile":
    case "repeatTimes":
    case "forEachPlayer":
    case "forEachCard":
    case "forEachCardPass":
    case "inGroup":
      return [effect.effects];
    case "chooseOne":
      return effect.options.map((option) => option.effects);
    default:
      return [];
  }
}

/** Every effect of the ability, the ones inside its branches, options and post-"then" text included. */
export function flattenEffects(effects: readonly EffectSpec[]): readonly EffectSpec[] {
  return effects.flatMap((effect) => [effect, ...nestedEffects(effect).flatMap(flattenEffects)]);
}

/** Whether this value holds a threat-removing effect somewhere inside it (a container `nestedEffects` does not open). */
function holdsThreatRemoval(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(holdsThreatRemoval);
  if (value === null || typeof value !== "object") return false;
  const record = value as Readonly<Record<string, unknown>>;
  if (record.kind === "thwart" || record.kind === "removeThreat") return true;
  if (record.kind === "divide" && record.what === "threat") return true;
  return Object.values(record).some(holdsThreatRemoval);
}

/**
 * A "(thwart)" ability whose threat removal names no scheme its player can thwart cannot be initiated, whatever else
 * it does (owner decision, 2026-10-03). RRG 1.8 "Target" (p. 43): "A target that cannot be thwarted is not a valid
 * target for a thwart-labeled ability", and (p. 42) an ability that requires a target "can only be initiated if it has
 * at least one valid target"; the FAQ on Wasp's Giant form (RRG 1.8, p. 61) makes the main scheme no target for a
 * thwart under an engaged patrol minion and under a crisis icon alike. So "Hero Action (thwart): Remove 3 threat from
 * the main scheme. If this is the first card you have played this round, return this card to your hand" (Impede) is
 * not playable then: returning a card does not affect the scheme, and no cost is paid (RRG 1.8 "Cost", p. 13).
 *
 * Every threat removal the ability can make is judged (`removeThreat`, `thwart`, `divide`, `modifyAttack`'s
 * `removesThreat` / `removesThreatFrom`, inside an `if`, an option or a post-"then" alike):
 *
 * - **fixed schemes** ("the main scheme", "each side scheme"): valid if the ref names a scheme this player can thwart
 *   (`canThwartScheme`); a ref that names nothing right now is not judged;
 * - **a chosen scheme** (a `chooseTarget` slot, a division's `among`): valid if one of the candidates can be thwarted,
 *   and only those are offered as it resolves (`requestTargetChoice`, `executeDivide`).
 *
 * The ability cannot be initiated when it has at least one removal and none of them is valid. A removal that cannot be
 * told yet (a slot the cost binds, a query that reads a binding, an effect container this module does not open) counts
 * as valid, so nothing is refused on a guess. A confused identity never reaches here (`abilityLacksValidTarget`).
 */
function thwartNamesNoValidScheme(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  const all = flattenEffects(effects);
  const verdicts: ThwartVerdict[] = [];
  const among = (schemes: readonly InstanceId[], thwart: Parameters<typeof canThwartScheme>[4] = {}): ThwartVerdict =>
    schemes.some((id) => canThwartScheme(state, deps, id, context, thwart)) ? "valid" : "invalid";
  for (const effect of all) {
    if (effect.kind === "thwart" || effect.kind === "removeThreat") {
      const thwart = effect.kind === "thwart" ? effect : { ignoreCrisis: effect.ignoreCrisis };
      if (effect.kind === "thwart" && effect.thwarter && readsBindings(effect.thwarter)) verdicts.push("unknown");
      else if (effect.target.kind === "slot") {
        const slot = effect.target.slot;
        const choice = all.find((other) => other.kind === "chooseTarget" && other.slot === slot);
        if (choice?.kind !== "chooseTarget" || !isRequiredChoice(choice)) verdicts.push("unknown");
        else if (!readsBindings(choice.query))
          verdicts.push(among(selectTargets(state, choice.query, context), thwart));
        else {
          // "Remove 2 threat from a different scheme" (Multitasking): `excludeSlots` only narrows the candidates, so
          // if none of the wider set can be thwarted, none of the narrower one can either (issue #330).
          const { excludeSlots: _narrows, ...wider } = choice.query;
          const judged = readsBindings(wider) ? "unknown" : among(selectTargets(state, wider, context), thwart);
          verdicts.push(judged === "invalid" ? "invalid" : "unknown");
        }
      } else if (readsBindings(effect.target)) verdicts.push("unknown");
      else {
        const named = resolveRef(state, effect.target, context);
        verdicts.push(named.length === 0 ? "unknown" : among(named, thwart));
      }
    } else if (effect.kind === "divide") {
      if (effect.what !== "threat") continue;
      verdicts.push(readsBindings(effect.among) ? "unknown" : among(selectTargets(state, effect.among, context)));
    } else if (effect.kind === "modifyAttack") {
      if (effect.removesThreatFrom) {
        const named = resolveRef(state, effect.removesThreatFrom.scheme, context);
        verdicts.push(named.length === 0 ? "unknown" : among(named));
      }
      // "This activation removes threat instead of placing it": the scheme the villain's scheme would place it on.
      if (effect.removesThreat && context.event?.kind === "enemyScheme") {
        const { enemyInstanceId, playerId: against } = context.event;
        verdicts.push(among([schemeActivationDestination(state, deps, enemyInstanceId, against)]));
      }
      // "Reduce the amount of threat placed on the scheme by 1" (Emergency): a thwart of that scheme that removes no
      // threat (owner decision, 2026-10-03), so only what forbids thwarting it makes it invalid: an engaged patrol
      // minion or a `cannotThwart` rule, not a crisis icon (RRG 1.8 "Crisis Icon", p. 14, is about removing threat).
      // A value that cannot be read yet is taken as a reduction.
      if (effect.threatBonus && context.event?.kind === "enemyScheme" && context.controllerId !== null) {
        const reduces = readsBindings(effect.threatBonus) || resolveValue(state, effect.threatBonus, context, deps) < 0;
        const scheme = schemeActivationDestination(state, deps, context.event.enemyInstanceId, context.event.playerId);
        const thwart = {
          thwarterInstanceId: getPlayer(state, context.controllerId)?.identity.instanceId ?? null,
          playerId: context.controllerId,
        };
        if (reduces) verdicts.push(thwartForbiddenOn(state, deps, thwart, scheme) ? "invalid" : "valid");
      }
    } else if (nestedEffects(effect).length === 0 && holdsThreatRemoval(effect)) verdicts.push("unknown");
  }
  return verdicts.length > 0 && verdicts.every((verdict) => verdict === "invalid");
}

/** Whether this value holds an attacking instruction somewhere inside it (a container `nestedEffects` does not open). */
function holdsAttackInstruction(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(holdsAttackInstruction);
  if (value === null || typeof value !== "object") return false;
  const record = value as Readonly<Record<string, unknown>>;
  if (record.kind === "attack" || record.kind === "dealDamage" || record.kind === "defeat") return true;
  if (record.kind === "divide" && record.what === "damage") return true;
  return Object.values(record).some(holdsAttackInstruction);
}

/**
 * An "(attack)" ability whose attack names no enemy its player may attack cannot be initiated, whatever else it does
 * (owner decision, 2026-10-08, docs/phase7-wave8.md §4.1 row 64, rules check A4; the attack-side twin of
 * `thwartNamesNoValidScheme`). Official text it rests on, RRG 1.8 "Target": "A target that cannot be attacked is not a
 * valid target for an attack-labeled ability" (p. 43), "the villain" is a target, and an ability that requires targets
 * "can only be initiated if it has at least one valid target" (p. 42); "Guard" (p. 21): "that player cannot use cards
 * they control to attack a villain without this keyword"; ruling Apr 30, 2026 (5): "If a minion with Guard engages
 * during Step 5, you cannot initiate an attack effect against the villain in Step 6." What the owner decided beyond
 * that text: the ability's other instructions, which have a target of their own (the boost card whose icons "Hero
 * Interrupt (attack): … cancel the boost icons on that card. Deal 1 damage to the villain for each boost icon canceled
 * this way" cancels), do not make it initiable. (Alternative, as built before: the ability resolves and its damage to
 * the guarded villain is skipped.) Before this, only an ability made of nothing but judged instructions aimed at named
 * cards was refused (`fixedTargetsAllInvalid`: "Hero Action (attack): Deal 2 damage to the villain").
 *
 * Every instruction through which the ability always attacks is judged: an `attack` effect, a `dealDamage` that is the
 * attack's damage (`isAttackInstruction`) and a division of damage, in the ability's own effect list and its
 * post-"then" text:
 *
 * - **fixed enemies** ("the villain", "each enemy", "that minion"): valid if the ref names an enemy the attacking
 *   character may attack (`canAttack`: guard, a `cannotAttack` rule); a ref that names nothing right now is not judged,
 *   and one that names only cards that are not enemies is not an attack at all;
 * - **a chosen enemy** (a `chooseTarget` slot, a division's `among`): valid if one of the candidates may be attacked,
 *   and only those are offered as it resolves (`attackTargetAllowed`);
 * - **any instruction whose attacker cannot attack at all** (`attackerForbiddenEveryAttack`: Lost Visor's "Cyclops
 *   cannot attack"): invalid, whatever its target names or whether a choice has candidates yet (#1246).
 *
 * The ability cannot be initiated when it has at least one such instruction and none of them is valid: one with another
 * enemy it may attack ("Deal 2 damage to the villain. Deal 1 damage to each minion", with the guard minion engaged)
 * still initiates, and the villain is skipped as it resolves (Q49). Nothing is refused on a guess: an instruction
 * inside a branch or an option (the ability may resolve without damaging an enemy: an attack on nobody), one whose
 * target or attacker reads a binding, one that could also name a card that is not an enemy, and an effect container
 * this module does not open all count as valid. A stunned identity never reaches here (`abilityTargetFault`).
 */
function attackNamesNoAttackableEnemy(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  type Verdict = "valid" | "invalid" | "unknown";
  const all = flattenEffects(effects);
  const inPlay = cardsInPlay(state);
  const verdicts: Verdict[] = [];
  const among = (named: readonly InstanceId[], attacker: InstanceId | null): Verdict | null => {
    const present = named.filter((id) => inPlay.includes(id));
    if (present.length === 0) return "unknown";
    const enemies = present.filter((id) => isAttackTarget(state, id, deps));
    // Damage to the player's own characters only is not an attack on anything.
    if (enemies.length === 0) return null;
    if (enemies.length !== present.length || attacker === null) return "unknown";
    return enemies.some((id) =>
      canAttack(state, attacker, id, deps, false, context.attackIgnoresGuard === true, context.attackGuardFrom),
    )
      ? "valid"
      : "invalid";
  };
  const note = (verdict: Verdict | null): void => {
    if (verdict !== null) verdicts.push(verdict);
  };
  const visit = (list: readonly EffectSpec[], always: boolean): void => {
    for (const effect of list) {
      if (
        effect.kind === "attack" ||
        effect.kind === "defeat" ||
        (effect.kind === "dealDamage" && isAttackInstruction(effect))
      ) {
        const attacker =
          effect.kind === "attack" ? attackerOf(state, effect, context) : labeledAttacker(state, context);
        if (!always || (effect.kind === "attack" && effect.attacker && readsBindings(effect.attacker))) {
          verdicts.push("unknown");
        } else if (attacker !== null && attackerForbiddenEveryAttack(state, attacker, deps) !== null) {
          // A character that cannot attack at all attacks no enemy, whatever its target (RRG 1.8 "'Cannot'", p. 11;
          // FFG ruling Jan 18, 2023, Vision in Intangible form): Ricochet Beam under Lost Visor, whose second choice
          // is empty and would otherwise read "unknown" (#1246).
          verdicts.push("invalid");
        } else if (effect.target.kind === "slot") {
          const slot = effect.target.slot;
          const choice = all.find((other) => other.kind === "chooseTarget" && other.slot === slot);
          if (choice?.kind !== "chooseTarget" || !isRequiredChoice(choice) || readsBindings(choice.query)) {
            verdicts.push("unknown");
          } else {
            // The choice of this attack's target: a card attacked "as if it were a minion" is a candidate too.
            note(among(selectTargets(state, choice.query, { ...context, choosingAttackTarget: true }), attacker));
          }
        } else if (readsBindings(effect.target)) verdicts.push("unknown");
        else note(among(resolveRef(state, effect.target, context), attacker));
      } else if (effect.kind === "dealDamage") {
        // Kept out of the attack by its script, or damage its player takes: not an attack on anything.
        continue;
      } else if (effect.kind === "divide") {
        if (effect.what !== "damage") continue;
        if (!always || readsBindings(effect.among)) verdicts.push("unknown");
        else note(among(selectTargets(state, effect.among, context), labeledAttacker(state, context)));
      } else if (effect.kind === "then") visit(effect.effects, always);
      else if (nestedEffects(effect).length > 0) for (const nested of nestedEffects(effect)) visit(nested, false);
      else if (holdsAttackInstruction(effect)) verdicts.push("unknown");
    }
  };
  visit(effects, true);
  return verdicts.length > 0 && verdicts.every((verdict) => verdict === "invalid");
}

/**
 * Whether the attack an "(attack)" ability begins is made by a character that cannot attack at all (#1246). Using the
 * ability is an attack whatever its instructions do (RRG 1.8 "Labeled Ability", p. 26; FFG ruling June 17, 2025 on
 * Multitalented: "your hero is considered to have 'attacked'" whichever resources were paid; `beginLabelAttack`), and
 * a character that cannot attack makes no attack (RRG 1.8 "'Cannot'", p. 11; FFG ruling Jan 18, 2023, Vision in
 * Intangible form). So Lost Visor's "Cyclops cannot attack" refuses Multitalented, whose damage sits in a branch.
 *
 * The attacker is the controller's identity, unless every `attack` instruction names another character ("Exhaust
 * Human Torch → deal 1 damage to the villain", #1211): then it is theirs, and the ability is refused only when each of
 * them cannot attack. An attacker that is chosen or bound as the ability resolves is not judged here. This is stricter
 * than `ownAttacker` (the first instruction reached), so a mixed ability is judged for the identity; no card is mixed.
 */
function labeledAttackBarred(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  const identity = labeledAttacker(state, context);
  if (identity === null) return false;
  const instructions = attackInstructions(effects);
  if (instructions.some((effect) => effect.attacker && readsBindings(effect.attacker))) return false;
  const others = instructions.map((effect) => attackerOf(state, effect, context));
  const attackers =
    instructions.length > 0 && others.every((attacker) => attacker !== null && attacker !== identity)
      ? (others as InstanceId[])
      : [identity];
  return attackers.every((attacker) => attackerForbiddenEveryAttack(state, attacker, deps) !== null);
}

/**
 * "After an ally is defeated by consequential damage, exhaust Med Lab → place it here" (`rogue` 38028; docs/phase7-
 * wave6.md §3.57): an ability that only tucks the cards a ref names has those cards as its target. Ruling Dec 17, 2025
 * (4) #2: Med Lab "**cannot** target allies that have been removed from the game. Because Odin is removed from the game
 * via a Forced Interrupt, he is removed before Med Lab's Response can trigger, making him untargetable." So when the
 * ref names cards and `selectCards` can reach none of them, the ability cannot be initiated and no cost is paid (RRG
 * 1.8 "Cost", p. 13: "An ability's cost cannot be paid if that ability's effect requires one or more targets and there
 * is not at least one valid target"). A slot is bound only as the ability resolves, so it is not judged here.
 *
 * The same for a tuck that takes its card from a zone (`CardSelector ref.ownerZone`: "tuck that event from your discard
 * pile under this card. Then, heal 1 damage from your identity", Ionic Physiology, `wonder_man` 58002): with the event
 * no longer in the discard pile no tuck would be made, and text after a "Then" would not be attempted (RRG 1.8 "'Then'",
 * p. 44), so an ability made of such tucks and their "Then" text cannot be initiated.
 */
function tuckNamesNoCard(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  const tucks = effects.filter((effect) => effect.kind === "tuckCards");
  if (tucks.length === 0 || !effects.every((effect) => effect.kind === "tuckCards" || effect.kind === "then"))
    return false;
  return tucks.every(
    (effect) =>
      effect.cards.kind === "ref" &&
      effect.cards.ref.kind !== "slot" &&
      resolveRef(state, effect.cards.ref, context).length > 0 &&
      selectCards(createCtx(state, deps), effect.cards, context).length === 0,
  );
}

/**
 * "Max 3 cards tucked here. Response: After you play an event with a printed [energy] resource, tuck that event from
 * your discard pile under this card. Then, heal 1 damage from your identity." (Ionic Physiology, `wonder_man` 58002;
 * docs/phase7-wave10-hero-packs.md §H3.12) with three cards there: an ability whose every effect is a `tuckCards`
 * under a card holding its maximum (`RuleSpec tuckLimit`) or a `then` cannot be initiated. No tuck would be made, so
 * the text before each "Then" would not resolve and the text after it would not be attempted (RRG 1.8 "'Then'",
 * p. 44): nothing of the ability could resolve. The Wonder Man insert, clarification 1, and ruling March 6, 2026 (4),
 * step 3 ("trigger Ionic Physiology to tuck Leading Blow (if under 3 cards)") say the same of this card. A host bound
 * to a slot is known only as the ability resolves, so it is not judged here.
 */
function tuckUnderFullHost(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  const tucks = effects.filter((effect) => effect.kind === "tuckCards");
  if (tucks.length === 0 || !effects.every((effect) => effect.kind === "tuckCards" || effect.kind === "then"))
    return false;
  return tucks.every((effect) => {
    if (effect.under.kind === "slot") return false;
    const [host] = resolveRef(state, effect.under, context);
    return host !== undefined && tuckRoom(state, deps, host) <= 0;
  });
}

/**
 * "Gain 2 cards from the S.H.I.E.L.D. envelope" with the envelope empty (`EffectSpec gainFromHiddenPile`,
 * docs/phase7-wave9.md §3.29 (a)): an ability that does nothing but gain cards from hidden piles has those piles as
 * what it acts on, so with no card in any of them it cannot be initiated and no cost is paid (RRG 1.8 "Cost", p. 13).
 * A pile's size is open information, so judging this reads nothing a player may not know.
 */
function gainNamesEmptyPile(state: GameState, effects: readonly EffectSpec[]): boolean {
  if (effects.length === 0) return false;
  return effects.every((effect) => effect.kind === "gainFromHiddenPile" && hiddenPileSize(state, effect.pile) === 0);
}

/**
 * "Hero Action: Move 1 chi counter from Iron Fist to this card." (Embody the Dragon, `iron_fist` 64009; #1575) with no
 * chi on Iron Fist: RRG 1.8 "Move" (p. 30), "If there is no valid source or destination for a move, the move cannot be
 * made", so an ability that does nothing but move counters of one named type (its choices and bindings aside) from
 * cards holding none of them could resolve nothing and cannot be initiated, and its cost is not paid (RRG 1.8 "Cost",
 * p. 13), as an empty pile stops a gain (`gainNamesEmptyPile`). Battery Pack (`gmw` 16034) with no charge left is the
 * same case. `effects` is what follows the printed cost. Only a fixed source is judged: one bound to a slot or a
 * binding is known only as the ability resolves, and a move of every type, of any counter or of acceleration tokens
 * (kept on a main scheme apart from its counters) is left alone. A source that names nothing right now is not judged
 * either.
 */
function moveCountersNamesEmptySource(
  state: GameState,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  const moves = effects.filter((effect) => effect.kind === "moveCounters");
  const opening = (effect: EffectSpec): boolean => isChoice(effect) || effect.kind === "bindTargets";
  if (moves.length === 0 || !effects.every((effect) => effect.kind === "moveCounters" || opening(effect))) return false;
  return moves.every((effect) => {
    const { counterType } = effect;
    if (counterType === undefined || counterType === ANY_COUNTER || counterType === ACCELERATION_COUNTER) return false;
    if (effect.from.kind === "slot" || readsBindings(effect.from)) return false;
    const sources = resolveRef(state, effect.from, context);
    return sources.length > 0 && sources.every((id) => (getInstance(state, id)?.counters[counterType] ?? 0) === 0);
  });
}

/**
 * Whether one of the ability's own thwart effects names a confused character as the one thwarting (its `thwarter`,
 * else the controller's identity, as the effect reads it). Only a thwarter known at initiation counts: one bound by a
 * choice the ability has not made yet (a slot) is judged as that thwart resolves.
 */
function namesConfusedThwarter(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  return effects.some(
    (effect) =>
      effect.kind === "thwart" &&
      resolveRef(state, effect.thwarter ?? { kind: "identityOf", player: { kind: "controller" } }, context).some((id) =>
        statusActive(state, id, "confused", deps),
      ),
  );
}

/**
 * Whether one of the ability's own attack effects names a stunned character as the one attacking (`attackerOf`). Only
 * an attacker known at initiation counts, as for `namesConfusedThwarter`.
 */
function namesStunnedAttacker(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  return effects.some((effect) => {
    if (effect.kind !== "attack") return false;
    const attacker = attackerOf(state, effect, context);
    // A stunned character that cannot attack at all makes no attempt (FFG ruling Jan 18, 2023; `abilityTargetFault`).
    return (
      attacker !== null &&
      statusActive(state, attacker, "stunned", deps) &&
      attackerForbiddenEveryAttack(state, attacker, deps) === null
    );
  });
}

/**
 * The same question for an ability that names its targets rather than choosing them: "(thwart): Remove 1 threat from
 * the main scheme", "… from each scheme". Only when every effect is a judged one aimed at a named ref (no choice, no
 * slot, nothing else the ability does) can it be judged, and then it cannot be initiated if its refs name at least
 * one card and none of them can be affected by the effect naming it. "Each scheme" with one valid scheme still
 * initiates, and skips the invalid one as it resolves (RRG 1.8 "Target", p. 43, the crisis example).
 */
function fixedTargetsAllInvalid(
  state: GameState,
  deps: EngineDeps,
  effects: readonly EffectSpec[],
  context: EffectContext,
): boolean {
  if (effects.length === 0) return false;
  let named = false;
  for (const effect of effects) {
    // Naming a card for a later effect to read does nothing of its own (Hyper Thrusters, `gmw` 16164).
    if (effect.kind === "bindTargets") continue;
    // A discard is judged only as a choice's target: a card's own "discard this card" is left to resolve as before.
    if (!isJudged(effect) || effect.kind === "discardFromPlay" || effect.target.kind === "slot") return false;
    const targets = resolveRef(state, effect.target, context);
    if (targets.some((id) => judgedCanAffect(state, deps, effect, id, context))) return false;
    if (targets.length > 0) named = true;
  }
  return named;
}
