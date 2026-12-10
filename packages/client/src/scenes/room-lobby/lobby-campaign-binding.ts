/**
 * Loads the campaign room module once. Its load installs the synchronous binding (`campaign/room-binding.ts`) the campaign
 * screens read, so a host who rejoined a room that already plays a run (after a reload) must load it before the Briefing.
 * Dynamic, so single player and plain rooms never load it. A failed load is not remembered: the next call tries again.
 */
type CampaignRoom = typeof import("../../platform/campaign-room.js");
let loading: Promise<CampaignRoom> | null = null;

export function loadCampaignBinding(): Promise<CampaignRoom> {
  loading ??= import("../../platform/campaign-room.js").catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}
