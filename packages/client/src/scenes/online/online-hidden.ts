/**
 * What the player hid from Live now, read for the server in use (#1598): a hidden room is kept by its real server
 * (`official`, or the self-hosted server's host), so the setting has to be known whenever the hidden list is read.
 */
import { liveHidden, type HiddenRoomRef, type LiveHidden } from "../../platform/live-hidden.js";
import { roomServerSetting } from "../../platform/room-server.js";
import { roomServerHostOf } from "../../view/settings-rows.js";

/** The self-hosted server in use ("" for the official one). */
export const liveServerHost = (): string => roomServerHostOf(roomServerSetting());

/** Reads the hidden rooms and hosts; with `listed` (a real list's rooms) a hidden room seen there has its stamp renewed. */
export function currentLiveHidden(listed?: readonly HiddenRoomRef[]): LiveHidden {
  return liveHidden(undefined, Date.now(), { serverHost: liveServerHost(), ...(listed ? { listed } : {}) });
}
