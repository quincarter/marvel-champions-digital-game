/**
 * Opening a room's join link (issue #880): `#join=<code or room id>`, read once at startup the way `#watch=` is
 * (`watch-link.ts`) and cleared from the address. The link itself comes from `RoomState.link`. The desktop and phone
 * apps' `marvelchampions://join/<code>` link reads the same way through `joinLinkOf`.
 *
 * A room on a self-hosted server (#1456) names it after the room: `#join=<code>&server=<address>`, and
 * `marvelchampions://join/<code>?server=<address>`. A link with no server is the official one's, or an older host's.
 */
import type { ReceiveLinkHistory, ReceiveLinkLocation } from "../save-data/receive-link.js";
import { appJoinLinkOf } from "../platform/app-links.js";
import { normalizeRoomServer } from "./room-server.js";
import { parseJoinTarget } from "./room-socket.js";

/** The room a link names, and the base URL of the self-hosted server it is on (null: the link names none). */
export interface JoinLink {
  readonly target: string;
  readonly server: string | null;
}

/** The text a join call takes (a code in capitals, or a room id), or null when `text` names neither. */
export function joinTargetOf(text: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    return null;
  }
  const target = parseJoinTarget(decoded);
  if (!target) return null;
  return "code" in target ? target.code : target.roomId;
}

/** The address as a link carries it: `https://` goes without saying (`normalizeRoomServer` puts it back). */
const serverInLink = (server: string): string => server.replace(/^https:\/\//, "");

/** A link's value after `join=` (`ABC234`, `ABC234&server=rooms.example.com`), or null when it names no room or a bad server. */
export function joinLinkOf(value: string): JoinLink | null {
  const [room = "", ...rest] = value.split("&");
  const target = joinTargetOf(room);
  if (!target) return null;
  const named = rest.find((part) => part.startsWith("server="));
  if (named === undefined) return { target, server: null };
  let server: string | null;
  try {
    server = normalizeRoomServer(decodeURIComponent(named.slice("server=".length)));
  } catch {
    return null;
  }
  return server ? { target, server } : null;
}

/** The value `joinLinkOf` reads back, for `#join=`. */
export function joinLinkValue({ target, server }: JoinLink): string {
  return `${encodeURIComponent(target)}${server ? `&server=${encodeURIComponent(serverInLink(server))}` : ""}`;
}

/** The link to copy for a room: `link` as the room made it, with the server added unless it is the official one. */
export function shareableJoinLink(link: string, server: string | null | undefined, official: string | null): string {
  if (!server || server === official) return link;
  return `${link}&server=${encodeURIComponent(serverInLink(server))}`;
}

/** What a `#join=` hash holds: a room for `joinRoom`, `"invalid"` for a link that names no room, or null when none. */
export function takeJoinLink(
  location: ReceiveLinkLocation = globalThis.location,
  history: ReceiveLinkHistory = globalThis.history,
): JoinLink | "invalid" | null {
  const match = /^#?join=(.*)$/.exec(location.hash);
  if (!match) return null;
  history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  return joinLinkOf(match[1] ?? "") ?? "invalid";
}

/**
 * The desktop app link for a join link, or null when the page should just join: the link names no room, or this is
 * not the web version on a desktop browser (phones and the apps themselves go straight to joining).
 */
export function joinAppLinkOf(link: JoinLink | "invalid" | null, offersApp: boolean): string | null {
  return link && link !== "invalid" && offersApp
    ? appJoinLinkOf(link.target, link.server && serverInLink(link.server))
    : null;
}

/**
 * Puts the join link back on the address while the desktop prompt is up (`takeJoinLink` cleared it): a reload on the
 * prompt reads it again instead of dropping the player on Title with the room lost.
 */
export function holdJoinLink(
  link: JoinLink,
  location: ReceiveLinkLocation = globalThis.location,
  history: ReceiveLinkHistory = globalThis.history,
): void {
  history.replaceState(history.state, "", `${location.pathname}${location.search}#join=${joinLinkValue(link)}`);
}

/** Takes a held join link off the address once the player has chosen (Continue in the browser). */
export function releaseJoinLink(
  location: ReceiveLinkLocation = globalThis.location,
  history: ReceiveLinkHistory = globalThis.history,
): void {
  if (/^#?join=/.test(location.hash)) {
    history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  }
}
