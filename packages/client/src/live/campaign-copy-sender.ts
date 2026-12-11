/**
 * Sends the host's run to the room after writes, without outrunning the room's limit on `campaign-copy` (a burst of 4,
 * then one every five seconds), and until the room has acknowledged it. Writes come in bursts (a fold, then the
 * between-game steps), so a write waits `QUIET_MS` for the next one, and two sends are never closer than `MIN_GAP_MS`.
 * Only the newest run is kept; an older one is dropped.
 *
 * A send is not a delivery: the room can refuse a copy (rate limit, a lobby that moved on) or the socket can drop it. The
 * room relays every accepted copy back to the host, so the copy counts as delivered only when `ack` hears an echo of the
 * run at a (stamp) revision at least the one sent; the ack compares stamp revs, which only rise within one line. Until then it is sent again after `MIN_GAP_MS`, at most `MAX_ATTEMPTS` times
 * (a newer write, or a reconnect, starts the count again). Pure: the clock and the timers are injected.
 */
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { campaignRevOf } from "./campaign-room.js";

export const QUIET_MS = 800;
export const MIN_GAP_MS = 5000;
export const MAX_ATTEMPTS = 5;

/**
 * What a send came to: `sent` (on its way; wait for the echo), `wait` (the room could not take it now, as when it is not
 * connected; `retry` sends it later) or `dropped` (nothing to send and nothing to keep: the run was unbound, or the copy
 * can never be accepted, as one over the size limit).
 */
export type CopySendResult = "sent" | "wait" | "dropped";

export interface CopySenderDeps {
  readonly send: (record: CampaignRecord) => CopySendResult;
  readonly now: () => number;
  readonly after: (ms: number, run: () => void) => () => void;
}

export interface CopySender {
  /** Queues `record` (replacing the one kept for the same run) and sends it when the room will take it. */
  push(record: CampaignRecord): void;
  /** Tries again the record a failed send left waiting (the room is connected again). */
  retry(): void;
  /** The room echoed the run's copy at `rev`: that revision, and every older one, is delivered. */
  ack(runId: string, rev: number): void;
  /** Drops what is kept (the room is gone or its campaign cleared). */
  cancel(): void;
}

export function createCopySender(deps: CopySenderDeps): CopySender {
  let current: CampaignRecord | null = null;
  let acked = false;
  let attempts = 0;
  let cancelTimer: (() => void) | null = null;
  let lastSent = Number.NEGATIVE_INFINITY;

  const schedule = (ms: number): void => {
    cancelTimer?.();
    cancelTimer = deps.after(Math.max(0, ms), fire);
  };
  const untilRoomTakes = (): number => lastSent + MIN_GAP_MS - deps.now();

  function fire(): void {
    cancelTimer = null;
    if (!current || acked) return;
    const outcome = deps.send(current);
    if (outcome === "dropped") {
      current = null;
      return;
    }
    // Not sent: nothing was lost, and `retry` sends it once the room can take it.
    if (outcome === "wait") return;
    lastSent = deps.now();
    attempts += 1;
    // The echo has `MIN_GAP_MS` to come before the same copy is sent again.
    if (attempts < MAX_ATTEMPTS) schedule(MIN_GAP_MS);
  }

  return {
    push(record) {
      // A stale write never replaces a newer one that is kept (writes of one run arrive in revision order).
      if (current && current.id === record.id && (record.revision ?? 0) < (current.revision ?? 0)) return;
      current = record;
      acked = false;
      attempts = 0;
      schedule(Math.max(QUIET_MS, untilRoomTakes()));
    },
    retry() {
      if (!current || acked || cancelTimer) return;
      attempts = 0;
      schedule(untilRoomTakes());
    },
    ack(runId, rev) {
      if (!current || current.id !== runId || rev < campaignRevOf(current)) return;
      acked = true;
      cancelTimer?.();
      cancelTimer = null;
    },
    cancel() {
      current = null;
      acked = false;
      cancelTimer?.();
      cancelTimer = null;
    },
  };
}
