import type { CampaignMap } from "./campaign-map.js";
import { GMW_MAP } from "./gmw.js";
import { SM_MAP } from "./sm.js";
import { TRORS_MAP } from "./trors.js";

export const CAMPAIGN_MAPS: Readonly<Record<string, CampaignMap>> = {
  trors: TRORS_MAP,
  gmw: GMW_MAP,
  sm: SM_MAP,
};

/** The campaign's map, or null for one that has none yet. */
export function campaignMapOf(campaignId: string): CampaignMap | null {
  return CAMPAIGN_MAPS[campaignId] ?? null;
}
