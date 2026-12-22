/**
 * The online screens' one ask of device sync: a fresh look at what the player's other devices wrote about their seats, "You
 * have a seat in room ABC123" (#886) and the hero they last played in a campaign (#1481). Nothing happens on a device with no
 * sync identity (no import, no request). What it brings in comes back through `onSyncApplied` too, for a look that took
 * longer than this waits. The request itself is the sync service's: this never fetches.
 */
import type { SeatLook } from "../live/campaign-resume-wiring.js";
import type { SyncStatusStore } from "../sync/sync-status.js";
import { hasSyncIdentity } from "./seat-identity.js";

/** A sync newer than this is fresh enough for the Play online page: opening it again and again does not ask again. */
export const SEAT_LOOK_FRESH_MS = 30_000;

/**
 * `off` without a sync identity, `ready` once this device is up to date, `failed` when the sync did not go through, `late` when sync
 * is not up yet or took longer than the few seconds the sync service gives it. After the last two, what it brings may still
 * come: `onCaughtUp` is called once a sync has finished, also when it brought nothing. Never rejects.
 *
 * With `onCaughtUp` it always looks: a hero is asked for by the answer, and the player may have changed devices just now.
 */
export async function askSyncForSeat(now: () => number = Date.now, onCaughtUp?: () => void): Promise<SeatLook> {
  if (!hasSyncIdentity()) return "off";
  try {
    const { syncService } = await import("../sync/sync-wiring.js");
    const service = syncService();
    const askedAt = now();
    const behind = (look: "failed" | "late"): SeatLook => {
      if (onCaughtUp) whenSynced(service.status, askedAt, onCaughtUp);
      return look;
    };
    if (!service.isOn()) return behind("late");
    const { state, lastSyncedAt } = service.status.get();
    // A run already going is joined, not repeated.
    const fresh = state !== "syncing" && lastSyncedAt !== null && askedAt - lastSyncedAt < SEAT_LOOK_FRESH_MS;
    if (fresh && !onCaughtUp) return "ready";
    const result = await service.syncBeforeResume("");
    if (result === "synced") return "ready";
    return behind(result === "failed" ? "failed" : "late");
  } catch {
    // The look is a courtesy: what it is for arrives with the next sync of its own.
    return "failed";
  }
}

/** Calls `run` once, when a sync has finished at or after `since`. */
function whenSynced(status: SyncStatusStore, since: number, run: () => void): void {
  let done = false;
  let stop: (() => void) | null = null;
  // The store calls a new listener at once, before `stop` is known.
  stop = status.subscribe(({ state, lastSyncedAt }) => {
    if (done || state === "syncing" || lastSyncedAt === null || lastSyncedAt < since) return;
    done = true;
    stop?.();
    run();
  });
  if (done) stop();
}
