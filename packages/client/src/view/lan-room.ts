/**
 * Whether a room is a LAN room (#956): one on a small password-less server the host's desktop app runs on the local network.
 * Its server is on the player's own network and is not the one they chose in settings (that one is just their own server).
 */
import { onOwnNetwork } from "../live/own-network.js";
import { roomServiceUrl } from "../platform/room-server.js";
import type { RoomState } from "../live/room-state.js";

const bare = (url: string): string => url.replace(/\/+$/, "");

/** `chosen` is the server the player chose (`roomServiceUrl()`); a test passes its own. */
export function isLanRoom(room: Pick<RoomState, "server">, chosen: string | null = roomServiceUrl()): boolean {
  const server = room.server ?? null;
  if (server === null || !onOwnNetwork(server)) return false;
  return chosen === null || bare(chosen) !== bare(server);
}
