/**
 * Whether a card in play is carrying a conditional constant ability that is switched off right now.
 *
 * "While you do not control any allies, your hero gets +1 DEF and gains retaliate 1" (Ronin, `fne` 60053): RRG 1.8
 * "Constant Abilities" (p. 12) has such an ability active only while its condition is met. The board dims the card
 * while it is off, so the player can tell the bonus from a bonus that is simply not there. Read-only: it evaluates
 * the same `while` predicates the stat and keyword scans do, and changes nothing.
 */
import {
  evaluate,
  cardsInPlay,
  constantAbilityRefs,
  constantYouOf,
  matchesQuery,
  reachOf,
  type EffectContext,
} from "./select.js";
import { cardOf } from "./query.js";
import { DEFAULT_DEPS, type EngineDeps } from "./abilities.js";
import type { TargetQuery } from "./spec.js";
import type { InstanceId } from "./ids.js";
import type { GameState } from "./state.js";

/** The constant ability's fields that an effect lives in and that this check reads the `while` of. */
const GATED_FIELDS = new Set(["kind", "modifiers", "keywordGrants", "traitGrants"]);

/**
 * True when `id` has constant abilities and every effect of them is switched off now: its `while` condition is false,
 * or its target reaches no card (Ronin's "your hero" in alter-ego form, where the identity is not a hero). A card with
 * any effect that is on (an ungated one that reaches a card, a rule, a cost change) is never dormant, and neither is a
 * card with no such constant at all, nor one that does anything else: another kind of ability (Snitches Get Stitches'
 * Forced Interrupt), or a stat box printed on an attachment (Radiation Exposure's -1 ATK).
 */
export function constantAbilitiesDormant(state: GameState, id: InstanceId, deps: EngineDeps): boolean {
  if (printsStatBox(state, id)) return false;
  let gated = 0;
  for (const ref of constantAbilityRefs(state, id, deps)) {
    const definition = deps.abilities[ref.id];
    if (definition?.trigger.kind !== "constant") return false;
    const trigger = definition.trigger;
    // Any other kind of constant effect (a rule, a cost modifier) is not read here, so it counts as always on.
    const other = Object.entries(trigger).some(([key, value]) => !GATED_FIELDS.has(key) && value !== undefined);
    if (other) return false;
    const context: EffectContext = {
      selfInstanceId: id,
      controllerId: constantYouOf(state, id),
      event: null,
      bindings: {},
      deps,
      ...reachOf(definition),
    };
    // A trait grant is read with printed characteristics only, as `traitsOf` reads it (`traitGrantContext`).
    const traitContext: EffectContext = { ...context, deps: DEFAULT_DEPS };
    const gates = [
      ...(trigger.modifiers ?? []).map((gate) => ({ gate, context })),
      ...(trigger.keywordGrants ?? []).map((gate) => ({ gate, context })),
      ...(trigger.traitGrants ?? []).map((gate) => ({ gate, context: traitContext })),
    ];
    for (const { gate, context: read } of gates) {
      const live = gate.while ? evaluate(state, gate.while, read) : true;
      // The same reads the stat and keyword scans make: a card the grant's `target` matches, in `read`'s context.
      if (live && reaches(state, gate.target, read)) return false;
      gated += 1;
    }
  }
  return gated > 0;
}

/** Whether an attachment's showing face prints a stat modifier, as `activeModifiers` reads it. */
function printsStatBox(state: GameState, id: InstanceId): boolean {
  const card = cardOf(state, id);
  if (card?.type !== "attachment") return false;
  const flipped = state.instances[id]?.flipped === true ? card.flipSide?.statModifiers : undefined;
  return Object.values(flipped ?? card.statModifiers ?? {}).some(
    (amount) => typeof amount === "number" && amount !== 0,
  );
}

/** Whether `target` matches any card now (a character in play, or a player's identity), as the stat scans ask it. */
function reaches(state: GameState, target: TargetQuery, context: EffectContext): boolean {
  // A trait grant's trait filters read printed traits elsewhere; leaving them out here only widens what it reaches.
  const {
    trait: _trait,
    withoutTrait: _without,
    anyTrait: _any,
    ...query
  } = target as TargetQuery & {
    trait?: unknown;
    withoutTrait?: unknown;
    anyTrait?: unknown;
  };
  const candidates = new Set<InstanceId>([...cardsInPlay(state), ...state.players.map((p) => p.identity.instanceId)]);
  for (const id of candidates) if (matchesQuery(state, id, query as TargetQuery, context)) return true;
  return false;
}
