import type { LobbyHostBannerModel } from "../room-lobby.types.js";

export type { LobbyHostBannerModel };

/** The host banner's properties. */
export interface McLobbyHostBannerProps {
  model: LobbyHostBannerModel | null;
}

/** Whole seconds left until `claimsFrom` (ms on the device clock), never below 0; null with no deadline. */
export function secondsUntil(claimsFrom: number | null, now: number): number | null {
  if (claimsFrom === null) return null;
  return Math.max(0, Math.ceil((claimsFrom - now) / 1000));
}
