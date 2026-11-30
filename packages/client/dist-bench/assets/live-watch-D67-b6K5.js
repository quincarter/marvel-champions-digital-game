import { T as WorkerEngineHost, t as appSession } from "./session-DZB5jeGQ.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import { n as WEB_VERSION_URL } from "./language-button-DwFagrJs.js";
import { n as NO_LIVE_STATUS, r as currentRoomDevice } from "./live-publisher-BJ-fze4Q.js";
import { t as NO_ROOM } from "./room-state-DjyPSKJY.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
import { l as roomAppVersion, u as rulesFingerprint } from "./summary-backfill-CYIi3Kq0.js";
import { l as POOL_VERSION } from "./pool-H7vPnMc2.js";
import { t as takeLiveEnd } from "./live-presence-link-D7-Wb4YW.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
// src/platform/live-watch.ts
/**
* "Let people watch this game" (issue #876, docs/live-game-rooms.md): the main thread's whole part. A game streams only
* when its setup says so (`SessionConfig.watchable`, chosen in setup; the `liveWatch` setting only pre-ticks that
* choice, `liveWatchDefault()`). The worker host tells us each game it starts or resumes; for a watchable one the single
* `live-room` worker is spawned (it owns the room's socket and the publisher, and the engine worker streams the game to
* it over a port, like Discord presence). From then on main only keeps the last status the worker posts back.
*
* Hook points for the UI: `liveStatus()` / `onLiveStatus(listener)` (the watch link, the watcher count, whether the
* host's socket is up), and `liveWatchDefault()` for the setup toggle.
*/
var worker = null;
var status = NO_LIVE_STATUS;
var listeners = /* @__PURE__ */ new Set();
/** The link a watcher opens hangs off this: the page's own address, or the web version in the desktop and phone apps. */
function watchBaseOf(native, location = globalThis.location) {
	return native ? WEB_VERSION_URL : `${location.origin}${location.pathname}`;
}
var roomListener = null;
/** `platform/seat-play.ts` sets this while a guest's seat game is up, so the Title can put it away (#881). */
var seatLeaver = null;
function setSeatLeaver(leave) {
	seatLeaver = leave;
}
/** The game a closed room left this guest (`room-salvage`), until it is taken. */
var salvaged = null;
/** The game the room that just closed left this device, once: null when it left none (not mid-game, or not a guest). */
function takeRoomSalvage() {
	const game = salvaged;
	salvaged = null;
	return game;
}
var startRefusedHandler = null;
var decksListener = null;
/** Whether the room worker last reported a room (host or guest) this device is in. */
var inRoom = false;
/**
* The Title is where a room's game hands back to (the host's Quit, a guest leaving the watch): the room is left there,
* for host and guest alike, so a hosted room does not outlive its game. Nothing happens where no room was ever joined
* (single player never posts to the worker).
*/
function leaveRoomAtTitle() {
	seatLeaver?.();
	if (!inRoom || !worker) return;
	inRoom = false;
	worker.postMessage({ kind: "room-leave" });
	roomListener?.(NO_ROOM);
}
var sealedListener = null;
/** `platform/room.ts` hears a Competitive host's sealed scenarios through this (one listener, one answer per reveal). */
function setSealedListener(listener) {
	sealedListener = listener;
}
/** `platform/room.ts` hears a rejoining host's game in progress through this (one listener). */
var resumeGameListener = null;
function setRoomResumeGameListener(listener) {
	resumeGameListener = listener;
}
var popoutListener = null;
/** `platform/room.ts` hears whether the chat's pop-out window is open through this (one listener). */
function setChatPopoutListener(listener) {
	popoutListener = listener;
}
/** `platform/room.ts` hears the room worker's lobby states through this (one listener). */
function setRoomStateListener(listener) {
	roomListener = listener;
}
/**
* The app hands in where a refused game start goes (`main.ts`: back to the lobby screen). The room refuses a host's start
* whose lobby has changed since the game was built; the room worker has already dropped that game from the room, and
* this retires its local save before the handler runs.
*/
function setRoomStartRefusedHandler(handler) {
	startRefusedHandler = handler;
}
/** `platform/room.ts` hears the answer to a deck request (the host's Start) through this (one listener). */
function setRoomDecksListener(listener) {
	decksListener = listener;
}
/** Posts a room command (`platform/room.ts`) to the worker, spawning it first. False where there is no worker host. */
function postRoomCommand(message, transfer = []) {
	if (!spawn()) return false;
	worker?.postMessage(message, transfer);
	return true;
}
var liveStatus = () => status;
/** Calls `listener` whenever the room's link, watcher count or connection changes. Returns the unsubscribe. */
function onLiveStatus(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/** What the setup's "Let people watch this game" toggle starts as: the "Always allow people to watch my games" setting. */
var liveWatchDefault = () => appSession().settings.liveWatch;
/** At start: watches for a watchable game. Nothing is spawned or connected until one begins. */
function startLiveWatch() {
	const host = appSession().host;
	if (host instanceof WorkerEngineHost) host.onGameBegun((config) => {
		if (config?.watchable) spawn();
	});
}
/** The live-room worker, spawned on first need (a watchable game, or the player hosting or joining a room). */
function spawn() {
	if (worker) return true;
	const host = appSession().host;
	if (!(host instanceof WorkerEngineHost)) return false;
	const next = new Worker(new URL(
		/* @vite-ignore */
		"/assets/live-room.worker-pH_nK5DQ.js",
		"" + import.meta.url
	), {
		type: "module",
		name: "mc-live-room"
	});
	worker = next;
	next.addEventListener("message", (event) => {
		if (event.data.kind === "room-decks") {
			decksListener?.(event.data.id, event.data.decks);
			return;
		}
		if (event.data.kind === "room-resume-game") {
			resumeGameListener?.(event.data.gameId);
			return;
		}
		if (event.data.kind === "room-salvage") {
			salvaged = {
				header: event.data.header,
				commands: event.data.commands,
				...event.data.adjusted ? { adjusted: true } : {}
			};
			return;
		}
		if (event.data.kind === "room-start-refused") {
			const { store } = appSession();
			const gameId = store.state.gameId;
			if (gameId) store.retireSave(gameId).catch(() => {});
			startRefusedHandler?.();
			return;
		}
		if (event.data.kind === "chat-popout") {
			popoutListener?.(event.data.open);
			return;
		}
		if (event.data.kind === "room") {
			inRoom = event.data.state.role !== "none";
			roomListener?.(event.data.state);
			return;
		}
		if (event.data.kind === "sealed") {
			sealedListener?.({
				registration: event.data.registration,
				resistance: event.data.resistance,
				rev: event.data.rev
			});
			return;
		}
		status = event.data.status;
		for (const listener of listeners) listener(status);
	});
	const channel = new MessageChannel();
	host.attachLivePort(channel.port1);
	const presencePort = takeLiveEnd();
	const device = currentRoomDevice();
	const rules = rulesFingerprint();
	const init = {
		kind: "init",
		enabled: true,
		syncUrl: syncServiceUrl(),
		watchBase: watchBaseOf(detectPlatform() !== "web"),
		gamePort: channel.port2,
		build: {
			appVersion: roomAppVersion(CLIENT_VERSION),
			contentVersion: POOL_VERSION,
			...rules ? { rules } : {}
		},
		onlineName: appSession().settings.onlineName,
		...device ? { device } : {},
		...presencePort ? { presencePort } : {}
	};
	next.postMessage(init, presencePort ? [channel.port2, presencePort] : [channel.port2]);
	return true;
}
/** Dev builds only: `__mcLiveStatus({ watchUrl, watchers, connected })` fakes the room's status for screenshots. */
if (typeof window !== "undefined") window.__mcLiveStatus = (next) => {
	status = next;
	for (const listener of listeners) listener(status);
};
export { postRoomCommand as a, setRoomResumeGameListener as c, setSealedListener as d, setSeatLeaver as f, watchBaseOf as h, onLiveStatus as i, setRoomStartRefusedHandler as l, takeRoomSalvage as m, liveStatus as n, setChatPopoutListener as o, startLiveWatch as p, liveWatchDefault as r, setRoomDecksListener as s, leaveRoomAtTitle as t, setRoomStateListener as u };
