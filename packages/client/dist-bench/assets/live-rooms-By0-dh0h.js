import { g as parseLiveRoomEntry } from "./session-store-Br3D6ePJ.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
// src/platform/live-rooms.ts
/**
* The public "Live now" list for Play online (issue #880): rooms whose hosts opted in, from `GET /rooms/live`. It is a
* convenience on top of the recent rooms, so every failure (offline, no service, a bad answer, a timeout) is an empty
* list, never an error, and nothing here touches single player or a room. The fetch is async (the browser does the
* network work off the main thread) and an answer is validated entry by entry, at most `LIVE_LIST_MAX` of them.
*/
/** The screen asks again this often while it is open. */
var LIVE_ROOMS_REFRESH_MS = 2e4;
var FETCH_TIMEOUT_MS = 8e3;
/** The entries in an answer's body; anything that is not the expected shape gives none. */
function liveRoomsFromBody(body) {
	if (typeof body !== "object" || body === null) return [];
	const rooms = body.rooms;
	if (!Array.isArray(rooms)) return [];
	const out = [];
	for (const raw of rooms.slice(0, 30)) {
		const entry = parseLiveRoomEntry(raw);
		if (entry) out.push(entry);
	}
	return out;
}
async function fetchLiveRooms(baseUrl = syncServiceUrl(), fetchFn = (url, init) => fetch(url, init)) {
	if (!baseUrl) return [];
	if (typeof navigator !== "undefined" && navigator.onLine === false) return [];
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
	try {
		const response = await fetchFn(`${baseUrl}/rooms/live`, { signal: controller.signal });
		if (!response.ok) return [];
		return liveRoomsFromBody(await response.json());
	} catch {
		return [];
	} finally {
		clearTimeout(timer);
	}
}
var realDeps = {
	fetchRooms: () => fetchLiveRooms(),
	setTimer: (run, ms) => setTimeout(run, ms),
	clearTimer: (handle) => clearTimeout(handle),
	hidden: () => typeof document !== "undefined" && document.hidden
};
/**
* Fetches now and then every `LIVE_ROOMS_REFRESH_MS` after each answer (so a slow answer never piles requests up),
* calling `onRooms` with the list each time. While the page is hidden a tick fetches nothing and waits; `refresh()`
* (on visibilitychange) fetches at once. An answer that lands after `stop()` is dropped.
*/
function pollLiveRooms(onRooms, deps = realDeps, everyMs = LIVE_ROOMS_REFRESH_MS) {
	let stopped = false;
	let inFlight = false;
	let handle = null;
	const arm = () => {
		if (stopped) return;
		if (handle !== null) deps.clearTimer(handle);
		handle = deps.setTimer(() => void tick(), everyMs);
	};
	const tick = async () => {
		handle = null;
		if (stopped || inFlight) return;
		if (deps.hidden?.()) return arm();
		inFlight = true;
		const rooms = await deps.fetchRooms();
		inFlight = false;
		if (stopped) return;
		onRooms(rooms);
		arm();
	};
	tick();
	return {
		stop: () => {
			stopped = true;
			if (handle !== null) deps.clearTimer(handle);
		},
		refresh: () => {
			if (stopped || inFlight || deps.hidden?.()) return;
			if (handle !== null) deps.clearTimer(handle);
			tick();
		}
	};
}
export { pollLiveRooms as n, fetchLiveRooms as t };
