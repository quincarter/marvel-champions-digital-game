/**
 * The Trophy Room's text search: the worker (`view/deck-search-client.ts`) ranks the achievements for the typed words and
 * the page shows the last answer until the next one arrives. `ids` is null while no answer exists for the open search;
 * `rankedFor` is the text the answer is for. Nothing is prepared until the first search, and the documents go over again
 * only when the achievements list or its words change: a pack added, a game just won, another language, or that language's
 * card names coming in after the page was up.
 */
import { artLanguageNow } from "../../art/art-source.js";
import type { AchievementStatus } from "../../progression/achievements.js";
import { cardNamesReady } from "../../view/card-names.js";
import { cardTextReady } from "../../view/card-text.js";
import { DeckSearchClient, type SearchWorkerFactory, spawnDeckSearchWorker } from "../../view/deck-search-client.js";
import { hasSearchWords } from "../../view/deck-search.js";
import { isTrophySearch, trophySearchDocumentsOf } from "../../view/trophy-room-model.js";

/**
 * What the achievements' words are made from now: the language, and which of its two card tables are in (a villain's or a
 * hero's name in an achievement reads in English until they are, `achievementTextIn`).
 */
const wordsNow = (): string => {
  const lang = artLanguageNow();
  return `${lang}:${cardNamesReady(lang) ? "names" : ""}:${cardTextReady(lang) ? "text" : ""}`;
};

export class TrophySearch {
  readonly #client: DeckSearchClient;
  #statuses: readonly AchievementStatus[] = [];
  /** The list and the words (`wordsNow`) the documents were last made for; null before the first search. */
  #docsFor: { readonly statuses: readonly AchievementStatus[]; readonly words: string } | null = null;
  #generation = 0;
  /** The text last asked for: an answer for any other text is dropped. */
  #wanted = "";
  /** The matching ids, best first, for `rankedFor`; null when no search is active. */
  ids: readonly string[] | null = null;
  rankedFor: string | null = null;

  /** `again` redraws the page; `alive` says whether the visit still takes an answer. */
  constructor(
    private readonly again: () => void,
    private readonly alive: () => boolean,
    factory: SearchWorkerFactory = spawnDeckSearchWorker,
  ) {
    this.#client = new DeckSearchClient(factory);
  }

  /**
   * The page was drawn from `statuses` with `text` in the field: remembers the list, and when a search is open and the
   * list or its words are not what the worker holds, hands it the new documents and asks again.
   */
  sync(statuses: readonly AchievementStatus[], text: string): void {
    this.#statuses = statuses;
    // Only text the matcher can read asks the worker (`request` answers the rest itself).
    if (!hasSearchWords(text) || !this.#stale()) return;
    this.#wanted = text;
    // After this draw, not inside it: the answer draws again. A newer text asked meanwhile wins.
    queueMicrotask(() => this.alive() && this.#wanted === text && this.request(text));
  }

  /** Asks the worker to rank the achievements for `text`. Text with nothing to search drops the answer at once. */
  request(text: string): void {
    this.#wanted = text;
    if (!isTrophySearch(text)) {
      this.clear();
      this.again();
      return;
    }
    // Letters the matcher cannot read (Cyrillic, Japanese) find nothing: no worker can say otherwise.
    if (!hasSearchWords(text)) {
      this.#client.cancel();
      this.ids = [];
      this.rankedFor = text;
      this.again();
      return;
    }
    this.#prepare();
    this.#client.search(text, (ranked) => {
      if (!this.alive() || this.#wanted !== text) return;
      this.ids = ranked.map((r) => r.id);
      this.rankedFor = text;
      this.again();
    });
  }

  /** No search: drops the answer without redrawing. */
  clear(): void {
    this.#client.cancel();
    this.ids = null;
    this.rankedFor = null;
  }

  destroy(): void {
    this.#client.destroy();
  }

  #stale(): boolean {
    const docs = this.#docsFor;
    return !docs || docs.statuses !== this.#statuses || docs.words !== wordsNow();
  }

  /** Hands the worker the documents when the list or its words changed since it last had them. */
  #prepare(): void {
    if (!this.#stale()) return;
    this.#docsFor = { statuses: this.#statuses, words: wordsNow() };
    this.#client.setDocuments(trophySearchDocumentsOf(this.#statuses), String(++this.#generation));
  }
}
