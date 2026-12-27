/**
 * "3 attacks coming" under End turn: how many enemies would activate against a player in the villain phase, as the
 * table stands. The count is the engine's (`comingActivations`), and in alter-ego form it is schemes.
 */
import { comingActivations, type EngineDeps, type GameState, type PlayerId } from "@mc/engine";
import { tPlural } from "../i18n/translate.js";

/** Null outside the player's own turn, and when nothing would activate against them. */
export function comingNoteOf(state: GameState, playerId: PlayerId, deps: EngineDeps): string | null {
  const { step } = state;
  if (step.phase !== "player" || step.kind !== "turn" || step.activePlayerId !== playerId) return null;
  const coming = comingActivations(state, deps, playerId);
  const count = coming?.enemyIds.length ?? 0;
  return coming && count > 0 ? tPlural(`board.action.coming.${coming.activation}`, count) : null;
}
