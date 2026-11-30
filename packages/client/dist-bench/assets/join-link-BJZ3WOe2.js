import { t as appJoinLinkOf } from "./app-links-C6J0Igsy.js";
import { Vt as parseJoinTarget } from "./room-Dz31bzXh.js";
// src/live/join-link.ts
/** The text a join call takes (a code in capitals, or a room id), or null when `text` names neither. */
function joinTargetOf(text) {
	let decoded;
	try {
		decoded = decodeURIComponent(text);
	} catch {
		return null;
	}
	const target = parseJoinTarget(decoded);
	if (!target) return null;
	return "code" in target ? target.code : target.roomId;
}
/** What a `#join=` hash holds: a target for `joinRoom`, `"invalid"` for a link that names no room, or null when none. */
function takeJoinLink(location = globalThis.location, history = globalThis.history) {
	const match = /^#?join=(.*)$/.exec(location.hash);
	if (!match) return null;
	history.replaceState(history.state, "", `${location.pathname}${location.search}`);
	return joinTargetOf(match[1] ?? "") ?? "invalid";
}
/**
* The desktop app link for a join link, or null when the page should just join: the link names no room, or this is
* not the web version on a desktop browser (phones and the apps themselves go straight to joining).
*/
function joinAppLinkOf(link, offersApp) {
	return link && link !== "invalid" && offersApp ? appJoinLinkOf(link) : null;
}
/**
* Puts the join link back on the address while the desktop prompt is up (`takeJoinLink` cleared it): a reload on the
* prompt reads it again instead of dropping the player on Title with the room lost.
*/
function holdJoinLink(target, location = globalThis.location, history = globalThis.history) {
	history.replaceState(history.state, "", `${location.pathname}${location.search}#join=${encodeURIComponent(target)}`);
}
/** Takes a held join link off the address once the player has chosen (Continue in the browser). */
function releaseJoinLink(location = globalThis.location, history = globalThis.history) {
	if (/^#?join=/.test(location.hash)) history.replaceState(history.state, "", `${location.pathname}${location.search}`);
}
export { takeJoinLink as a, releaseJoinLink as i, joinAppLinkOf as n, joinTargetOf as r, holdJoinLink as t };
