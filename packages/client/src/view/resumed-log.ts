/**
 * The places in a resumed game's history where each command began. The whole history arrives at once, so the table keeps
 * the log as it was at each (`appendEvents`' `points`): Undo reaches back past a reload, and puts the log back with it.
 */
import type { GameEvent } from "@mc/engine";
import { appendCardHistory, type CardHistoryLog } from "./card-history.js";
import type { LogState } from "./log-lines.js";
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
 * including, the latest, whose events the update itself carries. The setup screen can hold on a new hand while
 * an online room's other players carry on. `from` is the version after the command that ended setup; null where
 * the table was not handed over. A host's own latest command joins its trail a beat late, which changes nothing here.
 */
export function commandsMissed(
  trail: readonly { readonly events: readonly GameEvent[] }[],
  from: number | null,
  version: number,
): readonly (readonly GameEvent[])[] {
  if (from === null || from < 1 || from >= version) return [];
  return trail.slice(from - 1, version - 1).map(({ events }) => events);
}

/** The table's records as they stand after some number of commands. */
export interface TableRecords {
  readonly log: LogState;
  readonly cardHistory: CardHistoryLog;
  readonly refill: RefillTracker;
}

/**
 * What a table handed over by the setup screen (`from`, `commandsMissed`) folds before the latest command: each command
 * it missed, one at a time as live play would have. `logAt` is given the records as they stood before each command an
 * Undo can take back, the latest among them, by the version Undo goes back to; the records up to, not including, the
 * latest are returned, with the latest command's events. Those are the trail's: an Undo by another player during the
 * wait brings an update with no events of its own (`lastEvents`, which stand in only while the trail is a beat late).
 */
export function takeHandOver(input: {
  readonly trail: readonly { readonly events: readonly GameEvent[] }[];
  readonly from: number;
  readonly version: number;
  readonly lastEvents: readonly GameEvent[];
  readonly log: LogState;
  readonly cardHistory: CardHistoryLog;
  readonly logAt: Map<number, TableRecords>;
  readonly append: (log: LogState, events: readonly GameEvent[]) => LogState;
}): TableRecords & { readonly latest: readonly GameEvent[] } {
  const { trail, from, version, lastEvents, logAt, append } = input;
  let { log, cardHistory } = input;
  let refill = NO_REFILL;
  commandsMissed(trail, from, version).forEach((events, i) => {
    logAt.set(from - 1 + i, { log, cardHistory, refill });
    log = append(log, events);
    cardHistory = appendCardHistory(cardHistory, events);
    refill = trackRefill(refill, events).tracker;
  });
  // (Not after an Undo past the command that ended setup.)
  if (from < 1 || from > version) return { log, cardHistory, refill, latest: lastEvents };
  logAt.set(version - 1, { log, cardHistory, refill });
  return { log, cardHistory, refill, latest: trail[version - 1]?.events ?? lastEvents };
}
