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

/**
 * The commands a table handed over by the setup screen never saw (#1827): from the one that ended setup up to, not
 * including, the latest, whose events the update itself carries. The setup screen can hold on a new hand while an online
 * room's other players carry on. `from` is the version after the command that ended setup; null where the table was not
 * handed over. A host's own latest command joins its trail a beat late, which changes nothing here.
 */
export function commandsMissed(
  trail: readonly { readonly events: readonly GameEvent[] }[],
  from: number | null,
  version: number,
): readonly (readonly GameEvent[])[] {
  if (from === null || from < 1 || from >= version) return [];
  return trail.slice(from - 1, version - 1).map(({ events }) => events);
}
