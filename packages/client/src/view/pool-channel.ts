/**
 * The pool half of the deck-search client (`deck-search-client.ts` owns the worker): what the pool worker has to be
 * told before it can answer (the pool's packs, the search document spec, the blobs), the requests on their way, and
 * what to do when the worker goes away. Kept apart so the search client stays about search. A worker that ends (idle)
 * or restarts forgets everything, so each part is remembered here and sent again when the next worker starts.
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
  readonly local: () => unknown;
  readonly done: (answer: unknown) => void;
}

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

  /** Sends whatever the worker has not been told yet, in the order its requests rely on. */
  flush(post: (message: PoolMessage) => void): void {
    if (this.#spec && this.#sentSpec !== this.#spec.key) {
      post({ type: "pool-spec", spec: this.#spec });
      this.#sentSpec = this.#spec.key;
    }
    for (const [name, { id, value }] of this.#blobs) {
      if (this.#sentBlobs.get(name) === id) continue;
      post({ type: "blob", name, value });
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
    local: () => PoolAnswer<K>,
    done: (answer: PoolAnswer<K>) => void,
  ): void {
    this.flush(post);
    const requestId = ++this.#nextId;
    this.#pending.set(requestId, { local, done: done as (answer: unknown) => void });
    post({ type: "pool", requestId, op, args });
  }

  /** The worker answered; a failed answer is worked out here instead. */
  answer(response: PoolResponse): void {
    const asked = this.#pending.get(response.requestId);
    if (!asked) return;
    this.#pending.delete(response.requestId);
    asked.done(response.failed ? asked.local() : response.pool);
  }

  /** The worker ended: it will be told everything again, and no request is waiting on it. */
  forget(): void {
    this.#sentSpec = null;
    this.#sentDocs = null;
    this.#sentBlobs.clear();
  }

  /** The worker failed: every request on its way is answered here. */
  failAll(): void {
    const asked = [...this.#pending.values()];
    this.#pending.clear();
    for (const request of asked) request.done(request.local());
  }

  drop(): void {
    this.#pending.clear();
  }
}
