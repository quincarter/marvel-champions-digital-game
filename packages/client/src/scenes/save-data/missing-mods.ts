/**
 * The missing-mods step of Settings ▸ Save data, after an import's reload (issue #1424 §2): the list an import left
 * (`save-data/pending-mods.ts`) sorted by what the Mod Store's catalog can install, and Reinstall, which plans again from
 * what is installed and loading at that moment. The scene (`scenes/save-data.ts`) only draws the step.
 */
import type { PackIndex } from "@mc/content";
import {
  activePackStatuses,
  reloadActivePacks,
  sharedPackStore,
  type ActivePackStatus,
} from "../../packs/active-packs.js";
import { loadCatalog, type FetchLike } from "../../packs/catalog.js";
import { brokenPackIdsOf } from "../../packs/install-plan-run.js";
import { packFetchFor } from "../../packs/pack-fetch.js";
import type { InstalledPack, PackStorage } from "../../packs/pack-store.js";
import { SUPPORTED_DSL_FEATURES } from "../../packs/supported-features.js";
import {
  reinstallPacks,
  reinstallPlanOf,
  replanFailed,
  type ReinstallDeps,
  type ReinstallPlan,
} from "../../save-data/mod-reinstall.js";
import { parseSavedPacks, type SavedPack } from "../../save-data/saved-packs.js";
import { CLIENT_VERSION } from "../../version.js";
import { canInstallIn } from "../../view/mod-store-model.js";
import { modsToInstall, type ModsStep } from "../../view/save-data-model.js";

/** How long the catalog request may take before the step goes on as offline (its cached copy, or none). */
const CATALOG_TIMEOUT_MS = 8000;

/** How long the list of installed packs may take: on iOS an IndexedDB open can stay pending for good (#871). */
const INSTALLED_TIMEOUT_MS = 5000;

/**
 * How long a load of the installed packs may take, for the same reason. Every one of them is read and checked, which takes
 * a phone about 30 seconds for 33 (`packs/active-packs.ts`), so it grows with how many there are: one given up on too
 * soon would call every working mod missing.
 */
const reloadMsFor = (installed: number): number => 30_000 + installed * 2000;

/** `reload`, answering null (nothing is known to load) when it fails or takes too long: the step waits for it. */
function reloadWithin(ms: number, reload: ReinstallDeps["reload"]): ReinstallDeps["reload"] {
  return async (store) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), ms);
    });
    try {
      return await Promise.race([reload(store), late]);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}

/**
 * The store's fetch with a deadline: the request is aborted where the shell's fetch takes a signal, and the answer is
 * given up on either way (the phone apps' native request takes none), so a stalled network never holds the step.
 */
function catalogFetchWithin(ms: number, base: FetchLike = packFetchFor()): FetchLike {
  return (url, init) => {
    const signal = AbortSignal.timeout(ms);
    return Promise.race([
      base(url, { ...init, signal }),
      new Promise<never>((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason ?? new Error("timed out")), { once: true });
      }),
    ]);
  };
}

export interface MissingModsDeps {
  readonly store: PackStorage;
  readonly catalog: () => Promise<{ readonly index: PackIndex; readonly offline: boolean }>;
  /** How the installed packs loaded, as far as this session knows yet. */
  readonly statuses: () => readonly ActivePackStatus[];
  readonly reload: ReinstallDeps["reload"];
  readonly reloadMs?: number;
  readonly install?: ReinstallDeps["install"];
  readonly appVersion: string;
}

export const browserMissingModsDeps = (): MissingModsDeps => ({
  store: sharedPackStore(),
  catalog: () => loadCatalog({ fetch: catalogFetchWithin(CATALOG_TIMEOUT_MS) }),
  statuses: activePackStatuses,
  reload: (store) => reloadActivePacks(store),
  appVersion: CLIENT_VERSION,
});

/** The installed packs, or null when they could not be read (in time). */
export async function installedIn(store: PackStorage): Promise<ReadonlyMap<string, InstalledPack> | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), INSTALLED_TIMEOUT_MS);
  });
  try {
    const packs = await Promise.race([store.list(), late]);
    return packs && new Map(packs.map((pack) => [pack.id, pack]));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function planOf(
  missing: readonly SavedPack[],
  index: PackIndex | null,
  installed: ReadonlyMap<string, InstalledPack>,
  statuses: readonly ActivePackStatus[],
  appVersion: string,
  own?: ReadonlySet<string>,
): ReinstallPlan {
  const canInstall = canInstallIn({ appVersion, supportedDslFeatures: SUPPORTED_DSL_FEATURES, installed });
  return reinstallPlanOf(missing, index, installed, canInstall, brokenPackIdsOf(statuses), own);
}

/**
 * The step for the list an import left (`pendingMods`), or null when nothing on it is missing (any more). One that is
 * stored and does not load is not back, and one whose load is not known in time may not be: both stay on the list (PR #1447
 * review).
 */
export async function missingModsStepOf(
  left: unknown,
  deps: MissingModsDeps = browserMissingModsDeps(),
): Promise<ModsStep | null> {
  // Unread, every one on the list is offered as it was left.
  const installed = (await installedIn(deps.store)) ?? new Map<string, InstalledPack>();
  const listed = parseSavedPacks(left) ?? [];
  const anyStored = listed.some((pack) => installed.has(pack.id));
  const reload = reloadWithin(deps.reloadMs ?? reloadMsFor(installed.size), deps.reload);
  const statuses = (anyStored ? await reload(deps.store) : null) ?? deps.statuses();
  // Only on the loader's word: one it does not name (its own read of the store failed, say) is not known to load.
  const isBack = (pack: SavedPack): boolean =>
    installed.has(pack.id) && statuses.some((one) => one.id === pack.id && one.loaded);
  const missing = listed.filter((pack) => !isBack(pack));
  if (missing.length === 0) return null;
  // The catalog (or its cached copy) says which of them the Mod Store can install; with neither, none can.
  let index: PackIndex | null = null;
  let offline = true;
  try {
    ({ index, offline } = await deps.catalog());
  } catch {
    index = null;
  }
  return {
    kind: "mods",
    ...planOf(missing, index, installed, statuses, deps.appVersion),
    index,
    offline: index === null ? "unreachable" : offline ? "cached" : null,
    outcomes: new Map(),
    running: false,
    progress: null,
  };
}

/**
 * Reinstall missing mods, or Try again for the ones that failed, and the step as it left it. Planned here, not when the
 * list was made: the packs' load tells which installed ones are broken (at first it may not have finished; at a Try
 * again the last run's own packs count too), and those are fetched again, as the Mod Store would. What loads is kept.
 */
export async function reinstallMissing(
  step: ModsStep,
  onProgress: (done: number, total: number) => void,
  deps: MissingModsDeps = browserMissingModsDeps(),
): Promise<ModsStep> {
  const installed = await installedIn(deps.store);
  // A pack store that does not answer takes no install either: say so, rather than run without end.
  if (!installed) {
    const failed = modsToInstall(step).map((item) => [item.pack.id, "failed"] as const);
    return { ...step, running: false, progress: null, outcomes: new Map([...step.outcomes, ...failed]) };
  }
  const reload = reloadWithin(deps.reloadMs ?? reloadMsFor(installed.size), deps.reload);
  const statuses = (await reload(deps.store)) ?? deps.statuses();
  // Not planned again themselves, and still not to be fetched for another.
  const own = new Set(step.unavailable.filter((pack) => !pack.fromStore).map((pack) => pack.id));
  const plan = replanFailed(step, step.outcomes, (packs) =>
    planOf(packs, step.index, installed, statuses, deps.appVersion, own),
  );
  const next: ModsStep = { ...step, ...plan, running: false, progress: null };
  // One that failed last time (a download that stalls every time, say) does not keep the untried ones waiting again.
  const items = modsToInstall(next);
  const ordered = [...items].sort(
    (a, b) => Number(step.outcomes.has(a.pack.id)) - Number(step.outcomes.has(b.pack.id)),
  );
  const result = await reinstallPacks(ordered, {
    store: deps.store,
    reload,
    statuses,
    onProgress,
    ...(deps.install ? { install: deps.install } : {}),
  });
  const before = [...step.outcomes].filter(([id]) => !items.some((item) => item.pack.id === id));
  // One the player has to add again may have been here all along, its load not known yet when the list was made, or may
  // have needed only a pack that is back now.
  const loads = new Set([...statuses, ...deps.statuses()].filter((one) => one.loaded).map((one) => one.id));
  const unavailable = next.unavailable.filter((pack) => !loads.has(pack.id));
  return { ...next, unavailable, outcomes: new Map([...before, ...result]) };
}
