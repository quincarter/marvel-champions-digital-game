import { a as isCompetitiveSave } from "./game-storage-DtGzLCd2.js";
// src/global-stats/global-consent.ts
/**
* The opt-in for global win rates. Off until the player says yes: nothing is ever uploaded unless the state is "on".
*
* Kept in `localStorage` under keys that do NOT start with `mc-`, so device sync (which carries only `mc-` keys) leaves
* them alone: each device consents for itself. Every read and write is in a try/catch (private mode, a full quota, no
* storage at all reads as "unset", and a write that fails changes nothing).
*
* Turning it on snapshots the ids of the games already finished into the sent set, so only games finished from then on
* are ever sent, which is what the prompt promises. The set holds this device's save ids and never leaves it.
*/
var GLOBAL_CONSENT_KEY = "global-stats-consent";
var GLOBAL_SENT_KEY = "global-stats-sent";
var GLOBAL_SINCE_KEY = "global-stats-since";
/** The newest `updatedAt` of any game sent: a game at or below it is never due, even once evicted from the sent set. */
var GLOBAL_HIGH_KEY = "global-stats-high";
function browserStorage() {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
}
function readConsent(storage = browserStorage()) {
	try {
		const raw = storage?.getItem(GLOBAL_CONSENT_KEY);
		return raw === "on" || raw === "off" ? raw : "unset";
	} catch {
		return "unset";
	}
}
/** Whether the player has answered the prompt (either way), for the ask-once rule. */
var wasAsked = (storage = browserStorage()) => readConsent(storage) !== "unset";
/** Finished games that count as results: the ones the uploader could ever send (never a competitive game, #883). */
var finishedIdsOf = (saves) => saves.filter((m) => !m.guided && !m.adjusted && m.roomPlay?.role !== "guest" && !m.roomPlay?.cheats && !isCompetitiveSave(m) && (m.status === "won" || m.status === "lost")).map((m) => m.id);
function readSent(storage = browserStorage()) {
	try {
		const raw = storage?.getItem(GLOBAL_SENT_KEY);
		const parsed = raw ? JSON.parse(raw) : [];
		return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : []);
	} catch {
		return /* @__PURE__ */ new Set();
	}
}
/** Writes the set, keeping the newest `SENT_CAP`; false when the write failed. */
function writeSent(storage, ids) {
	try {
		if (!storage) return false;
		storage.setItem(GLOBAL_SENT_KEY, JSON.stringify([...ids].slice(-2e3)));
		return true;
	} catch {
		return false;
	}
}
function highWater(storage = browserStorage()) {
	try {
		const n = Number(storage?.getItem(GLOBAL_HIGH_KEY));
		return Number.isFinite(n) && n > 0 ? n : 0;
	} catch {
		return 0;
	}
}
/**
* Marks games sent. Only once the set is full and an old id is about to leave does `updatedAt` raise the high-water mark,
* so an evicted game is not due again; below the cap, a game that syncs in late with an older stamp still goes.
*/
function markSent(ids, storage = browserStorage(), updatedAt) {
	const sent = readSent(storage);
	if (updatedAt !== void 0 && sent.size >= 2e3 && updatedAt > highWater(storage)) try {
		storage?.setItem(GLOBAL_HIGH_KEY, String(updatedAt));
	} catch {}
	for (const id of ids) {
		sent.delete(id);
		sent.add(id);
	}
	return writeSent(storage, sent);
}
/** When the player turned sharing on (ms), or null: a game last written before this is never sent. */
function consentSince(storage = browserStorage()) {
	try {
		const n = Number(storage?.getItem(GLOBAL_SINCE_KEY));
		return Number.isFinite(n) && n > 0 ? n : null;
	} catch {
		return null;
	}
}
/**
* Turns sharing on. `finishedIds` is every game finished so far (`finishedIdsOf(await store.listSaves())`); they go
* into the sent set first, so none is ever sent. Returns false, and stays off, when the choice could not be saved.
*/
function turnOnGlobalStats(finishedIds, storage = browserStorage(), now = Date.now()) {
	if (!storage) return false;
	if (!markSent(finishedIds, storage)) return false;
	try {
		storage.setItem(GLOBAL_SINCE_KEY, String(now));
		storage.setItem(GLOBAL_CONSENT_KEY, "on");
		return true;
	} catch {
		return false;
	}
}
/** Turns sharing off (also how "No thanks" is remembered); nothing is sent from here on. */
function turnOffGlobalStats(storage = browserStorage()) {
	try {
		if (!storage) return false;
		storage.setItem(GLOBAL_CONSENT_KEY, "off");
		return true;
	} catch {
		return false;
	}
}
export { markSent as a, turnOffGlobalStats as c, highWater as i, turnOnGlobalStats as l, consentSince as n, readConsent as o, finishedIdsOf as r, readSent as s, browserStorage as t, wasAsked as u };
