/**
 * What a weakened or empowered card does to a basic power, as the modifier it is: one description for the use itself
 * (`resolve/activation-statuses.ts`) and for the previews of a use not made yet, so the two cannot drift. A modifier is
 * summed with the others before the total is doubled, stopped at 0 and capped (`modifiers.ts`), so a preview reads the
 * stat with it in rather than adding it to the stat's value.
 */
import type { EngineDeps } from "./abilities.js";
import { lastingEffectIdOf } from "./effects.js";
import type { InstanceId, PlayerId } from "./ids.js";
import type { LastingEffectBody } from "./lasting.js";
import { getInstance } from "./query.js";
import { statUsedInPlaceOf } from "./rules.js";
import type { BasicPowerName, StatName } from "./spec.js";
import { defendsWithBasicPower } from "./stack.js";
import type { GameState } from "./state.js";
import { ACTIVATING_POWERS, activationBonusOf, STATUS_NAMES, STATUS_RULES, statusesHeld } from "./statuses.js";

/** Whether `id` holds a card that changes its next activation. */
export const holdsActivationStatus = (state: GameState, id: InstanceId): boolean =>
  STATUS_NAMES.some(
    (status) =>
      STATUS_RULES[status].activationBonus !== undefined && statusesHeld(getInstance(state, id)?.statuses, status) > 0,
  );

/** Whether a card `id` holds applies to its basic `power`: an ally's defense is no use of one. */
export const activationStatusApplies = (state: GameState, id: InstanceId, power: BasicPowerName): boolean =>
  ACTIVATING_POWERS.has(power) &&
  holdsActivationStatus(state, id) &&
  (power !== "defense" || defendsWithBasicPower(state, id));

/** The stat a modifier to `stat` goes on for `id`: the one it uses in its place, if any (`RuleSpec statInPlaceOf`). */
export const poweringStat = (state: GameState, deps: EngineDeps, id: InstanceId, stat: StatName): StatName =>
  statUsedInPlaceOf(state, deps, id, stat) ?? stat;

/** The modifier the cards `id` holds are to a basic power made with `stat`; null when they come to nothing. */
export function activationStatusModifier(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  stat: StatName,
  controllerId: PlayerId | null,
): Extract<LastingEffectBody, { kind: "statModifier" }> | null {
  const value = activationBonusOf(getInstance(state, id)?.statuses);
  if (value === 0) return null;
  return {
    kind: "statModifier",
    stat: poweringStat(state, deps, id, stat),
    amount: { kind: "const", value },
    targets: [id],
    affects: null,
    scope: { selfInstanceId: id, controllerId, vars: {}, bindings: {} },
  };
}

/**
 * The game as `id`'s basic `power` made with `stat` will read it once its weakened or empowered card has applied, for a
 * preview: the modifier on, the card discarded. Never stored. `state` itself when it holds no card that applies.
 */
export function withActivationStatusToCome(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  power: BasicPowerName,
  stat: StatName,
): GameState {
  const instance = getInstance(state, id);
  if (instance === undefined || !activationStatusApplies(state, id, power)) return state;
  const modifier = activationStatusModifier(state, deps, id, stat, null);
  const statuses = { ...instance.statuses };
  for (const status of STATUS_NAMES) if (STATUS_RULES[status].activationBonus !== undefined) statuses[status] = 0;
  return {
    ...state,
    instances: { ...state.instances, [id]: { ...instance, statuses } },
    lastingEffects: modifier
      ? [
          ...state.lastingEffects,
          { ...modifier, id: lastingEffectIdOf(state.nextLastingSeq), duration: { kind: "endOfPhase" } },
        ]
      : state.lastingEffects,
  };
}
