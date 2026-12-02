/**
 * "Guard: you can't attack <villain> while <minion> is engaged with you." — the warning shown before the player pays
 * for an attack-labelled card or ability while a guard minion engaged with them keeps the villain from being attacked
 * (issue #1135, item 13).
 *
 * // RRG 1.8 Guard p.21 (blocks attacks on villains only); Initiating Abilities p.24 step 2 (a valid target must exist
 * before paying); the target is picked after paying (step 6; ruling #175, May 10, 2024).
 *
 * A paid play can't be taken back, and the target is chosen after paying, so a player who paid for an attack meaning to
 * hit the villain finds only the minions are legal. The warning is rules-neutral: it only says what guard does now. The
 * card still plays (other minions can be attacked, non-attack damage still reaches the villain), so it is a confirm,
 * never a refusal. It stays quiet unless the player plausibly wanted the villain: the card or ability carries the
 * attack label and can aim at the villain (its target query matches it), a guard minion is engaged with the acting
 * player, it has not been warned of yet this game, and guard is the only thing standing between the
 * attacker and the villain (`canAttack` with and without `ignoreGuard`). Everything is read from engine state.
 */
import { cardName } from "./names.js";
import {
  abilityRefsOf,
  canAttack,
  cardOf,
  cardsInPlay,
  categoriesOf,
  controllerOf,
  getPlayer,
  hasKeyword,
  matchesQuery,
  type Command,
  type EffectSpec,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PlayerId,
  type TargetQuery,
  type TargetRef,
} from "@mc/engine";
import { t } from "../i18n/translate.js";

export interface GuardAttackWarning {
  readonly villainName: string;
  readonly minionName: string;
  /** The guard minion the warning is about: the caller remembers it so each one is warned of once per game. */
  readonly guardInstanceId: InstanceId;
  /** The full sentence the dialog shows. */
  readonly sentence: string;
}

/** The effects of a program, nested `then` / `otherwise` / `effects` branches included, in order. */
function flatten(effects: readonly EffectSpec[]): readonly EffectSpec[] {
  return effects.flatMap((effect) => {
    const nested = effect as {
      then?: readonly EffectSpec[];
      otherwise?: readonly EffectSpec[];
      effects?: readonly EffectSpec[];
    };
    return [
      effect,
      ...flatten(nested.then ?? []),
      ...flatten(nested.otherwise ?? []),
      ...flatten(nested.effects ?? []),
    ];
  });
}

/**
 * Whether the attack-labelled ability `abilityId` could aim at the villain: some attack or damage effect of it names a
 * target (a chosen slot's query, or an "each" query) the villain matches. A target written some other way (self, host,
 * an event's source) is too indirect to read and counts as "could", so the warning errs toward being shown.
 */
function attackCouldAimAtVillain(
  state: GameState,
  deps: EngineDeps,
  abilityId: string,
  cardInstanceId: InstanceId,
  playerId: PlayerId,
): boolean {
  const definition = deps.abilities[abilityId];
  if (!definition?.label?.includes("attack")) return false;
  const effects = flatten(definition.effects);
  const queries = new Map<string, TargetQuery>();
  for (const effect of effects) if (effect.kind === "chooseTarget") queries.set(effect.slot, effect.query);
  const context = { selfInstanceId: cardInstanceId, controllerId: playerId, event: null, bindings: {}, deps };
  const villainId = state.activeVillainId;
  // "attackableBy" is the very thing guard changes, so it is left out: the question is whether the villain fits the rest.
  const fits = (query: TargetQuery): boolean => {
    const { attackableBy: _guarded, ...rest } = query;
    return matchesQuery(state, villainId, rest, context);
  };
  const reads = (target: TargetRef): boolean => {
    if (target.kind === "each") return fits(target.query);
    if (target.kind === "slot") {
      const query = queries.get(target.slot);
      return query ? fits(query) : true;
    }
    return true;
  };
  const aimed = effects.filter((effect) => effect.kind === "attack" || effect.kind === "dealDamage");
  return aimed.length === 0 || aimed.some((effect) => reads((effect as { target: TargetRef }).target));
}

/** `null` unless `command` would pay for an attack the villain's guard minion keeps off the villain. */
export function guardAttackWarningOf(
  state: GameState,
  deps: EngineDeps,
  command: Command,
  /** Guard minions the player has already been warned about this game: each is warned of once. */
  warned: ReadonlySet<string> = new Set(),
): GuardAttackWarning | null {
  if (command.type !== "playCard" && command.type !== "useAbility") return null;
  const playerId: PlayerId = command.playerId;
  const player = getPlayer(state, playerId);
  const card = cardOf(state, command.cardInstanceId);
  if (!player || !card) return null;
  // Playing a non-event card only puts it into play; its other abilities are not initiated by the play (RRG 1.8
  // Initiating Abilities p.24), so only an event's own play ability (the one named, else each it could resolve) counts.
  // Using an in-play card's attack ability is a `useAbility` and warns.
  const abilityIds =
    command.type === "useAbility"
      ? [command.abilityId]
      : card.type !== "event"
        ? []
        : command.abilityId !== undefined
          ? [command.abilityId as string]
          : abilityRefsOf(card).map((ref) => ref.id as string);
  if (!abilityIds.some((id) => attackCouldAimAtVillain(state, deps, id, command.cardInstanceId, playerId))) return null;

  const guard = cardsInPlay(state).find(
    (id) =>
      cardOf(state, id)?.type === "minion" &&
      state.instances[id]?.engagedWith === playerId &&
      hasKeyword(state, id, "guard", deps) &&
      !warned.has(id),
  );
  if (guard === undefined) return null;

  const villainId = state.activeVillainId;
  // An ally's own ability attacks with that ally; every other labelled attack is the player's identity's.
  const attackerId =
    command.type === "useAbility" &&
    controllerOf(state, command.cardInstanceId) === playerId &&
    categoriesOf(state, command.cardInstanceId).includes("ally")
      ? command.cardInstanceId
      : player.identity.instanceId;
  // Guard must be the one thing in the way: with it ignored the villain is a legal target, with it counted it is not.
  if (!canAttack(state, attackerId, villainId, deps, false, true)) return null;
  if (canAttack(state, attackerId, villainId, deps)) return null;

  const villainName = cardName(state, villainId);
  const minionName = cardName(state, guard);
  return {
    villainName,
    minionName,
    guardInstanceId: guard,
    sentence: t("confirm.guardAttack", { villain: villainName, minion: minionName }),
  };
}
