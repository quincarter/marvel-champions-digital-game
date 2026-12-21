/**
 * The rooms this device hosted or joined lately (issue #880), for Play online's "Live now" panel: a short list in local
 * storage, newest first, forgotten once older than a room lives or once the room is known to be over. A host
 * leaving closes its room, so a hosted room is listed in one case alone: the host stopped trying to get back in for now
 * (`keepHostedRoom`). Only the code and what the device did; no names, tokens or links.
 */
import { ROOM_IDLE_MS } from "@mc/sync-worker/room-protocol";
import { roomServiceUrlOf } from "../live/room-server.js";
import { appSession } from "../session.js";
import { onCurrentServer, serverStampFor, type ServerStamped } from "../live/room-server-scope.js";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import type { RecentListEntry, RecentRoom } from "../view/online-model.js";

const KEY = "mc-recent-rooms";
export const RECENT_ROOMS_MAX = 6;

/** Problems that say the room is over: a remembered code for it is no use any more. */
const ROOM_OVER: ReadonlySet<string> = new Set([
  "not-found",
  "gone",
  "closed-ended",
  "closed-idle",
  "closed-disabled",
  "closed-host",
  "closed-admin",
  // Taken out of the room by its host or server (#1598), told on the socket or on a refused rejoin: no Rejoin row to offer.
  "removed",
]);
/** A remembered room with the room server it was on (#1395); absent means the official server. */
type StoredRoom = RecentRoom & ServerStamped;
/** Which server the list is for: rooms of another room server are kept in storage but not shown. */
export interface RoomScope {
  readonly current: string | null;
  readonly official: string | null;
}
/** Read from the setting directly: `platform/room-server.ts` pulls in the live-watch worker, which a list has no use for. */
const nowScope = (): RoomScope => {
  const official = syncServiceUrl();
  try {
    return { current: roomServiceUrlOf(appSession().settings.roomServer, official), official };
  } catch {
    // No session (a test, or a worker): the official server.
    return { current: official, official };
  }
};

/** The scope of work made on `server` (the session's, when known), else of the setting now. */
const scopeFor = (server: string | null | undefined): RoomScope => {
  const now = nowScope();
  return server === undefined ? now : { current: server, official: now.official };
};

export const roomIsOver = (problem: string | null): boolean => problem !== null && ROOM_OVER.has(problem);

/** The list from storage; with a `scope`, only the rooms of that server. */
export function recentRoomsFrom(raw: string | null, now: number, scope?: RoomScope): RecentRoom[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (r): r is StoredRoom =>
          typeof r === "object" &&
          r !== null &&
          typeof r.code === "string" &&
          (r.role === "guest" || r.role === "host") &&
          typeof r.at === "number" &&
          now - r.at < ROOM_IDLE_MS &&
          (r.server === undefined || typeof r.server === "string") &&
          (!scope || onCurrentServer(r.server, scope.current, scope.official)),
      )
      .slice(0, RECENT_ROOMS_MAX);
  } catch {
    return [];
  }
}

export function withRecentRoom(list: readonly StoredRoom[], room: StoredRoom): StoredRoom[] {
  return [room, ...list.filter((r) => r.code !== room.code || r.server !== room.server)].slice(0, RECENT_ROOMS_MAX);
}

/** Every stored room, whichever server it was on (what a write must keep). */
const allRooms = (now: number): StoredRoom[] => {
  try {
    return recentRoomsFrom(globalThis.localStorage?.getItem(KEY) ?? null, now) as StoredRoom[];
  } catch {
    return [];
  }
};

/** The rooms of the room server in use now (#1395). Not the stored address: a row's `server` says which list it is from. */
export function recentRooms(now = Date.now()): RecentRoom[] {
  const scope = nowScope();
  return allRooms(now)
    .filter((r) => onCurrentServer(r.server, scope.current, scope.official))
    .map(({ code, role, at }) => ({ code, role, at }));
}

/** Both servers' rooms in one list, newest first, each saying where it was (#1456): the official one and the one in use. */
export function recentRoomsOfBoth(now = Date.now()): RecentListEntry[] {
  const { current, official } = nowScope();
  return allRooms(now).flatMap(({ code, role, at, server }): RecentListEntry[] => {
    if (onCurrentServer(server, official, official)) return [{ code, role, at, server: "official" }];
    return onCurrentServer(server, current, official) ? [{ code, role, at, server: "custom" }] : [];
  });
}

/**
 * This device is in the room. A host's is not listed, and no longer is if it was: leaving it from here on closes it.
 * `server` is the room server the session used (`RoomState.server`); absent: the setting now.
 */
export function rememberRoom(code: string, role: "host" | "guest", now = Date.now(), server?: string | null): void {
  if (role === "host") forgetRoom(code, now, server);
  else listRoom(code, role, now, server);
}

/** A host that could not get back into its room for now: its row leads back to it as the host. */
export function keepHostedRoom(code: string, now = Date.now(), server?: string | null): void {
  listRoom(code, "host", now, server);
}

/** Whether the room's row is one this device is the host of. */
export function isHostedRoom(code: string, now = Date.now(), server?: string | null): boolean {
  const scope = scopeFor(server);
  return allRooms(now).some(
    (r) => r.code === code && r.role === "host" && onCurrentServer(r.server, scope.current, scope.official),
  );
}

/** Whether this device is still the host of any room on `server`. */
export function hostsRoomOn(server: string, now = Date.now()): boolean {
  const scope = scopeFor(server);
  return allRooms(now).some((r) => r.role === "host" && onCurrentServer(r.server, scope.current, scope.official));
}

function listRoom(code: string, role: "host" | "guest", now: number, server: string | null | undefined): void {
  const scope = scopeFor(server);
  try {
    globalThis.localStorage?.setItem(
      KEY,
      JSON.stringify(
        withRecentRoom(allRooms(now), { code, role, at: now, ...serverStampFor(scope.current, scope.official) }),
      ),
    );
  } catch {
    // Storage full or blocked: the list is a convenience.
  }
}

/** Forgets a room (it closed, or no longer exists). */
export function forgetRoom(code: string, now = Date.now(), server?: string | null): void {
  try {
    const scope = scopeFor(server);
    const kept = allRooms(now).filter(
      (r) => r.code !== code || !onCurrentServer(r.server, scope.current, scope.official),
    );
    globalThis.localStorage?.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Storage blocked: the list is a convenience.
  }
}
