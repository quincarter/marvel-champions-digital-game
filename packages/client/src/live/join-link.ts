/**
 * Opening a room's join link (issue #880): `#join=<code or room id>`, read once at startup the way `#watch=` is
 * (`watch-link.ts`) and cleared from the address. The link itself comes from `RoomState.link`. The desktop and phone
 * apps' `marvelchampions://join/<code>` link reads the same way through `joinTargetOf`.
 */
import type { ReceiveLinkHistory, ReceiveLinkLocation } from "../save-data/receive-link.js";
import { appJoinLinkOf } from "../platform/app-links.js";
import { joinTextOf, parseJoinTarget } from "./room-socket.js";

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

/** What a `#join=` hash holds: a target for `joinRoom`, `"invalid"` for a link that names no room, or null when none. */
export function takeJoinLink(
  location: ReceiveLinkLocation = globalThis.location,
  history: ReceiveLinkHistory = globalThis.history,
): string | "invalid" | null {
  const match = /^#?join=(.*)$/.exec(location.hash);
  if (!match) return null;
  history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  return joinTargetOf(match[1] ?? "") ?? "invalid";
}

/**
 * The desktop app link for a join link, or null when the page should just join: the link names no room, or this is
 * not the web version on a desktop browser (phones and the apps themselves go straight to joining).
 */
export function joinAppLinkOf(link: string | "invalid" | null, offersApp: boolean): string | null {
  return link && link !== "invalid" && offersApp ? appJoinLinkOf(link) : null;
}

/**
 * Puts the join link back on the address while the desktop prompt is up (`takeJoinLink` cleared it): a reload on the
 * prompt reads it again instead of dropping the player on Title with the room lost.
 */
export function holdJoinLink(
  target: string,
  location: ReceiveLinkLocation = globalThis.location,
  history: ReceiveLinkHistory = globalThis.history,
): void {
  history.replaceState(history.state, "", `${location.pathname}${location.search}#join=${encodeURIComponent(target)}`);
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
