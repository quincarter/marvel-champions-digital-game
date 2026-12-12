/**
 * The deck search worker's half of the search (Take your seats' deck search, GitHub #219): documents kept between
 * queries, and the messages `workers/deck-search.worker.ts` and `view/deck-search-client.ts` exchange. The matching
 * itself is `@mc/ui/text-search`, re-exported here for the client's other searches.
 */

import { prepareDocuments, rankDocuments } from "@mc/ui/text-search";
import type { PreparedDocument, RankedDocument, SearchDocument } from "@mc/ui/text-search";
import type { PoolMessage, PoolResponse } from "./pool-protocol.js";

export * from "@mc/ui/text-search";

/** The stateful half the worker and the synchronous fallback share: documents prepared once, then queries. */
export class DeckSearchHost {
  #docs: readonly PreparedDocument[] = [];

  setDocuments(documents: readonly SearchDocument[]): void {
    this.#docs = prepareDocuments(documents);
  }

  search(query: string): readonly RankedDocument[] {
    return rankDocuments(this.#docs, query);
  }
}

/** Messages between the main thread and `workers/deck-search.worker.ts`: the text search, and the pool channel (`pool-protocol.ts`). */
export type DeckSearchRequest =
  | { readonly type: "docs"; readonly documents: readonly SearchDocument[] }
  | { readonly type: "query"; readonly requestId: number; readonly query: string }
  | PoolMessage;

export interface DeckSearchResponse {
  readonly requestId: number;
  readonly ranked: readonly RankedDocument[];
  /** The worker could not build the documents it was asked to search: the client searches them itself. */
  readonly failed?: boolean;
}

export type DeckWorkerResponse = DeckSearchResponse | PoolResponse;

export const isPoolResponse = (response: DeckWorkerResponse): response is PoolResponse => "pool" in response;

/** `shelves` with each shelf's items best match first, and the shelves ordered by their best item (ties keep the order given). */
export function rankShelvesByScore<T, S extends { readonly items: readonly T[] }>(
  shelves: readonly (S & { readonly items: readonly T[] })[],
  scoreOf: (item: T) => number,
): readonly S[] {
  const ranked = shelves.map((shelf, index) => {
    const items = shelf.items
      .map((item, at) => ({ item, at, score: scoreOf(item) }))
      .sort((a, b) => b.score - a.score || a.at - b.at);
    return { shelf: { ...shelf, items: items.map((i) => i.item) }, best: items[0]?.score ?? 0, index };
  });
  ranked.sort((a, b) => b.best - a.best || a.index - b.index);
  return ranked.map((r) => r.shelf);
}
