/**
 * The room in the address (issue #880, reload rejoin): while this device is in a room, as host or guest, in its lobby or
 * its game, the address carries `?room=<CODE>`, so a refresh (on purpose or by accident) comes back to the same room
 * instead of to Title. It is set with `replaceState` (`address-params.ts`: no history entry, other parameters kept) and
 * removed when the room is left or over. The opposite of `#join=`, which is read once and converted.
 *
 * Only the code is in the address (it is already the thing a player shares); host and seat tokens stay in the worker's
 * IndexedDB (`live/live-room-store.ts`, `live/room-seat-store.ts`).
 */
import type { RoomState } from "../live/room-state.js";
import type { ReceiveLinkHistory, ReceiveLinkLocation } from "../save-data/receive-link.js";
import { parseJoinTarget } from "../live/room-socket.js";
import { clearPlaceParam, paramOf, setPlaceParam } from "./address-params.js";

/** The room code the address names, or null (no `?room=`, or one that is not a room code). Does not clear it. */
export function roomLinkOf(location: ReceiveLinkLocation | undefined = globalThis.location): string | null {
  const raw = paramOf("room", location);
  if (raw === null) return null;
  const target = parseJoinTarget(raw);
  return target && "code" in target ? target.code : null;
}

/** Puts `?room=<code>` in the address (no new history entry). */
export function writeRoomAddress(
  code: string,
  location: ReceiveLinkLocation | undefined = globalThis.location,
  history: ReceiveLinkHistory | undefined = globalThis.history,
): void {
  setPlaceParam("room", code, location, history);
}

/**
 * Which server the addressed room is on, and whether this device is its host, in this tab's storage: a reload goes back
 * there, not to the one in use (#1456), and knows the room is its own before the worker has looked.
 */
const SERVER_KEY = "mc-room-address-server";

interface KeptRoom {
  readonly code: string;
  readonly server: string | null;
  readonly host: boolean;
}

function keptRoom(code: string): KeptRoom | null {
  try {
    const kept: unknown = JSON.parse(globalThis.sessionStorage?.getItem(SERVER_KEY) ?? "null");
    if (typeof kept !== "object" || kept === null) return null;
    const { code: of, server, host } = kept as { code?: unknown; server?: unknown; host?: unknown };
    return of === code ? { code, server: typeof server === "string" ? server : null, host: host === true } : null;
  } catch {
    return null;
  }
}

function keepRoom(room: KeptRoom): void {
  // Every room state comes through here; only a change is written.
  const kept = keptRoom(room.code);
  if (kept && kept.server === room.server && kept.host === room.host) return;
  try {
    globalThis.sessionStorage?.setItem(SERVER_KEY, JSON.stringify(room));
  } catch {
    // Storage blocked: a reload asks the server in use.
  }
}

/** The server the room `code` was on before a reload, or undefined when this tab does not know. */
export function roomAddressServer(code: string): string | undefined {
  return keptRoom(code)?.server ?? undefined;
}

/** Whether this device was the host of the room `code` before a reload, as far as this tab knows. */
export function roomAddressHost(code: string): boolean {
  return keptRoom(code)?.host ?? false;
}

/** Takes `?room=` out of the address (no new history entry); everything else stays. */
export function clearRoomAddress(
  location: ReceiveLinkLocation | undefined = globalThis.location,
  history: ReceiveLinkHistory | undefined = globalThis.history,
): void {
  clearPlaceParam("room", location, history);
}

let roomSeen = false;

/** Whether this device has been in a room since the page started. */
export const hadRoom = (): boolean => roomSeen;

/**
 * Keeps the address in step with the room's state: the code while this device is in a room (connecting, connected or
 * reconnecting, once the room has a code), nothing once it is left or over. A room that has no code yet leaves the
 * address as it is, so a reload that is still rejoining keeps its `?room=` until the room answers.
 */
export function syncRoomAddress(
  state: Pick<RoomState, "role" | "connection" | "code" | "server">,
  location: ReceiveLinkLocation | undefined = globalThis.location,
  history: ReceiveLinkHistory | undefined = globalThis.history,
): void {
  if (state.role === "none" || state.connection === "ended" || state.connection === "idle") {
    clearRoomAddress(location, history);
  } else if (state.code) {
    roomSeen = true;
    writeRoomAddress(state.code, location, history);
    if (state.server !== undefined) keepRoom({ code: state.code, server: state.server, host: state.role === "host" });
  }
}
