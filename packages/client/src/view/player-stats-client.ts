/**
 * The main-thread side of the stats worker: one request (the saved games' rows and what to fold them into), one answer,
 * then the worker is ended. Three folds: the Stats screen's rows (`loadPlayerStats`), the deck-building insights the deck
 * builder reads (`loadDeckInsights`, `view/deck-insights.ts`), which the Decks screen takes with every deck's record
 * (`loadDeckCounts`, `view/results-history.ts`), and one deck's history (`loadDeckHistory`, `view/deck-history.ts`).
 * Where there is no `Worker` (Vitest, a browser that refuses one), or the worker fails, the same fold runs here.
 */
import type { SaveMeta } from "../engine/game-storage.js";
import { recordLinksNow } from "./assigned-decks-now.js";
import { NO_LINKS, type RecordLinks } from "./deck-lineage.js";
import type { DeckHistory, DeckHistoryQuery } from "./deck-history.js";
import type { DeckInsights } from "./deck-insights.js";
import type { PlayerStats, StatsFilter } from "./player-stats-model.js";
import type { ResultsHistory } from "./results-history.js";
import { loadedPacks } from "../packs/pack-registry.js";
import type { PackDesigners } from "./player-stats-names.js";
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { loadCardNames } from "./card-names.js";

export interface StatsRequest {
  readonly saves: readonly SaveMeta[];
  /** Absent: the Stats screen's rows. */
  readonly kind?: "stats" | "insights";
  /** With "insights": the precons there are, which asks for every deck's record too. */
  readonly precons?: readonly string[];
  /** The Stats screen's filter chips. */
  readonly filter?: StatsFilter;
  /** The installed packs' designers, for a saved pack that predates keeping its authors (issue #937). */
  readonly designers?: PackDesigners;
  /** The language the translated lists are worded in (the worker has no setting of its own); absent: English. */
  readonly lang?: CardLanguage;
  /** Games moved to another deck's record, and the ones a copy carries on (the worker reads no storage); absent: none. */
  readonly links?: RecordLinks;
  /** Present: that deck's history, and nothing else. */
  readonly history?: DeckHistoryQuery;
}

export type StatsResponse =
  | { readonly stats: PlayerStats }
  | { readonly insights: DeckInsights; readonly results?: ResultsHistory }
  | { readonly history: DeckHistory }
  /** The fold threw: `ask` finds neither answer and works it out on this thread. */
  | { readonly failed: true };

/** The part of `Worker` used, so a test can stand in for it. */
export interface StatsWorkerLike {
  postMessage(message: StatsRequest): void;
  onmessage: ((event: { readonly data: StatsResponse }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  terminate(): void;
}

export type StatsWorkerFactory = () => StatsWorkerLike | null;

export const spawnStatsWorker: StatsWorkerFactory = () => {
  if (typeof Worker === "undefined") return null;
  try {
    return new Worker(new URL("../workers/player-stats.worker.ts", import.meta.url), {
      type: "module",
      name: "mc-player-stats",
    }) as unknown as StatsWorkerLike;
  } catch {
    return null;
  }
};

async function statsHere(
  saves: readonly SaveMeta[],
  filter: StatsFilter = {},
  designers: PackDesigners = {},
  lang: CardLanguage = "en",
  links: RecordLinks = NO_LINKS,
): Promise<PlayerStats> {
  const [{ playerStatsOf }, { statsNamesForSaves }] = await Promise.all([
    import("./player-stats-model.js"),
    import("./player-stats-names.js"),
    loadCardNames(lang),
  ]);
  return playerStatsOf(saves, statsNamesForSaves(saves, undefined, designers), filter, lang, links);
}

/** The installed packs' designers by pack id (`designersOfPacks`, kept here so this module stays light). */
function installedDesigners(): PackDesigners {
  return Object.fromEntries(
    loadedPacks()
      .filter((pack) => (pack.authors?.length ?? 0) > 0)
      .map((pack) => [pack.id, pack.authors!]),
  );
}

async function insightsHere(saves: readonly SaveMeta[], links: RecordLinks = NO_LINKS): Promise<DeckInsights> {
  const [{ deckInsightsOf }, { statsNamesForSaves }] = await Promise.all([
    import("./deck-insights.js"),
    import("./player-stats-names.js"),
  ]);
  return deckInsightsOf(saves, statsNamesForSaves(saves), links);
}

/** One request to a worker that ends as soon as it answers; `here` when there is no worker or it fails. */
function ask<T>(
  request: StatsRequest,
  pick: (response: StatsResponse) => T | undefined,
  here: () => Promise<T>,
  factory: StatsWorkerFactory,
): Promise<T> {
  const worker = factory();
  if (!worker) return here();
  return new Promise<T>((resolve, reject) => {
    const finish = (answer: T | undefined): void => {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      if (answer !== undefined) resolve(answer);
      // A fold that fails here too is the caller's failure to show, never a wait with no end.
      else here().then(resolve, reject);
    };
    worker.onmessage = (event) => finish(pick(event.data));
    worker.onerror = () => finish(undefined);
    try {
      worker.postMessage(request);
    } catch {
      finish(undefined);
    }
  });
}

/** The Stats screen's rows for these saves. */
export function loadPlayerStats(
  saves: readonly SaveMeta[],
  factory: StatsWorkerFactory = spawnStatsWorker,
  filter: StatsFilter = {},
): Promise<PlayerStats> {
  const designers = installedDesigners();
  const lang = artLanguageNow();
  return recordLinksNow().then((links) =>
    ask(
      { saves, filter, designers, lang, links },
      (response) => ("stats" in response ? response.stats : undefined),
      () => statsHere(saves, filter, designers, lang, links),
      factory,
    ),
  );
}

/** The deck-building insights for these saves: every hero's and every deck's games. */
export function loadDeckInsights(
  saves: readonly SaveMeta[],
  factory: StatsWorkerFactory = spawnStatsWorker,
): Promise<DeckInsights> {
  return recordLinksNow().then((links) =>
    ask(
      { saves, kind: "insights", links },
      (response) => ("insights" in response ? response.insights : undefined),
      () => insightsHere(saves, links),
      factory,
    ),
  );
}

export interface DeckCounts {
  readonly insights: DeckInsights;
  readonly results: ResultsHistory;
}

async function countsHere(
  saves: readonly SaveMeta[],
  precons: readonly string[],
  links: RecordLinks,
): Promise<DeckCounts> {
  const [insights, { resultsHistoryOf }] = await Promise.all([
    insightsHere(saves, links),
    import("./results-history.js"),
  ]);
  return { insights, results: resultsHistoryOf(saves, (id) => precons.includes(id), links) };
}

/** The Decks screen's numbers: the insights and every deck's record. `precons` are the precon ids there are. */
export function loadDeckCounts(
  saves: readonly SaveMeta[],
  precons: readonly string[],
  factory: StatsWorkerFactory = spawnStatsWorker,
): Promise<DeckCounts> {
  return recordLinksNow().then((links) =>
    ask(
      { saves, kind: "insights", precons, links },
      (response) =>
        "insights" in response && response.results
          ? { insights: response.insights, results: response.results }
          : undefined,
      () => countsHere(saves, precons, links),
      factory,
    ),
  );
}

async function historyHere(saves: readonly SaveMeta[], query: DeckHistoryQuery): Promise<DeckHistory> {
  const [{ deckHistoryOf }, { statsNamesForSaves }] = await Promise.all([
    import("./deck-history.js"),
    import("./player-stats-names.js"),
  ]);
  return deckHistoryOf(saves, statsNamesForSaves(saves), query);
}

/** One deck's versions and their results, over every game whatever the screen's filter. */
export function loadDeckHistory(
  saves: readonly SaveMeta[],
  query: DeckHistoryQuery,
  factory: StatsWorkerFactory = spawnStatsWorker,
): Promise<DeckHistory> {
  return ask(
    { saves, history: query },
    (response) => ("history" in response ? response.history : undefined),
    () => historyHere(saves, query),
    factory,
  );
}
