// src/packs/pack-store.ts
var DB_NAME = "mc-packs";
var DB_VERSION = 1;
var MANIFESTS = "manifests";
var FILES = "files";
function packFileKey(id, version, path) {
	return `${id}@${version}/${path}`;
}
/** Every file key of a pack, whatever its version. Ids never contain `@`. */
function packRange(id) {
	return IDBKeyRange.bound(`${id}@`, `${id}@￿`);
}
function requestDone(request) {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("IndexedDB request failed"));
	});
}
function transactionDone(tx) {
	return new Promise((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error ?? /* @__PURE__ */ new Error("IndexedDB transaction failed"));
		tx.onabort = () => reject(tx.error ?? /* @__PURE__ */ new Error("IndexedDB transaction aborted"));
	});
}
function toBlob(value) {
	if (value instanceof Blob) return value;
	if (value instanceof Uint8Array) return new Blob([value]);
	throw new Error("A pack file must be a Blob or Uint8Array");
}
var IdbPackStore = class {
	options;
	dbPromise;
	persistAsked = false;
	/** In-flight and finished URL requests by `<id>/<path>`, so concurrent callers share one `createObjectURL`. */
	pending = /* @__PURE__ */ new Map();
	urls = /* @__PURE__ */ new Map();
	constructor(options = {}) {
		this.options = options;
	}
	db() {
		this.dbPromise ??= new Promise((resolve, reject) => {
			const open = (this.options.factory ?? indexedDB).open(this.options.dbName ?? DB_NAME, DB_VERSION);
			open.onupgradeneeded = () => {
				const db = open.result;
				if (!db.objectStoreNames.contains(MANIFESTS)) db.createObjectStore(MANIFESTS, { keyPath: "id" });
				if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES);
			};
			open.onsuccess = () => resolve(open.result);
			open.onerror = () => reject(open.error ?? /* @__PURE__ */ new Error("Could not open the pack store"));
		});
		return this.dbPromise;
	}
	/** Closes the connection (tests, and a later backend swap). */
	async close() {
		if (!this.dbPromise) return;
		(await this.dbPromise).close();
		this.dbPromise = void 0;
	}
	async list() {
		return requestDone((await this.db()).transaction(MANIFESTS).objectStore(MANIFESTS).getAll());
	}
	async get(id) {
		return requestDone((await this.db()).transaction(MANIFESTS).objectStore(MANIFESTS).get(id));
	}
	async install(manifest, files, source) {
		const blobs = /* @__PURE__ */ new Map();
		for (const [path, value] of files) blobs.set(path, toBlob(value));
		this.askPersist();
		const db = await this.db();
		const record = {
			id: manifest.id,
			version: manifest.version,
			manifest,
			installedAt: (/* @__PURE__ */ new Date()).toISOString(),
			withdrawn: false,
			...source ? { source } : {}
		};
		const tx = db.transaction([MANIFESTS, FILES], "readwrite");
		const done = transactionDone(tx);
		done.catch(() => {});
		try {
			const fileStore = tx.objectStore(FILES);
			fileStore.delete(packRange(manifest.id));
			for (const [path, blob] of blobs) fileStore.put(blob, packFileKey(manifest.id, manifest.version, path));
			this.options.beforeManifest?.();
			tx.objectStore(MANIFESTS).put(record);
		} catch (error) {
			try {
				tx.abort();
			} catch {}
			await done.catch(() => {});
			throw error;
		}
		await done;
		this.revoke(manifest.id);
		return record;
	}
	async remove(id) {
		const tx = (await this.db()).transaction([MANIFESTS, FILES], "readwrite");
		tx.objectStore(FILES).delete(packRange(id));
		tx.objectStore(MANIFESTS).delete(id);
		await transactionDone(tx);
		this.revoke(id);
	}
	async fileBlob(id, path) {
		const tx = (await this.db()).transaction([MANIFESTS, FILES]);
		const installed = await requestDone(tx.objectStore(MANIFESTS).get(id));
		if (!installed) return void 0;
		return requestDone(tx.objectStore(FILES).get(packFileKey(id, installed.version, path)));
	}
	objectUrl(id, path) {
		const key = `${id}/${path}`;
		const known = this.pending.get(key);
		if (known) return known;
		let request;
		request = (async () => {
			const blob = await this.fileBlob(id, path);
			if (!blob) return void 0;
			if (this.pending.get(key) !== request) return void 0;
			const url = URL.createObjectURL(blob);
			this.urls.set(key, url);
			return url;
		})();
		this.pending.set(key, request);
		const forget = () => {
			if (this.pending.get(key) === request && !this.urls.has(key)) this.pending.delete(key);
		};
		request.then(forget, forget);
		return request;
	}
	/** Forgets one file's cached URL without revoking it (a decode may still read it) and hands it back to revoke later. */
	detach(id, path) {
		const key = `${id}/${path}`;
		const url = this.urls.get(key);
		this.pending.delete(key);
		this.urls.delete(key);
		return url;
	}
	revoke(id, path) {
		for (const key of [...this.pending.keys()]) {
			if (path === void 0 ? !key.startsWith(`${id}/`) : key !== `${id}/${path}`) continue;
			this.pending.delete(key);
			const url = this.urls.get(key);
			if (url !== void 0) URL.revokeObjectURL(url);
			this.urls.delete(key);
		}
	}
	async sumBytes(range) {
		return (await requestDone((await this.db()).transaction(FILES).objectStore(FILES).getAll(range))).reduce((sum, blob) => sum + blob.size, 0);
	}
	totalBytes() {
		return this.sumBytes();
	}
	packBytes(id) {
		return this.sumBytes(packRange(id));
	}
	async markWithdrawn(id, withdrawn) {
		const tx = (await this.db()).transaction(MANIFESTS, "readwrite");
		const done = transactionDone(tx);
		done.catch(() => {});
		const store = tx.objectStore(MANIFESTS);
		const current = await requestDone(store.get(id));
		if (current && current.withdrawn !== withdrawn) store.put({
			...current,
			withdrawn
		});
		await done;
	}
	/** Asks the browser not to evict the store, once, before the first install. Never awaited, never throws. */
	askPersist() {
		if (this.persistAsked) return;
		this.persistAsked = true;
		try {
			if (typeof navigator !== "undefined" && typeof navigator.storage?.persist === "function") navigator.storage.persist().catch(() => {});
		} catch {}
	}
};
export { IdbPackStore as t };
