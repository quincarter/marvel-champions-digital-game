/**
 * Which of a finished reveal's forced responses (the reveal frame's `keywords` stage) the first player has to order.
 *
 * RRG 1.8 "Forced" (p. 20) gives the first player the order; they are asked only where it can change something (the
 * owner's answer 37A). `orderMatters` compares two of them as the table stands now. Where a defeat decides it, they are
 * asked when that defeat is possible, not only when it is certain: a boost card not turned up yet counts as the most
 * icons it could have (`mostBoostIcons`). What is not looked at: "Boost" abilities, interrupts, and who gets the credit
 * for a defeat.
 */

import type { Ctx } from "../ctx.js";
import { mostBoostIcons } from "../defend-preview.js";
import type { InstanceId, PlayerId } from "../ids.js";
import { attackKeywordsOf, keywordTotal, statusActive } from "../keywords.js";
import { activationStatTotal, characterProfile, getInstance, remainingHitPoints, villainStageCount } from "../query.js";
import {
  attackAdditionalDamage,
  cannotBeDealtDamage,
  cannotTakeDamage,
  type DamageAttackInfo,
  damageTakenAfterConstants,
} from "../rules.js";
import type { RevealForcedStep, RevealKeyword } from "../stack.js";
import { getsBoostCard, legalDefenders } from "./enemy-activation.js";
import { teamworkPartners } from "./enter-play.js";

/** One forced response of the `keywords` stage that would do something if it resolved now (`RevealForcedStep`). */
export type ForcedStep =
  | { readonly kind: "toughness"; readonly id: RevealForcedStep; readonly character: InstanceId }
  | HeldRetaliateStep
  | MinionStep;
interface HeldRetaliateStep {
  readonly kind: "retaliate";
  readonly id: RevealForcedStep;
  readonly character: InstanceId;
  readonly attacker: InstanceId;
  readonly amount: number;
}
interface MinionStep {
  readonly kind: "minion";
  readonly id: RevealKeyword;
  readonly character: InstanceId;
}

/**
 * Whether the order of two forced responses can change what they do, `live` being all of those waiting now:
 * - toughness and a retaliate against that same character: the damage removes the tough status card, or lands before it;
 * - a revealed minion's quickstrike or teamwork and a retaliate against that minion: the damage may defeat it first;
 * - two retaliates against different attackers: the first's damage can take the second's character out of play;
 * - two against one attacker, of different amounts, when a tough status card or its next stage would take one of them
 *   (`unevenRetaliatesMatter`);
 * - teamwork and a retaliate that could defeat the last minion it needs in play (`couldEndTeamwork`);
 * - a quickstrike or teamwork attack and a retaliate by a character that attack could defeat (`couldDefeat`);
 * - the revealed minion's toughness and its quickstrike or teamwork, when the hero it is engaged with has retaliate: that
 *   hero strikes back as the attack ends (an ally that may defend is not looked at: who defends is not known yet);
 * - quickstrike and teamwork on one minion (the owner's answers 34B and 37A).
 */
export function orderMatters(ctx: Ctx, live: readonly ForcedStep[], a: ForcedStep, b: ForcedStep): boolean {
  if (a.kind === "retaliate") {
    if (b.kind !== "retaliate") return retaliateMatters(ctx, live, a, b);
    return a.attacker !== b.attacker || unevenRetaliatesMatter(ctx, live, a, b);
  }
  if (b.kind === "retaliate") return retaliateMatters(ctx, live, b, a);
  if (a.kind === b.kind) return a.kind === "minion";
  if (a.character !== b.character) return false;
  const player = engagedHero(ctx, a.character);
  return player !== undefined && keywordTotal(ctx.state, player.identity.instanceId, "retaliate", ctx.deps) > 0;
}

function retaliateMatters(
  ctx: Ctx,
  live: readonly ForcedStep[],
  retaliate: HeldRetaliateStep,
  other: Exclude<ForcedStep, HeldRetaliateStep>,
): boolean {
  if (retaliate.attacker === other.character) return true;
  if (other.kind !== "minion") return false;
  if (other.id === "teamwork" && couldEndTeamwork(ctx, live, other.character, retaliate.attacker)) return true;
  return couldDefeat(ctx, live, other.character, retaliate.character);
}

/** The player `minion` is engaged with, when in hero form: its quickstrike or teamwork attacks them. */
const engagedHero = (ctx: Ctx, minion: InstanceId) => {
  const engagedWith = getInstance(ctx.state, minion)?.engagedWith;
  return ctx.state.players.find((p) => p.playerId === engagedWith && p.identity.form === "hero");
};

const toughOn = (ctx: Ctx, id: InstanceId): number => getInstance(ctx.state, id)?.statuses.tough ?? 0;
const sum = (amounts: readonly number[]): number => amounts.reduce((total, amount) => total + amount, 0);

/** What each retaliate waiting against `attacker` would have it take, largest first; those of 0 left out. */
const retaliatesTaken = (ctx: Ctx, live: readonly ForcedStep[], attacker: InstanceId): readonly number[] =>
  live
    .flatMap((step) => (step.kind === "retaliate" && step.attacker === attacker ? [retaliateTaken(ctx, step)] : []))
    .filter((amount) => amount > 0)
    .sort((a, b) => b - a);

function retaliateTaken(ctx: Ctx, { attacker, character, amount }: HeldRetaliateStep): number {
  const { state, deps } = ctx;
  if (cannotTakeDamage(state, deps, attacker, [character]) || cannotBeDealtDamage(state, deps, attacker, [character]))
    return 0;
  return damageTakenAfterConstants(state, deps, attacker, amount, false, undefined, { card: character });
}

/**
 * Two retaliates against one attacker. Equal amounts come to the same either way. Different ones do not when a tough
 * status card takes whichever comes first (RRG 1.8 "Tough", p. 44), unless the attacker is defeated even by the smallest
 * that are left; nor when one could end a villain's stage with the other still to come: excess damage does not carry over
 * to the next stage (RRG 1.8 "Villain Defeat", p. 47), so what it has taken depends on which landed after. A minion, or a
 * villain's last stage, is defeated in either order.
 */
function unevenRetaliatesMatter(
  ctx: Ctx,
  live: readonly ForcedStep[],
  a: HeldRetaliateStep,
  b: HeldRetaliateStep,
): boolean {
  if (retaliateTaken(ctx, a) === retaliateTaken(ctx, b)) return false;
  const taken = retaliatesTaken(ctx, live, a.attacker);
  const remaining = remainingHitPoints(ctx.state, a.attacker, ctx.deps) ?? 0;
  const landing = taken.length - toughOn(ctx, a.attacker);
  if (landing <= 0) return false;
  if (landing < taken.length && sum(taken.slice(-landing)) < remaining) return true;
  return hasNextStage(ctx, a.attacker) && sum(taken.slice(0, landing - 1)) >= remaining;
}

function hasNextStage(ctx: Ctx, id: InstanceId): boolean {
  const villain = ctx.state.villains.find((v) => v.instanceId === id);
  return (
    villain !== undefined &&
    villain.stageIndex < villain.lastStageIndex &&
    villain.stageIndex + 1 < villainStageCount(ctx.state, id)
  );
}

/**
 * Whether `attacker` is a minion the teamwork of `minion` counts, and the retaliates waiting could defeat every one it
 * counts: with none left the teamwork does nothing (RRG 1.8 "Teamwork (Trait)", p. 43).
 */
function couldEndTeamwork(ctx: Ctx, live: readonly ForcedStep[], minion: InstanceId, attacker: InstanceId): boolean {
  const partners = teamworkPartners(ctx, minion);
  return (
    partners.includes(attacker) &&
    partners.every((partner) => {
      const taken = retaliatesTaken(ctx, live, partner);
      const landing = Math.max(0, taken.length - toughOn(ctx, partner));
      return landing > 0 && sum(taken.slice(0, landing)) >= (remainingHitPoints(ctx.state, partner, ctx.deps) ?? 0);
    })
  );
}

/**
 * Whether the attacks `minion`'s waiting quickstrike and teamwork make could defeat `character`, which then would not
 * retaliate: they are made against the hero it is engaged with, and anyone who can defend may take the damage instead.
 */
function couldDefeat(ctx: Ctx, live: readonly ForcedStep[], minion: InstanceId, character: InstanceId): boolean {
  const { state, deps } = ctx;
  const player = engagedHero(ctx, minion);
  if (!player) return false;
  const inReach =
    character === player.identity.instanceId ||
    legalDefenders(state, player.playerId, deps, minion).includes(character);
  if (!inReach) return false;
  const keywords = attackKeywordsOf(state, deps, { attackerInstanceId: minion, targetInstanceId: character });
  // A stunned status card is removed instead of an attack (RRG 1.8 "Stun, Stunned", p. 41), and a tough one takes one
  // attack's damage, unless the attack is piercing (RRG 1.8 "Piercing", p. 32).
  const attacks =
    live.filter((step) => step.kind === "minion").length -
    (statusActive(state, minion, "stunned", deps) ? 1 : 0) -
    (keywords.includes("piercing") ? 0 : toughOn(ctx, character));
  if (attacks <= 0) return false;
  const taken = mostAttackDamage(ctx, minion, character, player.playerId, {
    attackerInstanceId: minion,
    cardInstanceId: null,
    keywords,
    undefended: character === player.identity.instanceId,
  });
  return taken * attacks >= (remainingHitPoints(state, character, deps) ?? 0) && taken > 0;
}

/** The most one attack by `minion` could have `character` take, no DEF used against it. */
function mostAttackDamage(
  ctx: Ctx,
  minion: InstanceId,
  character: InstanceId,
  attacked: PlayerId,
  attack: DamageAttackInfo,
): number {
  const { state, deps } = ctx;
  // An enemy with no ATK (printed "—") makes no attack (`enemy-activation.ts`).
  if (characterProfile(state, minion, deps)?.missing.includes("atk") !== false) return 0;
  const sources = [minion];
  if (cannotTakeDamage(state, deps, character, sources, attack)) return 0;
  if (cannotBeDealtDamage(state, deps, character, sources, attack)) return 0;
  const icons = mostBoostIcons(state, deps, minion, getsBoostCard(state, deps, minion) ? 1 : 0, attacked);
  const dealt =
    (activationStatTotal(state, deps, minion, "atk", icons) ?? 0) +
    attackAdditionalDamage(state, deps, minion, character);
  return damageTakenAfterConstants(state, deps, character, Math.max(0, dealt), true, undefined, {
    card: minion,
    attackKeywords: attack.keywords,
    attack,
  });
}
