import type { CampaignMap } from "./campaign-map.js";
import { GMW_MAP } from "./gmw.js";

export const CAMPAIGN_MAPS: Readonly<Record<string, CampaignMap>> = { gmw: GMW_MAP };

/** The campaign's map, or null for one that has none yet. */
export function campaignMapOf(campaignId: string): CampaignMap | null {
  return CAMPAIGN_MAPS[campaignId] ?? null;
}
