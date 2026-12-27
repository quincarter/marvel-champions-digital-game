/**
 * The activations step two of the next villain phase would make against one player if it began as the table stands (RRG
 * 1.8 "Villain Phase", p. 47, step 2; "Activation", p. 6): the villain, then each minion engaged with them. For the
 * table to say what ending the turn brings ("3 attacks coming"); `executeEnemyActivations` decides it for real, and
 * what happens before then (a card, a change of form) changes it.
 */

import type { EngineDeps } from "../abilities.js";
import type { InstanceId, PlayerId } from "../ids.js";
import { statusActive } from "../keywords.js";
import {
  activeVillainIdFor,
  areaOfPlayer,
  getPlayer,
  isMinion,
  nextVillainInActivationOrder,
  villainOf,
} from "../query.js";
import { dashedStatSkipsActivation } from "../resolve/enemy-activation.js";
import { candidatesFor } from "../resolve/triggers.js";
import { cannotActivate } from "../rules.js";
import type { GameState } from "../state.js";
import { replacementsWaiting, skipsWaiting } from "../team-phases.js";
import type { TriggerEvent } from "../trigger-events.js";

export interface ComingActivations {
  /** An attack on a player in hero form, a scheme against one in alter-ego form. */
  readonly activation: "attack" | "scheme";
  /**
   * The enemies that would attack or scheme. Left out: one that cannot activate, one whose stun or confuse is spent
   * instead, and one with a dash for the stat (`dashedStatSkipsActivation`).
   */
  readonly enemyIds: readonly InstanceId[];
}

/** The villain that activates against this player (`executeEnemyActivations`), or null with none left in play. */
function activatingVillain(state: GameState, playerId: PlayerId): InstanceId | null {
  const held =
    state.scenarioRules.activeCounter === "nextInActivationOrder" &&
    villainOf(state, state.activeVillainId)?.defeated !== false
      ? nextVillainInActivationOrder(state, null)
      : null;
  const area = areaOfPlayer(state, playerId);
  const id = area === null ? (held ?? state.activeVillainId) : activeVillainIdFor(state, area);
  return id !== null && villainOf(state, id)?.defeated === false ? id : null;
}

/**
 * Null where the table cannot tell: for a player who is out, while the next villain phase is skipped or replaced by a
 * player phase, with no villain left to activate (a scheme may put the next one in; The Sinister Six), and when a card
 * in play answers one of these activations by its own rule ("Forced Interrupt: When Citizen V would activate …").
 */
export function comingActivations(state: GameState, deps: EngineDeps, playerId: PlayerId): ComingActivations | null {
  const player = getPlayer(state, playerId);
  if (!player || player.eliminated || skipsWaiting(state) > 0 || replacementsWaiting(state) > 0) return null;
  const activation = player.identity.form === "hero" ? "attack" : "scheme";
  const villainId = activatingVillain(state, playerId);
  if (!villainId) return null;
  const enemyIds = [villainId, ...player.playArea.filter((id) => isMinion(state, id))].filter(
    (id) =>
      !cannotActivate(state, deps, id) &&
      !statusActive(state, id, activation === "attack" ? "stunned" : "confused", deps) &&
      !dashedStatSkipsActivation(state, deps, id, activation),
  );
  const answered = enemyIds.some((enemyInstanceId) => {
    const event: TriggerEvent = { kind: "enemyActivating", enemyInstanceId, activation, playerId };
    return candidatesFor(state, deps, event, "interrupt", true).length > 0;
  });
  return answered ? null : { activation, enemyIds };
}
