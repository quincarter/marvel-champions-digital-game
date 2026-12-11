/**
 * Whether a card in play is carrying a conditional constant ability that is switched off right now.
 *
 * "While you do not control any allies, your hero gets +1 DEF and gains retaliate 1" (Ronin, `fne` 60053): RRG 1.8
 * "Constant Abilities" (p. 12) has such an ability active only while its condition is met. The board dims the card
 * while it is off, so the player can tell the bonus from a bonus that is simply not there. Read-only: it evaluates
 * the same `while` predicates the stat and keyword scans do, and changes nothing.
 */
import { evaluate, constantAbilityRefs, constantYouOf, reachOf, type EffectContext } from "./select.js";
import type { EngineDeps } from "./abilities.js";
import type { InstanceId } from "./ids.js";
import type { GameState } from "./state.js";

/** The constant ability's fields that an effect lives in and that this check reads the `while` of. */
const GATED_FIELDS = new Set(["kind", "modifiers", "keywordGrants", "traitGrants"]);

/**
 * True when `id` has constant abilities, every one of them is gated by a `while` condition, and every condition is
 * false now. A card with any always-on effect (an ungated modifier, a rule, a cost change) is never dormant, and
 * neither is a card with no conditional constant at all.
 */
export function constantAbilitiesDormant(state: GameState, id: InstanceId, deps: EngineDeps): boolean {
  let gated = 0;
  for (const ref of constantAbilityRefs(state, id, deps)) {
    const definition = deps.abilities[ref.id];
    if (definition?.trigger.kind !== "constant") continue;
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
    const gates = [...(trigger.modifiers ?? []), ...(trigger.keywordGrants ?? []), ...(trigger.traitGrants ?? [])];
    for (const gate of gates) {
      if (!gate.while) return false;
      if (evaluate(state, gate.while, context)) return false;
      gated += 1;
    }
  }
  return gated > 0;
}
