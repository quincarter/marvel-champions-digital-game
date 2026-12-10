import type { RoomModeId } from "../../../view/room-mode-picker.js";

/**
 * Everything the game mode picker's elements say to the scene: one `mc-room-mode` event (bubbles and composed) whose
 * `detail` is one of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input.
 */
export const ROOM_MODE_EVENT = "mc-room-mode";

export type RoomModeEventDetail =
  /** A box tapped or pressed: that mode is the pick. */
  | { readonly type: "pick"; readonly mode: RoomModeId }
  /** A mouse over a box (or off it, `mode` null): its info shows first. */
  | { readonly type: "over"; readonly mode: RoomModeId | null }
  /** Play: hand the pick to the lobby. */
  | { readonly type: "play" }
  /** The run picker (Campaign mode): the host chose this run. */
  | { readonly type: "run"; readonly runId: string }
  /** Close, or a tap on the scrim. */
  | { readonly type: "cancel" };

export function roomModeEvent(detail: RoomModeEventDetail): CustomEvent<RoomModeEventDetail> {
  return new CustomEvent<RoomModeEventDetail>(ROOM_MODE_EVENT, { detail, bubbles: true, composed: true });
}

declare global {
  interface HTMLElementEventMap {
    "mc-room-mode": CustomEvent<RoomModeEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [ROOM_MODE_EVENT]: RoomModeEventDetail;
  }
}
