/**
 * The pool half of the deck-search client (`deck-search-client.ts` owns the worker): what the pool worker has to be
 * told before it can answer (the pool's packs, the search document spec, the blobs), the requests on their way, and
 * what to do when the worker goes away. Kept apart so the search client stays about search. A worker that ends (idle)
 * or restarts forgets everything, so each part is remembered here and sent again when the next worker starts.
 *
 * Every request ends in exactly one of three ways: an answer (`done`), a failure (`fail`: the worker could not answer
 * and neither could the local computation), or a cancel. Nothing waits forever: a worker error, a crash, a message that
 * cannot be sent or cloned, and a local computation that throws all settle the requests they touch, each on its own, so
 * one request that cannot be answered never stops the others from being.
 */
import type {
  BlobName,
  DocumentSpec,
  PoolAnswer,
  PoolArgs,
  PoolMessage,
  PoolOpName,
  PoolResponse,
  PoolSpec,
} from "./pool-protocol.js";

interface Asked {
  /** Works the answer out here; a promise when it has to load something first. */
  readonly local: () => unknown;
  readonly done: (answer: unknown) => void;
  readonly fail: (error: unknown) => void;
}

/** Stops a request: its answer, if one still comes, is not delivered. */
export type PoolCancel = () => void;

export class PoolChannel {
  #spec: PoolSpec | null = null;
  #sentSpec: string | null = null;
  #docs: DocumentSpec | null = null;
  #sentDocs: string | null = null;
  readonly #blobs = new Map<BlobName, { readonly id: number; readonly value: unknown }>();
  readonly #sentBlobs = new Map<BlobName, number>();
  readonly #pending = new Map<number, Asked>();
  #nextId = 0;
  #nextBlob = 0;

  get pending(): number {
    return this.#pending.size;
  }

  /** The packs the pool is built from; sent when they change (the key says whether they did). */
  setSpec(spec: PoolSpec): void {
    this.#spec = spec;
  }

  /** What the documents are built from; sent when its version changes. Returns whether it did. */
  setDocs(spec: DocumentSpec): boolean {
    const changed = this.#docs?.version !== spec.version;
    const { pool, ...rest } = spec;
    if (pool) this.#spec = pool;
    this.#docs = rest;
    return changed;
  }

  /** A value the worker keeps under `name`; the id says which value, and is what a request names. */
  setBlob(name: BlobName, value: unknown): number {
    const held = this.#blobs.get(name);
    if (held && held.value === value) return held.id;
    const id = ++this.#nextBlob;
    this.#blobs.set(name, { id, value });
    return id;
  }

  /** Sends whatever the worker has not been told yet, in the order its requests rely on. A part counts as sent once posted. */
  flush(post: (message: PoolMessage) => void): void {
    if (this.#spec && this.#sentSpec !== this.#spec.key) {
      post({ type: "pool-spec", spec: this.#spec });
      this.#sentSpec = this.#spec.key;
    }
    for (const [name, { id, value }] of this.#blobs) {
      if (this.#sentBlobs.get(name) === id) continue;
      post({ type: "blob", name, id, value });
      this.#sentBlobs.set(name, id);
    }
    if (this.#docs && this.#sentDocs !== this.#docs.version) {
      post({ type: "docs-spec", spec: this.#docs });
      this.#sentDocs = this.#docs.version;
    }
  }

  ask<K extends PoolOpName>(
    post: (message: PoolMessage) => void,
    op: K,
    args: PoolArgs<K>,
    local: () => PoolAnswer<K> | Promise<PoolAnswer<K>>,
    done: (answer: PoolAnswer<K>) => void,
    fail: (error: unknown) => void,
  ): PoolCancel {
    const requestId = ++this.#nextId;
    const asked: Asked = { local, done: done as (answer: unknown) => void, fail };
    this.#pending.set(requestId, asked);
    try {
      this.flush(post);
      post({ type: "pool", requestId, op, args });
    } catch {
      // The message could not be sent or cloned: this request is worked out here, and the worker is not waited for.
      if (this.#pending.delete(requestId)) settleLocally(asked);
    }
    return () => void this.#pending.delete(requestId);
  }

  /** The worker answered; a failed answer is worked out here instead. */
  answer(response: PoolResponse): void {
    const asked = this.#pending.get(response.requestId);
    if (!asked) return;
    this.#pending.delete(response.requestId);
    if (response.failed) settleLocally(asked);
    else deliver(asked, response.pool);
  }

  /** The worker ended: it will be told everything again, and no request is waiting on it. */
  forget(): void {
    this.#sentSpec = null;
    this.#sentDocs = null;
    this.#sentBlobs.clear();
  }

  /** The worker failed: every request on its way is settled here, each on its own. */
  failAll(): void {
    const asked = [...this.#pending.values()];
    this.#pending.clear();
    for (const request of asked) settleLocally(request);
  }

  /** The screen is gone: nothing is delivered. */
  drop(): void {
    this.#pending.clear();
  }
}

function deliver(asked: Asked, answer: unknown): void {
  try {
    asked.done(answer);
  } catch (error) {
    // A listener that throws must not stop the requests settled after it.
    console.error(error);
  }
}

/** The local computation answers; if it throws too, the request fails (and still settles). */
export function settleLocally(asked: Asked): void {
  const fail = (error: unknown): void => {
    try {
      asked.fail(error);
    } catch (inner) {
      console.error(inner);
    }
  };
  let answer: unknown;
  try {
    answer = asked.local();
  } catch (error) {
    fail(error);
    return;
  }
  if (answer instanceof Promise) void answer.then((value) => deliver(asked, value), fail);
  else deliver(asked, answer);
}
