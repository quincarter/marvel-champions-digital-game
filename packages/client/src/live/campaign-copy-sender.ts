/**
 * Sends the host's run to the room after writes, without outrunning the room's limit on `campaign-copy` (a burst of 4,
 * then one every five seconds). Writes come in bursts (a fold, then the between-game steps), so a write waits `QUIET_MS`
 * for the next one, and two sends are never closer than `MIN_GAP_MS`. Only the newest run waits; an older one is dropped.
 * Pure: the clock and the timers are injected.
 */
import type { CampaignRecord } from "../engine/campaign-storage.js";

export const QUIET_MS = 800;
export const MIN_GAP_MS = 5000;

export interface CopySenderDeps {
  /** False: the room could not take it now (not connected); the record keeps waiting for `retry`. */
  readonly send: (record: CampaignRecord) => boolean;
  readonly now: () => number;
  readonly after: (ms: number, run: () => void) => () => void;
}

export interface CopySender {
  /** Queues `record` (replacing any waiting one for the same run) and sends it when the room will take it. */
  push(record: CampaignRecord): void;
  /** Tries again the record a failed send left waiting (the room is connected again). */
  retry(): void;
  /** Drops what is waiting (the room is gone or its campaign cleared). */
  cancel(): void;
}

export function createCopySender(deps: CopySenderDeps): CopySender {
  let waiting: CampaignRecord | null = null;
  let cancelTimer: (() => void) | null = null;
  let lastSent = Number.NEGATIVE_INFINITY;

  const fire = (): void => {
    cancelTimer = null;
    const record = waiting;
    waiting = null;
    if (!record) return;
    if (deps.send(record)) lastSent = deps.now();
    // A refused send keeps the record: nothing was sent, so nothing is lost, and `retry` sends it once connected.
    else waiting = record;
  };

  return {
    push(record) {
      // A stale write never replaces a newer one that is waiting (writes of one run arrive in revision order).
      if (waiting && waiting.id === record.id && (record.revision ?? 0) < (waiting.revision ?? 0)) return;
      waiting = record;
      cancelTimer?.();
      cancelTimer = deps.after(Math.max(QUIET_MS, lastSent + MIN_GAP_MS - deps.now()), fire);
    },
    retry() {
      if (!waiting || cancelTimer) return;
      cancelTimer = deps.after(Math.max(0, lastSent + MIN_GAP_MS - deps.now()), fire);
    },
    cancel() {
      waiting = null;
      cancelTimer?.();
      cancelTimer = null;
    },
  };
}
