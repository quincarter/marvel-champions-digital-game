/**
 * The deck-search worker (`view/deck-search-client.ts` owns it): holds the prepared documents and answers each query
 * with the ranked ids, and is the card-pool worker too (issue #1091): it holds the card pool and answers the deck
 * builder's and Decks' lists, deck verdicts, refusals, choices and suggestions (`view/pool-host.ts`), all off the main
 * thread. This file is only the wiring; `view/search-worker-core.ts` handles the messages (and is what the tests drive).
 */
import type { DeckSearchRequest, DeckWorkerResponse } from "../view/deck-search.js";
import type { PoolSide } from "../view/search-worker-core.js";
import { SearchWorkerCore } from "../view/search-worker-core.js";

/** The client compiles with the DOM lib, so this names the members of the worker global actually used (as `engine.worker.ts` does). */
interface WorkerGlobal {
  postMessage(message: DeckWorkerResponse): void;
  onmessage: ((event: MessageEvent<DeckSearchRequest>) => void) | null;
}

const worker = self as unknown as WorkerGlobal;

/** Importing the pool evaluates every card, so it is loaded the first time anything needs it. */
async function loadPoolSide(): Promise<PoolSide> {
  const [hostModule, documentsModule, namesModule, spanishModule, tablesModule] = await Promise.all([
    import("../view/pool-host.js"),
    import("../view/pool-documents.js"),
    import("../view/card-names.js"),
    import("../view/spanish-search.js"),
    import("../view/pool-tables.js"),
  ]);
  const spec = hostModule.sourceOfSpec();
  const pool = new hostModule.PoolHost(spec.source);
  const cache = documentsModule.createPoolDocumentCache();
  return {
    pool,
    setSpec: spec.set,
    tablesFor: (args) => {
      const lang = tablesModule.tablesNeededBy(args);
      return lang && spanishModule.loadSpanishSearch(lang);
    },
    buildDocuments: async (documentSpec, cards) => {
      const lang = documentSpec.lang as Parameters<typeof namesModule.loadCardNames>[0];
      // A table that fails to load is searched without (English only) until the next query tries it again.
      const loaded = await Promise.all([namesModule.loadCardNames(lang), spanishModule.loadSpanishSearch(lang)]);
      const names = new Map(documentSpec.packNames);
      return {
        documents: documentsModule.poolSearchDocuments(cards, lang, (code) => names.get(code), cache),
        complete: loaded.every(Boolean),
      };
    },
  };
}

const core = new SearchWorkerCore((message) => worker.postMessage(message), loadPoolSide);
worker.onmessage = (event: MessageEvent<DeckSearchRequest>) => core.receive(event.data);
