/**
 * Play online's one ask of device sync (#886): a fresh look for "You have a seat in room ABC123", which another device of
 * the player wrote. Nothing happens on a device with no sync identity (no import, no request), and the answer, if it brings
 * the seat in, comes back through `onSyncApplied`. The request itself is the sync service's: this never fetches.
 */
import { hasSyncIdentity } from "../../platform/seat-identity.js";

/** A sync newer than this is fresh enough: opening the page again and again does not ask again. */
export const SEAT_LOOK_FRESH_MS = 30_000;

export async function askSyncForSeat(now: () => number = Date.now): Promise<void> {
  if (!hasSyncIdentity()) return;
  try {
    const { syncService } = await import("../../sync/sync-wiring.js");
    const service = syncService();
    if (!service.isOn()) return;
    const { state, lastSyncedAt } = service.status.get();
    if (state === "syncing" || (lastSyncedAt !== null && now() - lastSyncedAt < SEAT_LOOK_FRESH_MS)) return;
    await service.syncBeforeResume("");
  } catch {
    // The look is a courtesy: the beacon arrives with the next sync of its own.
  }
}
