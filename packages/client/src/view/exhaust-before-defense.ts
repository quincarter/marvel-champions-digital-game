/**
 * "Exhaust Hercules? The villain still has to attack you, and you have Protect Humanity." — the warning shown before a
 * hero-phase action that would exhaust the player's own hero while a card they control pays off only if that hero
 * defends the villain's attack later this round (issue #1135, item 14).
 *
 * The rule is narrow on purpose: `DEFENSE_DEPENDENT_CARDS` lists the cards whose text needs the identity to *defend*,
 * and today that is Hercules's Protect Humanity (59004): "When the villain would attack Hercules, choose 1 of your
 * allies. The villain attacks that ally instead. After that attack resolves, if Hercules defended, remove 1 labor
 * counter from here." A hero must be ready to defend (RRG 1.8 "Defend, Defense": a hero "must exhaust to use this
 * power"), so exhausting him in the hero phase forfeits the counter. The card still needs an ally to redirect to
 * (Feb 20, 2026 ruling 3: with no ally nothing is redirected and no counter comes off), so with none the warning
 * stays quiet.
 *
 * Whether the action exhausts the hero is the engine's answer, never re-derived here: the command is run through
 * `applyCommand` on a throwaway state and the warning fires only if a `cardExhausted` event names the identity.
 */
import {
  applyCommand,
  cardOf,
  cardsInPlay,
  categoriesOf,
  controllerOf,
  getPlayer,
  type Command,
  type EngineDeps,
  type GameState,
  type PlayerId,
} from "@mc/engine";
import { t } from "../i18n/translate.js";
import { seatFormName } from "./names.js";

/** Cards that pay off only if the controller's hero defends the villain's attack (card ids, see the file comment). */
const DEFENSE_DEPENDENT_CARDS: ReadonlySet<string> = new Set(["59004"]);

/** Command types that can exhaust the identity: the rest (choices, passes, form changes) are never asked about. */
const EXHAUSTING_COMMANDS: ReadonlySet<Command["type"]> = new Set([
  "basicAttack",
  "basicThwart",
  "basicRecover",
  "useAbility",
  "playCard",
]);

export interface ExhaustBeforeDefenseWarning {
  /** "Exhaust Hercules?" */
  readonly heroName: string;
  /** The card whose payoff needs the hero ready: "Protect Humanity". */
  readonly cardName: string;
  /** The full sentence the dialog shows. */
  readonly sentence: string;
}

/**
 * `null` unless `command`, sent by `playerId` in their own hero phase, would exhaust their ready hero while they
 * control a defense-dependent card (and, for Protect Humanity, an ally) and the villain's attack is still to come.
 */
export function exhaustBeforeDefenseOf(
  state: GameState,
  deps: EngineDeps,
  command: Command,
): ExhaustBeforeDefenseWarning | null {
  if (!EXHAUSTING_COMMANDS.has(command.type) || !("playerId" in command)) return null;
  const playerId: PlayerId = command.playerId;
  const { step } = state;
  if (step.phase !== "player" || step.kind !== "turn" || step.activePlayerId !== playerId) return null;
  // A skipped villain phase has no attack coming.
  if ((state.villainPhasesToSkip ?? 0) > 0) return null;
  // A stunned villain's next attack is cancelled instead (RRG 1.8 "Stunned", p. 41).
  if ((state.instances[state.activeVillainId]?.statuses.stunned ?? 0) > 0) return null;
  const player = getPlayer(state, playerId);
  if (!player || player.identity.form !== "hero") return null;
  const identityId = player.identity.instanceId;
  if (state.instances[identityId]?.exhausted !== false) return null;

  const cardInPlay = player.playArea.find((id) => DEFENSE_DEPENDENT_CARDS.has(state.instances[id]?.cardId ?? ""));
  if (cardInPlay === undefined) return null;
  const hasAlly = cardsInPlay(state).some(
    (id) => controllerOf(state, id) === playerId && categoriesOf(state, id).includes("ally"),
  );
  if (!hasAlly) return null;

  const result = applyCommand(state, command, deps);
  if (!result.ok) return null;
  if (!result.events.some((event) => event.type === "cardExhausted" && event.instanceId === identityId)) return null;

  const heroName = seatFormName(state, playerId);
  const cardName = cardOf(state, cardInPlay)?.name ?? "";
  return {
    heroName,
    cardName,
    sentence: t("confirm.exhaustBeforeDefense", { card: cardName }),
  };
}
