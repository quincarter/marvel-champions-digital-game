/**
 * The picker's search as one small state machine over the ranking worker (`DeckSearchClient`): the text typed, the decks the worker
 * was given, and the ranking it answered. Every change of the text or of the documents starts a new *epoch*; an answer (or a
 * deferred re-ask) is taken only if its epoch is still the newest, so
 *
 * - a new query clears the previous ranking at once (a redraw while the answer is pending shows the typed text's own filter, never
 *   the old query's results),
 * - two queries typed in a row take only the second one's answer, whatever order the worker replies in,
 * - a document change (another language, a deck renamed, a pack) drops the ranking and asks the open query of the new words, and the
 *   deferred ask is dropped if anything newer happened first (a closed picker, another query, another document set).
 */
import type { SearchDocument } from "../../../view/deck-search.js";

/** What the machine needs of the worker. */
export interface RankingClient {
  setDocuments(documents: readonly SearchDocument[], key: string): void;
  search(text: string, answer: (ranked: readonly { readonly id: string; readonly score: number }[]) => void): void;
  cancel(): void;
}

export class PickerSearch {
  /** The text typed. */
  query = "";
  /** The worker's ranking of the decks for `query`; null while there is none (no query, or an answer pending). */
  ranking: ReadonlyMap<string, number> | null = null;
  readonly #client: RankingClient;
  readonly #changed: () => void;
  #documentsKey = "";
  #epoch = 0;
  #closed = false;

  /** `changed` asks the screen to draw again (an answer arrived, or the ranking was cleared). */
  constructor(client: RankingClient, changed: () => void) {
    this.#client = client;
    this.#changed = changed;
  }

  /** A new text. */
  setQuery(text: string): void {
    if (text === this.query) return;
    this.query = text;
    this.ranking = null;
    this.#ask(++this.#epoch);
  }

  /** The picker closed, opened for another seat, or the visit began: nothing typed, nothing pending, and answers are taken again. */
  reset(): void {
    this.#closed = false;
    this.query = "";
    this.ranking = null;
    this.#documentsKey = "";
    this.#epoch++;
    this.#client.cancel();
  }

  /** The visit is over: nothing answers into the screen any more. */
  close(): void {
    this.#closed = true;
    this.#epoch++;
    this.#client.cancel();
  }

  /** The decks the worker ranks. Handed over again only when `key` (a hash of the words) changed. */
  documents(documents: readonly SearchDocument[], key: string): void {
    if (key === this.#documentsKey) return;
    this.#documentsKey = key;
    this.#client.setDocuments(documents, key);
    if (this.query.trim() === "") return;
    // The words changed under the open query: its ranking is of the old words. Ask again after this draw (the answer draws again),
    // unless something newer happens first.
    this.ranking = null;
    this.#client.cancel();
    const epoch = ++this.#epoch;
    queueMicrotask(() => {
      if (!this.#closed && epoch === this.#epoch) this.#ask(epoch);
    });
  }

  #ask(epoch: number): void {
    const text = this.query;
    if (text.trim() === "") {
      this.#client.cancel();
      this.ranking = null;
      this.#changed();
      return;
    }
    this.#client.search(text, (ranked) => {
      if (this.#closed || epoch !== this.#epoch || text !== this.query) return;
      this.ranking = new Map(ranked.map((r) => [r.id, r.score]));
      this.#changed();
    });
    this.#changed();
  }
}
