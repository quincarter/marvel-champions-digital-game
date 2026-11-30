import { o as swapSessionHost, t as appSession } from "./session-DZB5jeGQ.js";
import { t as SessionStore } from "./session-store-Br3D6ePJ.js";
import { t as clearWatchAddress } from "./watch-link-CF0-_aDw.js";
// src/replay/replay-inspect.ts
var inspecting = false;
/** The game frame the mode last changed in: the press that changed it is not also a press of the other side's. */
var changedFrame = Number.NEGATIVE_INFINITY;
var listeners = /* @__PURE__ */ new Set();
/** True while a replay is paused and the table, not the transport, takes the keyboard and the pad. */
function replayInspecting() {
	return inspecting;
}
/** Whether the mode changed in `frame`: that frame's press was the one that changed it, for one side only. */
function replayInspectChangedIn(frame) {
	return frame === changedFrame;
}
/** Turns looking around on or off, in game frame `frame`. */
function setReplayInspecting(on, frame) {
	if (inspecting === on) return;
	inspecting = on;
	changedFrame = frame;
	for (const listener of [...listeners]) listener(on);
}
/** Back to watching, with no one told: a replay opening or closing starts from the bar. */
function resetReplayInspect() {
	inspecting = false;
	changedFrame = Number.NEGATIVE_INFINITY;
}
/** Called on every change; returns the unsubscribe. */
function onReplayInspectChange(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/**
* Back (B, Escape) and Start leave for the bar; Undo and End turn are dropped (the table is watched, not played);
* everything that only moves focus or reads (the d-pad, A on a card, Y, LB / RB, View, R3, L3) passes to the Board.
*/
function replayInspectRoute(intent) {
	switch (intent) {
		case "cancel":
		case "pause": return "leave";
		case "undo":
		case "endTurn": return "drop";
		default: return "pass";
	}
}
/** The Board's own keys that only read the table (zones, the log and recap, the piles, Team-Up and Evidence). */
var REPLAY_READING_KEYS = /* @__PURE__ */ new Set([
	"zone",
	"log",
	"recap",
	"teamUp",
	"evidence",
	"discard",
	"deckLeft",
	"seatView"
]);
// src/replay/replay-mode.ts
var watching = null;
/** The replay being watched, or null while the board shows a game. */
function activeReplay() {
	return watching?.replay ?? null;
}
/**
* Puts an opened replay on the session and publishes its first position: a scene started after this (the board) draws
* the replay. Replaces a replay already being watched.
*/
async function enterReplay(replay) {
	if (watching) leaveReplay();
	resetReplayInspect();
	const store = new SessionStore(replay);
	const { gameLog, villainReview } = appSession();
	watching = {
		replay,
		...swapSessionHost(replay, store),
		gameLog,
		villainReview
	};
	try {
		await store.open();
	} catch (cause) {
		leaveReplay();
		throw cause;
	}
	if (store.state.status === "failed") {
		const error = store.state.error ?? "the replay could not be shown";
		leaveReplay();
		throw new Error(error);
	}
	return store;
}
/** Puts the game's own host and store back and closes the replay (its worker with it). Nothing to do when none is up. */
function leaveReplay() {
	const current = watching;
	if (!current) return;
	watching = null;
	clearWatchAddress();
	resetReplayInspect();
	const { store } = swapSessionHost(current.host, current.store);
	const session = appSession();
	session.gameLog = current.gameLog;
	session.villainReview = current.villainReview;
	store.dispose();
	current.replay.dispose();
}
export { onReplayInspectChange as a, replayInspecting as c, REPLAY_READING_KEYS as i, setReplayInspecting as l, enterReplay as n, replayInspectChangedIn as o, leaveReplay as r, replayInspectRoute as s, activeReplay as t };
