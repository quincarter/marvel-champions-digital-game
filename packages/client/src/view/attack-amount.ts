/**
 * How much a basic attack deals before the target's own tough or prevention: the attacker's stat plus any additional
 * damage the engine adds to it ("your attacks deal 1 additional damage until the end of the phase"; issue #1655). The
 * stat is `basicPowerStatOf`'s and the addition `attackAdditionalDamage`'s, the one the attack is resolved with.
 */

import {
  attackAdditionalDamage,
  basicPowerStatOf,
  resolvesBoostCards,
  statusActive,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";

export interface AttackAmount {
  /** The stat powering the attack against this target. */
  readonly stat: number;
  /** The additional damage against this target, 0 with none. */
  readonly additional: number;
}

/**
 * Each target's amount for a basic attack by `attackerId`. Empty for a stunned attacker, whose attack deals nothing,
 * and for one whose attack resolves boost cards first (Black Cat's villainous): their icons are not known yet.
 */
export function attackAmountsOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  attackerId: InstanceId,
  targets: readonly InstanceId[],
): ReadonlyMap<InstanceId, AttackAmount> {
  if (statusActive(state, attackerId, "stunned", deps) || resolvesBoostCards(state, deps, attackerId)) return new Map();
  return new Map(
    targets.map((target) => [
      target,
      {
        stat: basicPowerStatOf(state, deps, playerId, {
          characterInstanceId: attackerId,
          power: "attack",
          targetInstanceId: target,
          useAtk: false,
        }).value,
        additional: attackAdditionalDamage(state, deps, attackerId, target),
      },
    ]),
  );
}

/** The additional damage every target shares: 0 with none, null when it depends on which is chosen. */
export function sharedAdditional(amounts: ReadonlyMap<InstanceId, AttackAmount>): number | null {
  const values = new Set([...amounts.values()].map((amount) => amount.additional));
  if (values.size > 1) return null;
  const [only = 0] = values;
  return only;
}
