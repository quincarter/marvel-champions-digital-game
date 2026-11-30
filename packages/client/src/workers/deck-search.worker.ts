/**
 * The deck-search worker (`view/deck-search-client.ts` owns it): holds the prepared documents and answers each query
 * with the ranked ids, and is the card-pool worker too (issue #1091): it holds the card pool and answers the deck
 * builder's and Decks' lists, deck verdicts, refusals, choices and suggestions (`view/pool-host.ts`), all off the main
 * thread. The logic is `view/deck-search.ts`'s and `view/pool-host.ts`'s, which the tests call directly.
 *
 * Messages are handled one at a time, in the order they arrive (a pool request must see the pool and blobs sent before
 * it, and the pool is loaded lazily), so a document spec that is still loading its names holds the queries behind it.
 */
import { DeckSearchHost, type DeckSearchRequest, type DeckWorkerResponse } from "../view/deck-search.js";
import type { PoolHost } from "../view/pool-host.js";
import type { DocumentSpec, PoolMessage, PoolOpName, PoolSpec } from "../view/pool-protocol.js";

/** The client compiles with the DOM lib, so this names the members of the worker global actually used (as `engine.worker.ts` does). */
interface WorkerGlobal {
  postMessage(message: DeckWorkerResponse): void;
  onmessage: ((event: MessageEvent<DeckSearchRequest>) => void) | null;
}

const worker = self as unknown as WorkerGlobal;
const host = new DeckSearchHost();

/** The pool side, loaded the first time anything needs the pool: importing it evaluates every card. */
interface PoolSide {
  readonly pool: PoolHost;
  setSpec(spec: PoolSpec): void;
  documents(spec: DocumentSpec): Promise<void>;
}
let side: Promise<PoolSide> | null = null;

function poolSide(): Promise<PoolSide> {
  side ??= Promise.all([
    import("../view/pool-host.js"),
    import("../view/pool-documents.js"),
    import("../view/card-names.js"),
  ]).then(([hostModule, documentsModule, namesModule]) => {
    const spec = hostModule.sourceOfSpec();
    const pool = new hostModule.PoolHost(spec.source);
    const cache = documentsModule.createPoolDocumentCache();
    return {
      pool,
      setSpec: spec.set,
      documents: async (documentSpec: DocumentSpec) => {
        const lang = documentSpec.lang as Parameters<typeof namesModule.loadCardNames>[0];
        // A names table that fails to load is searched without (English only), as the main thread did.
        await namesModule.loadCardNames(lang);
        const names = new Map(documentSpec.packNames);
        host.setDocuments(documentsModule.poolSearchDocuments(pool.cards, lang, (code) => names.get(code), cache));
      },
    };
  });
  return side;
}

async function handlePool(message: PoolMessage): Promise<void> {
  if (message.type === "blob") {
    (await poolSide()).pool.setBlob(message.name, message.value);
    return;
  }
  if (message.type === "pool-spec") {
    (await poolSide()).setSpec(message.spec);
    return;
  }
  if (message.type === "docs-spec") {
    // Not waited for here: the documents wait on the names, and a pool request must not queue behind that. A query asked
    // after this message waits for them (`docsReady`); one that cannot be built is answered as failed.
    const spec = message.spec;
    docsReady = poolSide().then(
      (pool) => pool.documents(spec),
      () => Promise.reject(new Error("pool unavailable")),
    );
    docsReady.catch(() => undefined);
    return;
  }
  try {
    const { pool } = await poolSide();
    const answer = pool.run(message.op as PoolOpName, message.args as never);
    worker.postMessage({ requestId: message.requestId, pool: answer, failed: false });
  } catch {
    // The client works it out itself.
    worker.postMessage({ requestId: message.requestId, pool: null, failed: true });
  }
}

/** The documents the queries search: ready once the last `docs` or `docs-spec` has been built. */
let docsReady: Promise<void> = Promise.resolve();

async function handle(message: DeckSearchRequest): Promise<void> {
  if (message.type === "docs") {
    host.setDocuments(message.documents);
    docsReady = Promise.resolve();
    return;
  }
  if (message.type === "query") {
    const { requestId, query } = message;
    // Answered when the documents it was asked against are ready, without holding the queue.
    void docsReady.then(
      () => worker.postMessage({ requestId, ranked: host.search(query) }),
      () => worker.postMessage({ requestId, ranked: [], failed: true }),
    );
    return;
  }
  await handlePool(message);
}

let queue: Promise<void> = Promise.resolve();
worker.onmessage = (event: MessageEvent<DeckSearchRequest>) => {
  const message = event.data;
  queue = queue.then(() => handle(message)).catch(() => undefined);
};
