/**
 * Quick match's ask (#1599): `GET /rooms/live/match` on each listed server answers the best open rooms for a scenario,
 * difficulty, mode and language, fullest first. Like the Live now fetch, every failure (offline, no service, a bad
 * answer, a timeout, a 400/429/503) is an empty list, never an error, and the browser does the network work off the
 * main thread. `matchCandidates` joins the servers' answers and drops what Quick match must not try: a room the player
 * hid, and campaign rooms (a campaign seat is the run's, never "any free seat").
 */
import {
  LIVE_MATCH_MAX,
  LIVE_MATCH_PATH,
  LIVE_MATCH_SKIP_MAX,
  liveMatchQuery,
  liveRoomKindOf,
  type LiveMatchAsk,
} from "@mc/sync-worker/room-directory-protocol";
import { CODE_ALPHABET } from "@mc/sync-worker/protocol";
import { LOBBY_CODE_LENGTH, type LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { SERVER_PLAYER_PATTERN } from "@mc/sync-worker/server-pass-protocol";
import { cutOffFrom } from "../live/own-network.js";
import { deviceRoomAccess, roomServerFetch } from "../live/room-access.js";
import { isLiveHidden, serverKeyOf, type LiveHidden } from "./live-hidden.js";
import { liveRoomsFromBody, type FetchLike } from "./live-rooms.js";
import { liveServers, liveServerUrl } from "./live-servers.js";
import type { LiveListEntry, LiveServer } from "../view/online-model.js";

const FETCH_TIMEOUT_MS = 8_000;

/** One server's best rooms for `ask`; empty on any failure. */
export async function fetchLiveMatch(
  baseUrl: string | null,
  ask: LiveMatchAsk,
  fetchFn: FetchLike = (url, init) => fetch(url, init),
): Promise<LiveRoomEntry[]> {
  if (!baseUrl || cutOffFrom(baseUrl)) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const { response } = await roomServerFetch(
      { fetch: fetchFn, access: deviceRoomAccess },
      baseUrl,
      `${LIVE_MATCH_PATH}?${liveMatchQuery(ask)}`,
      { signal: controller.signal },
    );
    if (!response.ok) return [];
    return liveRoomsFromBody(await response.json()).slice(0, LIVE_MATCH_MAX);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/** Fullest first (fewest free seats), then the newest: the order the server answers in, kept across two servers. */
const bestFirst = (a: LiveRoomEntry, b: LiveRoomEntry): number =>
  a.seatsTotal - a.seatsTaken - (b.seatsTotal - b.seatsTaken) || b.updatedAt - a.updatedAt;

export interface MatchDeps {
  /** The servers to ask: each a name (`undefined` is the one in use) and its address. */
  readonly servers: () => readonly { readonly server: LiveServer | undefined; readonly url: string | null }[];
  readonly fetchRooms: (url: string | null, ask: LiveMatchAsk) => Promise<LiveRoomEntry[]>;
  readonly hidden: (rooms: readonly LiveListEntry[]) => LiveHidden;
}

export const matchDeps = (hidden: MatchDeps["hidden"]): MatchDeps => ({
  servers: () => liveServers().map((server) => ({ server, url: liveServerUrl(server) })),
  fetchRooms: (url, ask) => fetchLiveMatch(url, ask),
  hidden,
});

/**
 * What the server may leave out for this player: the codes of the rooms they hid on that server and, on the official
 * server only (a self-hosted directory's host ids are its own say-so), the hosts they hid (newest first), at most
 * `LIVE_MATCH_SKIP_MAX` each. Only entries shaped as the server accepts are sent (a stored key can be anything, and a
 * malformed one would fail the whole ask). The client-side filter below stays as a backstop.
 */
const validCode = (code: string): boolean =>
  code.length === LOBBY_CODE_LENGTH && [...code].every((ch) => CODE_ALPHABET.includes(ch));

function skipsFor(server: LiveServer | undefined, hidden: LiveHidden): Pick<LiveMatchAsk, "skipCodes" | "skipHosts"> {
  const key = serverKeyOf(server, hidden.serverHost);
  const prefix = `${key}:`;
  const skipCodes = [...hidden.rooms]
    .filter((place) => place.startsWith(prefix))
    .map((place) => place.slice(prefix.length))
    .filter(validCode)
    .slice(0, LIVE_MATCH_SKIP_MAX);
  const skipHosts =
    key === "official"
      ? [...hidden.hosts.values()]
          .sort((a, b) => b.at - a.at)
          .map((host) => host.hostId)
          .filter((hostId) => SERVER_PLAYER_PATTERN.test(hostId))
          .slice(0, LIVE_MATCH_SKIP_MAX)
      : [];
  return { ...(skipCodes.length ? { skipCodes } : {}), ...(skipHosts.length ? { skipHosts } : {}) };
}

/** The rooms to try, best first, over every listed server. Each says its server when both are listed. */
export async function matchCandidates(ask: LiveMatchAsk, deps: MatchDeps): Promise<LiveListEntry[]> {
  const asked = deps.servers();
  const hiddenNow = deps.hidden([]);
  const lists = await Promise.all(
    asked.map(async ({ server, url }) => {
      const rooms = await deps.fetchRooms(url, { ...ask, ...skipsFor(server, hiddenNow) });
      return rooms.map((room): LiveListEntry => (server ? { ...room, server } : room));
    }),
  );
  const all = lists.flat();
  const hidden = deps.hidden(all);
  return all
    .filter((room) => liveRoomKindOf(room) !== "campaign" && !isLiveHidden(room, hidden))
    .sort(bestFirst)
    .slice(0, LIVE_MATCH_MAX);
}
