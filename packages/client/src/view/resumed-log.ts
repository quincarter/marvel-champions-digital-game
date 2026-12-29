/**
 * The places in a resumed game's history where each command began. The whole history arrives at once, so the table keeps
 * the log as it was at each (`appendEvents`' `points`): Undo reaches back past a reload, and puts the log back with it.
 */
import type { GameEvent } from "@mc/engine";
import { NO_REFILL, trackRefill, type RefillTracker } from "./villain-end-of-turn.js";

export interface CommandPoint {
  /** How many commands had run: the version Undo goes back to. */
  readonly version: number;
  /** The index in the history of the first event after them. */
  readonly start: number;
  readonly refill: RefillTracker;
}

/** `commands` are the events of each command run so far, which the history of `total` events ends with, after the setup. */
export function commandPoints(total: number, commands: readonly (readonly GameEvent[])[]): readonly CommandPoint[] {
  let start = total - commands.reduce((sum, events) => sum + events.length, 0);
  // Not the whole game's history: nothing says where its commands begin.
  if (start < 0) return [];
  let refill = NO_REFILL;
  return commands.map((events, version) => {
    const point = { version, start, refill };
    start += events.length;
    refill = trackRefill(refill, events).tracker;
    return point;
  });
}
