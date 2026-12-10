import type { LobbyCampaignModel } from "../room-lobby.types.js";

export type { LobbyCampaignModel };

/** The campaign banner's properties. */
export interface McLobbyCampaignProps {
  model: LobbyCampaignModel | null;
}
