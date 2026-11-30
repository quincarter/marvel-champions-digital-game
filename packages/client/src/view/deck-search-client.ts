/**
 * The main-thread side of the search worker. Documents go over once, when the list changes (`setDocuments` with a new
 * `version`), and a keystroke sends only the query. Each query carries an id, and only the newest query's answer is
 * delivered, so a slow reply never overwrites a newer one. Where there is no `Worker` (Vitest, a browser that refuses
 * one) the same `DeckSearchHost` runs synchronously and the answer arrives before `search` returns.
 */
import {
  DeckSearchHost,
  isPoolResponse,
  type DeckSearchRequest,
  type DeckWorkerResponse,
  type RankedDocument,
  type SearchDocument,
} from "./deck-search.js";
import { PoolChannel } from "./pool-channel.js";
import type { BlobName, DocumentSpec, PoolAnswer, PoolArgs, PoolOpName, PoolSpec } from "./pool-protocol.js";

/** The part of `Worker` used, so a test can stand in for it. */
export interface SearchWorkerLike {
  postMessage(message: DeckSearchRequest): void;
  onmessage: ((event: { readonly data: DeckWorkerResponse }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  terminate(): void;
}

export type SearchWorkerFactory = () => SearchWorkerLike | null;

/** The app's worker, or null where workers are unavailable. */
export const spawnDeckSearchWorker: SearchWorkerFactory = () => {
  if (typeof Worker === "undefined") return null;
  try {
    return new Worker(new URL("../workers/deck-search.worker.ts", import.meta.url), {
      type: "module",
      name: "mc-deck-search",
    }) as unknown as SearchWorkerLike;
  } catch {
    return null;
  }
};

/** How long the worker lives after its last answer with nothing pending. */
export const SEARCH_WORKER_IDLE_MS = 5000;

/** The same for a screen that also keeps its card pool in the worker: starting it again costs the pool, so it stays longer. */
export const POOL_WORKER_IDLE_MS = 60_000;

export class DeckSearchClient {
  readonly #factory: SearchWorkerFactory;
  readonly #idleMs: number;
  /** Created on the first query and ended after `idleMs` of nothing pending, or on `destroy`; null between. */
  #worker: SearchWorkerLike | null = null;
  /** The factory returned no worker: every query runs here. */
  #noWorker = false;
  /** The synchronous fallback, kept in step with the documents so a worker that fails can be replaced by it. */
  readonly #local = new DeckSearchHost();
  #documents: readonly SearchDocument[] = [];
  #version: string | null = null;
  /** The version the live worker holds; a new worker holds none. */
  #sentVersion: string | null = null;
  #nextId = 0;
  #latest = 0;
  #pending: { readonly query: string; readonly done: (ranked: readonly RankedDocument[]) => void } | null = null;
  #idle: ReturnType<typeof setTimeout> | null = null;
  /** The pool requests and what the worker must hold to answer them (`pool-channel.ts`). */
  readonly #pool = new PoolChannel();

  constructor(factory: SearchWorkerFactory = spawnDeckSearchWorker, idleMs = SEARCH_WORKER_IDLE_MS) {
    this.#factory = factory;
    this.#idleMs = idleMs;
  }

  /** True while a worker (not the fallback) is alive. */
  get usesWorker(): boolean {
    return this.#worker !== null;
  }

  /** Remembers the documents unless `version` is the one already held. Returns whether they changed; a live worker gets them at once, a later one when it starts. */
  setDocuments(documents: readonly SearchDocument[], version: string): boolean {
    if (version === this.#version) return false;
    this.#version = version;
    this.#documents = documents;
    this.#local.setDocuments(documents);
    if (this.#worker) this.#sendDocuments(this.#worker);
    return true;
  }

  #sendDocuments(worker: SearchWorkerLike): void {
    worker.postMessage({ type: "docs", documents: this.#documents });
    this.#sentVersion = this.#version;
  }

  #start(): SearchWorkerLike | null {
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
      if (data.failed && pending) {
        // The worker could not build its documents: this query is ranked here, from the documents the screen can give.
        this.#seedFallback();
        pending.done(this.#local.search(pending.query));
      } else pending?.done(ranked);
      this.#armIdle();
    };
    worker.onerror = () => {
      // The worker failed: this query, the pool requests and the later ones are answered here.
      const pending = this.#pending;
      this.#pending = null;
      this.#end();
      this.#noWorker = true;
      this.#seedFallback();
      pending?.done(this.#local.search(pending.query));
      this.#pool.failAll();
    };
    this.#worker = worker;
    this.#sendDocuments(worker);
    this.#pool.flush((message) => worker.postMessage(message));
    return worker;
  }

  /** True while a worker (started now if need be) builds the search documents itself from a `DocumentSpec`. */
  buildsDocuments(): boolean {
    return this.#start() !== null;
  }

  /** The documents the synchronous fallback searches when a spec worker fails (names not included): made only then. */
  #docsFallback: (() => readonly SearchDocument[]) | null = null;

  #seedFallback(): void {
    if (!this.#docsFallback) return;
    this.#local.setDocuments(this.#docsFallback());
    this.#docsFallback = null;
  }

  /**
   * What the worker makes the search documents from (its own pool and names); sent again to a later worker. `fallback`
   * gives the documents to search here if the worker fails, so an error never answers a search with nothing.
   */
  setDocumentSpec(spec: DocumentSpec, fallback?: () => readonly SearchDocument[]): void {
    if (fallback) this.#docsFallback = fallback;
    const worker = this.#start();
    if (!this.#pool.setDocs(spec) || !worker) return;
    this.#pool.flush((message) => worker.postMessage(message));
  }

  /** The loaded packs (and the open run's) the worker builds its pool from; nothing is sent until a request needs it. */
  setPoolSpec(spec: PoolSpec): void {
    this.#pool.setSpec(spec);
  }

  /** Keeps `value` in the worker under `name`; returns the id a request names it by. */
  setBlob(name: BlobName, value: unknown): number {
    return this.#pool.setBlob(name, value);
  }

  /**
   * Asks the pool worker `op`. The answer goes to `done` whenever it arrives, whatever has been asked since (the pool
   * client decides what is still wanted). With no worker, or one that fails, `local` works it out here.
   */
  askPool<K extends PoolOpName>(
    op: K,
    args: PoolArgs<K>,
    local: () => PoolAnswer<K>,
    done: (answer: PoolAnswer<K>) => void,
  ): void {
    this.#clearIdle();
    const worker = this.#start();
    if (!worker) {
      done(local());
      return;
    }
    this.#pool.ask((message) => worker.postMessage(message), op, args, local, done);
  }

  /** Ranks the documents against `query` and calls `onResult` with the matches, best first, unless a newer `search` has been made since. */
  search(query: string, onResult: (ranked: readonly RankedDocument[]) => void): void {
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
    this.#pending = { query, done: onResult };
    worker.postMessage({ type: "query", requestId, query });
  }

  /** Drops any answer still on its way (the query was cleared). */
  cancel(): void {
    this.#latest = ++this.#nextId;
    this.#pending = null;
    if (this.#worker && this.#pool.pending === 0) this.#armIdle();
  }

  #armIdle(): void {
    this.#clearIdle();
    this.#idle = setTimeout(() => {
      this.#idle = null;
      if (!this.#pending && this.#pool.pending === 0) this.#end();
    }, this.#idleMs);
  }

  #clearIdle(): void {
    if (this.#idle !== null) clearTimeout(this.#idle);
    this.#idle = null;
  }

  /** Terminates the worker; the next query starts a new one and sends the documents again. */
  #end(): void {
    this.#clearIdle();
    this.#worker?.terminate();
    this.#worker = null;
    this.#sentVersion = null;
    this.#pool.forget();
  }

  /** The scene is going away. */
  destroy(): void {
    this.#pool.drop();
    this.cancel();
    this.#end();
  }
}
