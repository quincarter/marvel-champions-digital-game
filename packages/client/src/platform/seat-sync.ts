/**
 * The online screens' one ask of device sync: a fresh look at what the player's other devices wrote about their seats, "You
 * have a seat in room ABC123" (#886) and the hero they last played in a campaign (#1481). Nothing happens on a device with no
 * sync identity (no import, no request). What it brings in comes back through `onSyncApplied` too, for a look that took
 * longer than this waits. The request itself is the sync service's: this never fetches.
 */
import { hasSyncIdentity } from "./seat-identity.js";

/** A sync newer than this is fresh enough: opening the page again and again does not ask again. */
export const SEAT_LOOK_FRESH_MS = 30_000;

/** Resolves once this device is up to date, or after the few seconds the sync service gives it. Never rejects. */
export async function askSyncForSeat(now: () => number = Date.now): Promise<void> {
  if (!hasSyncIdentity()) return;
  try {
    const { syncService } = await import("../sync/sync-wiring.js");
    const service = syncService();
    if (!service.isOn()) return;
    const { state, lastSyncedAt } = service.status.get();
    // A run already going is joined, not repeated.
    if (state !== "syncing" && lastSyncedAt !== null && now() - lastSyncedAt < SEAT_LOOK_FRESH_MS) return;
    await service.syncBeforeResume("");
  } catch {
    // The look is a courtesy: what it is for arrives with the next sync of its own.
  }
}
