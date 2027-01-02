/**
 * "What will this choice's pick be dealt, or have removed?" — a read-only query for a view to state the amount while a
 * target is being chosen (issue #1655: In Harm's Way's "Deal X damage" / "Remove X threat").
 *
 * It reads the effects frame that asked for the target, finds the one later instruction aimed at that slot and works
 * out its amount with the same pieces the instruction applies with (`resolveValue`, `cardEffectBonus`,
 * `attackAdditionalDamage`). It is the amount the card states as things stand, not the outcome: a tough status card, a
 * prevention or an interrupt still to come is not in it. Null whenever the amount cannot be known yet (it reads
 * something bound later, more than one instruction aims at the slot, the instruction is nested in a branch).
 *
 * The amount is given for each legal target, since they can differ ("Attacks against attached minion deal 2 additional
 * damage", Cruisin' for a Bruisin', 62009).
 */

import { DEFAULT_DEPS, type EngineDeps } from "./abilities.js";
import type { InstanceId } from "./ids.js";
import { cardEffectBonus } from "./modifiers.js";
import {
  abilityAttackDamage,
  abilityAttackOf,
  attackEffectCancelled,
  hasBegunAttack,
  abilityAttackRoot,
  isAttackInstruction,
  ownAttacker,
} from "./resolve/attack-ability.js";
import { contextOf } from "./resolve/effects-frame.js";
import { thwartSessionOf, abilityRootFrameId } from "./resolve/thwart-session.js";
import { statusActive } from "./keywords.js";
import { attackAdditionalDamage } from "./rules.js";
import { isAttackTarget, resolveRef, resolveValue, type EffectContext } from "./select.js";
import type { EffectSpec } from "./spec.js";
import type { StackFrame } from "./stack.js";
import type { GameState } from "./state.js";

export interface PendingAmount {
  readonly kind: "damage" | "threatRemoved";
  /** What each legal target would be dealt, or have removed. At least one is above 0. */
  readonly amounts: ReadonlyMap<InstanceId, number>;
}

type AmountEffect = Extract<EffectSpec, { kind: "attack" | "dealDamage" | "thwart" | "removeThreat" }>;
/** A move of damage deals what it moves to the slot, an amount known only as it resolves: none is stated beside one. */
type AimedEffect = AmountEffect | Extract<EffectSpec, { kind: "moveDamage" }>;
type Frame = Extract<StackFrame, { kind: "effects" }>;

const AIMED_KINDS: ReadonlySet<string> = new Set(["attack", "dealDamage", "moveDamage", "thwart", "removeThreat"]);

/** Every instruction anywhere under `node` (branches too) that deals damage or removes threat at the slot. */
function aimedAt(node: unknown, slot: string, found: AimedEffect[] = []): AimedEffect[] {
  if (Array.isArray(node)) for (const child of node) aimedAt(child, slot, found);
  else if (typeof node === "object" && node !== null) {
    const effect = node as { kind?: unknown; target?: { kind?: unknown; slot?: unknown } };
    if (typeof effect.kind === "string" && AIMED_KINDS.has(effect.kind)) {
      if (effect.target?.kind === "slot" && effect.target.slot === slot) found.push(node as AimedEffect);
    }
    for (const child of Object.values(node)) aimedAt(child, slot, found);
  }
  return found;
}

/**
 * Whether `value` reads only what is bound now: no slot a later pick fills, no number an earlier instruction has still
 * to record, and no triggering event where there is none. `resolveValue` reads all of those as 0 or nothing, which
 * here would be a guess.
 */
function boundNow(value: unknown, context: EffectContext): boolean {
  if (Array.isArray(value)) return value.every((child) => boundNow(child, context));
  if (typeof value !== "object" || value === null) return true;
  const node = value as Record<string, unknown>;
  const slots = [
    node.kind === "slot" ? node.slot : undefined,
    node.inSlot,
    ...(Array.isArray(node.excludeSlots) ? node.excludeSlots : []),
  ];
  if (slots.some((slot) => typeof slot === "string" && context.bindings[slot] === undefined)) return false;
  if (node.kind === "var" && typeof node.name === "string") {
    const name = node.name;
    const recorded = Object.keys(context.vars ?? {}).some((key) => key === name || key.startsWith(`${name}.`));
    if (!recorded) return false;
  }
  if (typeof node.kind === "string" && /^(event|defeatExcess)/.test(node.kind) && !context.event) return false;
  return Object.values(node).every((child) => boundNow(child, context));
}

/**
 * What an "(attack)" ability's damage instruction gets on top when its attack has not begun: it begins only after the
 * opening target picks (`beginLabelAttack`), and the standing rules ("Attacks against attached minion deal 2 additional
 * damage") are read then. Null where that attack, or whose it is, cannot be told.
 */
function unbegunAttackExtra(
  state: GameState,
  deps: EngineDeps,
  frame: Frame,
  context: EffectContext,
  targetId: InstanceId,
): number | null {
  const hero = state.players.find((player) => player.playerId === frame.controllerId)?.identity.instanceId;
  // An instruction in a frame of its own, inside an ability whose attack this query cannot see.
  if (hero === undefined || abilityRootFrameId(state, frame) !== frame.frameId) return null;
  const own = ownAttacker(state, frame, context, hero);
  if (own === "undecided") return null;
  const attacker = own ?? hero;
  if (statusActive(state, attacker, "stunned", deps)) return null;
  return isAttackTarget(state, targetId, deps) ? attackAdditionalDamage(state, deps, attacker, targetId) : 0;
}

/** The amount one instruction would use against `targetId`; null where it cannot be told. */
function amountAgainst(
  state: GameState,
  deps: EngineDeps,
  frame: Frame,
  context: EffectContext,
  effect: AmountEffect,
  targetId: InstanceId,
): number | null {
  const base = resolveValue(state, effect.amount, context, deps);
  const source = frame.selfInstanceId;
  switch (effect.kind) {
    case "removeThreat":
    case "thwart": {
      const thwarts = effect.kind === "thwart" || context.thwartLabeled === true;
      // Only the identity's own thwart is the "(thwart)" ability's one thwart; another character's is its own.
      if (effect.kind === "thwart" && context.thwartLabeled && effect.thwarter) return null;
      // A later instance of a "(thwart)" ability's one thwart carries what its window added (`thwart-session.ts`).
      const session = thwarts ? thwartSessionOf(state, abilityRootFrameId(state, frame)) : undefined;
      if (effect.kind === "thwart" && !context.thwartLabeled) {
        const [thwarter] = resolveRef(
          state,
          effect.thwarter ?? { kind: "identityOf", player: { kind: "controller" } },
          context,
        );
        if (!thwarter || statusActive(state, thwarter, "confused", deps)) return null;
      }
      return base + cardEffectBonus(state, deps, source, "threatRemoved") + (session?.extraThreat ?? 0);
    }
    case "attack": {
      if (effect.moveDamageFrom) return null;
      const [attacker] = resolveRef(
        state,
        effect.attacker ?? { kind: "identityOf", player: { kind: "controller" } },
        context,
      );
      if (!attacker || attackEffectCancelled(state, deps, frame)) return null;
      const root = abilityAttackRoot(state, deps, frame, attacker);
      const begun = hasBegunAttack(state, root, attacker);
      if (!begun && statusActive(state, attacker, "stunned", deps)) return null;
      const vars = begun ? abilityAttackOf(state, deps, frame)?.waiting?.vars : undefined;
      const extra = attackAdditionalDamage(state, deps, attacker, targetId, vars);
      return Math.max(0, base + cardEffectBonus(state, deps, source, "damage") + extra);
    }
    case "dealDamage": {
      // Read for each target once it is bound (`AFFECTED_SLOT`): not one number to state.
      if (effect.perTarget) return null;
      const increased = !effect.taken && !effect.additional;
      const bonus = increased ? cardEffectBonus(state, deps, source, "damage") : 0;
      const ability = isAttackInstruction(effect) ? abilityAttackOf(state, deps, frame) : undefined;
      if (ability?.cancelled) return null;
      const extra = ability?.waiting
        ? (abilityAttackDamage(state, deps, ability.waiting, targetId)?.extra ?? 0)
        : context.attackLabeled && isAttackInstruction(effect) && increased
          ? unbegunAttackExtra(state, deps, frame, context, targetId)
          : 0;
      if (extra === null) return null;
      return increased ? Math.max(0, base + bonus + extra) : base + bonus;
    }
  }
}

/** See the file header. Null unless the open choice is a `chooseTarget` whose amount is known. */
export function pendingTargetAmount(state: GameState, deps: EngineDeps = DEFAULT_DEPS): PendingAmount | null {
  const choice = state.pendingChoice;
  if (!choice || choice.prompt.kind !== "chooseTarget") return null;
  const { slot } = choice.prompt;
  const frame = state.stack.find((entry) => entry.frameId === choice.frameId);
  if (frame?.kind !== "effects") return null;
  const asked = frame.effects[frame.cursor];
  if (asked?.kind !== "chooseTarget" || asked.slot !== slot) return null;
  const rest = frame.effects.slice(frame.cursor + 1);
  const found = aimedAt(rest, slot);
  const [effect] = found;
  if (!effect || effect.kind === "moveDamage" || found.length !== 1) return null;
  const at = rest.indexOf(effect);
  if (at < 0) return null;
  // What resolves before it may change the amount ("this attack deals 2 additional damage"), so only further picks and
  // status cards may.
  const between = rest.slice(0, at);
  if (between.some((e) => e.kind !== "chooseTarget" && e.kind !== "giveStatus")) return null;
  // A slot still to be picked is unbound, whatever an earlier pick left in it.
  const bound = contextOf(frame, deps);
  const bindings = { ...bound.bindings };
  for (const pick of [asked, ...between]) if (pick.kind === "chooseTarget") delete bindings[pick.slot];
  const context = { ...bound, bindings };
  if (!boundNow(effect.amount, context)) return null;

  const targets = choice.options.flatMap((option) => (option.ref.kind === "card" ? [option.ref.instanceId] : []));
  const amounts = new Map<InstanceId, number>();
  for (const id of targets) {
    const amount = amountAgainst(state, deps, frame, context, effect, id);
    if (amount === null) return null;
    amounts.set(id, amount);
  }
  if (![...amounts.values()].some((amount) => amount > 0)) return null;
  return { kind: effect.kind === "attack" || effect.kind === "dealDamage" ? "damage" : "threatRemoved", amounts };
}
