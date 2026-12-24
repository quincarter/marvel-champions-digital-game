/**
 * The most threat each scheme has held since it entered play, which is what a side scheme's bar is drawn against
 * (issue #1655): the bar starts full and drains as threat comes off. The printed starting threat alone is not enough.
 * Hinder, a "When Revealed" that places more (Breakin' & Takin') and later placements all put a scheme over it, and a
 * bar measured against the threat still there never moved.
 *
 * Folded from the game's log rather than kept in the engine's state: it is only ever drawn. The session store records
 * it for each table it takes in (`recordSchemePeaks`), the villain phase's own tables included, so a table drawn while
 * the replay is behind the engine never counts threat placed later. An Undo or a seek folds the shorter log again.
 */
import type { GameEvent, GameState, InstanceId, ZoneId } from "@mc/engine";

export type SchemePeaks = ReadonlyMap<InstanceId, number>;

/** A stretch of the log, the tables recorded inside it (`at`: the event's index) and the table after it. */
export interface PeakStretch {
  readonly events: readonly GameEvent[];
  readonly states?: readonly { readonly at: number; readonly state: GameState }[];
  readonly after?: GameState;
}

const SCHEME_ZONES: ReadonlySet<ZoneId["kind"]> = new Set(["playArea", "villainArea", "scenarioPlayArea"]);

/** Where the fold stands at a table: the peaks, and the threat there now, so a later stretch can go on from it. */
interface PeakFold {
  readonly peaks: SchemePeaks;
  readonly threat: SchemePeaks;
}

const foldByGame = new WeakMap<GameState, PeakFold>();

/**
 * Walks the log and notes the peaks on every table it passes: from the game's creation, or on from `from`, a table
 * already recorded (a replay's step brings only its own command's events).
 */
export function recordSchemePeaks(stretches: readonly PeakStretch[], from?: GameState | null): void {
  const start = from ? foldByGame.get(from) : undefined;
  const threat = new Map<InstanceId, number>(start?.threat);
  const peaks = new Map<InstanceId, number>(start?.peaks);
  const note = (state: GameState): void => {
    // The table is the truth: a fold that started part way (a guest with no history) learns what each scheme holds.
    for (const id of new Set([...threat.keys(), ...(Object.keys(state.instances) as InstanceId[])])) {
      const held = state.instances[id]?.threat ?? 0;
      if (held === 0 && !threat.has(id)) continue;
      threat.set(id, held);
      peaks.set(id, Math.max(peaks.get(id) ?? 0, held));
    }
    foldByGame.set(state, { peaks: new Map(peaks), threat: new Map(threat) });
  };
  const forget = (id: InstanceId): void => {
    threat.delete(id);
    peaks.delete(id);
  };
  for (const { events, states = [], after } of stretches) {
    let next = 0;
    events.forEach((event, index) => {
      if (event.type === "threatPlaced") {
        const now = (threat.get(event.schemeInstanceId) ?? 0) + event.amount;
        threat.set(event.schemeInstanceId, now);
        peaks.set(event.schemeInstanceId, Math.max(peaks.get(event.schemeInstanceId) ?? 0, now));
      } else if (event.type === "threatRemoved") {
        threat.set(event.schemeInstanceId, Math.max(0, (threat.get(event.schemeInstanceId) ?? 0) - event.amount));
      } else if (event.type === "tokensDiscarded") {
        forget(event.instanceId);
      } else if (event.type === "cardMoved") {
        // A scheme that leaves play and comes back starts over.
        if (!SCHEME_ZONES.has(event.from.kind) || !SCHEME_ZONES.has(event.to.kind)) forget(event.instanceId);
      } else if (event.type === "cardFlippedToOtherFace") {
        // The new face starts over, from the threat the card keeps when it is still the same type (Trap! to Chase!).
        if (event.typeChanged) forget(event.instanceId);
        else peaks.set(event.instanceId, threat.get(event.instanceId) ?? 0);
      }
      for (; next < states.length && states[next]!.at <= index; next++) {
        note(states[next]!.state);
      }
    });
    if (after) note(after);
  }
}

/** Whether a table's peaks were recorded, so the next command's events can go on from it. */
export const hasSchemePeaks = (state: GameState): boolean => foldByGame.has(state);

/** Gives a table derived from another (the same game with some cards still facedown) that one's peaks. */
export function carrySchemePeaks<T extends GameState>(from: GameState, to: T): T {
  const fold = foldByGame.get(from);
  if (fold && from !== to) foldByGame.set(to, fold);
  return to;
}

/**
 * The threat a side scheme's bar is full at: the most it has held, never less than what it was printed with or holds
 * now. A table nothing was recorded for (a preview) has only those two to go by.
 */
export function sideSchemeMeterMax(state: GameState, id: InstanceId, printed: number, threat: number): number {
  return Math.max(printed, threat, foldByGame.get(state)?.peaks.get(id) ?? 0);
}
