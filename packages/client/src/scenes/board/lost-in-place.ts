import type { GameState } from "@mc/engine";
import type { SessionConfig } from "../../engine/host.js";

export interface EndedTable {
  readonly game: GameState | null;
  readonly config: SessionConfig | null;
  /** The table lays its cards loose: a new layout, not Classic. */
  readonly looseCards: boolean;
  /** An online room is up: the host's Aftermath tells its guests what comes next, so the result goes there. */
  readonly inRoom: boolean;
}

/** Whether this finished game is a campaign issue lost on a new table, which shows it itself rather than Game over. */
export function lostInPlace({ game, config, looseCards, inRoom }: EndedTable): boolean {
  if (!looseCards || inRoom || !config?.campaign || !game?.outcome) return false;
  return game.outcome.result === "loss" || game.outcome.result === "conceded";
}
