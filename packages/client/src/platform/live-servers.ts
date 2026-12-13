/**
 * Which room servers "Live now" lists (issue #1456). Normally the one in use. A player on a self-hosted server can also
 * list the official server's rooms, in one list, newest first; each room then says which server it is on, and joining
 * one uses that server for that room alone (`joinRoom`), so the saved setting never moves.
 */
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { appSession } from "../session.js";
import type { LiveListEntry, LivePing, LiveServer } from "../view/online-model.js";
import { liveRoomsSocketDeps, watchLiveRooms } from "./live-rooms-socket.js";
import { fetchLiveRooms, type LiveRoomsPoll } from "./live-rooms.js";
import { roomServerLeave, roomServiceUrl, usesCustomRoomServer } from "./room-server.js";

/** Whether there are two servers to mix: a self-hosted one in use, and an official one in this build that is another. */
export function canMixLiveServers(): boolean {
  const official = syncServiceUrl();
  return usesCustomRoomServer() && official !== null && roomServiceUrl() !== official;
}

/** Whether Live now lists both servers' rooms. */
export function mixesLiveServers(): boolean {
  return canMixLiveServers() && appSession().settings.liveBothServers;
}

export function setMixLiveServers(on: boolean): void {
  const session = appSession();
  if (session.settings.liveBothServers !== on) session.settings = { ...session.settings, liveBothServers: on };
}

/** The base URL of a row's server; a row that names none is on the one in use. */
export function liveServerUrl(server: LiveServer | undefined): string | null {
  return server === "official" ? syncServiceUrl() : roomServiceUrl();
}

/** The servers to list: both when mixed, else the one in use, which then needs no name. */
export function liveServers(): readonly (LiveServer | undefined)[] {
  return mixesLiveServers() ? ["official", "custom"] : [undefined];
}

/** One server's rooms, each saying where it is. */
const placed = (rooms: readonly LiveRoomEntry[], server: LiveServer | undefined): LiveListEntry[] =>
  server ? rooms.map((room) => ({ ...room, server })) : [...rooms];

/** Both servers' rooms as one list, newest first, as each server already sends its own. */
export function mixLiveRooms(lists: readonly (readonly LiveListEntry[])[]): LiveListEntry[] {
  return lists.length === 1 ? [...lists[0]!] : lists.flat().sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Asks every listed server once, for a count, and says what is known after each answer: a slow one holds nothing up. */
export function fetchListedRooms(onRooms: (rooms: LiveListEntry[]) => void): void {
  const servers = liveServers();
  const lists: LiveListEntry[][] = servers.map(() => []);
  servers.forEach((server, i) => {
    void fetchLiveRooms(liveServerUrl(server)).then((rooms) => {
      lists[i] = placed(rooms, server);
      onRooms(mixLiveRooms(lists));
    });
  });
}

/**
 * Watches every listed server over its own socket (`live-rooms-socket.ts`). Each keeps its own fallback and retries, so
 * one server that is down leaves the other's rooms on the list. A server at home that the app may not reach yet is asked
 * about here, as Play online opens or its server changes, and connected to once the player has answered.
 */
export function watchListedRooms(
  onRooms: (rooms: LiveListEntry[]) => void,
  onPings: (pings: LivePing[]) => void,
  /** Whether the self-hosted server wants its password (the official one has none). */
  onLocked?: (locked: boolean) => void,
): LiveRoomsPoll {
  const servers = liveServers();
  const lists: LiveListEntry[][] = servers.map(() => []);
  const pings: (number | null)[] = servers.map(() => null);
  const sources = servers.map((server, i) => {
    const url = liveServerUrl(server);
    const leave = roomServerLeave(url);
    let asking = leave !== null;
    const source = watchLiveRooms(
      (rooms) => {
        lists[i] = placed(rooms, server);
        onRooms(mixLiveRooms(lists));
      },
      liveRoomsSocketDeps(() => (asking ? null : url)),
      (ms) => {
        pings[i] = ms;
        onPings(servers.flatMap((of, n) => (pings[n] == null ? [] : [{ server: of, ms: pings[n] }])));
      },
      server === "official" ? undefined : onLocked,
    );
    void leave?.then(() => {
      asking = false;
      source.refresh();
    });
    return source;
  });
  return {
    stop: () => sources.forEach((source) => source.stop()),
    refresh: () => sources.forEach((source) => source.refresh()),
  };
}
