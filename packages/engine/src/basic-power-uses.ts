/**
 * The basic attacks and thwarts a player could make right now if a card's effect had them make one (`EffectSpec
 * basicPowerBy`, `Predicate canUseBasicPower`; docs/phase7-wave8.md §3.64). There is no second copy of the basic power
 * rules here: every candidate is the ordinary `basicAttack` / `basicThwart` command, tried on a scratch copy of the
 * game with only the turn check lifted (`BasicPowerBy.instructed`), so whatever the command refuses (an exhausted
 * character, an alter-ego, guard, crisis, patrol, another game area, a "cannot" rule, a printed "—") is not a use.
 */

import type { AbilityId } from "@mc/content";
import { type AbilityCost, type EngineDeps, resourcesChoiceOf } from "./abilities.js";
import {
  basicAttack,
  basicPowerCost,
  type BasicPowerBy,
  basicThwart,
  consequentialAmount,
  consequentialDamageEvent,
  defaultHandDiscardPicks,
  dividedBasicPowerValue,
  evenSplitOf,
  isPriceFault,
  planCost,
  resourceVars,
  type TakenCards,
  NONE_TAKEN,
  takenAs,
  cardsTakenBy,
} from "./actions.js";
import type { Command } from "./commands.js";
import { consequentialAmountOf } from "./consequential-amount.js";
import { createCtx } from "./ctx.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { hasKeyword, statusActive } from "./keywords.js";
import { canPaySpend } from "./payable.js";
import {
  cardOf,
  getInstance,
  getPlayer,
  isMinion,
  mainSchemeStates,
  schemesInPlay,
  undefeatedVillains,
} from "./query.js";
import { combineRequirements, type ResolvedRequirement, type ResourcePool, satisfies } from "./resources.js";
import {
  additionalPowerCostFor,
  cannotTakeDamage,
  type ConsequentialDamage,
  damagePreventerOf,
  damageTakenAllowance,
  damageTakenBreakdown,
  expectedRetaliate,
  mayThwartWithAtk,
} from "./rules.js";
import { activeAbilityRefs, cardsInPlay, type EffectContext, isAlly, matchesQuery } from "./select.js";
import type { BasicPowerTerms, EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { ACTIVATING_POWERS, activationBonusOf } from "./statuses.js";

export type BasicPowerKind = "attack" | "thwart";

/** One basic power a player could make: who, which power, against what. */
export interface BasicPowerUse {
  readonly characterInstanceId: InstanceId;
  readonly power: BasicPowerKind;
  readonly targetInstanceId: InstanceId;
  /** A thwart made with ATK by the player's choice (`RuleSpec thwartWithAtk`); assault needs no flag. */
  readonly useAtk: boolean;
}

/** What a basic power does with one stat against one target (`basicPowerStatOf`). */
export interface BasicPowerStat {
  readonly stat: "thw" | "atk";
  /** The stat as it reads during that use, not capped by the threat or hit points the target has left. */
  readonly value: number;
  /** The consequential damage an ally takes for it (`expectedConsequentialDamage`); 0 for an identity, or if replaced. */
  readonly consequential: number;
  /** The status card that will be discarded in place of the attack (stunned) or thwart (confused), or null. */
  readonly replacedBy: "stunned" | "confused" | null;
}

/**
 * The stat `characterId`'s undivided basic `power` against `targetId` uses, and what that comes to. For a client that
 * shows the player what each way of making a power does; the command resolves the power itself.
 *
 * `useAtk` is the player's choice on a scheme that allows it (`RuleSpec thwartWithAtk`); assault uses ATK whatever it
 * says (RRG 1.8 "Assault", p. 8). The value counts a bonus waiting on this power and one that reads the power in
 * progress, as the power itself will (`dividedBasicPowerValue`, of which one target is the plain case).
 *
 * Each read is for `targetInstanceId` alone: a division the player chooses among several (Wasp) is not
 * counted, and one that is mandatory (Bombshell) is.
 */
export function basicPowerStatOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  { characterInstanceId, power, targetInstanceId, useAtk }: BasicPowerUse,
): BasicPowerStat {
  const atk = power === "attack" || useAtk || hasKeyword(state, targetInstanceId, "assault", deps);
  const stat = atk ? "atk" : "thw";
  // A stunned (confused) status card replaces the attack (thwart), so the ally has not attacked (thwarted) and takes no
  // consequential damage (RRG 1.8 "Confuse, Confused", p. 13; "Ally", p. 7).
  const status = power === "attack" ? "stunned" : "confused";
  const replacedBy = statusActive(state, characterInstanceId, status, deps) ? status : null;
  const value = dividedBasicPowerValue(state, deps, playerId, characterInstanceId, power, stat, [targetInstanceId]);
  // A weakened or empowered card changes this use as it begins (`resolve/activation-statuses.ts`), unless it is replaced.
  const toCome =
    replacedBy === null && ACTIVATING_POWERS.has(power)
      ? activationBonusOf(getInstance(state, characterInstanceId)?.statuses)
      : 0;
  return {
    stat,
    value: toCome === 0 ? value : Math.max(0, value + toCome),
    consequential: replacedBy
      ? 0
      : expectedConsequentialDamage(
          state,
          deps,
          playerId,
          characterInstanceId,
          power,
          atk ? "attack" : "thwart",
          targetInstanceId,
        ),
    replacedBy,
  };
}

/**
 * The consequential damage `characterId` will take from a basic `power` against `targetId`, as the game stands: its
 * amount (`consequentialAmount`) put through what stops or changes damage taken, in `applyDamage`'s order ("cannot take
 * damage", "prevent all", the constants and caps, then a tough status card). The rules scoped to consequential damage
 * read the power's target as it will report it ("after he thwarts a side scheme": Captain Britain, `psylocke` 41012).
 *
 * What only the result decides is not counted ("after he attacks and defeats a minion": Cannonball, `mut_gen` 32091):
 * no result is reported here, so the damage reads as it is if the power does not defeat. That holds for retaliate taking
 * a tough ally's card as well: an attack that defeats its target leaves the card, so the read may be too high, never too
 * low. Whether it will defeat is not guessed, since interrupts can change the damage. Nor are interrupts and
 * responses, which the player may yet choose.
 */
function expectedConsequentialDamage(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  characterId: InstanceId,
  power: BasicPowerKind,
  column: BasicPowerKind,
  targetId: InstanceId,
): number {
  const ctx = createCtx(state, deps);
  const amount = consequentialAmount(ctx, characterId, power, column) ?? 0;
  const capped = consequentialTaken(state, deps, characterId, power, amount, targetId);
  if (capped <= 0) return 0;
  // A tough status card stops it, unless retaliate takes that card first: consequential damage comes last (RRG 1.8
  // "Consequential Damage", p. 13). A mandatory even split (Bombshell, `ironheart` 29033) attacks the other enemies too.
  const tough = getInstance(state, characterId)?.statuses.tough ?? 0;
  if (tough <= 0) return capped;
  const split = power === "attack" ? evenSplitOf(ctx, playerId, characterId, targetId) : [];
  const attacked = split.length > 0 ? split.map((share) => share.targetInstanceId) : [targetId];
  const retaliates = attacked.filter(
    (id) => power === "attack" && expectedRetaliate(state, deps, characterId, id) > 0,
  ).length;
  return tough > retaliates ? 0 : capped;
}

/** `amount` of consequential damage after the rules that stop or change damage taken; null `targetId`, none picked yet. */
function consequentialTaken(
  state: GameState,
  deps: EngineDeps,
  characterId: InstanceId,
  power: BasicPowerKind,
  amount: number,
  targetId: InstanceId | null,
): number {
  if (amount <= 0 || cannotTakeDamage(state, deps, characterId, [characterId])) return 0;
  const damage: ConsequentialDamage = {
    from: power,
    event: consequentialDamageEvent(characterId, amount, power),
    vars: { [`${power}.made`]: 1 },
    slots: targetId === null ? {} : { [`${power}.target`]: [targetId] },
  };
  if (damagePreventerOf(state, deps, characterId, damage) !== null) return 0;
  const source = { card: characterId, sources: [characterId] };
  const { taken } = damageTakenBreakdown(state, deps, characterId, amount, false, damage, source);
  return Math.min(taken, damageTakenAllowance(state, deps, characterId) ?? taken);
}

/**
 * The consequential damage an ally takes for a basic `power`, before a target is picked: what the table shows under the
 * stat. A rule that asks about the target (Captain Britain, `psylocke` 41012) leaves the amount as it is, and so does a
 * tough status card, which is spent. Null for a character that takes none, and where nothing is listed but the use may
 * still cost some: a forced ability of its own adds to it (Havok, `storm` 36014), or an assault scheme is in play, where
 * a thwart costs what is listed under ATK (RRG 1.8 "Assault", p. 8). So a 0
 * always means no consequential damage. An additional cost on the power is another matter (`additionalPowerCostFor`).
 */
export function standingConsequentialDamage(
  state: GameState,
  deps: EngineDeps,
  characterId: InstanceId,
  power: BasicPowerKind,
): number | null {
  const taken = (column: BasicPowerKind): number | null => {
    const amount = consequentialAmountOf(state, deps, characterId, power, column);
    return amount === null ? null : consequentialTaken(state, deps, characterId, power, amount, null);
  };
  const listed = taken(power);
  if (listed !== 0) return listed;
  const costsOnAssault =
    power === "thwart" &&
    (taken("attack") ?? 0) > 0 &&
    schemesInPlay(state).some((scheme) => hasKeyword(state, scheme, "assault", deps));
  return costsOnAssault || forcedToTakeMore(state, deps, characterId, power) ? null : 0;
}

/** Whether a forced ability of the character's own changes its consequential damage as it uses `power`. */
function forcedToTakeMore(state: GameState, deps: EngineDeps, characterId: InstanceId, power: BasicPowerKind): boolean {
  // "Do not take consequential damage" stops what such an ability adds as well: 1 more would still come to nothing.
  if (consequentialTaken(state, deps, characterId, power, 1, null) === 0) return false;
  return activeAbilityRefs(state, characterId, deps).some((ref) => {
    const definition = deps.abilities[ref.id];
    const trigger = definition?.trigger;
    if (!definition || !trigger || !("on" in trigger) || !("forced" in trigger) || !trigger.forced) return false;
    const kinds: readonly string[] = [trigger.on.on].flat();
    return (
      (kinds.includes(power) || kinds.includes("basicPowerUsing")) &&
      hasEffectKind(definition.effects, "modifyConsequentialDamage")
    );
  });
}

/** Whether an effect of this kind is anywhere in `node`, inside a branch or a list too. */
function hasEffectKind(node: unknown, kind: EffectSpec["kind"]): boolean {
  if (typeof node !== "object" || node === null) return false;
  if ("kind" in node && node.kind === kind) return true;
  return Object.values(node).some((child) => hasEffectKind(child, kind));
}

type BasicPowerCommand = Extract<Command, { type: "basicAttack" | "basicThwart" }>;

/** The command that makes `use`, as the player would issue it on their own turn. */
export function basicPowerCommand(
  playerId: PlayerId,
  use: BasicPowerUse,
  payment: BasicPowerCommand["payment"] = undefined,
  /** The cards from hand that pay a "discard N cards from your hand" part of the power's own cost. */
  discard: readonly InstanceId[] | undefined = undefined,
): BasicPowerCommand {
  const paid = {
    ...(payment && payment.length > 0 ? { payment } : {}),
    ...(discard && discard.length > 0 ? { costChoices: { discard } } : {}),
  };
  return use.power === "attack"
    ? {
        type: "basicAttack",
        playerId,
        attackerInstanceId: use.characterInstanceId,
        targetInstanceId: use.targetInstanceId,
        ...paid,
      }
    : {
        type: "basicThwart",
        playerId,
        thwarterInstanceId: use.characterInstanceId,
        schemeInstanceId: use.targetInstanceId,
        ...(use.useAtk ? { useAtk: true } : {}),
        ...paid,
      };
}

/**
 * A basic power's additional costs as they would be paid on a card's instruction: its own (`basicPowerCosts`) and the
 * resources a rule over the character adds (`RuleSpec additionalPowerCost`, docs/phase7-wave9.md §3.31).
 */
export interface BasicPowerCostNeeds {
  /** The power's own cost; absent when only a rule over the character asks. */
  readonly cost?: AbilityCost;
  /** The ability the own cost is printed on, which a prompt for the cost names; null without an own cost. */
  readonly abilityId: AbilityId | null;
  /** The resources the payment must cover, as `planCost` read them with `discard` picked. */
  readonly requirement: ResolvedRequirement;
  /** The cards from hand a "discard N cards from your hand" part is paid with; absent when the cost has none. */
  readonly discard?: readonly InstanceId[];
  /** The player picks the cards to discard: the cost has such a part with a minimum or a `combined` threshold. */
  readonly asksDiscard: boolean;
  /** The cards in play the cost takes (`CostPlan.spentInPlay`), besides the character exhausting for the power. */
  readonly takes: TakenCards;
}

/**
 * What `characterId`'s basic `power` costs on top of exhausting: null with no such cost, `fault` when `planCost`
 * refuses it. Every cost shape is planned by `planCost`, the planner the player's own command pays through, so nothing
 * about a cost is judged here. `discard` is the player's pick for a hand-discard part; without it the picks are the
 * defaults a timing window judges an interrupt's cost with (`defaultHandDiscardPicks`).
 *
 * A cost that needs any other pick (`costChoices` slots besides `discard`, a `costSelection`) is planned with none, as
 * the player's own basic power is offered by `legalActions`: `planCost` refuses it unless the pick is forced.
 */
export function basicPowerCostNeeds(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  characterId: InstanceId,
  power: BasicPowerKind,
  discard?: readonly InstanceId[],
): BasicPowerCostNeeds | { readonly fault: string } | null {
  const cost = basicPowerCost(state, deps, characterId, power);
  const ruled = additionalPowerCostFor(state, deps, characterId, power);
  if (!cost && !ruled) return null;
  const abilityId = cost
    ? activeAbilityRefs(state, characterId, deps).find((ref) => {
        const trigger = deps.abilities[ref.id]?.trigger;
        return trigger?.kind === "constant" && trigger.basicPowerCosts?.some((entry) => entry.cost === cost);
      })?.id
    : null;
  if (abilityId === undefined) return { fault: "no ability carries this basic power's cost" };
  const picks = discard ?? (cost ? defaultHandDiscardPicks(state, deps, characterId, playerId, cost) : undefined);
  const plan = planCost(state, deps, characterId, playerId, cost, picks ? { discard: picks } : {}, new Set());
  if (isPriceFault(plan)) return { fault: plan.message };
  const part = cost?.discardFromHand;
  return {
    ...(cost ? { cost } : {}),
    abilityId,
    requirement: ruled ? combineRequirements(plan.requirement, ruled.resources) : plan.requirement,
    ...(picks ? { discard: picks } : {}),
    asksDiscard: part !== undefined && (part.min > 0 || part.combined !== undefined),
    takes: plan.spentInPlay ?? NONE_TAKEN,
  };
}

/** `state` with `cards` out of every hand: what is left to pay resources with once those cards are discarded. */
const withoutInHand = (state: GameState, cards: readonly InstanceId[]): GameState =>
  cards.length === 0
    ? state
    : { ...state, players: state.players.map((p) => ({ ...p, hand: p.hand.filter((id) => !cards.includes(id)) })) };

/** Whether `use` could be declared now by `playerId` on a card's instruction (see the file comment). */
function declarable(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  use: BasicPowerUse,
  terms: BasicPowerTerms,
): boolean {
  const needs = basicPowerCostNeeds(state, deps, playerId, use.characterInstanceId, use.power);
  if (needs && "fault" in needs) return false;
  let command = basicPowerCommand(playerId, use);
  let by: BasicPowerBy = { ...terms, instructed: true };
  if (needs && resourcesChoiceOf(needs.cost) !== null) {
    // A resource cost of a size the payer chooses has no requirement to check: the command judges it unpaid.
    if (needs.discard) command = { ...command, costChoices: { discard: needs.discard } };
  } else if (needs) {
    // The cost is planned (above) and its resources checked for affordability with the discards out of hand, then it
    // is taken as paid: which cards are discarded and spent is the player's to pick when the power is made.
    // The cost's own shape ("of the same type", "different resources", printed) is judged as the power's pricing judges
    // it (`payBasicPowerCost`, `resourceVars`), so a cost only a mixed payment could meet is not offered (#1290 review).
    const { cost, requirement } = needs;
    const shaped = (pool: ResourcePool): boolean =>
      satisfies(pool, requirement) && !isPriceFault(resourceVars(pool, cost, requirement));
    const held = withoutInHand(state, needs.discard ?? []);
    const taken = cardsTakenBy(
      { spentInPlay: needs.takes },
      takenAs("exhausts", terms.withoutExhausting ? [] : [use.characterInstanceId]),
    );
    if (!canPaySpend(held, deps, playerId, requirement, 0, null, shaped, null, true, taken)) return false;
    by = { ...terms, instructed: true, assumeCostPaid: true };
  }
  const scratch = createCtx(state, deps);
  return (
    (command.type === "basicAttack" ? basicAttack(scratch, command, by) : basicThwart(scratch, command, by)) === null
  );
}

/**
 * Every basic power among `powers` that `playerId` could make now, lazily: characters in play-area order (the
 * identity first), then `powers` in the order given, then targets in table order. A scheme a rule lets the character
 * thwart with ATK instead is yielded both ways, THW first. `terms` (`BasicPowerTerms`, docs/phase7-wave11-hero-packs.md
 * §H3.14) are the effect's: the identity alone or the characters a query matches (read in `context`, the effect's own:
 * its "you" is the ability's controller), an exhausted character too, patrol or crisis waived for the use.
 */
export function* basicPowerUses(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  powers: readonly BasicPowerKind[],
  terms: BasicPowerTerms = {},
  context: EffectContext | null = null,
): Generator<BasicPowerUse> {
  const player = getPlayer(state, playerId);
  if (!player || player.eliminated) return;
  // RRG 1.8 "Attack (Player Ability Type)" (p. 10): "A character must exhaust to use this power", unless the effect
  // has it made "without exhausting (even if you are exhausted)".
  const allies = terms.character === "identity" ? [] : player.playArea.filter((id) => isAlly(state, id));
  const among = terms.character !== undefined && terms.character !== "identity" ? terms.character : null;
  const queryContext: EffectContext = context ?? {
    selfInstanceId: null,
    controllerId: playerId,
    event: null,
    bindings: {},
    deps,
  };
  const characters = [player.identity.instanceId, ...allies].filter(
    (id) =>
      (getInstance(state, id)?.exhausted === false || terms.withoutExhausting === true) &&
      (among === null || matchesQuery(state, id, among, queryContext)),
  );
  if (characters.length === 0) return;
  const enemies = [
    ...undefeatedVillains(state).map((villain) => villain.instanceId),
    ...cardsInPlay(state).filter((id) => isMinion(state, id)),
  ];
  const schemes = [
    ...mainSchemeStates(state).map((scheme) => scheme.instanceId),
    ...state.villainArea.filter((id) => {
      const type = cardOf(state, id)?.type;
      return type === "side_scheme" || type === "player_side_scheme";
    }),
  ];
  for (const characterInstanceId of characters) {
    for (const power of powers) {
      for (const targetInstanceId of power === "attack" ? enemies : schemes) {
        const use: BasicPowerUse = { characterInstanceId, power, targetInstanceId, useAtk: false };
        if (declarable(state, deps, playerId, use, terms)) yield use;
        if (
          power === "thwart" &&
          mayThwartWithAtk(state, deps, targetInstanceId) &&
          !hasKeyword(state, targetInstanceId, "assault", deps)
        ) {
          const withAtk: BasicPowerUse = { ...use, useAtk: true };
          if (declarable(state, deps, playerId, withAtk, terms)) yield withAtk;
        }
      }
    }
  }
}

/** Whether `playerId` could make any basic power among `powers` now (`Predicate canUseBasicPower`). */
export function canUseBasicPower(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  powers: readonly BasicPowerKind[],
  terms: BasicPowerTerms = {},
  context: EffectContext | null = null,
): boolean {
  return !basicPowerUses(state, deps, playerId, powers, terms, context).next().done;
}
