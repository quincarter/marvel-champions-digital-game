/**
 * Opening a room's join link (issue #880): `#join=<code or room id>`, read once at startup the way `#watch=` is
 * (`watch-link.ts`) and cleared from the address. The link itself comes from `RoomState.link`. The desktop and phone
 * apps' `marvelchampions://join/<code>` link reads the same way through `joinLinkOf`.
 *
 * The link names the room's server after the room (#1456): `#join=<code>&server=<address>` for a self-hosted one,
 * `&server=official` for the official one, and `marvelchampions://join/<code>?server=…` the same way. The two servers can
 * use the same code for different rooms, so the link has to say. One with no server is from an older version of the game.
 */
import type { ReceiveLinkHistory, ReceiveLinkLocation } from "../save-data/receive-link.js";
import { appJoinLinkOf } from "../platform/app-links.js";
import { OFFICIAL_SERVER, serverInLink, splitLinkServer, withOfficialServer, withServer } from "./link-server.js";
import { joinTextOf, parseJoinTarget } from "./room-socket.js";

/** The room a link names, and its server: a self-hosted one's base URL, `OFFICIAL_SERVER`, or null when it names none. */
export interface JoinLink {
  readonly target: string;
  readonly server: string | null;
}

/**
 * The text a join call takes (a code in capitals, with any claim code that moves a seat to this device, or a room id), or
 * null when `text` names neither.
 */
export function joinTargetOf(text: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    return null;
  }
  const target = parseJoinTarget(decoded);
  if (!target) return null;
  return "code" in target ? joinTextOf(target) : target.roomId;
}

/** A link's value after `join=` (`ABC234`, `ABC234&server=rooms.example.com`), or null when it names no room or a bad server. */
export function joinLinkOf(value: string): JoinLink | null {
  const link = splitLinkServer(value);
  const target = link && joinTargetOf(link.room);
  return target ? { target, server: link.server } : null;
}

/** The value `joinLinkOf` reads back, for `#join=`. */
export function joinLinkValue({ target, server }: JoinLink): string {
  const room = encodeURIComponent(target);
  if (!server) return room;
  return server === OFFICIAL_SERVER ? withOfficialServer(room) : withServer(room, server);
}

/** The link to copy for a room: `link` as the room made it, with the server it is on. */
export function shareableJoinLink(link: string, server: string | null | undefined, official: string | null): string {
  if (!server) return link;
  return server === official ? withOfficialServer(link) : withServer(link, server);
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
