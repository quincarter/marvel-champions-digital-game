/**
 * The main-thread side of the stats worker: one request (the saved games' rows and what to fold them into), one answer,
 * then the worker is ended. Two folds: the Stats screen's rows (`loadPlayerStats`) and the deck-building insights the
 * deck builder and the Decks screen read (`loadDeckInsights`, `view/deck-insights.ts`). Where there is no `Worker`
 * (Vitest, a browser that refuses one), or the worker fails, the same fold runs here.
 */
import type { SaveMeta } from "../engine/game-storage.js";
import type { AssignedKeys } from "../platform/deck-assignments.js";
import { assignedDecksNow } from "./assigned-decks-now.js";
import type { DeckInsights } from "./deck-insights.js";
import type { PlayerStats, StatsFilter } from "./player-stats-model.js";
import { loadedPacks } from "../packs/pack-registry.js";
import type { PackDesigners } from "./player-stats-names.js";
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { loadCardNames } from "./card-names.js";

export interface StatsRequest {
  readonly saves: readonly SaveMeta[];
  /** Absent: the Stats screen's rows. */
  readonly kind?: "stats" | "insights";
  /** The Stats screen's filter chips. */
  readonly filter?: StatsFilter;
  /** The installed packs' designers, for a saved pack that predates keeping its authors (issue #937). */
  readonly designers?: PackDesigners;
  /** The language the translated lists are worded in (the worker has no setting of its own); absent: English. */
  readonly lang?: CardLanguage;
  /** Games moved to another deck's record (the worker reads no `localStorage`); absent: none. */
  readonly assigned?: AssignedKeys;
}

export type StatsResponse =
  | { readonly stats: PlayerStats }
  | { readonly insights: DeckInsights }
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
  assigned: AssignedKeys = {},
): Promise<PlayerStats> {
  const [{ playerStatsOf }, { statsNamesForSaves }] = await Promise.all([
    import("./player-stats-model.js"),
    import("./player-stats-names.js"),
    loadCardNames(lang),
  ]);
  return playerStatsOf(saves, statsNamesForSaves(saves, undefined, designers), filter, lang, assigned);
}

/** The installed packs' designers by pack id (`designersOfPacks`, kept here so this module stays light). */
function installedDesigners(): PackDesigners {
  return Object.fromEntries(
    loadedPacks()
      .filter((pack) => (pack.authors?.length ?? 0) > 0)
      .map((pack) => [pack.id, pack.authors!]),
  );
}

async function insightsHere(saves: readonly SaveMeta[], assigned: AssignedKeys = {}): Promise<DeckInsights> {
  const [{ deckInsightsOf }, { statsNamesForSaves }] = await Promise.all([
    import("./deck-insights.js"),
    import("./player-stats-names.js"),
  ]);
  return deckInsightsOf(saves, statsNamesForSaves(saves), assigned);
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

/** Runs `send` with the assignments, at once when there are none to resolve. */
function withAssigned<T>(send: (assigned: AssignedKeys) => Promise<T>): Promise<T> {
  const pending = assignedDecksNow();
  return pending ? pending.then(send) : send({});
}

/** The Stats screen's rows for these saves. */
export function loadPlayerStats(
  saves: readonly SaveMeta[],
  factory: StatsWorkerFactory = spawnStatsWorker,
  filter: StatsFilter = {},
): Promise<PlayerStats> {
  const designers = installedDesigners();
  const lang = artLanguageNow();
  return withAssigned((assigned) =>
    ask(
      { saves, filter, designers, lang, assigned },
      (response) => ("stats" in response ? response.stats : undefined),
      () => statsHere(saves, filter, designers, lang, assigned),
      factory,
    ),
  );
}

/** The deck-building insights for these saves: every hero's and every deck's games. */
export function loadDeckInsights(
  saves: readonly SaveMeta[],
  factory: StatsWorkerFactory = spawnStatsWorker,
): Promise<DeckInsights> {
  return withAssigned((assigned) =>
    ask(
      { saves, kind: "insights", assigned },
      (response) => ("insights" in response ? response.insights : undefined),
      () => insightsHere(saves, assigned),
      factory,
    ),
  );
}
