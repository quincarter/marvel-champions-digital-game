import { n as needsBackfill, s as buildCommit } from "./summary-backfill-CYIi3Kq0.js";
import { t as notifySaveDataChanged } from "./save-data-changed-uh6zJI-g.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
// src/progression/stats-backfill.ts
var progress = {
	running: false,
	done: 0,
	total: 0,
	written: 0
};
var listeners = /* @__PURE__ */ new Set();
var backfillProgress = () => progress;
/** Subscribes to progress; returns the unsubscribe function. */
function onBackfillProgress(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
function set(next) {
	progress = next;
	for (const listener of [...listeners]) listener(next);
}
/**
* Games this build could not fill in (their logs no longer replay to the same ending), so a launch does not replay them
* again. Kept per build: a new build may read them. Not an `mc-` key, so it stays on this device (sync sends only those).
*/
var BACKFILL_SKIP_KEY = "stats-backfill-skipped";
var browserStorage = () => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};
var buildKey = () => `${CLIENT_VERSION}+${buildCommit() ?? ""}`;
function skippedOf(storage) {
	try {
		const raw = storage?.getItem(BACKFILL_SKIP_KEY);
		const parsed = raw ? JSON.parse(raw) : null;
		if (!parsed || parsed.build !== buildKey() || !Array.isArray(parsed.ids)) return /* @__PURE__ */ new Set();
		return new Set(parsed.ids.filter((id) => typeof id === "string"));
	} catch {
		return /* @__PURE__ */ new Set();
	}
}
function rememberSkipped(storage, ids) {
	try {
		storage?.setItem(BACKFILL_SKIP_KEY, JSON.stringify({
			build: buildKey(),
			ids: [...ids]
		}));
	} catch {}
}
/** Fills in every finished game that needs it, one at a time; resolves when done. Does nothing while one runs. */
async function runStatsBackfill(store, storage = browserStorage()) {
	if (progress.running) return;
	const writer = {
		appVersion: CLIENT_VERSION,
		contentVersion: "",
		build: ""
	};
	const skipped = skippedOf(storage);
	const listed = (await store.listSaves()).filter((meta) => needsBackfill(meta, writer) && !skipped.has(meta.id));
	const ids = listed.map((meta) => meta.id);
	const stampOf = new Map(listed.map((meta) => [meta.id, meta.updatedAt]));
	/**
	* Whether a game that was not written is the same row it was when listed: then its replay failed, and it is skipped
	* on this build. A row that changed meanwhile (sync, or play) was not written for that reason only, and is asked
	* about again next launch.
	*/
	const unchanged = async (id) => {
		const now = (await store.listSaves()).find((meta) => meta.id === id);
		return !now || now.updatedAt === stampOf.get(id);
	};
	if (ids.length === 0) return;
	let written = 0;
	let done = 0;
	let stopped = false;
	try {
		for (const id of ids) {
			const result = await store.backfillSummaries([id]);
			if (result === -1) {
				stopped = true;
				break;
			}
			if (result > 0) written += result;
			else if (await unchanged(id)) skipped.add(id);
			done++;
			set({
				running: true,
				done,
				total: ids.length,
				written
			});
		}
	} catch {
		stopped = true;
	} finally {
		rememberSkipped(storage, skipped);
		if (done > 0) set({
			running: false,
			done,
			total: ids.length,
			written,
			...stopped ? { stopped: true } : {}
		});
		if (written > 0) notifySaveDataChanged("game");
	}
}
export { runStatsBackfill as i, backfillProgress as n, onBackfillProgress as r, BACKFILL_SKIP_KEY as t };
