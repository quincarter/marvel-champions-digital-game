import type { RoomHostNoticeModel } from "../../../view/host-notice-model.js";

export type { RoomHostNoticeModel };

/** The notice's properties. */
export interface McRoomHostNoticeProps {
  model: RoomHostNoticeModel | null;
}

/** What a press on one of the notice's buttons says. */
export interface RoomHostNoticeDetail {
  readonly action: "claim" | "decline";
}

/** The event name a button press is raised as. */
export const ROOM_HOST_NOTICE_EVENT = "mc-room-host-notice";

/** Whole seconds left until `claimsFrom` (ms on the device clock), never below 0; null with no deadline. */
export function secondsUntil(claimsFrom: number | null, now: number): number | null {
  if (claimsFrom === null) return null;
  return Math.max(0, Math.ceil((claimsFrom - now) / 1000));
}
