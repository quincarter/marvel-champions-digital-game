/**
 * Where a syncing player's campaign seats are kept (#1481, `live/campaign-seat-memory.ts`): one `mc-*` entry that device sync
 * carries sealed, like every other. A device with no sync identity neither writes nor reads it and keeps going by its own copy
 * of the run.
 */
import {
  CAMPAIGN_SEATS_KEY,
  campaignSeatIn,
  nextCampaignSeats,
  type CampaignSeat,
} from "../live/campaign-seat-memory.js";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";
import { hasSyncIdentity } from "./seat-identity.js";

/** The seat a device of this player last held in `runId`, or null. */
export function syncedCampaignSeat(runId: string): CampaignSeat | null {
  if (!hasSyncIdentity()) return null;
  try {
    return campaignSeatIn(localStorage.getItem(CAMPAIGN_SEATS_KEY), runId);
  } catch {
    return null;
  }
}

/** This device holds hero `seatNumber` of `runId` now. False when nothing was kept: no sync identity, or no storage. */
export function rememberCampaignSeat(runId: string, seatNumber: number, now = Date.now()): boolean {
  if (!hasSyncIdentity()) return false;
  try {
    const next = nextCampaignSeats(localStorage.getItem(CAMPAIGN_SEATS_KEY), runId, seatNumber, now);
    if (next === null) return false;
    localStorage.setItem(CAMPAIGN_SEATS_KEY, next);
    notifySaveDataChanged("progress");
    return true;
  } catch {
    // Storage full or blocked: the player takes the hero by hand on the other device.
    return false;
  }
}
