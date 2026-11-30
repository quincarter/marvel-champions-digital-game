import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
import { c as withoutLocalToken, i as isCampaignRows, o as stampedWrite } from "./campaign-storage-CWlS0x0x.js";
import { o as SAVED_DATABASES, t as SAVE_FILE_FORMAT } from "./save-file-DTKmYj8o.js";
import { a as randomCode, c as toBase64Url } from "./transfer-crypto-CDXswlv2.js";
import { v as parseRecoveryCode } from "./sync-status-C3nU6mIV.js";
// src/sync/sync-state.ts
/**
* What the last sync saw, kept in its own IndexedDB database, `mcsync-state`.
*
* The name deliberately does not start with `mc-` and is not in `SAVED_DATABASES`: sync state describes this device's
* relationship to one sync space, so it must never travel in a save-data export or be synced itself (a restored
* export would otherwise claim versions this device never uploaded). Two stores: `meta` (one row, `id: "meta"`) and
* `entries`, one row per logical key.
*/
var SYNC_STATE_DB = "mcsync-state";
var DB_VERSION = 1;
var EMPTY_META = {
	cursor: 0,
	lastSyncedAt: null,
	spaceId: null,
	epoch: null
};
var IdbSyncStateStore = class {
	#factory;
	#db = null;
	constructor(factory = indexedDB) {
		this.#factory = factory;
	}
	async meta() {
		const transaction = (await this.#open()).transaction("meta", "readonly");
		const done = committed(transaction);
		const row = await settle(transaction.objectStore("meta").get("meta"));
		await done;
		return row ? {
			cursor: row.cursor,
			lastSyncedAt: row.lastSyncedAt,
			spaceId: row.spaceId,
			epoch: row.epoch ?? null
		} : EMPTY_META;
	}
	async setMeta(meta) {
		const transaction = (await this.#open()).transaction("meta", "readwrite");
		const done = committed(transaction);
		transaction.objectStore("meta").put({
			id: "meta",
			...meta
		});
		await done;
	}
	async entries() {
		const transaction = (await this.#open()).transaction("entries", "readonly");
		const done = committed(transaction);
		const all = await settle(transaction.objectStore("entries").getAll());
		await done;
		return new Map(all.map((entry) => [entry.key, entry]));
	}
	async putEntries(entries) {
		if (entries.length === 0) return;
		const transaction = (await this.#open()).transaction("entries", "readwrite");
		const done = committed(transaction);
		for (const entry of entries) transaction.objectStore("entries").put(entry);
		await done;
	}
	async clear() {
		const transaction = (await this.#open()).transaction(["meta", "entries"], "readwrite");
		const done = committed(transaction);
		transaction.objectStore("meta").clear();
		transaction.objectStore("entries").clear();
		await done;
	}
	#open() {
		this.#db ??= new Promise((resolve, reject) => {
			const request = this.#factory.open(SYNC_STATE_DB, DB_VERSION);
			request.onupgradeneeded = () => {
				const db = request.result;
				if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "id" });
				if (!db.objectStoreNames.contains("entries")) db.createObjectStore("entries", { keyPath: "key" });
			};
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("could not open the sync-state database"));
		});
		return this.#db;
	}
};
// src/save-data/save-data.ts
/**
* Export and import { isCampaignRows, stampedWrite, withoutLocalToken } from "../engine/campaign-token.js";
import of everything the client keeps on this device, as one `SaveFile` (`save-file.ts`).
*
* Export reads each database in `SAVED_DATABASES` store by store, plus the `mc-*` `localStorage` entries. Import
* replaces all of it: every known store is cleared and refilled from the file in one transaction per database, and
* every `mc-*` entry is removed before the file's are written, so nothing from before the import lingers beside it.
* Callers validate with `parseSaveFile` first and reload the page after, since the storage classes and the
* progression/guide caches hold what they read at startup.
*
* The factory and storage are injectable so the tests run on `fake-indexeddb` and a plain map.
*/
function browserLocalStorage() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}
function browserSaveDataDeps() {
	return {
		indexedDB: globalThis.indexedDB,
		localStorage: browserLocalStorage()
	};
}
function settle(request) {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("IndexedDB request failed"));
	});
}
function committed(transaction) {
	return new Promise((resolve, reject) => {
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction failed"));
		transaction.onabort = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction aborted"));
	});
}
/** Opens `spec` at its own version, creating any store that isn't there yet, the way its storage class would. */
function open(factory, spec) {
	return new Promise((resolve, reject) => {
		const request = factory.open(spec.name, spec.version);
		request.onupgradeneeded = () => {
			const db = request.result;
			for (const store of spec.stores) if (!db.objectStoreNames.contains(store.name)) db.createObjectStore(store.name, { keyPath: store.keyPath });
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error(`could not open ${spec.name}`));
	});
}
async function readDatabase(factory, spec) {
	const db = await open(factory, spec);
	try {
		const names = spec.stores.map((store) => store.name);
		const transaction = db.transaction(names, "readonly");
		const done = committed(transaction);
		const records = await Promise.all(names.map((name) => settle(transaction.objectStore(name).getAll())));
		await done;
		const carried = names.map((name, i) => isCampaignRows(spec.name, name) ? records[i].map((row) => withoutLocalToken(row)) : records[i]);
		return {
			version: spec.version,
			stores: Object.fromEntries(names.map((name, i) => [name, carried[i]]))
		};
	} finally {
		db.close();
	}
}
async function writeDatabase(factory, spec, saved) {
	const db = await open(factory, spec);
	try {
		const names = spec.stores.map((store) => store.name);
		const transaction = db.transaction(names, "readwrite");
		const done = committed(transaction);
		for (const name of names) {
			const store = transaction.objectStore(name);
			if (isCampaignRows(spec.name, name)) {
				const read = store.getAll();
				read.onsuccess = () => {
					const previous = new Map(read.result.map((row) => [row.id, row]));
					store.clear();
					for (const record of saved?.stores[name] ?? []) store.put(stampedWrite(record, previous.get(record.id)));
				};
				continue;
			}
			store.clear();
			for (const record of saved?.stores[name] ?? []) store.put(record);
		}
		await done;
	} finally {
		db.close();
	}
}
function savedKeys(storage) {
	const keys = [];
	for (let i = 0; i < storage.length; i++) {
		const key = storage.key(i);
		if (key?.startsWith("mc-")) keys.push(key);
	}
	return keys;
}
async function exportSaveData(deps = browserSaveDataDeps()) {
	const databases = {};
	for (const spec of SAVED_DATABASES) databases[spec.name] = await readDatabase(deps.indexedDB, spec);
	const localStorage = {};
	if (deps.localStorage) for (const key of savedKeys(deps.localStorage).sort()) {
		const value = deps.localStorage.getItem(key);
		if (value !== null) localStorage[key] = value;
	}
	return {
		format: SAVE_FILE_FORMAT,
		version: 1,
		exportedAt: (deps.now ?? Date.now)(),
		appVersion: CLIENT_VERSION,
		databases,
		localStorage
	};
}
/**
* Replaces everything on this device with `file`'s contents. `file` must come from `parseSaveFile`.
*
* Device sync's memory of what it last saw is forgotten first: otherwise everything the file lacks would look deleted
* here and sync would delete it on every linked device. With it gone the next run is a first join, where absence is
* not a delete and games that differ are asked about.
*/
async function importSaveData(file, deps = browserSaveDataDeps()) {
	await new IdbSyncStateStore(deps.indexedDB).clear();
	for (const spec of SAVED_DATABASES) await writeDatabase(deps.indexedDB, spec, file.databases[spec.name]);
	const storage = deps.localStorage;
	if (!storage) return;
	for (const key of savedKeys(storage)) storage.removeItem(key);
	for (const [key, value] of Object.entries(file.localStorage)) storage.setItem(key, value);
}
// src/sync/sync-credentials.ts
/**
* The recovery code and everything derived from it (issue #276, step 2). One 25-character code is all a device needs
* to join a sync space: HKDF-SHA256 turns it into the space id, the bearer token and two keys, so nothing else is
* stored or sent between devices.
*
* Why 25 characters (log2(31) x 25 = ~124 bits) is enough: the code is a random secret, not a password a person chose,
* so the only attack is guessing it offline against what the server keeps. The server sees the space id, a SHA-256 of
* the token and ciphertext; it never sees the code, the token, or either key. An attacker holding all of that must
* still search 2^124 codes, and each guess costs an HKDF plus a hash or a decrypt, so no hardware makes that
* feasible. Online guessing is separately capped by the Worker's per-IP failed-attempt limit. Because the secret
* is this large, a fixed salt and a fast KDF are fine; slow hashing would only add battery cost on a phone.
*
* Linking a second device never shows the Worker anything that yields the code: the code is sealed under a ~109-bit
* random key that travels only in a QR link's fragment (`sync-link.ts`), not under the 20-bit typed transfer key part.
*
* The four outputs use distinct `info` strings, so knowing one (the token goes over the wire on every request) tells
* an attacker nothing about the others.
*
* Local persistence: a device keeps only the recovery code. It lives under `mcsync.code`, deliberately NOT `mc-*`:
* every `mc-*` localStorage key travels in a save export and would itself be synced, which would copy the secret
* into backups and onto every device's record store.
*/
var SYNC_CODE_STORAGE_KEY = "mcsync.code";
var SALT = "mc-sync/v1";
var INFO_SPACE = "mc-sync/v1/space-id";
var INFO_TOKEN = "mc-sync/v1/token";
var INFO_CONTENT = "mc-sync/v1/content-aes-gcm";
var INFO_RECORD_KEY = "mc-sync/v1/record-key-hmac";
var utf8 = new TextEncoder();
var platformRandom = (length) => crypto.getRandomValues(new Uint8Array(length));
/**
* A fresh recovery code, uniformly: bytes at or above the largest multiple of the alphabet size are rejected, so no
* character is likelier than another (256 is not a multiple of 31).
*/
function newRecoveryCode(random = platformRandom) {
	return randomCode(25, random);
}
function params(info) {
	return {
		name: "HKDF",
		hash: "SHA-256",
		salt: utf8.encode(SALT),
		info: utf8.encode(info)
	};
}
/** Throws an `Error` when the text isn't a recovery code, or when WebCrypto is missing. */
async function deriveCredentials(recoveryCode) {
	const code = parseRecoveryCode(recoveryCode);
	if (!code) throw new Error("That isn't a recovery code: it is 25 letters and digits.");
	const material = await crypto.subtle.importKey("raw", utf8.encode(code), "HKDF", false, ["deriveBits", "deriveKey"]);
	const bits = async (info, length) => new Uint8Array(await crypto.subtle.deriveBits(params(info), material, length));
	const spaceBytes = await bits(INFO_SPACE, 128);
	const tokenBytes = await bits(INFO_TOKEN, 256);
	const contentKey = await crypto.subtle.deriveKey(params(INFO_CONTENT), material, {
		name: "AES-GCM",
		length: 256
	}, false, ["encrypt", "decrypt"]);
	const recordKeyKey = await crypto.subtle.deriveKey(params(INFO_RECORD_KEY), material, {
		name: "HMAC",
		hash: "SHA-256",
		length: 256
	}, false, ["sign"]);
	return {
		recoveryCode: code,
		spaceId: Array.from(spaceBytes, (byte) => byte.toString(16).padStart(2, "0")).join(""),
		token: toBase64Url(tokenBytes),
		contentKey,
		recordKeyKey
	};
}
/** The saved recovery code, or `null` when none is saved, it is damaged, or storage is blocked (private mode). */
function loadSyncCode(storage) {
	try {
		const stored = storage.getItem(SYNC_CODE_STORAGE_KEY);
		return stored ? parseRecoveryCode(stored) : null;
	} catch {
		return null;
	}
}
/** `false` when the code is malformed or storage refused it. */
function saveSyncCode(storage, code) {
	const parsed = parseRecoveryCode(code);
	if (!parsed) return false;
	try {
		storage.setItem(SYNC_CODE_STORAGE_KEY, parsed);
		return true;
	} catch {
		return false;
	}
}
function clearSyncCode(storage) {
	try {
		storage.removeItem(SYNC_CODE_STORAGE_KEY);
	} catch {}
}
export { saveSyncCode as a, importSaveData as c, settle as d, IdbSyncStateStore as f, newRecoveryCode as i, open as l, deriveCredentials as n, committed as o, loadSyncCode as r, exportSaveData as s, clearSyncCode as t, savedKeys as u };
