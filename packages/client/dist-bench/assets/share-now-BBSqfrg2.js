import { t as appSession } from "./session-DZB5jeGQ.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import { l as turnOnGlobalStats, r as finishedIdsOf, t as browserStorage } from "./global-consent-DAJNIse5.js";
var GLOBAL_FETCH_TIMEOUT_MS = 1e4;
var GLOBAL_STATS_CACHE_KEY = "global-stats-cache";
var GLOBAL_CARDS_CACHE_KEY = "global-cards-cache";
/** How many villains' card lists are kept on this device. */
var CARDS_CACHE_CAP = 24;
var defaultDeps = () => ({
	baseUrl: syncServiceUrl(),
	fetch: (...args) => globalThis.fetch(...args),
	storage: browserStorage(),
	now: () => Date.now(),
	timeoutMs: GLOBAL_FETCH_TIMEOUT_MS
});
/** Page-load memory, by cache key. Tests clear it. */
var memory = /* @__PURE__ */ new Map();
var isObject = (v) => typeof v === "object" && v !== null;
var isCount = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
var isCounts = (v) => isObject(v) && Object.values(v).every(isCount);
function isRow(v) {
	return isObject(v) && typeof v.key === "string" && isCount(v.games) && isCount(v.wins) && isCounts(v.causes);
}
var isRows = (v) => Array.isArray(v) && v.every(isRow);
function isGlobalStats(v) {
	return isObject(v) && isCount(v.updatedAt) && isCount(v.games) && isRows(v.villains) && isRows(v.modulars) && isRows(v.heroes);
}
function isGlobalVillainCards(v) {
	return isObject(v) && typeof v.villain === "string" && isCount(v.wins) && isCount(v.losses) && isCounts(v.inWins) && isCounts(v.inLosses);
}
function readJson(storage, key) {
	try {
		const raw = storage?.getItem(key);
		return raw ? JSON.parse(raw) : null;
	} catch {
		return null;
	}
}
function writeJson(storage, key, value) {
	try {
		storage?.setItem(key, JSON.stringify(value));
	} catch {}
}
/** One GET with the cache around it; `slot` is the cache entry, `read`/`write` reach its stored copy. */
async function load(deps, path, slot, check, stored) {
	const now = deps.now();
	const known = memory.get(slot) ?? stored.read();
	if (known) memory.set(slot, known);
	if (known && now - known.at >= 0 && now - known.at < 216e5) return {
		kind: "ready",
		data: known.data,
		stale: false
	};
	const stale = () => known ? {
		kind: "ready",
		data: known.data,
		stale: true
	} : { kind: "unavailable" };
	if (!deps.baseUrl) return stale();
	try {
		const response = await deps.fetch(`${deps.baseUrl}${path}`, { signal: AbortSignal.timeout(deps.timeoutMs) });
		if (response.status === 404) {
			const body = await response.json().catch(() => null);
			if (isObject(body) && body.reason === "not-found") return { kind: "none" };
			return stale();
		}
		if (response.status !== 200) return stale();
		const body = await response.json();
		if (!check(body)) return stale();
		const entry = {
			at: now,
			data: body
		};
		memory.set(slot, entry);
		stored.write(entry);
		return {
			kind: "ready",
			data: body,
			stale: false
		};
	} catch {
		return stale();
	}
}
function loadGlobalStats(overrides = {}) {
	const deps = {
		...defaultDeps(),
		...overrides
	};
	return load(deps, "/global/stats", GLOBAL_STATS_CACHE_KEY, isGlobalStats, {
		read: () => {
			const v = readJson(deps.storage, GLOBAL_STATS_CACHE_KEY);
			return isObject(v) && isCount(v.at) && isGlobalStats(v.data) ? {
				at: v.at,
				data: v.data
			} : null;
		},
		write: (entry) => writeJson(deps.storage, GLOBAL_STATS_CACHE_KEY, entry)
	}).catch(() => ({ kind: "unavailable" }));
}
function loadGlobalVillainCards(villain, overrides = {}) {
	const deps = {
		...defaultDeps(),
		...overrides
	};
	const readAll = () => {
		const v = readJson(deps.storage, GLOBAL_CARDS_CACHE_KEY);
		return isObject(v) ? v : {};
	};
	return load(deps, `/global/cards?villain=${encodeURIComponent(villain)}`, `${GLOBAL_CARDS_CACHE_KEY}:${villain}`, isGlobalVillainCards, {
		read: () => {
			const v = readAll()[villain];
			return isObject(v) && isCount(v.at) && isGlobalVillainCards(v.data) ? {
				at: v.at,
				data: v.data
			} : null;
		},
		write: (entry) => {
			const all = {
				...readAll(),
				[villain]: entry
			};
			const newest = Object.entries(all).sort(([, a], [, b]) => b.at - a.at).slice(0, CARDS_CACHE_CAP);
			writeJson(deps.storage, GLOBAL_CARDS_CACHE_KEY, Object.fromEntries(newest));
		}
	}).catch(() => ({ kind: "unavailable" }));
}
// src/global-stats/share-now.ts
/**
* "Share my games" on Your stats and in the deck builder: one press turns sharing on, as the Settings row does. The
* games finished so far are marked sent first (`turnOnGlobalStats`), so only games finished from now on are ever shared.
* Returns whether the choice was saved; a failure leaves sharing off.
*/
async function shareFinishedGamesNow() {
	try {
		return turnOnGlobalStats(finishedIdsOf(await appSession().store.listSaves()));
	} catch {
		return false;
	}
}
export { loadGlobalStats as n, loadGlobalVillainCards as r, shareFinishedGamesNow as t };
