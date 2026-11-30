import { i as isPoolResponse, t as DeckSearchHost } from "./deck-search-BIRMHXTh.js";
// src/view/pool-channel.ts
var PoolChannel = class {
	#spec = null;
	#sentSpec = null;
	#docs = null;
	#sentDocs = null;
	#blobs = /* @__PURE__ */ new Map();
	#sentBlobs = /* @__PURE__ */ new Map();
	#pending = /* @__PURE__ */ new Map();
	#nextId = 0;
	#nextBlob = 0;
	get pending() {
		return this.#pending.size;
	}
	/** The packs the pool is built from; sent when they change (the key says whether they did). */
	setSpec(spec) {
		this.#spec = spec;
	}
	/** What the documents are built from; sent when its version changes. Returns whether it did. */
	setDocs(spec) {
		const changed = this.#docs?.version !== spec.version;
		this.#docs = spec;
		return changed;
	}
	/** A value the worker keeps under `name`; the id says which value, and is what a request names. */
	setBlob(name, value) {
		const held = this.#blobs.get(name);
		if (held && held.value === value) return held.id;
		const id = ++this.#nextBlob;
		this.#blobs.set(name, {
			id,
			value
		});
		return id;
	}
	/** Sends whatever the worker has not been told yet, in the order its requests rely on. */
	flush(post) {
		if (this.#spec && this.#sentSpec !== this.#spec.key) {
			post({
				type: "pool-spec",
				spec: this.#spec
			});
			this.#sentSpec = this.#spec.key;
		}
		for (const [name, { id, value }] of this.#blobs) {
			if (this.#sentBlobs.get(name) === id) continue;
			post({
				type: "blob",
				name,
				value
			});
			this.#sentBlobs.set(name, id);
		}
		if (this.#docs && this.#sentDocs !== this.#docs.version) {
			post({
				type: "docs-spec",
				spec: this.#docs
			});
			this.#sentDocs = this.#docs.version;
		}
	}
	ask(post, op, args, local, done) {
		this.flush(post);
		const requestId = ++this.#nextId;
		this.#pending.set(requestId, {
			local,
			done
		});
		post({
			type: "pool",
			requestId,
			op,
			args
		});
	}
	/** The worker answered; a failed answer is worked out here instead. */
	answer(response) {
		const asked = this.#pending.get(response.requestId);
		if (!asked) return;
		this.#pending.delete(response.requestId);
		asked.done(response.failed ? asked.local() : response.pool);
	}
	/** The worker ended: it will be told everything again, and no request is waiting on it. */
	forget() {
		this.#sentSpec = null;
		this.#sentDocs = null;
		this.#sentBlobs.clear();
	}
	/** The worker failed: every request on its way is answered here. */
	failAll() {
		const asked = [...this.#pending.values()];
		this.#pending.clear();
		for (const request of asked) request.done(request.local());
	}
	drop() {
		this.#pending.clear();
	}
};
// src/view/deck-search-client.ts
/**
* The main-thread side of the search worker. Documents go over once, when the list changes (`setDocuments` with a new
* `version`), and a keystroke sends only the query. Each query carries an id, and only the newest query's answer is
* delivered, so a slow reply never overwrites a newer one. Where there is no `Worker` (Vitest, a browser that refuses
* one) the same `DeckSearchHost` runs synchronously and the answer arrives before `search` returns.
*/
/** The app's worker, or null where workers are unavailable. */
var spawnDeckSearchWorker = () => {
	if (typeof Worker === "undefined") return null;
	try {
		return new Worker(new URL(
			/* @vite-ignore */
			"/assets/deck-search.worker-BoHOyLjn.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-deck-search"
		});
	} catch {
		return null;
	}
};
/** How long the worker lives after its last answer with nothing pending. */
var SEARCH_WORKER_IDLE_MS = 5e3;
/** The same for a screen that also keeps its card pool in the worker: starting it again costs the pool, so it stays longer. */
var POOL_WORKER_IDLE_MS = 6e4;
var DeckSearchClient = class {
	#factory;
	#idleMs;
	/** Created on the first query and ended after `idleMs` of nothing pending, or on `destroy`; null between. */
	#worker = null;
	/** The factory returned no worker: every query runs here. */
	#noWorker = false;
	/** The synchronous fallback, kept in step with the documents so a worker that fails can be replaced by it. */
	#local = new DeckSearchHost();
	#documents = [];
	#version = null;
	/** The version the live worker holds; a new worker holds none. */
	#sentVersion = null;
	#nextId = 0;
	#latest = 0;
	#pending = null;
	#idle = null;
	/** The pool requests and what the worker must hold to answer them (`pool-channel.ts`). */
	#pool = new PoolChannel();
	constructor(factory = spawnDeckSearchWorker, idleMs = SEARCH_WORKER_IDLE_MS) {
		this.#factory = factory;
		this.#idleMs = idleMs;
	}
	/** True while a worker (not the fallback) is alive. */
	get usesWorker() {
		return this.#worker !== null;
	}
	/** Remembers the documents unless `version` is the one already held. Returns whether they changed; a live worker gets them at once, a later one when it starts. */
	setDocuments(documents, version) {
		if (version === this.#version) return false;
		this.#version = version;
		this.#documents = documents;
		this.#local.setDocuments(documents);
		if (this.#worker) this.#sendDocuments(this.#worker);
		return true;
	}
	#sendDocuments(worker) {
		worker.postMessage({
			type: "docs",
			documents: this.#documents
		});
		this.#sentVersion = this.#version;
	}
	#start() {
		if (this.#worker) return this.#worker;
		if (this.#noWorker) return null;
		const worker = this.#factory();
		if (!worker) {
			this.#noWorker = true;
			return null;
		}
		worker.onmessage = (event) => {
			const data = event.data;
			if (isPoolResponse(data)) {
				this.#pool.answer(data);
				this.#armIdle();
				return;
			}
			const { requestId, ranked } = data;
			if (requestId !== this.#latest) return;
			const pending = this.#pending;
			this.#pending = null;
			pending?.done(ranked);
			this.#armIdle();
		};
		worker.onerror = () => {
			const pending = this.#pending;
			this.#pending = null;
			this.#end();
			this.#noWorker = true;
			pending?.done(this.#local.search(pending.query));
			this.#pool.failAll();
		};
		this.#worker = worker;
		this.#sendDocuments(worker);
		this.#pool.flush((message) => worker.postMessage(message));
		return worker;
	}
	/** True while a worker (started now if need be) builds the search documents itself from a `DocumentSpec`. */
	buildsDocuments() {
		return this.#start() !== null;
	}
	/** What the worker makes the search documents from (its own pool and names); sent again to a later worker. */
	setDocumentSpec(spec) {
		const worker = this.#start();
		if (!this.#pool.setDocs(spec) || !worker) return;
		this.#pool.flush((message) => worker.postMessage(message));
	}
	/** The loaded packs (and the open run's) the worker builds its pool from; nothing is sent until a request needs it. */
	setPoolSpec(spec) {
		this.#pool.setSpec(spec);
	}
	/** Keeps `value` in the worker under `name`; returns the id a request names it by. */
	setBlob(name, value) {
		return this.#pool.setBlob(name, value);
	}
	/**
	* Asks the pool worker `op`. The answer goes to `done` whenever it arrives, whatever has been asked since (the pool
	* client decides what is still wanted). With no worker, or one that fails, `local` works it out here.
	*/
	askPool(op, args, local, done) {
		this.#clearIdle();
		const worker = this.#start();
		if (!worker) {
			done(local());
			return;
		}
		this.#pool.ask((message) => worker.postMessage(message), op, args, local, done);
	}
	/** Ranks the documents against `query` and calls `onResult` with the matches, best first, unless a newer `search` has been made since. */
	search(query, onResult) {
		const requestId = ++this.#nextId;
		this.#latest = requestId;
		this.#clearIdle();
		const worker = this.#start();
		if (!worker) {
			this.#pending = null;
			onResult(this.#local.search(query));
			return;
		}
		if (this.#sentVersion !== this.#version) this.#sendDocuments(worker);
		this.#pending = {
			query,
			done: onResult
		};
		worker.postMessage({
			type: "query",
			requestId,
			query
		});
	}
	/** Drops any answer still on its way (the query was cleared). */
	cancel() {
		this.#latest = ++this.#nextId;
		this.#pending = null;
		if (this.#worker && this.#pool.pending === 0) this.#armIdle();
	}
	#armIdle() {
		this.#clearIdle();
		this.#idle = setTimeout(() => {
			this.#idle = null;
			if (!this.#pending && this.#pool.pending === 0) this.#end();
		}, this.#idleMs);
	}
	#clearIdle() {
		if (this.#idle !== null) clearTimeout(this.#idle);
		this.#idle = null;
	}
	/** Terminates the worker; the next query starts a new one and sends the documents again. */
	#end() {
		this.#clearIdle();
		this.#worker?.terminate();
		this.#worker = null;
		this.#sentVersion = null;
		this.#pool.forget();
	}
	/** The scene is going away. */
	destroy() {
		this.#pool.drop();
		this.cancel();
		this.#end();
	}
};
export { POOL_WORKER_IDLE_MS as n, DeckSearchClient as t };
