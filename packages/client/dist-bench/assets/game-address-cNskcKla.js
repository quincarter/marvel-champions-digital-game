import { a as paramOf, i as clearPlaceParam, o as placeParamIn, s as setPlaceParam } from "./watch-link-CF0-_aDw.js";
// src/platform/game-address.ts
var SAVE_ID = /^[A-Za-z0-9_-]{1,80}$/;
/** The save id the address names, or null. Does not clear it. */
function gameLinkOf(location = globalThis.location) {
	const raw = paramOf("game", location);
	return raw !== null && SAVE_ID.test(raw) ? raw : null;
}
/** Save ids a player walked away from before they finished loading (Cancel on a rejoin): the address leaves them out. */
var suppressed = /* @__PURE__ */ new Set();
/** Keeps a loaded game out of the address until Title lets it back (`releaseGameAddress`). */
function suppressGameAddress(gameId) {
	suppressed.add(gameId);
}
/** Title is where a game is picked up again on purpose: every suppressed save may take the address again. */
function releaseGameAddress() {
	suppressed.clear();
}
/** Takes `?game=` out of the address (no new history entry); everything else stays. */
function clearGameAddress(location = globalThis.location, history = globalThis.history) {
	clearPlaceParam("game", location, history);
}
/**
* Keeps the address in step with the game on the table: its save id while it is being played (and is not a guided run,
* whose guidance a plain resume would lose), nothing once it is over. An idle store changes nothing, so a boot that is
* still resuming keeps its `?game=`.
*/
function syncGameAddress(state, guided, location = globalThis.location, history = globalThis.history) {
	if (!location || !history) return;
	if (state.status !== "playing" || !state.gameId || suppressed.has(state.gameId)) return;
	if (state.game?.outcome || guided) {
		clearGameAddress(location, history);
		return;
	}
	const other = placeParamIn(location);
	if (other !== null && other !== "game") return;
	setPlaceParam("game", state.gameId, location, history);
}
export { syncGameAddress as a, suppressGameAddress as i, gameLinkOf as n, releaseGameAddress as r, clearGameAddress as t };
