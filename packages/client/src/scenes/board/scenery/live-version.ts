import type { GameState } from "@mc/engine";
import { appSession } from "../../../session.js";

/**
 * The store's version where `drawn` is the store's own table, else one `Arrivals` never decides on: while the villain
 * phase's walkthrough holds the table at an earlier beat, a Stone or petal "coming back" there has not arrived.
 */
export function liveVersionOf(drawn: GameState | null): number {
  const { game, version } = appSession().store.state;
  return drawn === game ? version : Number.NaN;
}
