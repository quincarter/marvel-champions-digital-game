import { roomServiceUrl } from "../../platform/room-server.js";
import { seatElsewhereRoom } from "../../platform/seat-identity.js";
import { syncServiceUrl } from "../../save-data/transfer-config.js";
import type { RecentRoom } from "../../view/online-model.js";

/**
 * The room to offer Continue here for (#886): one the player's other device holds a seat in, on the official room server
 * (the one this page uses now), unless this device hosted it (its own Rejoin row is right then). Null: no card.
 */
export function seatOfferRoom(recent: readonly RecentRoom[]): string | null {
  const code = seatElsewhereRoom();
  const official = syncServiceUrl();
  if (!code || !official || roomServiceUrl() !== official) return null;
  return recent.some((room) => room.code === code && room.role === "host") ? null : code;
}
