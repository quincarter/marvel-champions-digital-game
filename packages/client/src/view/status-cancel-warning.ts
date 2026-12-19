/**
 * "<hero> is stunned" — the warning shown before the player pays for an attack-labelled card or ability that a status
 * card will cancel (issue #1589): a stunned identity playing an ATTACK event (One by One), or a confused one a THWART
 * event, gets no target prompt at all, because the whole ability except its costs is cancelled and the status card is
 * removed (RRG 1.8 "Labeled Ability", p. 26; "Stunned", p. 41). The engine's own check is `labelCancels`
 * (`packages/engine/src/resolve/ability.ts`); this reads the same statuses from engine state.
 *
 * A response or interrupt picked in a trigger window gets the same warning (#1591): Counter-Punch after a stunned hero
 * defends is paid for and cancelled the same way.
 *
 * Spending a status card on a cheap labelled card is a legal play and sometimes the right one, so this is a confirm,
 * never a refusal. Each status card warns once at most: the play removes it.
 */
import { cardName } from "./names.js";
import {
  abilityRefsOf,
  cardOf,
  getPlayer,
  labelStatusesCancelling,
  type Command,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PlayerId,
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

/**
 * `null` unless `command` would pay for a labelled ability a status card on its character cancels whole: a `playCard` or
 * `useAbility`, or a `resolveChoice` that picks such an ability in a trigger window (`chooseTriggers`: Counter-Punch
 * after a stunned hero defends, #1591), whose option names the card and ability (`ChoiceRef` kind "ability").
 */
export function statusCancelWarningOf(
  state: GameState,
  deps: EngineDeps,
  command: Command,
): StatusCancelWarning | null {
  if (command.type === "resolveChoice") return triggerWarningOf(state, deps, command);
  if (command.type !== "playCard" && command.type !== "useAbility") return null;
  const card = cardOf(state, command.cardInstanceId);
  if (!getPlayer(state, command.playerId) || !card) return null;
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
  return warningOf(
    state,
    deps,
    command.playerId,
    command.cardInstanceId,
    abilityIds,
    card.type === "event" && command.type === "playCard",
  );
}

/**
 * A trigger window's answer: the first ability picked that a status card cancels. Only `chooseTriggers` is the
 * player's own pick (an `orderTriggers` answer only orders what resolves anyway). A response or interrupt event
 * offered from the hand is played by the pick, so it reads as a play.
 */
function triggerWarningOf(
  state: GameState,
  deps: EngineDeps,
  command: Extract<Command, { type: "resolveChoice" }>,
): StatusCancelWarning | null {
  const choice = state.pendingChoice;
  if (!choice || choice.choiceId !== command.choiceId || choice.prompt.kind !== "chooseTriggers") return null;
  for (const optionId of command.selectedOptionIds) {
    const ref = choice.options.find((option) => option.optionId === optionId)?.ref;
    if (ref?.kind !== "ability") continue;
    const card = cardOf(state, ref.instanceId);
    if (!card) continue;
    const inHand = getPlayer(state, choice.playerId)?.hand.includes(ref.instanceId) ?? false;
    const warning = warningOf(
      state,
      deps,
      choice.playerId,
      ref.instanceId,
      [ref.abilityId as string],
      card.type === "event" && inHand,
    );
    if (warning) return warning;
  }
  return null;
}

function warningOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  cardId: InstanceId,
  abilityIds: readonly string[],
  eventPlay: boolean,
): StatusCancelWarning | null {
  if (abilityIds.length === 0) return null;
  // The engine's own reading (`labelCancels`): an ally's own labelled ability reads the ally, any other the identity.
  const cancels = abilityIds.map((id) =>
    labelStatusesCancelling(state, deps, playerId, deps.abilities[id]?.label ?? [], cardId),
  );
  const characterId = cancels[0]!.characterId;
  // Stunned first when both would go (an "attack/thwart" ability): the attack is the part a player looks for, and the
  // sentence adds that the confused card goes too (RRG 1.8 "Labeled Ability", p. 26: both are removed).
  const firstOf = (statuses: readonly ("stunned" | "confused")[]) => statuses[0] ?? null;
  const status = firstOf(cancels[0]!.statuses);
  if (status === null || cancels.some((cancel) => firstOf(cancel.statuses) !== status)) return null;

  const characterName = cardName(state, characterId);
  const name = cardName(state, cardId);
  const params = { character: characterName, card: name };
  return {
    status,
    characterName,
    cardName: name,
    title: t(status === "stunned" ? "confirm.stunnedTitle" : "confirm.confusedTitle", params),
    sentence: [
      t(
        status === "stunned"
          ? eventPlay
            ? "confirm.stunnedEvent"
            : "confirm.stunnedAbility"
          : eventPlay
            ? "confirm.confusedEvent"
            : "confirm.confusedAbility",
        params,
      ),
      ...(cancels.every((cancel) => cancel.statuses.includes("confused")) && status === "stunned"
        ? [t("confirm.confusedToo")]
        : []),
    ].join(" "),
  };
}
