/**
 * The live room list (issue #1392): Play online keeps a WebSocket open to the room directory while the page is up, so
 * listed rooms appear, fill up, start and drop off without a refresh.
 *
 * - The client opens `GET /rooms/live/ws` (a WebSocket upgrade). The directory answers at once with a `rooms` message
 *   holding the current list, then sends a fresh `rooms` message whenever the list changes (an upsert that changes an
 *   entry, a removal, an expiry). The list is small (at most `LIVE_LIST_MAX` entries), so every message carries the
 *   whole list rather than a diff.
 * - The client never needs to send anything. A `ping` text frame is answered with `pong` (handled by the runtime's
 *   auto-response, so a hibernating directory is not woken for it).
 * - The directory caps open sockets at `LIVE_SOCKET_MAX`; past the cap the upgrade is refused with 503 (429 past
 *   `LIVE_SOCKETS_PER_CLIENT` for one client address), and the client falls back to the one-shot
 *   `GET /rooms/live` poll.
 */
import { LIVE_LIST_MAX, parseLiveRoomEntry, type LiveRoomEntry } from "./room-protocol.js";

/** Most sockets one directory holds open at once. */
export const LIVE_SOCKET_MAX = 500;

/** Most sockets one client address may hold; past it the upgrade is refused with 429. */
export const LIVE_SOCKETS_PER_CLIENT = 4;

/** The path the client opens the socket on (relative to the sync service's base URL). */
export const LIVE_ROOMS_SOCKET_PATH = "/rooms/live/ws";

/** Keep-alive text the client may send; the directory answers `LIVE_PONG` without waking. */
export const LIVE_PING = "ping";
export const LIVE_PONG = "pong";

export interface LiveRoomsMessage {
  readonly type: "rooms";
  readonly rooms: readonly LiveRoomEntry[];
}

/** Far longer than `LIVE_LIST_MAX` rooms: a LAN game's server (#956) is anyone's, and must not make the game parse for ages. */
const LIVE_MESSAGE_MAX = 256 * 1024;

export function liveRoomsMessage(rooms: readonly LiveRoomEntry[]): LiveRoomsMessage {
  return { type: "rooms", rooms: rooms.slice(0, LIVE_LIST_MAX) };
}

/** A server message parsed and validated entry by entry, or null when it is not a `rooms` message. */
export function parseLiveRoomsMessage(text: string): LiveRoomsMessage | null {
  if (text.length > LIVE_MESSAGE_MAX) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null) return null;
  const { type, rooms } = raw as { type?: unknown; rooms?: unknown };
  if (type !== "rooms" || !Array.isArray(rooms)) return null;
  const out: LiveRoomEntry[] = [];
  for (const entry of rooms.slice(0, LIVE_LIST_MAX)) {
    const parsed = parseLiveRoomEntry(entry);
    if (parsed) out.push(parsed);
  }
  return { type: "rooms", rooms: out };
}
