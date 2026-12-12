import type { LobbySeatBannerModel } from "../room-lobby.types.js";

export type { LobbySeatBannerModel };

/** The seat banner's properties. */
export interface McLobbySeatBannerProps {
  model: LobbySeatBannerModel | null;
}
