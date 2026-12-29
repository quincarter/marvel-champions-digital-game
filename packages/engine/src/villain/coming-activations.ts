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
import { cannotActivate } from "../rules.js";
import { activeAbilityRefs, cardsInPlay } from "../select.js";
import type { EffectSpec } from "../spec.js";
import type { GameState, PlayerState } from "../state.js";
import { phasePlayerOrder, replacementsWaiting, skipsWaiting } from "../team-phases.js";
import type { TriggerEvent } from "../trigger-events.js";

export interface ComingActivations {
  /** An attack on a player in hero form, a scheme against one in alter-ego form. */
  readonly activation: "attack" | "scheme";
  /**
   * The enemies that would attack, or scheme, by `activation`. Left out: one that cannot activate, one whose stun or
   * confuse is spent instead, and one with a dash for the stat (`dashedStatSkipsActivation`).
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

const activationAgainst = (player: PlayerState): "attack" | "scheme" =>
  player.identity.form === "hero" ? "attack" : "scheme";

/** What an ability does that changes how many activations a player faces, what kind they are, or whom they reach. */
const CHANGES_WHO_COMES: readonly EffectSpec["kind"][] = [
  "enemyAttack",
  "enemyScheme",
  "enemyActivation",
  "enemyAttacksEnemy",
  "retargetAttack",
  "changeForm",
  "moveActiveCounter",
  "setActiveVillain",
  "putIntoPlay",
  "putIntoPlayFacedown",
  "engage",
  "defeat",
];
const BEFORE_THEM: ReadonlySet<string> = new Set(CHANGES_WHO_COMES);
/** Answering the activation itself, an ability can also stop it or put something else in its place. */
const DURING_THEM: ReadonlySet<string> = new Set<EffectSpec["kind"]>([
  ...CHANGES_WHO_COMES,
  "cancelTriggeringEvent",
  "replaceTriggeringEvent",
]);

const doesAnyOf = (kinds: ReadonlySet<string>, part: unknown): boolean =>
  typeof part === "object" &&
  part !== null &&
  (("kind" in part && kinds.has(String(part.kind))) || Object.values(part).some((inner) => doesAnyOf(kinds, inner)));

/** Whether a trigger, written out, names one of these events anywhere in its pattern. */
const names = (answers: string, events: readonly TriggerEvent["kind"][]): boolean =>
  events.some((kind) => answers.includes(`"${kind}"`));

/** The villain phase beginning, and its step one: a minion that comes into play there activates in step two. */
const beforeStepTwo = (answers: string): boolean =>
  names(answers, ["placeThreat", "villainStepResolved"]) ||
  (names(answers, ["phaseBeginning"]) && answers.includes('"phase":"villain"'));

/**
 * Whether a forced ability in play answers one of these activations with more or fewer of them (Webbed Up cancels the
 * attack, Advanced Glider makes a second, Spiral schemes instead, Whirlwind attacks the other heroes too), or brings an
 * enemy before they begin (Assault on NORAD's Drones, as step one places its threat). Which of them
 * would really apply is only known as it happens, so any one in play counts, but one that only answers the card it is
 * attached to, on an enemy that is not among `enemies`.
 */
function answeredInPlay(
  state: GameState,
  deps: EngineDeps,
  activations: ReadonlySet<"attack" | "scheme">,
  enemies: readonly InstanceId[],
): boolean {
  const events: readonly TriggerEvent["kind"][] = [
    "enemyActivating",
    ...(activations.has("attack") ? (["enemyAttack"] as const) : []),
    ...(activations.has("scheme") ? (["enemyScheme"] as const) : []),
  ];
  return cardsInPlay(state).some((id) =>
    activeAbilityRefs(state, id, deps).some((ref) => {
      const definition = deps.abilities[ref.id];
      if (!definition) return false;
      const { trigger, effects } = definition;
      if ((trigger.kind !== "interrupt" && trigger.kind !== "response") || !trigger.forced) return false;
      const answers = JSON.stringify(trigger);
      const host = state.instances[id]?.attachedTo;
      if (host && answers.includes('"hostOfSelf":true') && !enemies.includes(host)) return false;
      return (
        (names(answers, events) && doesAnyOf(DURING_THEM, effects)) ||
        (beforeStepTwo(answers) && doesAnyOf(BEFORE_THEM, effects))
      );
    }),
  );
}

/**
 * Null where the table cannot tell: for a player who is out, while the next villain phase is skipped or replaced by a
 * player phase, with no villain left to activate (a scheme may put the next one in; The Sinister Six), and while a card
 * in play answers an activation by its own rule (`answeredInPlay`).
 */
export function comingActivations(state: GameState, deps: EngineDeps, playerId: PlayerId): ComingActivations | null {
  const player = getPlayer(state, playerId);
  if (!player || player.eliminated || skipsWaiting(state) > 0 || replacementsWaiting(state) > 0) return null;
  const activation = activationAgainst(player);
  const villainId = activatingVillain(state, playerId);
  if (!villainId) return null;
  // The villain activates against each player in player order, and spends its stun or confuse on the first of them it
  // would attack or scheme against (RRG 1.8 "Stunned", p. 41; "Confused", p. 14).
  const order = phasePlayerOrder(state).filter((other) => !other.eliminated);
  const earlier = order
    .slice(
      0,
      Math.max(
        0,
        order.findIndex((other) => other.playerId === playerId),
      ),
    )
    .filter((other) => activatingVillain(state, other.playerId) === villainId)
    .map(activationAgainst);
  const enemies = [villainId, ...player.playArea.filter((id) => isMinion(state, id))];
  if (answeredInPlay(state, deps, new Set([activation, ...earlier]), enemies)) return null;
  const enemyIds = enemies.filter(
    (id) =>
      !cannotActivate(state, deps, id) &&
      ((id === villainId && earlier.includes(activation)) ||
        !statusActive(state, id, activation === "attack" ? "stunned" : "confused", deps)) &&
      !dashedStatSkipsActivation(state, deps, id, activation),
  );
  return { activation, enemyIds };
}
