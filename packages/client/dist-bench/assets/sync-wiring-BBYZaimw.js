const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/esm-BvUcl1at.js","assets/dist-Bun68IPf.js","assets/preload-helper-BhofnfyO.js"])))=>i.map(i=>d[i]);
import { c as POOL_STARTER_DECKS, l as POOL_VERSION, s as POOL_SCENARIOS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { n as setBeforeResume } from "./session-store-Br3D6ePJ.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { n as gameLabelOf } from "./continue-label-Wy4wmbIM.js";
import { r as reloadGuidePrefsFromStorage } from "./guide-store-BNm0s3vv.js";
import { d as refreshUnlocks, i as dropUnlockCaches } from "./progression-CQTdvYyC.js";
import { i as hasAppPlugin } from "./app-links-C6J0Igsy.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
import { t as emitSyncApplied } from "./sync-events-D2L_f6vR.js";
import { c as withoutLocalToken, i as isCampaignRows, o as stampedWrite } from "./campaign-storage-CWlS0x0x.js";
import { o as SAVED_DATABASES } from "./save-file-DTKmYj8o.js";
import { a as saveSyncCode, d as settle, f as IdbSyncStateStore, i as newRecoveryCode, l as open, n as deriveCredentials, o as committed, r as loadSyncCode, t as clearSyncCode, u as savedKeys } from "./sync-credentials-ztWRIsXJ.js";
import { a as formatLinkCode, d as sendSyncLink, g as RECORD_KEY_PATTERN, l as receiveSyncLink, n as SyncStatusStore, s as parseLinkCode, t as OFF_STATUS, u as receiveSyncLinkCode, v as parseRecoveryCode } from "./sync-status-C3nU6mIV.js";
import { n as onSaveDataChanged } from "./save-data-changed-uh6zJI-g.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import "./version-CV8y2rRT.js";
import { n as isNewerVersion } from "./app-version-Bfkgcw2n.js";
import { c as toBase64Url, t as fromBase64Url } from "./transfer-crypto-CDXswlv2.js";
// src/platform/app-state.ts
/**
* The Android or iOS app coming to the front or going to the background, as the shell reports it (`@capacitor/app`'s
* `appStateChange`). A WebView is not sure to raise `visibilitychange` when the player switches apps, so device sync
* listens here too: a pull when the app comes back, a push of waiting changes when it goes (a game finished on a
* tablet that was closed at once could leave the phone's stats behind; reported on Discord, 2026-11-29).
*
* Elsewhere (the web, the desktop app, an APK built before the App plugin) there is nothing to listen to and the
* listener is never called. The plugin is loaded only where it exists, as `platform/app-links.ts` does.
*/
async function capacitorApp() {
	const { App } = await __vitePreload(async () => {
		const { App } = await import("./esm-BvUcl1at.js");
		return { App };
	}, __vite__mapDeps([0,1,2]));
	return App;
}
/** The source for this build, or null where the shell reports no app state. */
function appStateSourceFor(platform = detectPlatform(), hasPlugin = hasAppPlugin) {
	return platform === "capacitor" && hasPlugin() ? capacitorApp() : null;
}
/**
* Calls `listener(true)` when the app comes to the front and `listener(false)` when it goes to the background, until
* the returned function is called. Never throws: a plugin that fails to load just reports nothing.
*/
function onAppStateChange(listener, source = appStateSourceFor()) {
	if (!source) return () => {};
	let stopped = false;
	let remove = null;
	source.then((app) => app.addListener("appStateChange", (state) => listener(state.isActive))).then((handle) => {
		remove = () => void handle.remove();
		if (stopped) remove();
	}).catch(() => {});
	return () => {
		stopped = true;
		remove?.();
		remove = null;
	};
}
var OpenGameTracker = class {
	#now;
	#resuming = null;
	#since = 0;
	#sawTable = false;
	constructor(now = Date.now) {
		this.#now = now;
	}
	/** Continue is opening this game. */
	begin(gameId) {
		this.#resuming = gameId;
		this.#since = this.#now();
		this.#sawTable = false;
	}
	/** Feed the table's presence; releases the held id once the table has been and gone, or the open never happened. */
	observe(onTable) {
		if (this.#resuming === null) return;
		if (onTable) this.#sawTable = true;
		else if (this.#sawTable || this.#now() - this.#since > 3e4) this.#resuming = null;
	}
	/** The game sync must not write: the one being resumed, else the one on the table (null when none). */
	current(onTable, tableGameId) {
		this.observe(onTable);
		return this.#resuming ?? (onTable ? tableGameId : null);
	}
};
// src/sync/sync-local.ts
/**
* This device's save data as sync's logical records (`sync-types.ts` has the key scheme), and the way back: records
* another device changed are written into the right store, and deletions removed.
*
* It reads and writes the same databases an export does (`SAVED_DATABASES`, plus the `mc-*` `localStorage` entries
* except the per-device ones in `SYNC_EXCLUDED_KEYS`), generically: a store added to the spec list is picked up with
* no change here, as one record per row under `db:<database>:<store>:<key>`. Only `mc-saves` is special, because a
* game is too big for one record and its parts change at different rates: per game a `meta` record (the summary row
* plus `logHash`, so two devices can compare logs without reading them), a `baseline`, and the command log in chunks
* of `LOG_CHUNK` by seq, so a turn usually rewrites one chunk.
*
* A snapshot is cheap when little changed: per game it keeps the baseline and chunk records of the last read, keyed by
* the meta's (updatedAt, commandCount, status), and re-reads a game's baseline and log only when that changed. The
* cache lives in the instance (one session) and a game this instance wrote is dropped from it.
*
* Apply never writes the game being played (`openGameId`): its session holds the log in memory and would append over
* it. The sync engine filters those out; asking for one here is a bug, so it throws rather than skipping. Apply is
* atomic per database (a failed request aborts that database's transaction), not across databases.
*
* A store or database this build doesn't know (written by a newer build) is neither read nor written: records for it
* are ignored on apply. The spec list, the factory and `localStorage` are injectable so tests run on `fake-indexeddb`.
*/
/**
* The `mc-*` localStorage keys that describe this device, not the player: an export keeps them (a restore on the same
* machine wants them) but sync neither sends nor applies them. Verdicts, by key:
*  - `mc-settings`: window mode, resolution, power and volume choices; wrong on another screen.
*  - `mc-break-time-start`: a running break timer of this session.
*  - `mc-update-dismissed`: the release this install's update banner was dismissed for.
*  - `mc-seats-recommended-collapsed`: a layout choice for this screen.
* Synced on purpose: `mc-unlocks`, `mc-unlocked-everything`, `mc-guide`, `mc-deck-feats`, `mc-achievements-seen`,
* `mc-rank-seen` and `mc-deck-freeze-optin:*` (progress, preferences about the player, and a campaign's choices).
*/
var SYNC_EXCLUDED_KEYS = /* @__PURE__ */ new Set([
	"mc-settings",
	"mc-break-time-start",
	"mc-update-dismissed",
	"mc-seats-recommended-collapsed"
]);
var SAVES_DB = "mc-saves";
var GAME_STORES = /* @__PURE__ */ new Set([
	"games",
	"baselines",
	"commands"
]);
/** JSON with object keys sorted at every level, so equal values always serialize the same. */
function canonicalJson(value) {
	return JSON.stringify(value, (_key, v) => {
		if (v && typeof v === "object" && !Array.isArray(v)) return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
		return v;
	});
}
function base64url(bytes) {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
/** SHA-256 of the canonical JSON of `value`, in unpadded base64url. */
async function hashValue(value) {
	const bytes = new TextEncoder().encode(canonicalJson(value) ?? "null");
	return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
}
function pathValue(row, path) {
	let at = row;
	for (const part of path.split(".")) {
		if (at === null || typeof at !== "object") return void 0;
		at = at[part];
	}
	return at;
}
/**
* One key part as text, losslessly: a number is `#123`, and in a string "%" "/" and a leading "#" are percent-escaped,
* so "/" can join a compound key's parts and a number never reads as a string (or the reverse).
*/
function encodePart(part) {
	if (typeof part === "number") return `#${part}`;
	return String(part).replace(/%/g, "%25").replace(/\//g, "%2F").replace(/^#/, "%23");
}
function decodePart(text) {
	if (text.startsWith("#")) return Number(text.slice(1));
	return text.replace(/%2F/g, "/").replace(/%23/g, "#").replace(/%25/g, "%");
}
/** A row's logical key part: its key path value, a compound key's parts joined with "/". */
function rowKey(store, row) {
	return (typeof store.keyPath === "string" ? [store.keyPath] : store.keyPath).map((path) => encodePart(pathValue(row, path))).join("/");
}
/** The IndexedDB key a logical key part names. */
function storeKey(store, key) {
	const parts = key.split("/").map(decodePart);
	return typeof store.keyPath === "string" ? parts[0] : parts;
}
function parseGameKey(key) {
	const match = /^game:(.+):(meta|baseline|log:(\d+))$/.exec(key);
	if (!match) return null;
	const id = match[1];
	if (match[2] === "meta") return {
		id,
		part: "meta"
	};
	if (match[2] === "baseline") return {
		id,
		part: "baseline"
	};
	return {
		id,
		part: "log",
		n: Number(match[3])
	};
}
/** A key's `db:<database>:<store>:<key>` parts; the key may itself contain ":". */
function parseDbKey(key) {
	const match = /^db:([^:]+):([^:]+):(.*)$/s.exec(key);
	return match ? {
		database: match[1],
		store: match[2],
		key: match[3]
	} : null;
}
var chunkRange = (id, n) => IDBKeyRange.bound([id, n * 64], [id, (n + 1) * 64], false, true);
var wholeLog = (id) => IDBKeyRange.bound([id, 0], [id, Infinity]);
/** The game a logical key belongs to, if it is a game key. */
function gameIdOf$1(key) {
	return parseGameKey(key)?.id ?? null;
}
/** Whether a set of a game's records (as `copyGame` takes them) is a campaign game: "keep both" isn't offered for one. */
function isCampaignGame(records) {
	return (records.find((record) => parseGameKey(record.key)?.part === "meta")?.value)?.campaignId != null;
}
var isSavesSpec = (spec) => spec.name === SAVES_DB && [...GAME_STORES].every((name) => spec.stores.some((s) => s.name === name));
var IdbLocalSaveData = class {
	#deps;
	#specs;
	#cache = /* @__PURE__ */ new Map();
	constructor(deps) {
		this.#deps = deps;
		this.#specs = deps.databases ?? SAVED_DATABASES;
	}
	openGameId() {
		return this.#deps.openGameId();
	}
	async snapshot() {
		const records = [];
		for (const spec of this.#specs) {
			const saves = isSavesSpec(spec);
			if (saves) records.push(...await this.#gameRecords(spec));
			const rows = await this.#readDatabase(spec, saves ? GAME_STORES : /* @__PURE__ */ new Set());
			for (const store of spec.stores) {
				if (saves && GAME_STORES.has(store.name)) continue;
				for (const value of rows.get(store.name) ?? []) {
					const stamp = rowStamp(value);
					const carried = isCampaignRows(spec.name, store.name) ? withoutLocalToken(value) : value;
					records.push({
						key: `db:${spec.name}:${store.name}:${rowKey(store, value)}`,
						value: carried,
						hash: await hashValue(carried),
						stamp
					});
				}
			}
		}
		const storage = this.#deps.localStorage;
		if (storage) for (const key of savedKeys(storage).sort()) {
			if (SYNC_EXCLUDED_KEYS.has(key)) continue;
			const value = storage.getItem(key);
			if (value !== null) records.push({
				key: `ls:${key}`,
				value,
				hash: await hashValue(value),
				stamp: 0
			});
		}
		return records;
	}
	/** Every row of `spec`'s stores except `skip`, in one read transaction. */
	async #readDatabase(spec, skip) {
		const names = spec.stores.map((store) => store.name).filter((name) => !skip.has(name));
		if (names.length === 0) return /* @__PURE__ */ new Map();
		const db = await open(this.#deps.indexedDB, spec);
		try {
			const transaction = db.transaction(names, "readonly");
			const done = committed(transaction);
			const all = await Promise.all(names.map((name) => settle(transaction.objectStore(name).getAll())));
			await done;
			return new Map(names.map((name, i) => [name, all[i]]));
		} finally {
			db.close();
		}
	}
	async #gameRecords(spec) {
		const db = await open(this.#deps.indexedDB, spec);
		try {
			const listing = db.transaction("games", "readonly");
			const listed = committed(listing);
			const metas = await settle(listing.objectStore("games").getAll());
			await listed;
			const records = [];
			const seen = /* @__PURE__ */ new Set();
			for (const listedMeta of metas.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
				const id = listedMeta.id;
				let meta = listedMeta;
				let entry = this.#cache.get(id);
				if (!entry || entry.sig !== sigOf(meta)) {
					const reading = db.transaction([
						"games",
						"baselines",
						"commands"
					], "readonly");
					const read = committed(reading);
					const [fresh, baseline, rows] = await Promise.all([
						settle(reading.objectStore("games").get(id)),
						settle(reading.objectStore("baselines").get(id)),
						settle(reading.objectStore("commands").getAll(wholeLog(id)))
					]);
					await read;
					if (!fresh) continue;
					meta = fresh;
					entry = await buildEntry(meta, baseline, rows);
					this.#cache.set(id, entry);
				}
				seen.add(id);
				const value = {
					...meta.status === "incompatible" ? {
						...meta,
						status: "active"
					} : meta,
					logHash: entry.logHash
				};
				records.push({
					key: `game:${id}:meta`,
					value,
					hash: await hashValue(value),
					stamp: stampOf(meta)
				});
				if (entry.baseline) records.push(entry.baseline);
				records.push(...entry.chunks);
			}
			for (const id of [...this.#cache.keys()]) if (!seen.has(id)) this.#cache.delete(id);
			return records;
		} finally {
			db.close();
		}
	}
	async apply(write, deleted) {
		const playing = this.#deps.openGameId();
		if (playing !== null) {
			for (const key of [...write.map((w) => w.key), ...deleted]) if (gameIdOf$1(key) === playing) throw new Error(`sync must not write the game being played (${playing}): ${key}`);
		}
		this.#validate(write, deleted);
		for (const key of [...write.map((w) => w.key), ...deleted]) {
			const id = gameIdOf$1(key);
			if (id !== null) this.#cache.delete(id);
		}
		for (const spec of this.#specs) await this.#writeDatabase(spec, write, deleted);
		const storage = this.#deps.localStorage;
		if (!storage) return;
		for (const key of deleted) if (key.startsWith("ls:")) storage.removeItem(key.slice(3));
		for (const { key, value } of write) if (key.startsWith("ls:") && typeof value === "string") storage.setItem(key.slice(3), value);
	}
	/** Rejects records that are malformed or aimed at something sync must not write, before anything is written. */
	#validate(write, deleted) {
		const lsName = (key) => key.startsWith("ls:") ? key.slice(3) : null;
		for (const key of [...write.map((w) => w.key), ...deleted]) {
			const name = lsName(key);
			if (name !== null && (!name.startsWith("mc-") || SYNC_EXCLUDED_KEYS.has(name))) throw new Error(`sync does not carry the local setting ${name}`);
			if (key.startsWith(`db:${SAVES_DB}:`)) throw new Error(`saved games sync as game records, not ${key}`);
		}
		for (const { key, value } of write) {
			const game = parseGameKey(key);
			if (!game) continue;
			const object = value;
			if (game.part === "meta" && object?.["id"] !== game.id) throw new Error(`${key}: the meta is for another game`);
			if (game.part === "baseline" && object?.["gameId"] !== game.id) throw new Error(`${key}: the baseline is for another game`);
			if (game.part === "log") {
				const commands = object?.["commands"];
				if (!Array.isArray(commands) || commands.length > 64) throw new Error(`${key}: not a log chunk`);
			}
		}
	}
	/** One database's share of an apply, in one transaction. Records of stores this build doesn't have are ignored. */
	async #writeDatabase(spec, write, deleted) {
		const saves = isSavesSpec(spec);
		const stores = new Map(spec.stores.map((store) => [store.name, store]));
		const mine = (key) => {
			const parsed = parseDbKey(key);
			const store = parsed && parsed.database === spec.name ? stores.get(parsed.store) : void 0;
			return parsed && store ? {
				store,
				key: parsed.key
			} : null;
		};
		const gameDeletes = saves ? deleted.map((key) => parseGameKey(key)).filter((k) => k !== null) : [];
		const gameWrites = saves ? write.flatMap((w) => {
			const parsed = parseGameKey(w.key);
			return parsed ? [{
				parsed,
				value: w.value
			}] : [];
		}) : [];
		const dbDeletes = deleted.flatMap((key) => {
			const found = mine(key);
			return found ? [found] : [];
		});
		const dbWrites = write.flatMap((w) => {
			const found = mine(w.key);
			return found ? [{
				...found,
				value: w.value
			}] : [];
		});
		if (!gameDeletes.length && !gameWrites.length && !dbDeletes.length && !dbWrites.length) return;
		const db = await open(this.#deps.indexedDB, spec);
		try {
			const playing = this.#deps.openGameId();
			if (saves && playing !== null) {
				if ([...gameDeletes, ...gameWrites.map((w) => w.parsed)].some((k) => k.id === playing)) throw new Error(`sync must not write the game being played (${playing})`);
			}
			const transaction = db.transaction(spec.stores.map((store) => store.name), "readwrite");
			const done = committed(transaction);
			try {
				for (const { store, key } of dbDeletes) transaction.objectStore(store.name).delete(storeKey(store, key));
				await this.#writeGames(transaction, gameDeletes, gameWrites);
				for (const { store, value } of dbWrites) {
					const rows = transaction.objectStore(store.name);
					if (!isCampaignRows(spec.name, store.name)) {
						rows.put(value);
						continue;
					}
					const key = value.id;
					const read = rows.get(key);
					read.onsuccess = () => rows.put(stampedWrite(value, read.result));
				}
			} catch (cause) {
				transaction.abort();
				await done.catch(() => void 0);
				throw cause;
			}
			await done;
		} finally {
			db.close();
		}
	}
	/** Game deletes and writes inside `transaction`. Several games can be in progress, so no status is changed. */
	async #writeGames(transaction, deletes, writes) {
		if (!deletes.length && !writes.length) return;
		const games = transaction.objectStore("games");
		const commands = transaction.objectStore("commands");
		for (const k of deletes) if (k.part === "meta") {
			games.delete(k.id);
			transaction.objectStore("baselines").delete(k.id);
			commands.delete(wholeLog(k.id));
		} else if (k.part === "baseline") transaction.objectStore("baselines").delete(k.id);
		else commands.delete(chunkRange(k.id, k.n));
		for (const { parsed, value } of writes) if (parsed.part === "meta") {
			const { logHash: _logHash, ...meta } = value;
			games.put(meta);
		} else if (parsed.part === "baseline") transaction.objectStore("baselines").put(value);
		else {
			commands.delete(chunkRange(parsed.id, parsed.n));
			value.commands.forEach((command, i) => {
				commands.put({
					gameId: parsed.id,
					seq: parsed.n * 64 + i,
					command
				});
			});
		}
	}
	async copyGame(records) {
		if (isCampaignGame(records)) throw new Error("a campaign game can't be kept as a second copy");
		const spec = this.#specs.find(isSavesSpec);
		if (!spec) throw new Error("no saved-games database to copy into");
		const id = (this.#deps.newId ?? (() => crypto.randomUUID()))();
		const db = await open(this.#deps.indexedDB, spec);
		try {
			const transaction = db.transaction([
				"games",
				"baselines",
				"commands"
			], "readwrite");
			const done = committed(transaction);
			try {
				const renamed = [];
				for (const { key, value } of records) {
					const parsed = parseGameKey(key);
					if (!parsed) continue;
					if (parsed.part === "meta") {
						const meta = value;
						renamed.push({
							parsed: {
								id,
								part: "meta"
							},
							value: {
								...meta,
								id
							}
						});
					} else if (parsed.part === "baseline") renamed.push({
						parsed: {
							id,
							part: "baseline"
						},
						value: {
							...value,
							gameId: id
						}
					});
					else renamed.push({
						parsed: {
							id,
							part: "log",
							n: parsed.n
						},
						value
					});
				}
				if (!renamed.some((r) => r.parsed.part === "meta")) throw new Error("the records to copy have no game meta");
				await this.#writeGames(transaction, [], renamed);
			} catch (cause) {
				transaction.abort();
				await done.catch(() => void 0);
				throw cause;
			}
			await done;
		} finally {
			db.close();
		}
		return id;
	}
};
/**
* A row's own last-change time for last-write-wins: its `updatedAt` as epoch milliseconds, whether stored as a number
* or as an ISO date string (decks keep one); 0 when it has none or it can't be read.
*/
function rowStamp(row) {
	const at = row?.updatedAt;
	if (typeof at === "number") return Number.isFinite(at) ? at : 0;
	if (typeof at === "string") {
		const parsed = Date.parse(at);
		return Number.isNaN(parsed) ? 0 : parsed;
	}
	return 0;
}
var sigOf = (meta) => `${meta.updatedAt}|${meta.commandCount}|${meta.status}`;
var stampOf = (meta) => typeof meta.updatedAt === "number" ? meta.updatedAt : 0;
/** The baseline and chunk records of a game read now, and the log hash derived from the chunk hashes. */
async function buildEntry(meta, baseline, rows) {
	const id = meta.id;
	const stamp = stampOf(meta);
	const byChunk = /* @__PURE__ */ new Map();
	for (const row of rows.sort((a, b) => a.seq - b.seq)) {
		const n = Math.floor(row.seq / 64);
		const chunk = byChunk.get(n) ?? [];
		chunk.push(row.command);
		byChunk.set(n, chunk);
	}
	const chunks = [];
	for (const [n, commands] of byChunk) {
		const value = { commands };
		chunks.push({
			key: `game:${id}:log:${n}`,
			value,
			hash: await hashValue(value),
			stamp
		});
	}
	const logHash = await hashValue(chunks.map((chunk) => [chunk.key, chunk.hash]));
	const baselineRecord = baseline === void 0 ? null : {
		key: `game:${id}:baseline`,
		value: baseline,
		hash: await hashValue(baseline),
		stamp
	};
	return {
		sig: sigOf(meta),
		logHash,
		baseline: baselineRecord,
		chunks
	};
}
// src/sync/sync-api.ts
/**
* A typed client for the device-sync routes (`@mc/sync-worker/sync-protocol`, issue #276 step 2). Like
* `save-data/transfer-client.ts`, every call answers `{ ok: true, ... }` or `{ ok: false, failure }`, with one plain
* failure kind per thing a screen would say, so nothing above this file inspects a status code. Response bodies are
* checked before they are trusted: a Worker that answers 200 with something else is "unavailable", not a crash later.
*/
/** How long a request may take before it counts as the service being unavailable. */
var SYNC_TIMEOUT_MS = 2e4;
function defaultDeps() {
	return {
		baseUrl: syncServiceUrl(),
		fetch: (...args) => globalThis.fetch(...args)
	};
}
var isObject = (value) => typeof value === "object" && value !== null;
var isCount = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
function isSpaceInfo(value) {
	return isObject(value) && isCount(value.cursor) && isCount(value.bytes) && isCount(value.maxBytes) && isCount(value.records) && isCount(value.createdAt) && isCount(value.epoch);
}
function isSyncRecord(value) {
	if (!isObject(value) || typeof value.key !== "string" || !RECORD_KEY_PATTERN.test(value.key)) return false;
	if (!isCount(value.version) || value.version < 1 || typeof value.deleted !== "boolean") return false;
	return value.deleted ? value.data === void 0 : typeof value.data === "string" && value.data.length > 0;
}
/**
* A page after `since`: the cursor never goes back, advances when there is more, and every record sits in
* (since, cursor] in ascending order, so a client that trusts it can never loop or skip.
*/
function isSyncChanges(value, since) {
	if (!isObject(value) || !isCount(value.cursor) || !isCount(value.epoch) || typeof value.more !== "boolean") return false;
	if (!Array.isArray(value.records) || !value.records.every(isSyncRecord)) return false;
	if (value.cursor < since && (value.more || value.records.length > 0)) return false;
	if (value.more && value.cursor <= since) return false;
	let previous = Math.min(since, value.cursor);
	for (const record of value.records) {
		if (record.version <= previous || record.version > value.cursor) return false;
		previous = record.version;
	}
	return true;
}
function isOpResult(value) {
	if (!isObject(value) || typeof value.key !== "string" || !isCount(value.version)) return false;
	return value.ok === true || value.ok === false && value.reason === "conflict";
}
/** The answer must be about exactly the ops sent, in order. */
function isBatchResult(value, ops) {
	return isObject(value) && isCount(value.cursor) && Array.isArray(value.results) && value.results.length === ops.length && value.results.every((result, i) => isOpResult(result) && result.key === ops[i].key);
}
async function errorOf(response) {
	try {
		const body = await response.json();
		return isObject(body) ? body : null;
	} catch {
		return null;
	}
}
async function failureOf(response) {
	const { status } = response;
	const reason = (await errorOf(response))?.reason;
	if (status === 404) return { kind: reason === "not-found" ? "not-found" : "unsupported" };
	if (status === 405) return { kind: "unsupported" };
	if (reason === "space-full") return { kind: "space-full" };
	if (status === 413 || reason === "too-large" || reason === "too-many-ops") return { kind: "too-large" };
	if (status === 429) {
		const seconds = Number(response.headers.get("Retry-After"));
		const retryAfterSeconds = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : void 0;
		return {
			kind: reason === "blocked" ? "blocked" : "rate-limited",
			...retryAfterSeconds && { retryAfterSeconds }
		};
	}
	return { kind: "unavailable" };
}
/** Sends one authorized request and, when `expect` accepts the status, parses the JSON body with `check`. */
async function call(deps, creds, path, init, accept, check) {
	if (!deps.baseUrl) return {
		ok: false,
		failure: { kind: "unavailable" }
	};
	let response;
	try {
		const headers = {
			...init.headers,
			Authorization: `Bearer ${creds.token}`
		};
		response = await deps.fetch(`${deps.baseUrl}/sync/${creds.spaceId}${path}`, {
			...init,
			headers,
			signal: AbortSignal.timeout(SYNC_TIMEOUT_MS)
		});
	} catch {
		return {
			ok: false,
			failure: { kind: "unavailable" }
		};
	}
	if (!accept.includes(response.status)) return {
		ok: false,
		failure: await failureOf(response)
	};
	try {
		const value = check(response.status === 204 ? null : await response.json());
		return value === null ? {
			ok: false,
			failure: { kind: "unavailable" }
		} : {
			ok: true,
			value,
			status: response.status
		};
	} catch {
		return {
			ok: false,
			failure: { kind: "unavailable" }
		};
	}
}
/** Creates the space for these credentials; `created` is false when it already existed (same token). */
async function createSpace(creds, deps = defaultDeps()) {
	const got = await call(deps, creds, "", { method: "POST" }, [200, 201], (body) => isSpaceInfo(body) ? body : null);
	return got.ok ? {
		ok: true,
		info: got.value,
		created: got.status === 201
	} : got;
}
/** The space's cursor and size; `not-found` is how a wrong or unused recovery code shows up. */
async function spaceInfo(creds, deps = defaultDeps()) {
	const got = await call(deps, creds, "", { method: "GET" }, [200], (body) => isSpaceInfo(body) ? body : null);
	return got.ok ? {
		ok: true,
		info: got.value
	} : got;
}
/**
* One page of records changed after version `since`; call again with `changes.cursor` while `changes.more`.
* Throws a `RangeError` for a `since` that is not a finite number (a caller bug).
*/
async function changes(creds, since, deps = defaultDeps()) {
	if (!Number.isFinite(since)) throw new RangeError("changes needs a finite `since`.");
	const from = Math.max(0, Math.trunc(since));
	const got = await call(deps, creds, `/changes?since=${from}`, { method: "GET" }, [200], (body) => isSyncChanges(body, from) ? body : null);
	return got.ok ? {
		ok: true,
		changes: got.value
	} : got;
}
/**
* Writes 1 to `MAX_BATCH_OPS` ops; a stale `baseVersion` comes back as a per-op conflict, not a failure. An empty
* batch throws a `RangeError` without a request (the caller skips it); more than the limit is `too-large`, also unsent.
*/
async function batch(creds, ops, deps = defaultDeps()) {
	if (ops.length === 0) throw new RangeError("batch needs at least one op.");
	if (ops.length > 100) return {
		ok: false,
		failure: { kind: "too-large" }
	};
	const got = await call(deps, creds, "/batch", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ ops })
	}, [200], (body) => isBatchResult(body, ops) ? body : null);
	return got.ok ? {
		ok: true,
		result: got.value
	} : got;
}
/** Wipes the space and every record in it. */
async function deleteSpace(creds, deps = defaultDeps()) {
	const got = await call(deps, creds, "", { method: "DELETE" }, [204], () => true);
	return got.ok ? { ok: true } : got;
}
// src/sync/sync-merge.ts
/** The version `parseUnlockPrefs` trusts charges from (`UNLOCK_PREFS_VERSION`); other versions' charges are dropped. */
var CHARGES_VERSION = 2;
var parse = (raw) => {
	if (typeof raw !== "string") return null;
	try {
		const value = JSON.parse(raw);
		return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
	} catch {
		return null;
	}
};
var strings = (value) => Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
var union = (a, b) => [.../* @__PURE__ */ new Set([...strings(a), ...strings(b)])].sort();
function chargesOf(prefs) {
	if (prefs.version !== CHARGES_VERSION || !Array.isArray(prefs.charges)) return [];
	return prefs.charges.filter((c) => typeof c === "object" && c !== null && typeof c.id === "string" && typeof c.points === "number");
}
/**
* Merges two stored `mc-unlocks` values (JSON text) so that neither player's picks or spending is lost:
*  - `heroIds`, `campaignIds`, `scenarioIds`: the union (sorted), since each id is something a player opened.
*  - `charges`: the union by id, taking the larger `points` for an id on both sides. Charges never shrink and spent
*    points are earned-minus-charged, so keeping every charge never gives back points the player already used. Only
*    charges stored at the current version count, as when the app loads them.
*  - `unlockAll`, `officialPrintAndPlay`: on if either side has them on (the more open choice; both are free to turn off).
*  - `version`: the current charges version, whichever sides had it; any other field comes from the first value, then
*    the second.
* Text that isn't a JSON object loses to text that is; two bad values give the first.
*/
function mergeUnlocks(a, b) {
	const left = parse(a);
	const right = parse(b);
	if (!left && !right) return typeof a === "string" ? a : "{}";
	if (!right) return a;
	if (!left) return b;
	const charges = /* @__PURE__ */ new Map();
	for (const charge of [...chargesOf(left), ...chargesOf(right)]) charges.set(charge.id, Math.max(charges.get(charge.id) ?? 0, charge.points));
	const merged = {
		...right,
		...left,
		version: CHARGES_VERSION,
		unlockAll: left.unlockAll === true || right.unlockAll === true,
		heroIds: union(left.heroIds, right.heroIds),
		campaignIds: union(left.campaignIds, right.campaignIds),
		scenarioIds: union(left.scenarioIds, right.scenarioIds),
		charges: [...charges].sort(([x], [y]) => x < y ? -1 : 1).map(([id, points]) => ({
			id,
			points
		}))
	};
	if (left.officialPrintAndPlay === true || right.officialPrintAndPlay === true) merged.officialPrintAndPlay = true;
	return JSON.stringify(merged);
}
/** The cap `readModInstalls` keeps (`progression/mod-installs.ts`); a longer merged record would lose entries on read. */
var MOD_INSTALLS_MAX_ENTRIES = 500;
/**
* Merges two stored `mc-mod-installs` values (`{ <pack id>: <pack kind> }`): the install record only grows, so both
* devices' packs are kept. A pack on both sides keeps the first kind seen (the first value's, as `noteModInstalls`
* keeps a pack's first kind). Non-string kinds are dropped; the result holds at most 500 entries (the reader's cap),
* the first value's before the second's. Text that isn't a JSON object loses to text that is; two bad values give the first.
*/
function mergeModInstalls(a, b) {
	const left = parse(a);
	const right = parse(b);
	if (!left && !right) return typeof a === "string" ? a : "{}";
	if (!right) return a;
	if (!left) return b;
	const out = {};
	for (const record of [left, right]) for (const [id, kind] of Object.entries(record)) {
		if (Object.keys(out).length >= MOD_INSTALLS_MAX_ENTRIES) break;
		if (typeof kind === "string" && !Object.hasOwn(out, id)) out[id] = kind;
	}
	return JSON.stringify(out);
}
/** Merge functions by logical key, for `SyncEngineDeps.mergers`. */
var DEFAULT_MERGERS = {
	"ls:mc-unlocks": mergeUnlocks,
	"ls:mc-mod-installs": mergeModInstalls
};
// src/sync/sync-records.ts
/**
* How one synced record becomes what the server stores (issue #276, step 2). The server keeps an opaque key and an
* opaque blob; the real name ("game:abc:meta", "db:decks:...") and the contents exist only on the devices.
*
*  - The stored key is an HMAC-SHA256 of the logical key under a key derived from the recovery code: deterministic,
*    so every device finds the same record, and unlinkable to game or deck ids for anyone without the code.
*  - The contents are JSON, gzipped (before encrypting, since ciphertext doesn't compress), then AES-256-GCM with a
*    random 12-byte IV. The sealed JSON is `{ k: logicalKey, s: stamp, v: value }`, because a device pulling a record
*    it has never seen holds only the server's record key. Two optional additions (mixed app versions): `w: { app,
*    content }`, the build that sealed it, and `d`, a `db:` record's database version; a build older than the writer
*    keeps the record untouched (`sync-engine.ts`). Records without them are fine. The record key is the GCM
*    additional data, so a hostile or buggy server cannot hand back record A's ciphertext under record B's key, and
*    opening checks that the logical key inside hashes to the record key it was stored under.
*  - Layout, base64url: "MCS1" | iv(12) | ciphertext. One content key serves every record, which is safe because each
*    seal uses a fresh random IV (a space holds far fewer than the 2^32 seals where random-IV collisions matter).
*/
var MAGIC = new TextEncoder().encode("MCS1");
var IV_BYTES = 12;
var GCM_TAG_BYTES = 16;
var utf8 = new TextEncoder();
/**
* The additional data is the magic plus the record key, so neither the format tag nor the key can be swapped.
* Rollback is not prevented: a hostile server could replay an older ciphertext it once stored for a key, and it would
* still open. The `stamp` sealed inside lets a merge prefer the newer record (the engine's last-write-wins), and that
* is accepted: the server can withhold or roll back, but never read or forge.
*/
function aad(recordKey) {
	const key = utf8.encode(recordKey);
	const out = new Uint8Array(MAGIC.length + key.length);
	out.set(MAGIC, 0);
	out.set(key, MAGIC.length);
	return out;
}
/** A copy on a plain `ArrayBuffer`, which is what the WebCrypto types accept. */
function buf(bytes) {
	return new Uint8Array(bytes);
}
async function pipe(bytes, stream) {
	const out = new Response(new Blob([buf(bytes)]).stream().pipeThrough(stream));
	return new Uint8Array(await out.arrayBuffer());
}
/** The 43-character base64url key the server stores for a logical key. Deterministic per space. */
async function recordKeyOf(creds, logicalKey) {
	const mac = await crypto.subtle.sign("HMAC", creds.recordKeyKey, buf(utf8.encode(logicalKey)));
	return toBase64Url(new Uint8Array(mac));
}
/** Throws if WebCrypto or CompressionStream is missing, or the value isn't JSON-serializable. */
async function sealRecord(creds, logicalKey, value, stamp, extras = {}) {
	if (value === void 0) throw new Error("A record must be JSON-serializable.");
	const json = JSON.stringify({
		k: logicalKey,
		s: stamp,
		v: value,
		...extras.writer ? { w: {
			app: extras.writer.app,
			content: extras.writer.content
		} } : {},
		...extras.db === void 0 ? {} : { d: extras.db }
	});
	const recordKey = await recordKeyOf(creds, logicalKey);
	const compressed = await pipe(utf8.encode(json), new CompressionStream("gzip"));
	const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
	const cipher = new Uint8Array(await crypto.subtle.encrypt({
		name: "AES-GCM",
		iv: buf(iv),
		additionalData: aad(recordKey)
	}, creds.contentKey, buf(compressed)));
	const out = new Uint8Array(MAGIC.length + IV_BYTES + cipher.length);
	out.set(MAGIC, 0);
	out.set(iv, MAGIC.length);
	out.set(cipher, MAGIC.length + IV_BYTES);
	return {
		recordKey,
		data: toBase64Url(out)
	};
}
/** Reverses `sealRecord`. Throws an `Error` for a bad format, a wrong space or record key, or damaged contents. */
async function openRecord(creds, recordKey, data) {
	let bytes;
	try {
		bytes = fromBase64Url(data);
	} catch {
		throw new Error("The synced record isn't valid base64url.");
	}
	const header = MAGIC.length + IV_BYTES;
	if (bytes.length < header + GCM_TAG_BYTES || !MAGIC.every((byte, i) => bytes[i] === byte)) throw new Error("The synced record isn't in a format this version understands.");
	let compressed;
	try {
		compressed = new Uint8Array(await crypto.subtle.decrypt({
			name: "AES-GCM",
			iv: buf(bytes.subarray(MAGIC.length, header)),
			additionalData: aad(recordKey)
		}, creds.contentKey, buf(bytes.subarray(header))));
	} catch {
		throw new Error("The synced record couldn't be decrypted: wrong recovery code, wrong record or damaged data.");
	}
	let opened;
	try {
		const text = new TextDecoder("utf-8", { fatal: true }).decode(await pipe(compressed, new DecompressionStream("gzip")));
		opened = JSON.parse(text);
	} catch {
		throw new Error("The synced record was decrypted but its contents are damaged.");
	}
	if (typeof opened?.k !== "string" || typeof opened.s !== "number" || !("v" in opened)) throw new Error("The synced record was decrypted but its contents are damaged.");
	if (await recordKeyOf(creds, opened.k) !== recordKey) throw new Error("The synced record's name doesn't match the key it was stored under.");
	const w = opened.w;
	const writer = w && typeof w.app === "string" && typeof w.content === "string" ? {
		app: w.app,
		content: w.content
	} : void 0;
	const db = typeof opened.d === "number" && Number.isFinite(opened.d) ? opened.d : void 0;
	return {
		key: opened.k,
		stamp: opened.s,
		value: opened.v,
		...writer ? { writer } : {},
		...db === void 0 ? {} : { db }
	};
}
var defaultSyncApi = {
	changes: (creds, since) => changes(creds, since),
	batch: (creds, ops) => batch(creds, ops),
	createSpace: (creds) => createSpace(creds)
};
/** A parked record's entry key: a record this build can't use yet, remembered so the cursor can pass it. */
var PARK_PREFIX = "~parked:";
var GAME_KEY = /^game:(.+):(meta|baseline|log:\d+)$/;
var gameIdOf = (key) => GAME_KEY.exec(key)?.[1] ?? null;
var partOf = (key) => {
	const part = GAME_KEY.exec(key)?.[2];
	return part === void 0 ? null : part === "meta" ? "meta" : part === "baseline" ? "baseline" : "log";
};
var logNumber = (key) => Number(/:log:(\d+)$/.exec(key)?.[1] ?? 0);
/**
* A game's meta taken from the other device keeps this device's `adjusted` mark (`SaveMeta.adjusted`, issue #791):
* the mark is sticky, and an Undo past a reveal leaves nothing in the log to find it again by, so whichever log wins,
* a game adjusted on either device stays adjusted. The written meta then differs from the remote one, so the next sync
* pushes it back with the mark. Any other record, or a meta neither side marked, is the remote value as it is.
*/
function keptAdjusted(key, local, remote) {
	if (!(partOf(key) === "meta" || key.startsWith("db:mc-campaigns:campaigns:")) || typeof remote !== "object" || remote === null) return remote;
	const marked = (value) => typeof value === "object" && value !== null && value.adjusted === true;
	return marked(local) && !marked(remote) ? {
		...remote,
		adjusted: true
	} : remote;
}
var newApply = () => ({
	writes: [],
	deletes: [],
	entries: []
});
function commandsOf(value) {
	const commands = value?.commands;
	return Array.isArray(commands) ? commands : [];
}
function isPrefix(shorter, longer) {
	return shorter.length <= longer.length && shorter.every((c, i) => canonicalJson(c) === canonicalJson(longer[i]));
}
/** The app version a game's meta says last wrote it (`lastPlayedOn.appVersion`), if any. */
function appOfMeta(meta) {
	const app = meta?.lastPlayedOn?.appVersion;
	return typeof app === "string" ? app : void 0;
}
var num = (value) => typeof value === "number" ? value : 0;
var SyncEngine = class {
	#deps;
	#running = null;
	constructor(deps) {
		this.#deps = deps;
	}
	/** Runs one sync; a call while one is running joins it. */
	sync() {
		this.#running ??= new Run(this.#deps).execute().finally(() => {
			this.#running = null;
		});
		return this.#running;
	}
};
var Run = class {
	#d;
	#api;
	#now;
	#creds;
	#counts = {
		pulled: 0,
		applied: 0,
		pushed: 0,
		batches: 0,
		conflicts: 0,
		skipped: 0,
		waiting: 0
	};
	/** Things this run left alone because another device is on a newer build (becomes `newerElsewhere`). */
	#newer = 0;
	#entries = /* @__PURE__ */ new Map();
	/** Latest pulled record per record key, kept until the run ends so a later round still sees what is unresolved. */
	#remote = /* @__PURE__ */ new Map();
	#recordKeys = /* @__PURE__ */ new Map();
	/** The answer to a conflict, with the version of the remote meta it was given for (a newer remote asks again). */
	#choices = /* @__PURE__ */ new Map();
	/** Games already copied for "keep both", with the remote meta version copied. */
	#copied = /* @__PURE__ */ new Map();
	/**
	* Records this build could not use (they would not open, or belong to a store it lacks), by record key. They are kept
	* in the sync state as entries named `~parked:<recordKey>` so the cursor can move past them; their key is left alone
	* while they sit newer than what this device knows, and they are fetched again once when the build changes.
	*/
	#parked = /* @__PURE__ */ new Map();
	#refetchFrom = null;
	#fullState = null;
	#fullGames = /* @__PURE__ */ new Map();
	#cursor = 0;
	/** The space's creation time as last seen; a page that says otherwise means the space was recreated. */
	#epoch = null;
	#reset = false;
	/** The cursor must not be saved past this: a remote record before it is still waiting. */
	#hold = Infinity;
	constructor(deps) {
		this.#d = deps;
		this.#api = deps.api ?? defaultSyncApi;
		this.#now = deps.now ?? Date.now;
		this.#creds = deps.credentials;
	}
	#result(failure) {
		const newer = this.#newer > 0 || [...this.#parked.values()].some((p) => p.newer);
		const counts = {
			...this.#counts,
			...newer ? { newerElsewhere: true } : {}
		};
		return failure ? {
			ok: false,
			failure,
			...counts
		} : {
			ok: true,
			...counts
		};
	}
	async execute() {
		try {
			return await this.#execute();
		} catch (error) {
			return this.#result({
				kind: "error",
				message: error instanceof Error ? error.message : String(error)
			});
		}
	}
	async #execute() {
		const { state } = this.#d;
		const spaceId = this.#creds.spaceId;
		let meta = await state.meta();
		if (meta.spaceId !== spaceId) {
			await state.clear();
			const created = await this.#api.createSpace(this.#creds);
			if (!created.ok) return this.#result(created.failure);
			meta = {
				cursor: 0,
				lastSyncedAt: null,
				spaceId,
				epoch: null
			};
			await state.setMeta(meta);
		}
		this.#entries = new Map(await state.entries());
		this.#cursor = meta.cursor;
		this.#epoch = meta.epoch ?? null;
		this.#parked.clear();
		for (const entry of this.#entries.values()) if (entry.key.startsWith(PARK_PREFIX) && !entry.deleted) this.#parked.set(entry.recordKey, {
			version: entry.version,
			build: entry.hash,
			newer: entry.stamp === 1
		});
		const stale = [...this.#parked.values()].filter((p) => p.build !== this.#build);
		this.#refetchFrom = stale.length ? Math.max(0, Math.min(...stale.map((p) => p.version)) - 1) : null;
		for (let round = 1; round <= 3; round++) {
			this.#fullState = null;
			this.#fullGames.clear();
			const pulled = await this.#pullAll();
			if (pulled) return this.#result(pulled);
			const plan = await this.#reconcile();
			const pushed = await this.#push(plan.pushes);
			if ("failure" in pushed) return this.#result(pushed.failure);
			if (pushed.conflicts > 0) {
				if (round === 3) return this.#result({ kind: "retry-later" });
				continue;
			}
			await state.setMeta({
				cursor: Math.min(this.#cursor, this.#hold),
				lastSyncedAt: this.#now(),
				spaceId,
				epoch: this.#epoch
			});
			if (!plan.copied || round === 3) return this.#result();
		}
		return this.#result({ kind: "retry-later" });
	}
	async #pullAll() {
		let since = Math.min(this.#cursor, this.#refetchFrom ?? this.#cursor);
		this.#refetchFrom = null;
		for (;;) {
			const got = await this.#api.changes(this.#creds, since);
			if (!got.ok) return got.failure;
			const page = got.changes;
			const { epoch } = page;
			if (this.#epoch !== null && epoch !== this.#epoch) {
				if (this.#reset) return { kind: "unavailable" };
				this.#reset = true;
				await this.#d.state.clear();
				await this.#d.state.setMeta({
					cursor: 0,
					lastSyncedAt: null,
					spaceId: this.#creds.spaceId,
					epoch
				});
				this.#entries = /* @__PURE__ */ new Map();
				this.#remote.clear();
				this.#fullState = null;
				this.#fullGames.clear();
				this.#cursor = 0;
				this.#parked.clear();
				since = 0;
				this.#epoch = epoch;
				this.#hold = Infinity;
				continue;
			}
			this.#epoch = epoch;
			for (const record of page.records) {
				this.#counts.pulled++;
				const known = this.#remote.get(record.key);
				if (known && known.version >= record.version) continue;
				if (record.deleted || record.data === void 0) {
					await this.#unpark(record.key);
					this.#remote.set(record.key, {
						recordKey: record.key,
						version: record.version,
						deleted: true,
						key: null,
						stamp: 0,
						value: null,
						hash: ""
					});
					continue;
				}
				try {
					const opened = await openRecord(this.#creds, record.key, record.data);
					this.#remote.set(record.key, {
						recordKey: record.key,
						version: record.version,
						deleted: false,
						key: opened.key,
						stamp: opened.stamp,
						value: opened.value,
						hash: await hashValue(opened.value),
						writer: opened.writer,
						dbVersion: opened.db
					});
					await this.#unpark(record.key);
				} catch {
					this.#counts.skipped++;
					this.#remote.delete(record.key);
					await this.#park(record.key, record.version);
				}
			}
			if (page.more && page.cursor <= since) return { kind: "unavailable" };
			since = page.cursor;
			this.#cursor = Math.max(this.#cursor, page.cursor);
			if (!page.more) return null;
		}
	}
	get #build() {
		return this.#d.clientVersion ?? "1.0.0";
	}
	/** `newer`: parked because another device's build is newer (a store or database version this build lacks). */
	async #park(recordKey, version, newer = false) {
		const known = this.#parked.get(recordKey);
		if (known && known.version === version && known.build === this.#build && known.newer === newer) return;
		this.#parked.set(recordKey, {
			version,
			build: this.#build,
			newer
		});
		await this.#commit([{
			key: PARK_PREFIX + recordKey,
			recordKey,
			version,
			hash: this.#build,
			stamp: newer ? 1 : 0,
			deleted: false
		}]);
	}
	async #unpark(recordKey) {
		if (!this.#parked.delete(recordKey)) return;
		await this.#commit([{
			key: PARK_PREFIX + recordKey,
			recordKey,
			version: 0,
			hash: "",
			stamp: 0,
			deleted: true
		}]);
	}
	#isSynced(key) {
		if (key.startsWith("ls:")) {
			const excluded = this.#d.excludedLocalKeys ?? SYNC_EXCLUDED_KEYS;
			return !(excluded && (excluded.has(key) || excluded.has(key.slice(3))));
		}
		const db = /^db:([^:]+):([^:]+):/.exec(key);
		if (db) return (this.#d.knowsStore ?? ((database, store) => knowsSavedStore(database, store)))(db[1], db[2]);
		return gameIdOf(key) !== null;
	}
	/** Whether a `db:` record was sealed under a newer version of its database than this build has. */
	#newerDatabase(key, pulled) {
		const database = /^db:([^:]+):/.exec(key)?.[1];
		if (database === void 0 || pulled.dbVersion === void 0) return false;
		const mine = (this.#d.databaseVersion ?? savedDatabaseVersion)(database);
		return mine !== void 0 && pulled.dbVersion > mine;
	}
	/** Whether `app` is a newer build than this one. */
	#newerApp(app) {
		return isNewerVersion(app, this.#build);
	}
	async #recordKey(key) {
		let recordKey = this.#recordKeys.get(key);
		if (recordKey === void 0) {
			recordKey = await recordKeyOf(this.#creds, key);
			this.#recordKeys.set(key, recordKey);
		}
		return recordKey;
	}
	async #reconcile() {
		const now = this.#now();
		const locals = /* @__PURE__ */ new Map();
		const stampless = /* @__PURE__ */ new Set();
		for (const record of await this.#d.local.snapshot()) {
			if (!this.#isSynced(record.key)) continue;
			const entry = this.#entries.get(record.key);
			if (record.stamp <= 0 && !(entry && !entry.deleted && entry.hash === record.hash)) stampless.add(record.key);
			const stamp = record.stamp > 0 ? record.stamp : entry && !entry.deleted && entry.hash === record.hash ? entry.stamp : now;
			locals.set(record.key, {
				...record,
				stamp
			});
		}
		const nameOf = /* @__PURE__ */ new Map();
		for (const entry of this.#entries.values()) nameOf.set(entry.recordKey, entry.key);
		for (const key of locals.keys()) nameOf.set(await this.#recordKey(key), key);
		const blocked = /* @__PURE__ */ new Set();
		for (const [recordKey, { version }] of this.#parked) {
			const key = nameOf.get(recordKey);
			if (key !== void 0 && version > (this.#entries.get(key)?.version ?? 0)) blocked.add(key);
		}
		const remoteByKey = /* @__PURE__ */ new Map();
		for (const pulled of this.#remote.values()) {
			const key = pulled.key ?? nameOf.get(pulled.recordKey);
			if (key === void 0) continue;
			if (!this.#isSynced(key)) {
				if (key.startsWith("db:")) {
					await this.#park(pulled.recordKey, pulled.version, true);
					this.#newer++;
				}
				continue;
			}
			if (!pulled.deleted && this.#newerDatabase(key, pulled)) {
				await this.#park(pulled.recordKey, pulled.version, true);
				this.#newer++;
				blocked.add(key);
				continue;
			}
			if (pulled.version <= (this.#entries.get(key)?.version ?? 0)) continue;
			remoteByKey.set(key, pulled);
		}
		const keys = new Set(locals.keys());
		for (const key of this.#entries.keys()) if (this.#isSynced(key)) keys.add(key);
		for (const key of remoteByKey.keys()) keys.add(key);
		const adopted = [];
		const states = /* @__PURE__ */ new Map();
		for (const key of [...keys].sort()) {
			const local = locals.get(key);
			let entry = this.#entries.get(key);
			let remote = remoteByKey.get(key);
			const recordKey = remote?.recordKey ?? entry?.recordKey ?? await this.#recordKey(key);
			if (remote && (remote.deleted ? !local : local !== void 0 && !remote.deleted && local.hash === remote.hash)) {
				entry = {
					key,
					recordKey,
					version: remote.version,
					hash: remote.deleted ? "" : remote.hash,
					stamp: remote.deleted ? 0 : Math.max(remote.stamp, local?.stamp ?? 0),
					deleted: remote.deleted
				};
				adopted.push(entry);
				remote = void 0;
			}
			const localChanged = local ? !entry || entry.deleted || entry.hash !== local.hash : entry !== void 0 && !entry.deleted;
			states.set(key, {
				key,
				recordKey,
				local,
				entry,
				remote,
				localChanged,
				stampless: stampless.has(key)
			});
		}
		if (adopted.length) await this.#commit(adopted);
		const pushes = [];
		const plain = newApply();
		const games = /* @__PURE__ */ new Map();
		for (const state of states.values()) {
			const gameId = gameIdOf(state.key);
			if (gameId !== null) {
				const list = games.get(gameId) ?? [];
				list.push(state);
				games.set(gameId, list);
			} else if (blocked.has(state.key)) this.#counts.waiting++;
			else await this.#planPlain(state, plain, pushes);
		}
		await this.#applyAndCommit(plain);
		let copied = false;
		const open = this.#d.local.openGameId();
		for (const [gameId, list] of games) {
			if (list.some((s) => blocked.has(s.key))) {
				this.#defer(list);
				continue;
			}
			const apply = newApply();
			const didCopy = await this.#planGame(gameId, list, gameId === open, apply, pushes);
			copied ||= didCopy;
			if ((apply.writes.length || apply.deletes.length) && this.#d.local.openGameId() === gameId) {
				this.#defer(list);
				continue;
			}
			await this.#applyAndCommit(apply);
		}
		return {
			pushes,
			copied
		};
	}
	#base(state) {
		return state.remote?.version ?? state.entry?.version ?? 0;
	}
	#pushOf(state, pushes) {
		pushes.push({
			key: state.key,
			recordKey: state.recordKey,
			baseVersion: this.#base(state),
			record: state.local
		});
	}
	#applyOf(state, into) {
		const remote = state.remote;
		if (remote.deleted) {
			into.deletes.push(state.key);
			into.entries.push({
				key: state.key,
				recordKey: state.recordKey,
				version: remote.version,
				hash: "",
				stamp: 0,
				deleted: true
			});
		} else {
			into.writes.push({
				key: state.key,
				value: keptAdjusted(state.key, state.local?.value, remote.value)
			});
			into.entries.push({
				key: state.key,
				recordKey: state.recordKey,
				version: remote.version,
				hash: remote.hash,
				stamp: remote.stamp,
				deleted: false
			});
		}
	}
	async #planPlain(state, apply, pushes) {
		const { remote, local } = state;
		if (!remote) {
			if (state.localChanged) this.#pushOf(state, pushes);
			return;
		}
		if (!state.localChanged) return this.#applyOf(state, apply);
		if (!local) return this.#applyOf(state, apply);
		const merge = (this.#d.mergers ?? DEFAULT_MERGERS)[state.key];
		if (merge && !remote.deleted) {
			const merged = merge(local.value, remote.value);
			if (merged === remote.value) return this.#applyOf(state, apply);
			if (merged === local.value) return this.#pushOf(state, pushes);
			apply.writes.push({
				key: state.key,
				value: merged
			});
			pushes.push({
				key: state.key,
				recordKey: state.recordKey,
				baseVersion: remote.version,
				record: {
					key: state.key,
					value: merged,
					hash: await hashValue(merged),
					stamp: this.#now()
				}
			});
			return;
		}
		if (!remote.deleted && this.#newerApp(remote.writer?.app)) {
			this.#newer++;
			return this.#applyOf(state, apply);
		}
		if (!remote.deleted && !state.entry && state.stampless) return this.#applyOf(state, apply);
		if (remote.deleted || local.stamp >= remote.stamp) {
			const kept = remote.deleted ? local.value : keptAdjusted(state.key, remote.value, local.value);
			if (kept === local.value) return this.#pushOf(state, pushes);
			apply.writes.push({
				key: state.key,
				value: kept
			});
			pushes.push({
				key: state.key,
				recordKey: state.recordKey,
				baseVersion: this.#base(state),
				record: {
					...local,
					value: kept,
					hash: await hashValue(kept)
				}
			});
			return;
		}
		this.#applyOf(state, apply);
	}
	async #applyAndCommit(apply) {
		if (!apply.writes.length && !apply.deletes.length) return;
		await this.#d.local.apply(apply.writes, apply.deletes);
		this.#counts.applied += apply.writes.length + apply.deletes.length;
		await this.#commit(apply.entries);
	}
	async #commit(entries) {
		if (!entries.length) return;
		await this.#d.state.putEntries(entries);
		for (const entry of entries) this.#entries.set(entry.key, entry);
	}
	#defer(list) {
		this.#counts.waiting++;
		for (const state of list) if (state.remote) this.#hold = Math.min(this.#hold, state.remote.version - 1);
	}
	/** Returns whether it copied a game (the copy still has to be pushed). */
	async #planGame(gameId, list, isOpen, apply, pushes) {
		const localChanged = list.some((s) => s.localChanged);
		const remoteChanged = list.some((s) => s.remote);
		if (isOpen) {
			if (remoteChanged) this.#defer(list);
			else for (const s of list) if (s.localChanged) this.#pushOf(s, pushes);
			return false;
		}
		const metaOf = list.find((s) => partOf(s.key) === "meta");
		const localApp = appOfMeta(metaOf?.local?.value);
		const remoteApp = metaOf?.remote && !metaOf.remote.deleted ? appOfMeta(metaOf.remote.value) : void 0;
		if (this.#newerApp(localApp) || this.#newerApp(remoteApp) && !localChanged) return this.#planNewerWriterGame(gameId, list, localApp, remoteApp, apply, pushes);
		if (!remoteChanged) {
			for (const s of list) if (s.localChanged) this.#pushOf(s, pushes);
			return false;
		}
		if (!localChanged) {
			const metaState = list.find((s) => partOf(s.key) === "meta");
			const metaAfter = metaState?.remote ? !metaState.remote.deleted : metaState?.local !== void 0;
			if (list.some((s) => s.remote && !s.remote.deleted) && (!metaAfter || !await this.#consistent(list))) return this.#deferred(list);
			for (const s of list) if (s.remote) this.#applyOf(s, apply);
			return false;
		}
		let verdict = this.#analyse(list);
		if (verdict !== "diverged" && this.#firstContactDiffers(list)) verdict = "diverged";
		if (verdict === "local") {
			await this.#localOverRemote(list, pushes, apply);
			return false;
		}
		if (verdict === "remote") {
			if (!await this.#consistent(list)) return this.#deferred(list);
			for (const s of list) if (s.remote) this.#applyOf(s, apply);
			return false;
		}
		const full = await this.#fullGame(gameId, list);
		if (full === null || !await this.#fullConsistent(full)) return this.#deferred(list);
		const localMeta = list.find((s) => partOf(s.key) === "meta")?.local;
		const remoteMeta = full.get(`game:${gameId}:meta`);
		if (!localMeta && remoteMeta && !remoteMeta.deleted) {
			this.#remoteOverLocal(list, full, apply);
			return false;
		}
		if (!localMeta || !remoteMeta || remoteMeta.deleted) {
			if (localMeta) await this.#localOverRemote(list, pushes, apply);
			else for (const s of list) if (s.remote) this.#applyOf(s, apply);
			return false;
		}
		let choice = this.#choices.get(gameId)?.choice;
		const memo = this.#choices.get(gameId);
		if (memo?.remoteMetaVersion !== remoteMeta.version || memo.localMetaHash !== localMeta.hash) choice = void 0;
		if (choice === void 0) {
			const metaOf = (v) => v ?? {};
			const l = metaOf(localMeta.value);
			const r = metaOf(remoteMeta.value);
			this.#counts.conflicts++;
			choice = await this.#d.resolveConflict({
				gameId,
				local: {
					round: num(l.round),
					updatedAt: num(l.updatedAt)
				},
				remote: {
					round: num(r.round),
					updatedAt: num(r.updatedAt)
				},
				label: this.#d.describeGame?.(localMeta.value) ?? gameId,
				campaign: Boolean(l.campaignId ?? r.campaignId)
			});
			if (choice === "later" || this.#d.local.openGameId() === gameId) return this.#deferred(list);
			this.#choices.set(gameId, {
				choice,
				remoteMetaVersion: remoteMeta.version,
				localMetaHash: localMeta.hash
			});
		}
		if (choice === "keep-local") {
			await this.#localOverRemote(list, pushes, apply);
			return false;
		}
		if (choice === "keep-remote") {
			this.#remoteOverLocal(list, full, apply);
			return false;
		}
		if (choice !== "keep-both") throw new Error(`unknown conflict choice: ${String(choice)}`);
		if (Boolean(localMeta.value?.campaignId ?? remoteMeta.value?.campaignId)) throw new Error("keep-both was chosen for a campaign game, which cannot be copied");
		let copied = false;
		if (this.#copied.get(gameId) !== remoteMeta.version) {
			const records = [...full.values()].filter((p) => !p.deleted && p.key !== null).map((p) => ({
				key: p.key,
				value: p.value
			}));
			await this.#d.local.copyGame(records);
			this.#copied.set(gameId, remoteMeta.version);
			copied = true;
			await this.#commit([...full.values()].map((p) => ({
				key: p.key ?? "",
				recordKey: p.recordKey,
				version: p.version,
				hash: p.deleted ? "" : p.hash,
				stamp: p.deleted ? 0 : p.stamp,
				deleted: p.deleted
			})));
		}
		await this.#localOverRemote(this.#rebased(list, full), pushes, apply);
		return copied;
	}
	/**
	* A game a build newer than this one wrote (its meta's `lastPlayedOn.appVersion`, here or on the server), and which
	* this build has no play of its own on (when it has, `#planGame` takes the ordinary conflict path instead). Nothing
	* of this device's is pushed for it: this build cannot resume it, and a push would stamp over what the newer build
	* wrote. The one exception is a retirement (status "abandoned", the Remove button): it only changes the meta's
	* status, so it cannot damage the newer build's data and the other devices must see it. The server's side is taken
	* whole when it was written by a newer-or-equal app than this device's copy, or deleted the game (applying it is
	* fine; it just cannot be resumed here); an older writer's change to a game a newer build wrote here is left on the
	* server. `newerElsewhere` is only raised when something was actually withheld.
	*/
	async #planNewerWriterGame(gameId, list, localApp, remoteApp, apply, pushes) {
		const metaState = list.find((s) => partOf(s.key) === "meta");
		const remoteDeleted = metaState?.remote?.deleted === true;
		const localChanged = list.some((s) => s.localChanged);
		if (!list.some((s) => s.remote)) {
			if (!localChanged) return false;
			const metaOnly = list.every((s) => s === metaState || !s.localChanged);
			const status = (metaState?.local?.value)?.status;
			if (metaState && metaOnly && status === "abandoned") this.#pushOf(metaState, pushes);
			else this.#newer++;
			return false;
		}
		if (this.#newerApp(localApp) && !remoteDeleted && !(remoteApp !== void 0 && !isNewerVersion(localApp, remoteApp))) {
			this.#newer++;
			return false;
		}
		if (localChanged) this.#newer++;
		if (!localChanged) {
			if (list.some((s) => s.remote && !s.remote.deleted) && !await this.#consistent(list)) return this.#deferred(list);
			for (const s of list) if (s.remote) this.#applyOf(s, apply);
			return false;
		}
		const full = await this.#fullGame(gameId, list);
		if (full === null || !await this.#fullConsistent(full)) return this.#deferred(list);
		this.#remoteOverLocal(list, full, apply);
		return false;
	}
	/** The game's key states as they are once its remote records are this device's last-synced entries. */
	#rebased(list, full) {
		return list.map((s) => {
			const entry = this.#entries.get(s.key);
			const localChanged = s.local ? !entry || entry.deleted || entry.hash !== s.local.hash : entry !== void 0 && !entry.deleted;
			return {
				...s,
				entry,
				remote: void 0,
				localChanged,
				recordKey: full.get(s.key)?.recordKey ?? s.recordKey
			};
		});
	}
	/** Whether the server's whole game (read in full) is consistent: its log is the one its meta describes. */
	async #fullConsistent(full) {
		let meta;
		const chunks = [];
		for (const [key, p] of full) {
			if (p.deleted) continue;
			if (partOf(key) === "meta") meta = p;
			else if (partOf(key) === "log") chunks.push({
				n: logNumber(key),
				key,
				hash: p.hash
			});
		}
		return meta === void 0 || await this.#logMatches(meta.value, chunks);
	}
	async #logMatches(metaValue, chunks) {
		const logHash = metaValue?.logHash;
		if (typeof logHash !== "string") return true;
		chunks.sort((a, b) => a.n - b.n);
		return await hashValue(chunks.map((c) => [c.key, c.hash])) === logHash;
	}
	/** Whether the log the remote records assemble to is the one the remote meta describes. */
	async #consistent(list) {
		const meta = list.find((s) => partOf(s.key) === "meta")?.remote;
		if (!meta || meta.deleted) return true;
		const chunks = [];
		for (const s of list) {
			if (partOf(s.key) !== "log") continue;
			const source = s.remote ?? s.local;
			if (source && !("deleted" in source && source.deleted)) chunks.push({
				n: logNumber(s.key),
				key: s.key,
				hash: source.hash
			});
		}
		return this.#logMatches(meta.value, chunks);
	}
	#deferred(list) {
		this.#defer(list);
		return false;
	}
	/** The remote side's pulled records are replaced by this device's: push what differs, delete what is gone here. */
	async #localOverRemote(list, pushes, into) {
		for (const s of list) if (s.local) {
			const merged = s.remote && !s.remote.deleted ? keptAdjusted(s.key, s.remote.value, s.local.value) : s.local.value;
			if (merged !== s.local.value) {
				const record = {
					...s.local,
					value: merged,
					hash: await hashValue(merged)
				};
				into.writes.push({
					key: s.key,
					value: merged
				});
				pushes.push({
					key: s.key,
					recordKey: s.recordKey,
					baseVersion: this.#base(s),
					record
				});
				continue;
			}
			if (s.localChanged || s.remote) this.#pushOf(s, pushes);
		} else if (s.remote ? !s.remote.deleted : s.entry !== void 0 && !s.entry.deleted) pushes.push({
			key: s.key,
			recordKey: s.recordKey,
			baseVersion: this.#base(s),
			record: void 0
		});
	}
	/** This device's game becomes the remote one, whole: every remote record written, local extras removed. */
	#remoteOverLocal(list, full, into) {
		for (const [key, p] of full) {
			if (p.deleted) continue;
			const local = list.find((s) => s.key === key)?.local?.value;
			into.writes.push({
				key,
				value: keptAdjusted(key, local, p.value)
			});
			into.entries.push({
				key,
				recordKey: p.recordKey,
				version: p.version,
				hash: p.hash,
				stamp: p.stamp,
				deleted: false
			});
		}
		for (const s of list) {
			if (full.has(s.key) && !full.get(s.key).deleted) continue;
			if (!s.local) continue;
			into.deletes.push(s.key);
			into.entries.push({
				key: s.key,
				recordKey: s.recordKey,
				version: s.remote?.version ?? s.entry?.version ?? 0,
				hash: "",
				stamp: 0,
				deleted: true
			});
		}
	}
	/**
	* Which side's log is ahead, judged chunk by chunk: a chunk only one side changed is that side's; one both changed
	* must have one as a prefix of the other (the longer is ahead); two sides each ahead somewhere, or neither a prefix
	* of the other, have diverged. With no log difference at all, the later meta stamp decides.
	*/
	#analyse(list) {
		const ahead = /* @__PURE__ */ new Set();
		for (const s of list) {
			if (partOf(s.key) === "baseline") {
				if (s.localChanged && s.remote) return "diverged";
				if (s.localChanged) ahead.add("local");
				else if (s.remote) ahead.add("remote");
				continue;
			}
			if (partOf(s.key) !== "log") continue;
			const remoteChanged = s.remote !== void 0;
			if (!s.localChanged && !remoteChanged) continue;
			if (s.localChanged && !remoteChanged) ahead.add("local");
			else if (!s.localChanged) ahead.add("remote");
			else {
				const mine = s.local ? commandsOf(s.local.value) : [];
				const theirs = s.remote.deleted ? [] : commandsOf(s.remote.value);
				if (isPrefix(mine, theirs)) {
					if (theirs.length > mine.length) ahead.add("remote");
				} else if (isPrefix(theirs, mine)) ahead.add("local");
				else return "diverged";
			}
		}
		if (ahead.size === 2) return "diverged";
		if (ahead.size === 1) return [...ahead][0];
		const meta = list.find((s) => partOf(s.key) === "meta");
		return (meta?.remote && !meta.remote.deleted ? meta.remote.stamp : -1) > (meta?.local?.stamp ?? -1) ? "remote" : "local";
	}
	/** A game on both sides that this device never synced before: different logs always go to the player. */
	#firstContactDiffers(list) {
		const meta = list.find((s) => partOf(s.key) === "meta");
		if (!meta || meta.entry || !meta.local || !meta.remote || meta.remote.deleted) return false;
		const log = (v) => v?.logHash;
		return log(meta.local.value) !== log(meta.remote.value);
	}
	/** The server's current records for a game, read in full (a conflict needs both sides whole). */
	async #fullGame(gameId, list) {
		const cached = this.#fullGames.get(gameId);
		if (cached) return cached;
		if (!this.#fullState) {
			const all = /* @__PURE__ */ new Map();
			let since = 0;
			for (;;) {
				const got = await this.#api.changes(this.#creds, since);
				if (!got.ok) throw new Error(`could not read the cloud copy of a game (${got.failure.kind})`);
				for (const r of got.changes.records) {
					this.#counts.pulled++;
					all.set(r.key, {
						version: r.version,
						deleted: r.deleted,
						data: r.data
					});
				}
				if (!got.changes.more || got.changes.cursor <= since) break;
				since = got.changes.cursor;
			}
			this.#fullState = all;
		}
		const full = /* @__PURE__ */ new Map();
		for (const s of list) {
			const rec = s.remote ?? void 0;
			const stored = this.#fullState.get(s.recordKey);
			if (rec && !rec.deleted) full.set(s.key, rec);
			else if (stored && !stored.deleted && stored.data !== void 0) {
				let opened;
				try {
					opened = await openRecord(this.#creds, s.recordKey, stored.data);
				} catch {
					await this.#park(s.recordKey, stored.version);
					this.#counts.skipped++;
					return null;
				}
				full.set(s.key, {
					recordKey: s.recordKey,
					version: stored.version,
					deleted: false,
					key: opened.key,
					stamp: opened.stamp,
					value: opened.value,
					hash: await hashValue(opened.value)
				});
			} else if (stored?.deleted || rec?.deleted) full.set(s.key, {
				recordKey: s.recordKey,
				version: stored?.version ?? rec.version,
				deleted: true,
				key: s.key,
				stamp: 0,
				value: null,
				hash: ""
			});
		}
		this.#fullGames.set(gameId, full);
		return full;
	}
	async #push(items) {
		const partRank = {
			log: 0,
			baseline: 1,
			meta: 2
		};
		const ordered = [...items].sort((a, b) => {
			const ga = gameIdOf(a.key) ?? "";
			const gb = gameIdOf(b.key) ?? "";
			if (ga !== gb) return ga < gb ? -1 : 1;
			const pa = partOf(a.key);
			const pb = partOf(b.key);
			if (pa && pb && pa !== pb) return partRank[pa] - partRank[pb];
			if (pa === "log" && pb === "log") return logNumber(a.key) - logNumber(b.key);
			return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
		});
		const sealed = [];
		for (const item of ordered) {
			if (!item.record) {
				sealed.push({
					item,
					op: {
						key: item.recordKey,
						baseVersion: item.baseVersion,
						deleted: true
					},
					bytes: 0
				});
				continue;
			}
			const database = /^db:([^:]+):/.exec(item.key)?.[1];
			const dbVersion = database === void 0 ? void 0 : (this.#d.databaseVersion ?? savedDatabaseVersion)(database);
			const { recordKey, data } = await sealRecord(this.#creds, item.key, item.record.value, item.record.stamp, {
				writer: {
					app: this.#build,
					content: this.#d.contentVersion ?? ""
				},
				...dbVersion === void 0 ? {} : { db: dbVersion }
			});
			const bytes = Math.floor(data.length * 3 / 4);
			if (bytes > 524288) {
				this.#counts.skipped++;
				continue;
			}
			sealed.push({
				item,
				op: {
					key: recordKey,
					baseVersion: item.baseVersion,
					data
				},
				bytes
			});
		}
		let conflicts = 0;
		let at = 0;
		while (at < sealed.length) {
			const group = [];
			let bytes = 0;
			while (at < sealed.length && group.length < 100) {
				const next = sealed[at];
				if (group.length > 0 && bytes + next.bytes > 2097152) break;
				group.push(next);
				bytes += next.bytes;
				at++;
			}
			const sent = await this.#api.batch(this.#creds, group.map((g) => g.op));
			if (!sent.ok) return { failure: sent.failure };
			this.#counts.batches++;
			const done = [];
			let accepted = 0;
			sent.result.results.forEach((result, i) => {
				const { item } = group[i];
				if (!result.ok) {
					conflicts++;
					return;
				}
				accepted++;
				done.push({
					key: item.key,
					recordKey: item.recordKey,
					version: result.version,
					hash: item.record?.hash ?? "",
					stamp: item.record?.stamp ?? 0,
					deleted: item.record === void 0
				});
			});
			this.#counts.pushed += accepted;
			await this.#commit(done);
			if (accepted === group.length && sent.result.cursor === this.#cursor + accepted) this.#cursor = sent.result.cursor;
		}
		return { conflicts };
	}
};
function savedDatabaseVersion(database) {
	return SAVED_DATABASES.find((db) => db.name === database)?.version;
}
function knowsSavedStore(database, store) {
	return SAVED_DATABASES.some((db) => db.name === database && db.stores.some((s) => s.name === store));
}
var SYNC_BACKOFF_MS = [
	3e4,
	12e4,
	6e5
];
/** Pushes from changes refill at one per this long; also the longest a deck or campaign change waits. */
var SYNC_PUSH_INTERVAL_MS = 8e4;
var platformTimers = {
	set: (fn, ms) => globalThis.setTimeout(fn, ms),
	clear: (handle) => globalThis.clearTimeout(handle)
};
var urgency = (reason) => reason === "round" ? 2 : reason === "game" ? 0 : 1;
var SyncScheduler = class {
	#d;
	#timers;
	#now;
	#running = null;
	#pending = false;
	#halted = false;
	/** While a rate-limit retry is pending, only the player's Sync now may run before it. */
	#rateLimitedUntil = 0;
	#started = false;
	/** `firm`: later changes do not put it off (a finished round, or the wait for the allowance). */
	#debounce = null;
	/** When the oldest change not yet pushed arrived, a game's commands aside: those wait for the round. */
	#waitingSince = null;
	#allowance = 5;
	#allowanceAt;
	#lastRunAt = Number.NEGATIVE_INFINITY;
	/** The most urgent change that arrived during the run in progress. */
	#held = null;
	#retry = null;
	#attempt = 0;
	#unsubscribe = null;
	#unsubscribeAppState = null;
	constructor(deps) {
		this.#d = deps;
		this.#timers = deps.timers ?? platformTimers;
		this.#now = deps.now ?? Date.now;
		this.#allowanceAt = this.#now();
	}
	/** Begins listening and syncs once (the app opening). Does nothing, and shows "off", without credentials. */
	start() {
		if (this.#started) return;
		this.#started = true;
		this.#halted = false;
		this.#unsubscribe = this.#d.onSaveDataChanged((reason) => this.#changed(reason));
		this.#d.document?.addEventListener("visibilitychange", this.#onVisibility);
		this.#d.window?.addEventListener("online", this.#onOnline);
		this.#d.window?.addEventListener("focus", this.#onFocus);
		this.#unsubscribeAppState = this.#d.appState?.(this.#onAppState) ?? null;
		if (!this.#d.engine()) this.#d.status.set({
			state: "off",
			lastSyncedAt: null
		});
		else this.#run();
	}
	stop() {
		if (!this.#started) return;
		this.#started = false;
		this.#unsubscribe?.();
		this.#unsubscribe = null;
		this.#d.document?.removeEventListener("visibilitychange", this.#onVisibility);
		this.#d.window?.removeEventListener("online", this.#onOnline);
		this.#d.window?.removeEventListener("focus", this.#onFocus);
		this.#unsubscribeAppState?.();
		this.#unsubscribeAppState = null;
		this.#clearTimers();
	}
	/** The Sync now button: runs a sync even when polling had stopped (a gone space, a block). Null when sync is off. */
	syncNow() {
		this.#halted = false;
		this.#clearTimers();
		const running = this.#running;
		if (running) return running.then((result) => result?.ok && this.#pending ? this.#run(true) : result);
		return this.#run(true);
	}
	/**
	* For Continue on a game that may be newer on another device: runs (or joins) a sync and resolves when it finishes
	* or after `timeoutMs`, whichever is first, so a slow network never blocks playing.
	*/
	async syncBeforeResume(_gameId, timeoutMs = 4e3) {
		if (!this.#d.engine()) return "off";
		if (this.#halted || this.#now() < this.#rateLimitedUntil) return "failed";
		let handle = null;
		const timeout = new Promise((resolve) => {
			handle = this.#timers.set(() => resolve("timeout"), timeoutMs);
		});
		const done = this.#run().then((result) => result?.ok ? "synced" : result ? "failed" : "off");
		try {
			return await Promise.race([done, timeout]);
		} finally {
			this.#timers.clear(handle);
		}
	}
	#onVisibility = () => {
		if (this.#halted || !this.#d.engine()) return;
		if (this.#d.document?.visibilityState === "hidden") {
			if (this.#pending) {
				this.#clearDebounce();
				this.#run();
			}
		} else this.#run();
	};
	/**
	* The app came back (a pull, as the page showing again does) or went to the background (a push, if changes are
	* waiting: the OS may end the app at any time after this). A `visibilitychange` that also fires joins the same run.
	*/
	#onAppState = (active) => {
		if (this.#halted || !this.#d.engine()) return;
		if (!active) {
			if (this.#pending) {
				this.#clearDebounce();
				this.#run();
			}
			return;
		}
		this.#run();
	};
	#onOnline = () => {
		if (this.#halted || !this.#d.engine()) return;
		if (this.#retry !== null || this.#d.status.get().state === "offline") {
			this.#clearRetry();
			this.#run();
		}
	};
	#onFocus = () => {
		if (this.#halted || !this.#d.engine() || this.#d.document?.visibilityState === "hidden") return;
		if (this.#now() - this.#lastRunAt < 6e4) return;
		if (this.#pending || this.#retry !== null) return;
		this.#run();
	};
	#changed(reason) {
		if (this.#halted || !this.#d.engine()) return;
		this.#pending = true;
		const status = this.#d.status.get();
		if (status.state === "synced") this.#d.status.set({
			state: "pending",
			lastSyncedAt: status.lastSyncedAt,
			...status.newerElsewhere ? { newerElsewhere: true } : {}
		});
		if (this.#running) {
			if (this.#held === null || urgency(reason) > urgency(this.#held)) this.#held = reason;
			return;
		}
		if (this.#retry !== null) return;
		if (this.#hidden()) {
			this.#clearDebounce();
			this.#run();
			return;
		}
		this.#scheduleFor(reason);
	}
	/** A write that lands just after the page is hidden has no timer it can trust: a suspended tab may never fire one. */
	#hidden() {
		return this.#d.document?.visibilityState === "hidden";
	}
	#scheduleFor(reason) {
		if (reason === "round") this.#scheduleDebounce(this.#d.roundDebounceMs ?? 2e3, true);
		else if (reason === "game") this.#scheduleDebounce(this.#d.idleMs ?? 6e4, false, false);
		else this.#scheduleDebounce(this.#d.debounceMs ?? 8e3, false);
	}
	/** Each change puts a soft deadline off, up to the longest wait; a firm one is only replaced by a sooner one. */
	#scheduleDebounce(delay, firm, counts = true) {
		const now = this.#now();
		if (counts) this.#waitingSince ??= now;
		else if (this.#waitingSince !== null && this.#debounce) return;
		const longest = this.#waitingSince === null ? Infinity : this.#waitingSince + SYNC_PUSH_INTERVAL_MS;
		const due = Math.min(now + delay, longest);
		const current = this.#debounce;
		if (current?.firm && current.due <= due) return;
		this.#setDebounce(due, firm || current?.firm === true);
	}
	#setDebounce(due, firm) {
		this.#clearDebounce();
		const handle = this.#timers.set(() => {
			this.#debounce = null;
			const wait = this.#allowanceWait();
			if (wait > 0) this.#setDebounce(this.#now() + wait, true);
			else this.#run();
		}, Math.max(0, due - this.#now()));
		this.#debounce = {
			handle,
			due,
			firm
		};
	}
	/** Brings the allowance up to now and returns how long until it holds a whole push (0 when it does). */
	#allowanceWait() {
		const now = this.#now();
		const refilled = this.#allowance + Math.max(0, now - this.#allowanceAt) / SYNC_PUSH_INTERVAL_MS;
		this.#allowance = Math.min(5, refilled);
		this.#allowanceAt = now;
		return this.#allowance >= 1 ? 0 : Math.ceil((1 - this.#allowance) * SYNC_PUSH_INTERVAL_MS);
	}
	#run(force = false) {
		if (this.#running) return this.#running;
		if (!force && this.#now() < this.#rateLimitedUntil) return Promise.resolve(null);
		const engine = this.#d.engine();
		if (!engine) {
			this.#d.status.set({
				state: "off",
				lastSyncedAt: null
			});
			return Promise.resolve(null);
		}
		this.#clearTimers();
		this.#rateLimitedUntil = 0;
		this.#pending = false;
		this.#waitingSince = null;
		this.#lastRunAt = this.#now();
		this.#d.status.set({
			state: "syncing",
			lastSyncedAt: this.#d.status.get().lastSyncedAt
		});
		this.#running = engine.sync().catch((error) => ({
			ok: false,
			failure: {
				kind: "error",
				message: error instanceof Error ? error.message : String(error)
			},
			pulled: 0,
			applied: 0,
			pushed: 0,
			conflicts: 0,
			skipped: 0,
			waiting: 0
		})).then((result) => {
			this.#running = null;
			this.#finished(result);
			return result;
		});
		return this.#running;
	}
	#finished(result) {
		const { status } = this.#d;
		const last = status.get().lastSyncedAt;
		const held = this.#held;
		this.#held = null;
		if (result.batches) {
			this.#allowanceWait();
			this.#allowance -= result.batches;
		}
		if (result.ok) {
			this.#attempt = 0;
			const lastSyncedAt = this.#now();
			status.set({
				state: this.#pending ? "pending" : "synced",
				lastSyncedAt,
				conflicts: result.conflicts,
				...result.newerElsewhere ? { newerElsewhere: true } : {}
			});
			if (this.#pending && this.#started) {
				if (this.#hidden()) this.#run();
				else this.#scheduleFor(held ?? "game");
			}
			return;
		}
		this.#pending = true;
		const failure = result.failure;
		switch (failure.kind) {
			case "unavailable":
				status.set({
					state: "offline",
					lastSyncedAt: last
				});
				this.#scheduleRetry();
				return;
			case "not-found":
			case "blocked":
				this.#halted = true;
				status.set({
					state: "error",
					lastSyncedAt: last,
					failure
				});
				return;
			case "rate-limited":
			case "retry-later":
			case "error":
				status.set({
					state: "error",
					lastSyncedAt: last,
					failure
				});
				{
					const delay = this.#scheduleRetry(failure.kind === "rate-limited" ? failure.retryAfterSeconds : void 0);
					if (failure.kind === "rate-limited") this.#rateLimitedUntil = this.#now() + delay;
				}
				return;
			default: status.set({
				state: "error",
				lastSyncedAt: last,
				failure
			});
		}
	}
	/** The next retry after the backoff step, or the service's Retry-After when that is longer. */
	#scheduleRetry(retryAfterSeconds) {
		if (!this.#started) return 0;
		const steps = this.#d.backoffMs ?? SYNC_BACKOFF_MS;
		const delay = Math.max(steps[Math.min(this.#attempt, steps.length - 1)], (retryAfterSeconds ?? 0) * 1e3);
		this.#attempt++;
		this.#clearRetry();
		this.#retry = this.#timers.set(() => {
			this.#retry = null;
			this.#run(true);
		}, delay);
		return delay;
	}
	#clearDebounce() {
		if (this.#debounce) this.#timers.clear(this.#debounce.handle);
		this.#debounce = null;
	}
	#clearRetry() {
		if (this.#retry !== null) this.#timers.clear(this.#retry);
		this.#retry = null;
	}
	#clearTimers() {
		this.#clearDebounce();
		this.#clearRetry();
	}
};
// src/sync/sync-service.ts
/**
* The app's device-sync service (issue #276, step 2): the one object every screen talks to. It owns the saved recovery
* code and what is derived from it, the engine, the scheduler and the status store, and answers the player's actions
* (set up, join, link another device, sync now, unlink, delete the cloud copy) with plain results, so a scene never
* touches the API, the crypto or the engine.
*
* Plain TypeScript with everything outside it injected (`SyncServiceDeps`); `sync-wiring.ts` builds the one real
* instance. A scene calls `setUp()`, `join(code)` and `isOn()` and needs nothing else to turn sync on.
*
* Conflicts: when both devices changed a game and neither log extends the other, the engine awaits the player. The
* service queues each as a `PendingConflict` and hands it to the listener (the conflict overlay); with no listener it
* waits in the queue. Unlinking, deleting the cloud copy or joining another space answers whatever is still queued with
* "later": nothing is written on either side, and the game is asked about again at the next sync.
*/
var defaultServiceApi = {
	createSpace: (creds) => createSpace(creds),
	spaceInfo: (creds) => spaceInfo(creds),
	deleteSpace: (creds) => deleteSpace(creds)
};
var SyncService = class {
	status;
	#d;
	#api;
	#scheduler;
	#code;
	#engine = null;
	#inFlight = null;
	#conflictListeners = /* @__PURE__ */ new Set();
	#queue = [];
	#appliedListeners = /* @__PURE__ */ new Set();
	#changeListeners = /* @__PURE__ */ new Set();
	#resumeListeners = /* @__PURE__ */ new Set();
	#started = false;
	#held = false;
	constructor(deps) {
		this.#d = deps;
		this.#api = deps.api ?? defaultServiceApi;
		this.status = new SyncStatusStore(OFF_STATUS);
		this.#code = loadSyncCode(deps.storage);
		this.#scheduler = new SyncScheduler({
			engine: () => this.#engine,
			status: this.status,
			onSaveDataChanged: deps.onSaveDataChanged ?? onSaveDataChanged,
			...deps.document ? { document: deps.document } : {},
			...deps.window ? { window: deps.window } : {},
			...deps.appState ? { appState: deps.appState } : {},
			...deps.timers ? { timers: deps.timers } : {},
			...deps.now ? { now: deps.now } : {}
		});
	}
	/** Whether this device is linked to a sync space (a saved recovery code), before or after the engine is up. */
	isOn() {
		return this.#code !== null;
	}
	/** The saved recovery code (ungrouped), for "Show recovery code"; null when sync is off. */
	recoveryCode() {
		return this.#code;
	}
	/** Boot: derives the saved code's credentials and starts syncing. Safe to call once; a damaged code reads as off. */
	async start() {
		if (this.#started) return;
		this.#started = true;
		if (this.#code !== null) try {
			await this.#engageWith(this.#code);
		} catch {
			this.#engine = null;
		}
		this.#scheduler.start();
	}
	/** Turns sync on with a fresh recovery code. Nothing is saved when the space can't be created. */
	async setUp() {
		if (this.#code !== null) return {
			ok: true,
			recoveryCode: this.#code
		};
		const code = (this.#d.newCode ?? newRecoveryCode)();
		let creds;
		try {
			creds = await (this.#d.derive ?? deriveCredentials)(code);
		} catch {
			return {
				ok: false,
				failure: { kind: "unsupported" }
			};
		}
		const created = await this.#api.createSpace(creds);
		if (!created.ok) return created;
		return this.#adopt(creds).then((ok) => ok ? {
			ok: true,
			recoveryCode: creds.recoveryCode
		} : STORAGE_FAILURE);
	}
	/** Joins the space a typed recovery code belongs to. A code no space belongs to is `wrong-code`: nothing is created. */
	async join(recoveryCode) {
		const code = parseRecoveryCode(recoveryCode);
		if (!code) return {
			ok: false,
			failure: { kind: "invalid-code" }
		};
		if (this.#code === code) return { ok: true };
		let creds;
		try {
			creds = await (this.#d.derive ?? deriveCredentials)(code);
		} catch {
			return {
				ok: false,
				failure: { kind: "unsupported" }
			};
		}
		const found = await this.#api.spaceInfo(creds);
		if (!found.ok) return found.failure.kind === "not-found" ? {
			ok: false,
			failure: { kind: "wrong-code" }
		} : found;
		if (this.#code !== null) await this.#stopSyncing();
		return await this.#adopt(creds) ? { ok: true } : STORAGE_FAILURE;
	}
	/** A second device's QR code: puts the recovery code in a transfer room under a long key. */
	async linkDevice() {
		if (this.#code === null) return {
			ok: false,
			failure: { kind: "not-on" }
		};
		try {
			const sent = await (this.#d.sendLink ?? sendSyncLink)(this.#code);
			return sent.ok ? {
				ok: true,
				link: sent.link,
				expiresAt: sent.expiresAt,
				typedText: formatLinkCode(sent.typed)
			} : {
				ok: false,
				failure: {
					kind: "link",
					failure: sent.failure
				}
			};
		} catch (error) {
			return {
				ok: false,
				failure: {
					kind: "error",
					message: error instanceof Error ? error.message : String(error)
				}
			};
		}
	}
	/** Join's one field: a typed link code (16 characters) or a 25-character recovery code, in that order. */
	async joinWithInput(input) {
		const code = parseLinkCode(input);
		if (code) {
			let got;
			try {
				got = await (this.#d.receiveLinkCode ?? receiveSyncLinkCode)(code);
			} catch (error) {
				return {
					ok: false,
					failure: {
						kind: "error",
						message: error instanceof Error ? error.message : String(error)
					}
				};
			}
			return got.ok ? this.join(got.recoveryCode) : {
				ok: false,
				failure: {
					kind: "link",
					failure: got.failure
				}
			};
		}
		return this.join(input);
	}
	/** Scanned a link: fetches the recovery code from its room and joins. The caller has asked the player first. */
	async joinFromLink(link) {
		let got;
		try {
			got = await (this.#d.receiveLink ?? receiveSyncLink)(link);
		} catch (error) {
			return {
				ok: false,
				failure: {
					kind: "error",
					message: error instanceof Error ? error.message : String(error)
				}
			};
		}
		if (!got.ok) return {
			ok: false,
			failure: {
				kind: "link",
				failure: got.failure
			}
		};
		return this.join(got.recoveryCode);
	}
	/** The Sync now button. Resolves when the run ends; null when sync is off. */
	syncNow() {
		return this.#scheduler.syncNow();
	}
	/** Continue: runs (or joins) a sync, but never waits longer than the scheduler's timeout. */
	async syncBeforeResume(gameId) {
		if (!this.isOn()) return "off";
		this.#emitResume(true);
		try {
			const result = await this.#scheduler.syncBeforeResume(gameId);
			if (result === "timeout" && this.#queue.some((p) => p.conflict.gameId === gameId) && this.#inFlight) {
				try {
					await this.#inFlight;
				} catch {}
				return "synced";
			}
			return result;
		} finally {
			this.#emitResume(false);
		}
	}
	/** Stops syncing on this device. Local saves stay; the cloud copy stays for other devices. */
	async unlink() {
		await this.#stopSyncing();
	}
	/** Deletes the cloud copy for every device, then unlinks this one. On failure nothing changes. */
	async deleteCloudData() {
		if (this.#code === null) return {
			ok: false,
			failure: { kind: "not-on" }
		};
		let creds;
		try {
			creds = await (this.#d.derive ?? deriveCredentials)(this.#code);
		} catch {
			return {
				ok: false,
				failure: { kind: "unsupported" }
			};
		}
		const deleted = await this.#api.deleteSpace(creds);
		if (!deleted.ok && deleted.failure.kind !== "not-found") return deleted;
		await this.#stopSyncing();
		return { ok: true };
	}
	/** Conflicts waiting for an answer are delivered at once to a new listener. Returns the unsubscribe. */
	onConflict(listener) {
		this.#conflictListeners.add(listener);
		for (const pending of [...this.#queue]) listener(pending);
		return () => this.#conflictListeners.delete(listener);
	}
	/** True once a conflict was put off ("later") because a game was on the table; reading it clears it. */
	takeHeldConflicts() {
		const held = this.#held;
		this.#held = false;
		return held;
	}
	/** Conflicts not yet answered. */
	pendingConflicts() {
		return [...this.#queue];
	}
	/** A sync wrote records to this device (a list or a deck screen should read again). */
	onApplied(listener) {
		this.#appliedListeners.add(listener);
		return () => this.#appliedListeners.delete(listener);
	}
	/** This device was linked or unlinked (screens that show the state redraw). */
	onLinkChange(listener) {
		this.#changeListeners.add(listener);
		return () => this.#changeListeners.delete(listener);
	}
	/** True while Continue is waiting on the check for newer saves (the busy banner shows after a beat). */
	onResumeChecking(listener) {
		this.#resumeListeners.add(listener);
		return () => this.#resumeListeners.delete(listener);
	}
	#emitResume(checking) {
		for (const listener of [...this.#resumeListeners]) listener(checking);
	}
	/** Saves the code, brings the engine up and runs the first sync. `false` when the code could not be kept. */
	async #adopt(creds) {
		if (!saveSyncCode(this.#d.storage, creds.recoveryCode)) return false;
		this.#code = creds.recoveryCode;
		this.#install(creds);
		for (const listener of [...this.#changeListeners]) listener();
		this.#scheduler.syncNow();
		return true;
	}
	async #engageWith(code) {
		const creds = await (this.#d.derive ?? deriveCredentials)(code);
		this.#install(creds);
	}
	#install(creds) {
		const engine = new SyncEngine({
			credentials: creds,
			local: this.#d.local,
			state: this.#d.state,
			resolveConflict: (conflict) => this.#ask(conflict),
			...this.#d.contentVersion ? { contentVersion: this.#d.contentVersion } : {},
			...this.#d.engineApi ? { api: this.#d.engineApi } : {},
			...this.#d.describeGame ? { describeGame: this.#d.describeGame } : {},
			...this.#d.now ? { now: this.#d.now } : {}
		});
		this.#engine = { sync: () => {
			const run = engine.sync().then((result) => {
				if (result.applied > 0) for (const listener of [...this.#appliedListeners]) listener();
				return result;
			});
			this.#inFlight = run;
			return run;
		} };
	}
	#ask(conflict) {
		if (this.#d.onTable?.()) {
			this.#held = true;
			return Promise.resolve("later");
		}
		return new Promise((resolve) => {
			let answered = false;
			const pending = {
				conflict,
				answer: (choice) => {
					if (answered) return;
					if (choice === "keep-both" && conflict.campaign) return;
					answered = true;
					const at = this.#queue.indexOf(pending);
					if (at >= 0) this.#queue.splice(at, 1);
					resolve(choice);
				}
			};
			this.#queue.push(pending);
			for (const listener of [...this.#conflictListeners]) listener(pending);
		});
	}
	/** Waits out a run in progress (answering its questions), then forgets the space, the code and the sync state. */
	async #stopSyncing() {
		for (const pending of [...this.#queue]) pending.answer("later");
		const running = this.#inFlight;
		this.#engine = null;
		if (running) try {
			await running;
		} catch {}
		for (const pending of [...this.#queue]) pending.answer("later");
		this.#inFlight = null;
		clearSyncCode(this.#d.storage);
		this.#code = null;
		try {
			await this.#d.state.clear();
		} catch {}
		this.status.set({
			state: "off",
			lastSyncedAt: null
		});
		for (const listener of [...this.#changeListeners]) listener();
	}
};
var STORAGE_FAILURE = {
	ok: false,
	failure: { kind: "storage" }
};
// src/sync/sync-wiring.ts
/**
* The real device-sync service for this app, built once: the saved recovery code in `localStorage`, this device's
* save data in IndexedDB, and the sync Worker. `main.ts` calls `startDeviceSync` at boot; any screen reaches the same
* object through `syncService()`.
*
* Game writes happen in the engine Web Worker, whose `notifySaveDataChanged` never reaches this thread, so the worker
* posts a `saved` message once its writes have committed and `engine/worker-host.ts` relays it (reason "round" for a
* command that ended a round or the game). Decks and campaigns are written on this thread and notify for themselves.
* Every game-only trigger still re-reads the whole snapshot (non-game records are hashed again): cheap at this size, not yet cached.
*/
var service = null;
/** Whether a game is on the table or being dealt right now (set by `main.ts`, which can see the scenes). */
var gameOnScreen = () => true;
/** The game Continue is opening, held until the table has been and gone (`sync/open-game.ts`). */
var openGame = new OpenGameTracker();
/** Names for a game's label, from content (never from the save's own text). */
var NAMES = {
	scenarioName: (id) => POOL_SCENARIOS.find((candidate) => candidate.id === id)?.name,
	identityName: (id) => {
		const identity = CARDS_BY_ID.get(id);
		return identity ? cardDisplayName(identity) : void 0;
	},
	starterDeckName: (id) => POOL_STARTER_DECKS.find((deck) => deck.id === id)?.name
};
/** A synced game's name from its meta record ("Rhino · Spider-Man"), or null when the meta has no setup. */
function describeGameMeta(meta) {
	const config = meta?.config;
	if (!config || !Array.isArray(config.players)) return null;
	try {
		return gameLabelOf(config, NAMES);
	} catch {
		return null;
	}
}
/** The one service. Built on first use, so a player who never opens sync pays nothing for it. */
function syncService() {
	service ??= new SyncService({
		storage: localStorage,
		local: new IdbLocalSaveData({
			indexedDB,
			localStorage,
			openGameId: () => openGame.current(gameOnScreen(), appSession().store.state.gameId)
		}),
		state: new IdbSyncStateStore(),
		describeGame: describeGameMeta,
		contentVersion: POOL_VERSION,
		onTable: () => gameOnScreen(),
		document,
		window,
		appState: (listener) => onAppStateChange(listener)
	});
	return service;
}
/**
* Boot: starts the service and makes Continue check the other devices first.
* `onTable` says whether a game is on screen (the Board or its deal), so sync leaves that one alone.
*/
function startDeviceSync(onTable) {
	gameOnScreen = onTable;
	const sync = syncService();
	setBeforeResume(async (gameId) => {
		const result = await sync.syncBeforeResume(gameId);
		openGame.begin(gameId);
		return result;
	});
	sync.onApplied(() => {
		reloadGuidePrefsFromStorage();
		dropUnlockCaches();
		refreshUnlocks().catch(() => false);
		emitSyncApplied();
	});
	let wasOnTable = false;
	setInterval(() => {
		const now = gameOnScreen();
		openGame.observe(now);
		if (wasOnTable && !now && sync.isOn()) {
			sync.takeHeldConflicts();
			sync.syncNow();
		}
		wasOnTable = now;
	}, 1e3);
	sync.start();
}
export { startDeviceSync as n, syncService as r, describeGameMeta as t };
