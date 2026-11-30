import { m as TABLE_ID_PATTERN, p as ROOM_ID_PATTERN } from "./session-store-Br3D6ePJ.js";
// src/platform/address-params.ts
var PLACE_PARAMS = [
	"room",
	"game",
	"watching"
];
/** The raw (decoded) value of a parameter, or null. */
function paramOf(name, location = globalThis.location) {
	if (!location) return null;
	return new URLSearchParams(location.search).get(name);
}
/** Whether the address carries any of the three place parameters. */
var placeParamIn = (location = globalThis.location) => location ? PLACE_PARAMS.find((name) => paramOf(name, location) !== null) ?? null : null;
function replace(location, history, params) {
	const search = params.toString();
	try {
		history.replaceState(history.state, "", `${location.pathname}${search ? `?${search}` : ""}${location.hash}`);
	} catch {}
}
/** Sets `name=value` and takes the other place parameters out; does nothing when it is already so. */
function setPlaceParam(name, value, location = globalThis.location, hist = globalThis.history) {
	if (!location || !hist) return;
	const params = new URLSearchParams(location.search);
	if (params.get(name) === value && PLACE_PARAMS.every((p) => p === name || !params.has(p))) return;
	for (const p of PLACE_PARAMS) params.delete(p);
	params.set(name, value);
	replace(location, hist, params);
}
/** Takes `name` out of the address (no new history entry); everything else stays. */
function clearPlaceParam(name, location = globalThis.location, hist = globalThis.history) {
	if (!location || !hist) return;
	const params = new URLSearchParams(location.search);
	if (!params.has(name)) return;
	params.delete(name);
	replace(location, hist, params);
}
// src/live/watch-link.ts
/**
* Opening a live game's watch link (issue #876): `#watch=<roomId>`, or `#watch=<roomId>.<table>` for an Epic room's
* other tables (#1021) (what the host shares, `watchLinkOf` in
* `live-publisher.ts`) or `?watching=<roomId>`, read at startup the way `#replay=` is (`replay/replay-link.ts`). An incoming
* `#watch=` is converted to `?watching=` on arrival, and the parameter stays in the address while the game is being
* watched, so a reload (on purpose or by accident) opens the watch again instead of dropping to Title. It is removed when
* the watch is left (`clearWatchAddress`: Title, and leaving the replay) or when the link names no room.
*/
/** A watch link's target split into its room and table (the first table when the link names none). */
function parseWatchTarget(target) {
	const dot = target.indexOf(".");
	const roomId = dot < 0 ? target : target.slice(0, dot);
	const table = dot < 0 ? "t1" : target.slice(dot + 1);
	if (!ROOM_ID_PATTERN.test(roomId) || !TABLE_ID_PATTERN.test(table)) return null;
	return {
		roomId,
		table
	};
}
/**
* What a watch link holds: its target (the room id, then `.<table>` when it names another table than the first),
* `"invalid"` for a link that names no room, or null when there is none.
*/
function takeWatchLink(location = globalThis.location, history = globalThis.history) {
	const hash = /^#?watch=(.*)$/.exec(location.hash);
	let raw;
	if (hash) {
		raw = hash[1] ?? "";
		history.replaceState(history.state, "", `${location.pathname}${location.search}`);
	} else raw = paramOf("watching", location);
	if (raw === null) return null;
	const bare = {
		hash: "",
		pathname: location.pathname,
		search: location.search
	};
	let id;
	try {
		id = hash ? decodeURIComponent(raw) : raw;
	} catch {
		clearPlaceParam("watching", bare, history);
		return "invalid";
	}
	if (!parseWatchTarget(id)) {
		clearPlaceParam("watching", bare, history);
		return "invalid";
	}
	if (hash) setPlaceParam("watching", id, bare, history);
	return id;
}
/** Takes `?watching=` out of the address (no new history entry); everything else stays. */
function clearWatchAddress(location = globalThis.location, history = globalThis.history) {
	clearPlaceParam("watching", location, history);
}
export { paramOf as a, clearPlaceParam as i, parseWatchTarget as n, placeParamIn as o, takeWatchLink as r, setPlaceParam as s, clearWatchAddress as t };
