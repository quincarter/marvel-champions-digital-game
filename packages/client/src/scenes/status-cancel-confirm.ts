/**
 * "<hero> is stunned" before a trigger window's answer (#1591): picking Counter-Punch while the hero is stunned pays for
 * it and the stunned card cancels it whole (RRG 1.8 "Labeled Ability", p. 26). The same warning a play from the hand
 * or the table gets (`view/status-cancel-warning.ts`, #1589), for the scenes that answer a `chooseTriggers` choice:
 * the choice sheet and the villain phase's inline window.
 */
import type Phaser from "phaser";
import type { ChoiceId } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import { t } from "../i18n/translate.js";
import { appSession } from "../session.js";
import { statusCancelWarningOf } from "../view/status-cancel-warning.js";
import type { BoardScene } from "./board.js";
import { askToConfirm } from "./end-turn-confirm.js";
import { SCENES } from "./keys.js";

/**
 * Resolves true when answering the open choice with `selected` should go ahead: nothing warns, a guided run is
 * showing (its own instruction wins, as on the board), or the player chose "Pay anyway". False when they backed out,
 * or when the choice was gone by the time they answered (the store answers whatever choice is open).
 */
export function statusCancelAllowed(scene: Phaser.Scene, selected: readonly string[]): Promise<boolean> {
  const game = appSession().store.state.game;
  const choice = game?.pendingChoice;
  if (!game || !choice || selected.length === 0) return Promise.resolve(true);
  const board = scene.scene.isActive(SCENES.board) ? (scene.scene.get(SCENES.board) as BoardScene) : null;
  if (board?.guidedRunActive()) return Promise.resolve(true);
  const warning = statusCancelWarningOf(game, gameDeps(), {
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.choiceId as ChoiceId,
    selectedOptionIds: selected,
  });
  if (!warning) return Promise.resolve(true);
  return new Promise((resolve) =>
    askToConfirm(
      scene,
      warning.title,
      warning.sentence,
      t("confirm.statusCancelAnyway"),
      () => resolve(appSession().store.state.game?.pendingChoice?.choiceId === choice.choiceId),
      () => resolve(false),
    ),
  );
}
