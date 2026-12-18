/**
 * "<hero> is stunned" — the warning shown before the player pays for an attack-labelled card or ability that a status
 * card will cancel (issue #1589): a stunned identity playing an ATTACK event (One by One), or a confused one a THWART
 * event, gets no target prompt at all, because the whole ability except its costs is cancelled and the status card is
 * removed (RRG 1.8 "Labeled Ability", p. 26; "Stunned", p. 41). The engine's own check is `labelCancels`
 * (`packages/engine/src/resolve/ability.ts`); this reads the same statuses from engine state.
 *
 * Spending a status card on a cheap labelled card is a legal play and sometimes the right one, so this is a confirm,
 * never a refusal. Each status card warns once at most: the play removes it.
 */
import { cardName } from "./names.js";
import {
  abilityRefsOf,
  cardOf,
  categoriesOf,
  controllerOf,
  getPlayer,
  statusActive,
  type Command,
  type EngineDeps,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { t } from "../i18n/translate.js";

export interface StatusCancelWarning {
  readonly status: "stunned" | "confused";
  /** The character carrying the status card: the identity, or an ally using its own labelled ability. */
  readonly characterName: string;
  readonly cardName: string;
  readonly title: string;
  /** The full sentence the dialog shows. */
  readonly sentence: string;
}

/** The status card on `characterId` that cancels an ability with these labels, if any (the engine's order). */
function cancellingStatus(
  state: GameState,
  deps: EngineDeps,
  characterId: InstanceId,
  labels: readonly string[] | undefined,
): "stunned" | "confused" | null {
  if (labels?.includes("attack") && statusActive(state, characterId, "stunned", deps)) return "stunned";
  if (labels?.includes("thwart") && statusActive(state, characterId, "confused", deps)) return "confused";
  return null;
}

/** `null` unless `command` would pay for a labelled ability a status card on its character cancels whole. */
export function statusCancelWarningOf(
  state: GameState,
  deps: EngineDeps,
  command: Command,
): StatusCancelWarning | null {
  if (command.type !== "playCard" && command.type !== "useAbility") return null;
  const player = getPlayer(state, command.playerId);
  const card = cardOf(state, command.cardInstanceId);
  if (!player || !card) return null;
  // Playing a non-event card only puts it into play (RRG 1.8 Initiating Abilities p.24), so only an event's own
  // abilities count: the one named, else every one it could resolve (each must be cancelled for the play to be).
  const abilityIds =
    command.type === "useAbility"
      ? [command.abilityId as string]
      : card.type !== "event"
        ? []
        : command.abilityId !== undefined
          ? [command.abilityId as string]
          : abilityRefsOf(card).map((ref) => ref.id as string);
  if (abilityIds.length === 0) return null;
  // An ally's own labelled ability is the ally's attack or thwart; every other one is the identity's (`labelCancels`).
  const characterId =
    command.type === "useAbility" &&
    controllerOf(state, command.cardInstanceId) === command.playerId &&
    categoriesOf(state, command.cardInstanceId).includes("ally")
      ? command.cardInstanceId
      : player.identity.instanceId;
  const statuses = abilityIds.map((id) => cancellingStatus(state, deps, characterId, deps.abilities[id]?.label));
  const status = statuses[0] ?? null;
  if (status === null || statuses.some((other) => other !== status)) return null;

  const characterName = cardName(state, characterId);
  const name = cardName(state, command.cardInstanceId);
  const params = { character: characterName, card: name };
  return {
    status,
    characterName,
    cardName: name,
    title: t(status === "stunned" ? "confirm.stunnedTitle" : "confirm.confusedTitle", params),
    sentence: t(
      status === "stunned"
        ? card.type === "event" && command.type === "playCard"
          ? "confirm.stunnedEvent"
          : "confirm.stunnedAbility"
        : card.type === "event" && command.type === "playCard"
          ? "confirm.confusedEvent"
          : "confirm.confusedAbility",
      params,
    ),
  };
}
