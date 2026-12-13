/**
 * Opening a live game's watch link (issue #876): `#watch=<roomId>`, or `#watch=<roomId>.<table>` for an Epic room's
 * other tables (#1021) (what the host shares, `watchLinkOf` in
 * `live-publisher.ts`) or `?watching=<roomId>`, read at startup the way `#replay=` is (`replay/replay-link.ts`). An incoming
 * `#watch=` is converted to `?watching=` on arrival, and the parameter stays in the address while the game is being
 * watched, so a reload (on purpose or by accident) opens the watch again instead of dropping to Title. It is removed when
 * the watch is left (`clearWatchAddress`: Title, and leaving the replay) or when the link names no room.
 *
 * A game on a self-hosted server names it after the room (#1456): `#watch=<roomId>&server=<address>`, and
 * `marvelchampions://watch/<roomId>?server=...` the same way. A link without one is the official server's.
 */
import { FIRST_TABLE, ROOM_ID_PATTERN, TABLE_ID_PATTERN } from "@mc/sync-worker/room-protocol";
import type { ReceiveLinkHistory, ReceiveLinkLocation } from "../save-data/receive-link.js";
import { clearPlaceParam, paramOf, setPlaceParam } from "../platform/address-params.js";
import { appWatchLinkOf } from "../platform/app-links.js";
import { OFFICIAL_SERVER, serverInLink, splitLinkServer, withServer } from "./link-server.js";

/** The game a link names: the room id, then `.<table>` when it names another table than the first. */
export interface WatchLink {
  readonly target: string;
  /** The base URL of the self-hosted server it is on; null for the official one. */
  readonly server: string | null;
}

/** A watch link's target split into its room and table (the first table when the link names none). */
export function parseWatchTarget(target: string): { readonly roomId: string; readonly table: string } | null {
  const dot = target.indexOf(".");
  const roomId = dot < 0 ? target : target.slice(0, dot);
  const table = dot < 0 ? FIRST_TABLE : target.slice(dot + 1);
  if (!ROOM_ID_PATTERN.test(roomId) || !TABLE_ID_PATTERN.test(table)) return null;
  return { roomId, table };
}

/** A link's value after `watch=`, or null when it names no room or a bad server. */
export function parseWatchLink(value: string): WatchLink | null {
  const link = splitLinkServer(value);
  if (!link) return null;
  let target: string;
  try {
    target = decodeURIComponent(link.room);
  } catch {
    return null;
  }
  if (!parseWatchTarget(target)) return null;
  return { target, server: link.server === OFFICIAL_SERVER ? null : link.server };
}

/** The value `parseWatchLink` reads back. */
export const watchLinkValue = ({ target, server }: WatchLink): string => (server ? withServer(target, server) : target);

/** The desktop app's link for the same game. */
export const watchAppLinkOf = ({ target, server }: WatchLink): string =>
  appWatchLinkOf(target, server && serverInLink(server));

/** What a watch link holds: its game, `"invalid"` for a link that names no room, or null when there is none. */
export function takeWatchLink(
  location: ReceiveLinkLocation = globalThis.location,
  history: ReceiveLinkHistory = globalThis.history,
): WatchLink | "invalid" | null {
  const hash = /^#?watch=(.*)$/.exec(location.hash);
  // The shared link's hash form: dropped from the address and kept as the query form below.
  if (hash) history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  const value = hash ? (hash[1] ?? "") : paramOf("watching", location);
  if (value === null) return null;
  const bare = { hash: "", pathname: location.pathname, search: location.search };
  const link = parseWatchLink(value);
  if (!link) {
    clearPlaceParam("watching", bare, history);
    return "invalid";
  }
  if (hash) setPlaceParam("watching", watchLinkValue(link), bare, history);
  return link;
}

/** Takes `?watching=` out of the address (no new history entry); everything else stays. */
export function clearWatchAddress(
  location: ReceiveLinkLocation | undefined = globalThis.location,
  history: ReceiveLinkHistory | undefined = globalThis.history,
): void {
  clearPlaceParam("watching", location, history);
}
