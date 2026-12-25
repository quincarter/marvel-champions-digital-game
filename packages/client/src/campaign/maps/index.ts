import { AOA_MAP } from "./aoa.js";
import { AOS_MAP } from "./aos.js";
import type { CampaignMap } from "./campaign-map.js";
import { FNE_MAP } from "./fne.js";
import { GMW_MAP } from "./gmw.js";
import { MOJO_MAP } from "./mojo.js";
import { MTS_MAP } from "./mts.js";
import { MUT_GEN_MAP } from "./mut-gen.js";
import { NEXT_EVOL_MAP } from "./next-evol.js";
import { SHADOWLAND_MAP } from "./shadowland.js";
import { SM_MAP } from "./sm.js";
import { TRORS_MAP } from "./trors.js";

export const CAMPAIGN_MAPS: Readonly<Record<string, CampaignMap>> = {
  trors: TRORS_MAP,
  gmw: GMW_MAP,
  mts: MTS_MAP,
  sm: SM_MAP,
  mut_gen: MUT_GEN_MAP,
  next_evol: NEXT_EVOL_MAP,
  aoa: AOA_MAP,
  aos: AOS_MAP,
  mojo: MOJO_MAP,
  fne: FNE_MAP,
  shadowland: SHADOWLAND_MAP,
};

/** The campaign's map, or null for one that has none yet. */
export function campaignMapOf(campaignId: string): CampaignMap | null {
  return CAMPAIGN_MAPS[campaignId] ?? null;
}
