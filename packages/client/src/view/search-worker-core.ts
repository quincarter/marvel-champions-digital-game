/**
 * What the deck-search worker does with its messages (`workers/deck-search.worker.ts` is only the wiring), kept apart so
 * a test can drive the real handling with delayed names and interleaved updates.
 *
 * Messages are taken one at a time, in the order they arrive: a pool request sees the pool and the blobs sent before it.
 * The search documents are the one thing built off that line, because they wait on the card-name table and a pool request
 * must not queue behind it. So that a slow build can never win over a newer one, each \`docs-spec\` is given a generation
 * and the pool as it is at that moment; a build installs its documents only if it is still the newest, and a query waits
 * for the newest build to settle (a build that was overtaken makes it wait for the one that overtook it). A pool request
 * whose filter reads the search tables (`view/search-tables.ts`) leaves the line while they load and joins it again after, so nothing waits for a
 * download it does not need.
 */
import type { AnyCard } from "@mc/content";
import { DeckSearchHost, type DeckSearchRequest, type DeckWorkerResponse, type SearchDocument } from "./deck-search.js";
import type { PoolHost } from "./pool-host.js";
import type { DocumentSpec, PoolArgs, PoolMessage, PoolOpName, PoolSpec } from "./pool-protocol.js";

/** The pool side of the worker: loaded the first time anything needs the pool, since it evaluates every card. */
export interface PoolSide {
  readonly pool: PoolHost;
  setSpec(spec: PoolSpec): void;
  /** The load of the tables a request with these args still needs (`view/search-tables.ts`), or null when it needs none. */
  tablesFor?(args: PoolArgs<PoolOpName>): Promise<unknown> | null;
  /** The documents for `cards` in the spec's language (its tables are loaded first). */
  buildDocuments(spec: DocumentSpec, cards: readonly AnyCard[]): Promise<BuiltDocuments>;
}

export interface BuiltDocuments {
  readonly documents: readonly SearchDocument[];
  /** False when a table did not load: the documents say less than they should, so the next query builds them again. */
  readonly complete: boolean;
}

type Build = { readonly done: Promise<"installed" | "superseded" | "failed"> };

export class SearchWorkerCore {
  readonly #post: (message: DeckWorkerResponse) => void;
  readonly #load: () => Promise<PoolSide>;
  readonly #host = new DeckSearchHost();
  #side: Promise<PoolSide> | null = null;
  #queue: Promise<void> = Promise.resolve();
  #generation = 0;
  #build: Build | null = null;
  /** The spec whose installed documents lack a table that did not load. */
  #partial: DocumentSpec | null = null;
  /** Counts the pool specs applied, so a request that waited knows whether the pool is still the one it asked about. */
  #specs = 0;

  constructor(post: (message: DeckWorkerResponse) => void, load: () => Promise<PoolSide>) {
    this.#post = post;
    this.#load = load;
  }

  /** Takes a message; it is handled after every message before it. */
  receive(message: DeckSearchRequest): void {
    this.#queue = this.#queue.then(() => this.#handle(message)).catch(() => undefined);
  }

  /** Settles when everything received so far has been handled (not the documents it started building). */
  idle(): Promise<void> {
    return this.#queue;
  }

  #poolSide(): Promise<PoolSide> {
    return (this.#side ??= this.#load());
  }

  async #handle(message: DeckSearchRequest): Promise<void> {
    if (message.type === "docs") {
      this.#generation += 1;
      this.#host.setDocuments(message.documents);
      this.#build = null;
      this.#partial = null;
      return;
    }
    if (message.type === "query") {
      const { requestId, query } = message;
      if (this.#partial) await this.#startBuild(this.#partial);
      // Answered when the newest documents are ready, without holding the queue.
      void this.#documentsReady().then((ok) =>
        this.#post(ok ? { requestId, ranked: this.#host.search(query) } : { requestId, ranked: [], failed: true }),
      );
      return;
    }
    await this.#handlePool(message);
  }

  async #handlePool(message: PoolMessage): Promise<void> {
    if (message.type === "blob") {
      (await this.#poolSide()).pool.setBlob(message.name, message.value, message.id);
      return;
    }
    if (message.type === "pool-spec") {
      (await this.#poolSide()).setSpec(message.spec);
      this.#specs += 1;
      return;
    }
    if (message.type === "docs-spec") {
      await this.#startBuild(message.spec);
      return;
    }
    try {
      const side = await this.#poolSide();
      // No list is worked out before the tables its filter reads are in, or have failed to load.
      const tables = side.tablesFor?.(message.args) ?? null;
      if (tables) {
        const asked = this.#specs;
        const rejoin = (): void => {
          this.#queue = this.#queue
            .then(() => {
              if (asked === this.#specs) return this.#answer(side, message);
              // Another pool came while it waited: the client answers from the one it asked about.
              this.#post({ requestId: message.requestId, pool: null, failed: true });
            })
            .catch(() => undefined);
        };
        void tables.then(rejoin, rejoin);
        return;
      }
      this.#answer(side, message);
    } catch {
      this.#post({ requestId: message.requestId, pool: null, failed: true });
    }
  }

  #answer(side: PoolSide, message: Extract<PoolMessage, { type: "pool" }>): void {
    try {
      const answer = side.pool.run(message.op as PoolOpName, message.args as never);
      this.#post({ requestId: message.requestId, pool: answer, failed: false });
    } catch {
      // The client works it out itself.
      this.#post({ requestId: message.requestId, pool: null, failed: true });
    }
  }

  /** Starts building the documents of `spec` against the pool as it is now; it is not waited for here. */
  async #startBuild(spec: DocumentSpec): Promise<void> {
    const generation = ++this.#generation;
    this.#partial = null;
    let side: PoolSide;
    try {
      side = await this.#poolSide();
    } catch {
      this.#build = { done: Promise.resolve("failed") };
      return;
    }
    const cards = side.pool.cards;
    this.#build = {
      done: side.buildDocuments(spec, cards).then(
        ({ documents, complete }) => {
          // Only the newest build installs: one that was overtaken while it waited on the names is dropped.
          if (generation !== this.#generation) return "superseded";
          this.#host.setDocuments(documents);
          if (!complete) this.#partial = spec;
          return "installed";
        },
        () => (generation === this.#generation ? "failed" : "superseded"),
      ),
    };
  }

  /** True once the newest build has installed its documents (or there is none to wait for). */
  async #documentsReady(): Promise<boolean> {
    for (;;) {
      const build = this.#build;
      if (!build) return true;
      const result = await build.done;
      if (build === this.#build) return result === "installed";
    }
  }
}
