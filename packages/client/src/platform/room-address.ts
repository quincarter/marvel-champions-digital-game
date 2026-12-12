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

/** Which server the addressed room is on, in this tab's storage: a reload goes back there, not to the one in use (#1456). */
const SERVER_KEY = "mc-room-address-server";

function keepRoomServer(code: string, server: string | null): void {
  // Every room state comes through here; only a new room or server is written.
  if (server !== null && roomAddressServer(code) === server) return;
  try {
    globalThis.sessionStorage?.setItem(SERVER_KEY, JSON.stringify({ code, server }));
  } catch {
    // Storage blocked: a reload asks the server in use.
  }
}

/** The server the room `code` was on before a reload, or undefined when this tab does not know. */
export function roomAddressServer(code: string): string | undefined {
  try {
    const kept: unknown = JSON.parse(globalThis.sessionStorage?.getItem(SERVER_KEY) ?? "null");
    if (typeof kept !== "object" || kept === null) return undefined;
    const { code: of, server } = kept as { code?: unknown; server?: unknown };
    return of === code && typeof server === "string" ? server : undefined;
  } catch {
    return undefined;
  }
}

/** The room was left only to come back with its server's password: leaving it does not take it out of the address. */
let held = false;

/**
 * Called before leaving the room `code` (null: it never said) to ask for its server's password. A reload meanwhile, on a
 * phone that went to fetch the password say, still goes back to the room. Over once a room answers, or on
 * `clearRoomAddress` (the player leaves Play online).
 */
export function holdRoomAddress(
  code: string | null,
  location: ReceiveLinkLocation | undefined = globalThis.location,
): void {
  const named = roomLinkOf(location);
  held = named !== null && (code === null || named === code);
}

/** Takes `?room=` out of the address (no new history entry); everything else stays. */
export function clearRoomAddress(
  location: ReceiveLinkLocation | undefined = globalThis.location,
  history: ReceiveLinkHistory | undefined = globalThis.history,
): void {
  held = false;
  clearPlaceParam("room", location, history);
}

/**
 * Keeps the address in step with the room's state: the code while this device is in a room (connecting, connected or
 * reconnecting, once the room has a code), nothing once it is left or over. A room that has no code yet leaves the
 * address as it is, so a reload that is still rejoining keeps its `?room=` until the room answers.
 */
export function syncRoomAddress(
  state: Pick<RoomState, "role" | "connection" | "code" | "server"> & Partial<Pick<RoomState, "problem">>,
  location: ReceiveLinkLocation | undefined = globalThis.location,
  history: ReceiveLinkHistory | undefined = globalThis.history,
): void {
  // The server only wants its password: the room is still there, and a reload goes back to it after asking.
  if (state.connection === "ended" && state.problem === "password") return;
  if (held && state.role === "none") return;
  if (state.role === "none" || state.connection === "ended" || state.connection === "idle") {
    clearRoomAddress(location, history);
  } else if (state.code) {
    held = false;
    writeRoomAddress(state.code, location, history);
    if (state.server !== undefined) keepRoomServer(state.code, state.server);
  }
}
