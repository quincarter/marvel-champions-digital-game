/**
 * What a finished game does besides being shown, wherever its result is shown: Game over, or the table itself for a
 * lost campaign issue (`scenes/campaign-lost.ts`).
 */
import type Phaser from "phaser";
import type { GameOutcome, GameState } from "@mc/engine";
import { gameScenarios } from "../content/game-deps.js";
import { isCustomSave, isLessonSave } from "../engine/game-storage.js";
import { Extras, aspectsOfSeat, extrasNewsBetween, identityOfSeat, withEndedGame } from "../progression/extras.js";
import { extras, refreshUnlocks } from "../progression/progression.js";
import { appSession } from "../session.js";
import { activeSeat } from "../platform/seat-play.js";
import { seatResultOf } from "../view/team-outcome.js";
import { SCENES } from "./keys.js";
import type { MusicButtonScene } from "./music-button.js";

/**
 * The result as the table's records read it: a competitive game's per-team result (`result: "teams"`, MC56 p. 17) counts
 * as played but unresolved, like a concession, until the competitive game-over screen words it (plan M9).
 */
export const tableResult = (outcome: GameOutcome): "win" | "loss" | "conceded" =>
  outcome.result === "teams" ? "conceded" : outcome.result;

/** The run and issue a loss was logged to. */
export interface LoggedLoss {
  readonly runId: string;
  readonly nodeId: string;
}

/** What was already done for each finished game: its result is shown again after its replay, or after a lost issue. */
const counted = new WeakMap<GameState, number>();
const logged = new WeakMap<GameState, LoggedLoss>();

/** The table logged the loss of the game on it, so Game over's Continue goes to that run and never logs it again. */
export function rememberLoggedLoss(loss: LoggedLoss): void {
  const { game } = appSession().store.state;
  if (game) logged.set(game, loss);
}

export function loggedLoss(): LoggedLoss | null {
  const { game } = appSession().store.state;
  return (game && logged.get(game)) ?? null;
}

/**
 * Counts the finished game toward Extras and, when it was not won, reads the unlocks again. Returns how many things it
 * opened in Extras, the same number each time it is asked of one game. A guest who played from a seat has no game of their own: nothing here counts for them (#881).
 */
export function countEndedGame(scene: Phaser.Scene): number {
  const { store, guidedRun, guidedRunKind } = appSession();
  const { game, config, adjusted, gameId } = store.state;
  if (!game?.outcome || !config || activeSeat() !== null) return 0;
  const known = counted.get(game);
  if (known !== undefined) return known;
  const before = extras();
  // A lesson counts for nothing in the saves (`isLessonSave`), so it opens nothing here either.
  const uncounted =
    (guidedRun && guidedRunKind !== undefined && isLessonSave({ guided: guidedRunKind })) ||
    isCustomSave({ config }) ||
    adjusted;
  const after = new Extras(
    uncounted
      ? before.progress
      : withEndedGame(before.progress, {
          scenarioId: config.scenarioId,
          result: tableResult(game.outcome),
          heroIds: config.players.map(identityOfSeat).filter((id): id is string => id !== null),
          aspects: config.players.flatMap(aspectsOfSeat),
          gameId: gameId ?? null,
          deckCardIds: [...new Set(Object.values(game.instances).map((instance) => instance.cardId as string))],
        }),
    { everything: before.everything },
  );
  // "New song earned" (#191): the tink and notice for what this result opened, as the result lands.
  (scene.scene.get(SCENES.musicButton) as MusicButtonScene | null)?.extrasOpened(after);
  if (game.outcome.result !== "win") void refreshUnlocks().catch(() => false);
  const news = extrasNewsBetween(before, after);
  counted.set(game, news);
  return news;
}

/** The music of this device's result (`seatResultOf`): a competitive win plays win music; a tie is neutral. */
export function playResultMusic(): void {
  const { music, store } = appSession();
  const { game, config } = store.state;
  if (!game?.outcome || !config) return;
  const packCode = gameScenarios().find((s) => s.id === config.scenarioId)?.packCode;
  const heard = seatResultOf(game.outcome, game.teams, config.localSeats);
  music?.playOutcome(config.scenarioId, heard === "tie" ? "conceded" : heard, packCode);
}
