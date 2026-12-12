/**
 * What a player may still be offered once an option of the open defend prompt is taken: their interrupts and responses to
 * the defense itself, and the ones that could stop the attack's damage. A query for the defend prompt's reminders (issue
 * #1424), beside `defend-preview.ts`, whose option and damage ranges it starts from.
 *
 * It decides nothing of its own. It writes the table as it will stand in each of those windows and asks `candidatesFor`,
 * the same function the windows ask, so a trigger's condition, limit, form, targets, cost and the "(defense)" bar are all
 * read as they will be. What it cannot know is how the cards still facedown change that, so it answers for each outcome
 * the boost range allows and reports an ability that any of them offers: "may", never "will".
 *
 * A "(defense)" ability may have made the player's hero the defender before the prompt (RRG 1.8 "Defend, Defense", p. 16).
 * The attack is then defended whichever option is taken: "No defense" only leaves out the basic defense.
 */
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import { plannedAttackDamage, type DefendBand, type DefendOptionPreview } from "./defend-preview.js";
import type { AbilityId } from "@mc/content";
import type { InstanceId, PlayerId } from "./ids.js";
import { characterProfile, getInstance } from "./query.js";
import { basicDefenseEvents } from "./resolve/enemy-activation.js";
import { FRIENDLY_DEFENDER_SLOT } from "./resolve/friendly-attack.js";
import { candidatesFor } from "./resolve/triggers.js";
import { DEFENDER_SLOT, resolveValue } from "./select.js";
import type { EffectSpec, ValueSpec } from "./spec.js";
import type { StackFrame, TriggerCandidate, Vars } from "./stack.js";
import type { GameState } from "./state.js";
import { DEFENDER_DEF_RESULT, EXACTLY_DEFENDED_RESULT, TOTAL_ATK_RESULT, type TriggerEvent } from "./trigger-events.js";

export interface DefenseWindowAhead {
  readonly instanceId: InstanceId;
  readonly abilityId: AbilityId;
  readonly timing: "interrupt" | "response";
  /** An event played from hand in that window, rather than an ability already there to use. */
  readonly fromHand: boolean;
}

/** The option of `defendPreview` being asked about: who defends, who is hit, and the range of outcomes. */
export type PlannedDefense = Pick<
  DefendOptionPreview,
  | "defenderInstanceId"
  | "basicDefense"
  | "targetInstanceId"
  | "damagedInstanceId"
  | "targetPlayerId"
  | "exhausts"
  | "defenseReduction"
  | "bands"
>;

/** The attack a defend prompt is about: an enemy's procedure, or the event of a friendly character's attack. */
function attackFramesOf(state: GameState, attackerId: InstanceId) {
  // The innermost: the client's library target has no `findLast`.
  const frames = [...state.stack].reverse();
  const procedure = frames.find(
    (frame): frame is Extract<StackFrame, { kind: "enemyAttack" }> =>
      frame.kind === "enemyAttack" && frame.enemyInstanceId === attackerId && !frame.versusEnemy,
  );
  const event = frames.find(
    (frame): frame is Extract<StackFrame, { kind: "event" }> =>
      frame.kind === "event" &&
      (procedure
        ? frame.frameId === procedure.eventFrameId
        : frame.event.kind === "attack" &&
          frame.event.attackerInstanceId === attackerId &&
          frame.event.attackedPlayerId !== undefined),
  );
  return { procedure: procedure ?? null, event: event ?? null };
}

/** Who defends the attack once the option is taken: the one it declares, or the hero a "(defense)" ability already made it. */
const defenderWith = (state: GameState, attackerId: InstanceId, option: PlannedDefense): InstanceId | null =>
  option.defenderInstanceId ?? attackFramesOf(state, attackerId).procedure?.defenderInstanceId ?? null;

/**
 * The table once the option is taken, as `setDefender` and the declare step leave it: the defender recorded on the attack
 * and exhausted, or the attack recorded as undefended.
 */
function afterDeclaring(state: GameState, attackerId: InstanceId, option: PlannedDefense): GameState {
  const { procedure, event } = attackFramesOf(state, attackerId);
  const defender = option.defenderInstanceId;
  const exhausted = Object.fromEntries(
    option.exhausts.flatMap((id) => {
      const instance = getInstance(state, id);
      return instance ? [[id, { ...instance, exhausted: true }]] : [];
    }),
  );
  return {
    ...state,
    // The prompt has been answered.
    pendingChoice: null,
    instances: { ...state.instances, ...exhausted },
    stack: state.stack.map((frame): StackFrame => {
      if (frame === procedure)
        return defender === null
          ? frame
          : {
              ...procedure,
              defenderInstanceId: defender,
              targetInstanceId: defender,
              targetPlayerId: option.targetPlayerId,
              basicDefense: option.basicDefense,
            };
      if (frame !== event) return frame;
      const slot = procedure ? DEFENDER_SLOT : FRIENDLY_DEFENDER_SLOT;
      if (defender === null)
        return defenderWith(state, attackerId, option) === null
          ? { ...event, vars: { ...event.vars, undefended: 1 } }
          : event;
      return {
        ...event,
        ...(event.event.kind === "enemyAttack"
          ? { event: { ...event.event, targetInstanceId: defender, targetPlayerId: option.targetPlayerId } }
          : {}),
        vars: { ...event.vars, undefended: 0 },
        slots: { ...event.slots, [slot]: [defender] },
      };
    }),
  };
}

/** The abilities `playerId` is offered in the window `event` opens on `state`. A forced one resolves by itself. */
const offered = (
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  event: TriggerEvent,
  timing: "interrupt" | "response",
): readonly TriggerCandidate[] =>
  candidatesFor(state, deps, event, timing, false).filter((candidate) => candidate.controllerId === playerId);

/** Each ability once, in the order the windows found it. */
function collected(
  found: readonly { readonly timing: "interrupt" | "response"; readonly candidates: readonly TriggerCandidate[] }[],
): readonly DefenseWindowAhead[] {
  const seen = new Map<string, DefenseWindowAhead>();
  for (const { timing, candidates } of found) {
    for (const { instanceId, abilityId, fromHand } of candidates) {
      const key = `${instanceId} ${abilityId}`;
      if (!seen.has(key)) seen.set(key, { instanceId, abilityId, timing, fromHand });
    }
  }
  return [...seen.values()];
}

/**
 * `playerId`'s optional abilities that could stop some of the attack's damage with this option taken: those offered in its
 * damage step's window or the damage's own "would take" window, whose effects prevent damage. An ability that answers
 * "when an enemy attacks" is not one: that window closed before the defender was declared.
 */
export function damagePreventionAhead(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  attackerId: InstanceId,
  option: PlannedDefense,
): readonly DefenseWindowAhead[] {
  const declared = afterDeclaring(state, attackerId, option);
  const { procedure, event: attackEvent } = attackFramesOf(declared, attackerId);
  const defender = defenderWith(state, attackerId, option);
  const prevents = ({ abilityId }: TriggerCandidate) => preventsDamage(deps.abilities[abilityId]);
  const step: readonly TriggerEvent[] = procedure
    ? [
        {
          kind: "enemyAttackDamageStep",
          enemyInstanceId: attackerId,
          attackedPlayerId: procedure.attackedPlayerId,
          targetPlayerId: option.targetPlayerId,
          targetInstanceId: option.targetInstanceId,
          defenderInstanceId: defender,
          undefended: defender === null ? 1 : 0,
        },
      ]
    : [];
  // 0 damage opens no window (`nothingToAnswer`), and a tough status card stops the damage ahead of every "would take"
  // interrupt (RRG 1.8 "Status Cards", p. 42), leaving only those that answer it as it "would be dealt" (p. 14, step 1).
  const hits = option.bands.filter((band) => band.damageDealt > 0);
  const damageWindows = hits.map((band) =>
    offered(
      declared,
      deps,
      playerId,
      {
        kind: "dealDamage",
        targetInstanceId: option.damagedInstanceId,
        amount: band.damageDealt,
        sourceInstanceId: attackerId,
        fromAttack: true,
        parentFrameId: attackEvent?.frameId ?? null,
        ...(option.damagedInstanceId === option.targetInstanceId ? {} : { notAttacked: true as const }),
      },
      "interrupt",
    ).filter((candidate) => !band.toughSpent || answersWouldBeDealt(deps.abilities[candidate.abilityId])),
  );
  return collected(
    [
      ...(hits.length > 0 ? step.map((event) => offered(declared, deps, playerId, event, "interrupt")) : []),
      ...damageWindows,
    ].map((candidates) => ({ timing: "interrupt" as const, candidates: candidates.filter(prevents) })),
  );
}

/**
 * `playerId`'s optional abilities that answer this option's defense: the interrupts offered as it is declared ("when you
 * defend", "when you use a basic power") and the responses offered when the attack ends ("after you defend", RRG 1.8
 * "Defend, Defense", p. 16), with the attack's own results ("and take no damage", "exactly defend"). Nothing for an attack
 * nobody defends.
 */
export function defenseWindowsAhead(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  attackerId: InstanceId,
  option: PlannedDefense,
): readonly DefenseWindowAhead[] {
  const defender = defenderWith(state, attackerId, option);
  if (defender === null) return [];
  const declared = afterDeclaring(state, attackerId, option);
  // The defense a "(defense)" ability made was announced then, and its interrupts are over. A basic defense on top of it is
  // the same defense of this attack, so only its responses are still to come (the declare step, `enemy-activation.ts`).
  const announced = attackFramesOf(state, attackerId).procedure?.defenderInstanceId === defender;
  const defended: TriggerEvent = {
    kind: "defended",
    defenderInstanceId: defender,
    enemyInstanceId: attackerId,
    playerId: option.targetPlayerId,
    basic: option.basicDefense && !announced,
  };
  const power = option.basicDefense ? basicDefenseEvents(state, defender, option.targetPlayerId) : null;
  const interrupts = [...(announced ? [] : [defended]), ...(power ? [power.using] : [])].flatMap((event) =>
    offered(declared, deps, playerId, event, "interrupt").map((candidate) => ({ candidate, event })),
  );
  const changes = defenseChangesAhead(declared, deps, defender, interrupts);
  // A response reads the finished attack. One the player can still take damage off may end with none taken.
  const endings = option.bands.flatMap((band) => attackEndings(declared, deps, attackerId, option, band, changes));
  if (damagePreventionAhead(state, deps, playerId, attackerId, option).length > 0)
    endings.push(
      ...endings.map(({ results }) => ({ state: declared, results: { ...results, damage: 0, damaged: 0 } })),
    );
  return collected([
    { timing: "interrupt", candidates: interrupts.map(({ candidate }) => candidate) },
    ...endings.flatMap((ending) =>
      [defended, ...(power ? [power.used] : [])].map((event) => ({
        timing: "response" as const,
        candidates: offered(ending.state, deps, playerId, { ...event, results: ending.results }, "response"),
      })),
    ),
  ]);
}

/**
 * Every change the offered interrupts could make to the stat taken off the attack: "you get +2 DEF for this attack" (Never
 * Back Down) and "+N to that power", alone and together, and "use its ATK instead of its DEF" (The Best Defense…). An
 * amount that depends on how the card is paid for reads as it stands now.
 */
function defenseChangesAhead(
  declared: GameState,
  deps: EngineDeps,
  defender: InstanceId,
  interrupts: readonly { readonly candidate: TriggerCandidate; readonly event: TriggerEvent }[],
): readonly number[] {
  const raised = new Set([0]);
  let useAtk = 0;
  for (const { candidate, event } of interrupts) {
    const { instanceId: selfInstanceId, controllerId } = candidate;
    const raise = (amount: ValueSpec): void => {
      const by = resolveValue(declared, amount, { selfInstanceId, controllerId, event, bindings: {} }, deps);
      for (const change of [...raised]) raised.add(change + by);
    };
    someNode(deps.abilities[candidate.abilityId]?.effects, (node) => {
      const effect = node as unknown as EffectSpec;
      if (effect.kind === "modifyStatUntil" && effect.stat === "def") raise(effect.amount);
      else if (effect.kind === "modifyBasicPower" && effect.amount && (effect.stat ?? "def") === "def")
        raise(effect.amount);
      else if (effect.kind === "modifyAttack" && effect.defenseUsesAtk === true) {
        const profile = characterProfile(declared, defender, deps);
        if (profile?.kind === "identity") useAtk = profile.atk - profile.def;
      }
      return false;
    });
  }
  return [...raised, useAtk].filter((change) => change !== 0);
}

/** The table and the attack's results at the end of the attack, for one outcome of the boost cards. */
function attackEndings(
  declared: GameState,
  deps: EngineDeps,
  attackerId: InstanceId,
  option: PlannedDefense,
  band: DefendBand,
  /** What the interrupts on offer could add to the stat taken off the attack (`defenseChangesAhead`). */
  changes: readonly number[],
): { readonly state: GameState; readonly results: Vars }[] {
  const { procedure, event } = attackFramesOf(declared, attackerId);
  const hit = getInstance(declared, option.damagedInstanceId);
  // A character the damage would defeat is left as it is: it is only there to answer if something saved it. Damage taken
  // with a tough status card there means piercing discarded it first (RRG 1.8 "Piercing", p. 32).
  const tough = band.damageTaken > 0 ? 0 : Math.max(0, (hit?.statuses.tough ?? 0) - (band.toughSpent ? 1 : 0));
  const state: GameState =
    hit && !band.defeated
      ? {
          ...declared,
          instances: {
            ...declared.instances,
            [hit.instanceId]: {
              ...hit,
              damage: hit.damage + band.damageTaken,
              statuses: { ...hit.statuses, tough },
            },
          },
        }
      : declared;
  // Damage sent to another character is none of the attacked character's (`dealDamage` `notAttacked`).
  const taken = option.damagedInstanceId === option.targetInstanceId ? band.damageTaken : 0;
  const results: Vars = { ...event?.vars, damage: taken, damaged: taken > 0 ? 1 : 0 };
  // Only a hero's basic defense against an enemy's attack has "your DEF for that attack" (`DEFENDER_DEF_RESULT`).
  const defendingHero = declared.players.some((player) => player.identity.instanceId === option.defenderInstanceId);
  if (!procedure || !option.basicDefense || !defendingHero) return [{ state, results }];
  const endings = new Map<string, { readonly state: GameState; readonly results: Vars }>();
  const end = (table: GameState, damage: Vars, totalAtk: number, defense: number): void => {
    const exact = totalAtk === defense;
    endings.set(`${damage.damage} ${exact}`, {
      state: table,
      results: {
        ...results,
        ...damage,
        [TOTAL_ATK_RESULT]: totalAtk,
        [DEFENDER_DEF_RESULT]: defense,
        ...(exact ? { [EXACTLY_DEFENDED_RESULT]: 1 } : {}),
      },
    });
  };
  for (let boostIcons = band.boostFrom; boostIcons <= band.boostTo; boostIcons++) {
    const planned = plannedAttackDamage(declared, deps, procedure, {
      boostIcons,
      defenderInstanceId: option.defenderInstanceId,
      basicDefense: true,
    });
    if (!planned) continue;
    const { totalAtk, defenseReduction } = planned;
    end(state, { damage: taken, damaged: taken > 0 ? 1 : 0 }, totalAtk, defenseReduction);
    for (const change of changes)
      if (totalAtk <= defenseReduction + change)
        end(declared, { damage: 0, damaged: 0 }, totalAtk, defenseReduction + change);
  }
  return endings.size > 0 ? [...endings.values()] : [{ state, results }];
}

const answersWouldBeDealt = (definition: AbilityDefinition | undefined): boolean =>
  definition?.trigger.kind === "interrupt" && definition.trigger.wouldBeDealt === true;

/** Whether an ability's effects, in whatever branch, prevent damage or set the attack's damage to be prevented. */
const preventsDamage = (definition: AbilityDefinition | undefined): boolean =>
  someNode(
    definition?.effects,
    (node) =>
      node.kind === "preventDamage" ||
      (node.kind === "modifyAttack" && (node.preventAllDamage === true || node.preventDamage !== undefined)),
  );

/** Whether `visit` returns true for any object node of an effect tree. */
function someNode(node: unknown, visit: (node: Record<string, unknown>) => boolean): boolean {
  if (Array.isArray(node)) return node.some((child) => someNode(child, visit));
  if (typeof node !== "object" || node === null) return false;
  const record = node as Record<string, unknown>;
  return visit(record) || Object.values(record).some((child) => someNode(child, visit));
}
