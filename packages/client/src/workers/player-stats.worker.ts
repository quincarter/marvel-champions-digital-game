/**
 * The stats worker (`view/player-stats-client.ts` owns it): folds the saved games into the Stats screen's rows, or into
 * the deck-building insights (with every deck's record for the Decks screen), or one deck's history, with the pool's
 * names, off the main thread. All the logic is `view/player-stats-model.ts`'s, `view/deck-insights.ts`'s,
 * `view/results-history.ts`'s and `view/deck-history.ts`'s, which the tests call directly.
 */
import { loadCardNames } from "../view/card-names.js";
import { deckHistoryOf } from "../view/deck-history.js";
import { deckInsightsOf } from "../view/deck-insights.js";
import { playerStatsOf } from "../view/player-stats-model.js";
import { statsNamesForSaves } from "../view/player-stats-names.js";
import { resultsHistoryOf } from "../view/results-history.js";
import type { StatsRequest, StatsResponse } from "../view/player-stats-client.js";

/** The client compiles with the DOM lib, so this names the members of the worker global actually used. */
interface WorkerGlobal {
  postMessage(message: StatsResponse): void;
  onmessage: ((event: MessageEvent<StatsRequest>) => void) | null;
}

const worker = self as unknown as WorkerGlobal;

worker.onmessage = async (event: MessageEvent<StatsRequest>) => {
  // A throw in an async handler never reaches the client's `onerror`, so it is answered: the client then folds itself.
  try {
    const { saves, kind, precons, filter, designers, lang, links, history } = event.data;
    // The deck rows name their hero in this language.
    if (lang) await loadCardNames(lang);
    const names = statsNamesForSaves(saves, undefined, designers);
    if (history) return worker.postMessage({ history: deckHistoryOf(saves, names, history) });
    worker.postMessage(
      kind === "insights"
        ? {
            insights: deckInsightsOf(saves, names, links),
            ...(precons ? { results: resultsHistoryOf(saves, (id) => precons.includes(id), links) } : {}),
          }
        : { stats: playerStatsOf(saves, names, filter, lang, links) },
    );
  } catch (cause) {
    console.warn("Stats worker failed", cause);
    worker.postMessage({ failed: true });
  }
};
