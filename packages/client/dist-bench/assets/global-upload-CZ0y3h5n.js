import { a as isCompetitiveSave } from "./game-storage-DtGzLCd2.js";
import { n as onSaveDataChanged } from "./save-data-changed-uh6zJI-g.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import { t as POOL_STATS_NAMES } from "./player-stats-names-BDSg95Sk.js";
import { a as markSent, i as highWater, n as consentSince, o as readConsent, s as readSent, t as browserStorage } from "./global-consent-DAJNIse5.js";
import { f as villainNameOf } from "./deck-insights-D6XcfBGN.js";
import { r as lossCauseOfMeta } from "./player-stats-model-BG1toRls.js";
// ../sync-worker/src/global-protocol.ts
/** A card or encounter set id. */
var GLOBAL_KEY_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/;
/** A villain's name. */
var GLOBAL_VILLAIN_PATTERN = /^[\p{L}\p{N} '’&.,:()!-]{1,80}$/u;
// src/global-stats/global-result.ts
/**
* One finished game as the global win rates take it (`GlobalResult`, `@mc/sync-worker/global-protocol`): the villain,
* difficulty, modular sets, each seat's hero, aspects and deck, whether it was won, and why it was lost. Nothing else:
* no save id, seed, time, name or device. `id` is a one-way hash of the save id, so a game synced to two devices counts
* once and the id cannot be tied back to the save.
*
* Pure apart from the hash. Custom content: nothing in a save marks a game as using it (a deck is a list of official
* card ids, `CorePlayer`; there is no custom card pack), so the guard is that every id sent is a plain pool-style key
* (`GLOBAL_KEY_PATTERN`) and the villain a plain name (`GLOBAL_VILLAIN_PATTERN`): a game with an id outside that returns
* null rather than being trimmed.
*/
var ID_SALT = "mc-global-v1:";
/** The first summary version that carries `seats` and `defeatedBy` (`SUMMARY_VERSION` 5). */
var MIN_SUMMARY_VERSION = 5;
/** 32 hex characters of SHA-256 over the salted save id. */
async function globalIdOf(saveId) {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ID_SALT + saveId));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
var isKey = (value) => GLOBAL_KEY_PATTERN.test(value);
var once = (values) => [...new Set(values)];
function globalResultOf(meta, names, id) {
	if (meta.guided || meta.adjusted || meta.status !== "won" && meta.status !== "lost") return null;
	if (meta.roomPlay?.role === "guest" || meta.roomPlay?.cheats) return null;
	if (meta.config.modes?.skirmish) return null;
	if (isCompetitiveSave(meta)) return null;
	if (meta.config.houseModularSetIds && meta.config.houseModularSetIds.length > 0) return null;
	const summary = meta.summary;
	if (!summary || (summary.version ?? 1) < MIN_SUMMARY_VERSION || !summary.seats) return null;
	const villain = villainNameOf(meta, names);
	if (!GLOBAL_VILLAIN_PATTERN.test(villain)) return null;
	const modulars = once(meta.config.modularSetIds ?? names.scenarioModulars?.(meta.config.scenarioId) ?? []);
	if (!modulars.every(isKey) || modulars.length > 6) return null;
	const seated = summary.seats.filter((seat) => !seat.satOut);
	if (seated.length === 0) return null;
	const seats = [];
	const heroes = /* @__PURE__ */ new Set();
	for (const seat of seated) {
		const aspects = once(seat.aspects);
		const deck = once(seat.deck);
		if (heroes.has(seat.identityCardId) || aspects.length > 4) return null;
		heroes.add(seat.identityCardId);
		if (!isKey(seat.identityCardId) || !aspects.every(isKey) || !deck.every(isKey)) return null;
		seats.push({
			hero: seat.identityCardId,
			aspects,
			deck: deck.slice(0, 80)
		});
	}
	const won = meta.status === "won";
	return {
		v: 1,
		id,
		villain,
		difficulty: meta.config.difficulty,
		modulars,
		seats: seats.slice(0, 4),
		won,
		cause: won ? null : lossCauseOfMeta(meta)
	};
}
var UPLOAD_TIMEOUT_MS = 1e4;
/** After a save signal, how long play must be quiet before a run starts. */
var RUN_DEBOUNCE_MS = 1e4;
/** The longest a `Retry-After` is honoured (seconds). */
var MAX_RETRY_AFTER_S = 3600;
var defaultDeps = () => ({
	baseUrl: syncServiceUrl(),
	fetch: (...args) => globalThis.fetch(...args),
	storage: browserStorage(),
	names: POOL_STATS_NAMES,
	maxPerRun: 5,
	timeoutMs: UPLOAD_TIMEOUT_MS,
	now: () => Date.now()
});
var running = false;
/** Nothing is sent before this time (ms), set by a 429's `Retry-After`; this page load only. */
var nextTryAt = 0;
/** Sends what is due; resolves to how many games were accepted or refused for good. Never throws. */
async function runGlobalUpload(store, overrides = {}) {
	const deps = {
		...defaultDeps(),
		...overrides
	};
	if (running || !deps.baseUrl || readConsent(deps.storage) !== "on" || deps.now() < nextTryAt) return 0;
	running = true;
	try {
		const since = Math.max(consentSince(deps.storage) ?? Number.POSITIVE_INFINITY, highWater(deps.storage) + 1);
		const sent = readSent(deps.storage);
		const due = (await store.listSaves()).filter((meta) => !meta.guided && !meta.adjusted && meta.roomPlay?.role !== "guest" && !meta.roomPlay?.cheats && !isCompetitiveSave(meta) && (meta.status === "won" || meta.status === "lost") && !sent.has(meta.id) && meta.updatedAt >= since && meta.updatedAt >= deps.now() - 24192e5).sort((a, b) => a.updatedAt - b.updatedAt);
		let done = 0;
		for (const meta of due) {
			if (done >= deps.maxPerRun) break;
			if (readConsent(deps.storage) !== "on") break;
			const result = globalResultOf(meta, deps.names, await globalIdOf(meta.id));
			if (!result) continue;
			let status;
			let retryAfter = 0;
			try {
				const response = await deps.fetch(`${deps.baseUrl}/global/result`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(result),
					signal: AbortSignal.timeout(deps.timeoutMs)
				});
				status = response.status;
				retryAfter = Number(response.headers.get("Retry-After"));
			} catch {
				break;
			}
			if (status === 429) {
				if (Number.isFinite(retryAfter) && retryAfter > 0) nextTryAt = deps.now() + Math.min(retryAfter, MAX_RETRY_AFTER_S) * 1e3;
				break;
			}
			if (status !== 200 && status !== 400 && status !== 507) break;
			markSent([meta.id], deps.storage, meta.updatedAt);
			done++;
			if (status === 507) break;
		}
		return done;
	} catch {
		return 0;
	} finally {
		running = false;
	}
}
/**
* Runs once now and again after each quiet spell following a save signal. Returns the stop function. Safe to call with
* sharing off: every run checks the consent first.
*/
function startGlobalUploads(store, overrides = {}, debounceMs = RUN_DEBOUNCE_MS) {
	let timer;
	const run = () => void runGlobalUpload(store, overrides).catch(() => void 0);
	const off = onSaveDataChanged((reason) => {
		if (reason !== "game" && reason !== "round") return;
		if (readConsent(overrides.storage ?? browserStorage()) !== "on") return;
		const game = store.state?.game;
		if (game && !game.outcome) return;
		if (timer !== void 0) clearTimeout(timer);
		timer = setTimeout(run, debounceMs);
	});
	run();
	return () => {
		off();
		if (timer !== void 0) clearTimeout(timer);
	};
}
export { startGlobalUploads };
