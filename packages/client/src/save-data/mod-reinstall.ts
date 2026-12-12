/**
 * "Reinstall missing mods" after an import (issue #1424 §2): which of the file's packs this device lacks the Mod Store's
 * catalog can bring back, and installing them the way the store's own Install does: each pack's plan
 * (`installPlanOf`: the packs it needs first, a box set's contents, each pinned to the catalog version read), the plans'
 * packs one after another through `installPack`, then one load of the active packs, so "installed" means it loads. Kept
 * apart from `saved-packs.ts` so export, import and device sync never load the install code.
 */
import type { PackIndex, PackIndexEntry } from "@mc/content";
import type { ActivePackStatus } from "../packs/active-packs.js";
import { installPack, type InstallDeps } from "../packs/install-pack.js";
import { packFetchFor } from "../packs/pack-fetch.js";
import { detectPlatform } from "../platform/platform.js";
import type { InstalledPack, PackStorage } from "../packs/pack-store.js";
import { installPlanOf, type InstallPlanItem } from "../view/mod-store-box-set.js";
import { installedIncludesOf, installedRequiresOf } from "../view/mod-store-model.js";
import type { SavedPack } from "./saved-packs.js";

/** A missing pack the catalog can install, with the entry it installs from and its plan's packs, in install order. */
export interface ReinstallItem {
  readonly pack: SavedPack;
  readonly entry: PackIndexEntry;
  readonly steps: readonly InstallPlanItem[];
}

export interface ReinstallPlan {
  readonly available: readonly ReinstallItem[];
  /**
   * Not in the catalog, withdrawn, too new for this game, needing a pack that is, or not known to have come from the store
   * (a pack the player added, whatever the catalog has under its id), or needing one of those: listed, never installed.
   */
  readonly unavailable: readonly SavedPack[];
}

/**
 * The installed packs that do not load for their own sake (damaged, failed validation, a clash): a plan fetches them
 * again. One only waiting on a pack it needs ("Needs ..." in `packs/active-packs.ts`) is not: fetching that pack is what
 * helps, and its installed copy is kept. The Mod Store's own rule (`ModStoreController.context`).
 */
export function brokenPackIdsOf(statuses: readonly ActivePackStatus[]): ReadonlySet<string> {
  return new Set(
    statuses.filter((one) => !one.loaded && !(one.reason ?? "").startsWith("Needs ")).map((one) => one.id),
  );
}

/**
 * Sorts the missing packs into what the catalog can install now and what it cannot, by the Mod Store's own rules:
 * `canInstall` is the store's (`canInstallIn`), and a pack whose plan has a needed pack it cannot install is out, as
 * the store's Install would refuse it. An installed pack in `broken` is fetched again when a plan needs it. With no
 * catalog every pack is unavailable.
 *
 * A pack not known to be the store's is never fetched, for itself or for another (PR #1447 review): not the missing ones
 * that are not, nor `own` (those left out of `missing`), nor an installed one. What needs it waits for the player's own; a
 * box set that only includes it comes without.
 */
export function reinstallPlanOf(
  missing: readonly SavedPack[],
  index: PackIndex | null,
  installed: ReadonlyMap<string, InstalledPack>,
  canInstall: (entry: PackIndexEntry) => boolean,
  broken: ReadonlySet<string> = new Set(),
  own: ReadonlySet<string> = new Set(),
): ReinstallPlan {
  const available: ReinstallItem[] = [];
  const unavailable: SavedPack[] = [];
  const requires = installedRequiresOf(installed);
  const includes = installedIncludesOf(installed);
  const notTheStores = new Set([...own, ...missing.filter((pack) => !pack.fromStore).map((pack) => pack.id)]);
  for (const pack of installed.values()) if (pack.source === undefined) notTheStores.add(pack.id);
  const canFetch = (entry: PackIndexEntry): boolean => canInstall(entry) && !notTheStores.has(entry.id);
  for (const pack of missing) {
    const entry = index?.packs.find((one) => one.id === pack.id);
    // The planner checks the packs a plan fetches for the pressed one; the pressed pack itself is the store page's.
    if (!index || !entry || !canFetch(entry)) {
      unavailable.push(pack);
      continue;
    }
    const plan = installPlanOf(index, pack.id, requires, canFetch, broken, includes);
    if (plan.items.length === 0 || plan.unavailable.some((one) => one.role === "required")) unavailable.push(pack);
    else available.push({ pack, entry, steps: plan.items });
  }
  return { available, unavailable };
}

export type ReinstallOutcome = "installed" | "failed";

/** `plan` with every pack not installed yet planned again; one the new plan cannot install moves to the unavailable. */
export function replanFailed(
  plan: ReinstallPlan,
  outcomes: ReadonlyMap<string, ReinstallOutcome>,
  replan: (packs: readonly SavedPack[]) => ReinstallPlan,
): ReinstallPlan {
  const isIn = (item: ReinstallItem): boolean => outcomes.get(item.pack.id) === "installed";
  const next = replan(plan.available.filter((item) => !isIn(item)).map((item) => item.pack));
  const planned = new Map(next.available.map((item) => [item.pack.id, item]));
  return {
    available: plan.available.flatMap((item) => (isIn(item) ? [item] : (planned.get(item.pack.id) ?? []))),
    unavailable: [...plan.unavailable, ...next.unavailable],
  };
}

/** How long an install may go without a sign of progress. */
const STALL_MS = 60_000;
/** The phone apps' download reports nothing until it is whole, so there a big pack gets a ms more for this many bytes. */
const SLOWEST_BYTES_PER_MS = 20;

const stallMsOf = (item: InstallPlanItem, platform = detectPlatform()): number =>
  STALL_MS + (platform === "capacitor" ? (item.entry.versions[item.version]?.zipBytes ?? 0) / SLOWEST_BYTES_PER_MS : 0);

/**
 * Runs `install`, and gives it up (its download ended, where the shell's fetch can be) once it has gone `ms` without any
 * progress: the save-data screen waits for it with nothing to press. One given up on stores nothing any more, however late
 * its download ends: a later try, the Mod Store or the player may have put something else there since.
 */
async function unlessStalled(
  ms: number,
  store: PackStorage,
  install: (deps: InstallDeps) => Promise<unknown>,
): Promise<void> {
  const ended = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stalled = new Promise<never>((_, reject) => {
    ended.signal.addEventListener("abort", () => reject(new InstallStalled()), { once: true });
  });
  const wait = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => ended.abort(), ms);
  };
  wait();
  try {
    const fetchIt = packFetchFor();
    const storing: PackStorage["install"] = async (manifest, files, source) => {
      if (ended.signal.aborted) throw new InstallStalled();
      return store.install(manifest, files, source, ended.signal);
    };
    await Promise.race([
      install({
        store: { install: storing },
        onProgress: () => ended.signal.aborted || wait(),
        fetch: (url, init) => fetchIt(url, { ...init, signal: ended.signal }),
      }),
      stalled,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

class InstallStalled extends Error {}

export interface ReinstallDeps {
  readonly store: PackStorage;
  /** The install; defaults to the Mod Store's (`installPack`), at the version the plan pinned. */
  readonly install?: (entry: PackIndexEntry, deps: InstallDeps, version: string) => Promise<unknown>;
  /** Loads the active packs again and answers how each did, or null when the load failed (`reloadActivePacks`). */
  readonly reload: (store: PackStorage) => Promise<readonly ActivePackStatus[] | null>;
  /** How the installed packs load now: a plan pack that loads at its planned version is not fetched again. */
  readonly statuses?: readonly ActivePackStatus[];
  readonly stallMs?: number;
  /** After each plan pack, with how many of all of them are done. */
  readonly onProgress?: (done: number, total: number) => void;
}

/**
 * The items' plans merged in order (a pack two plans need is installed once), installed one after another; a pack whose
 * needed pack failed is not tried, and once one has stalled none is: an item left untried for that has no outcome. Then
 * the active packs load again, and an item counts as installed only when its own pack and every pack its plan brings
 * stored (or loaded already), and its own pack loaded at the version planned.
 * Answers each item's pack: installed and loading, or not.
 */
export async function reinstallPacks(
  items: readonly ReinstallItem[],
  deps: ReinstallDeps,
): Promise<ReadonlyMap<string, ReinstallOutcome>> {
  const install = deps.install ?? ((entry, installDeps, version) => installPack(entry, installDeps, version));
  const loadedVersions = (statuses: readonly ActivePackStatus[]): ReadonlyMap<string, string> =>
    new Map(statuses.filter((one) => one.loaded).map((one) => [one.id, one.version]));
  const before = loadedVersions(deps.statuses ?? []);
  const merged = new Map<string, InstallPlanItem>();
  for (const item of items) for (const step of item.steps) if (!merged.has(step.id)) merged.set(step.id, step);
  const steps = [...merged.values()].filter((step) => before.get(step.id) !== step.version);
  const failed = new Set<string>();
  let done = 0;
  let stalled = false;
  const untried = new Set<string>();
  for (const step of steps) {
    if (stalled) untried.add(step.id);
    else if (step.needs.some((id) => failed.has(id))) failed.add(step.id);
    else {
      try {
        await unlessStalled(deps.stallMs ?? stallMsOf(step), deps.store, (installDeps) =>
          install(step.entry, installDeps, step.version),
        );
      } catch (error) {
        stalled = error instanceof InstallStalled;
        failed.add(step.id);
      }
    }
    deps.onProgress?.(++done, steps.length);
  }
  const loaded = loadedVersions((await deps.reload(deps.store)) ?? []);
  const outcomes = new Map<string, ReinstallOutcome>();
  for (const item of items) {
    if (item.steps.some((step) => untried.has(step.id)) && !item.steps.some((step) => failed.has(step.id))) continue;
    const own = merged.get(item.pack.id);
    const ok =
      own !== undefined && item.steps.every((step) => !failed.has(step.id)) && loaded.get(item.pack.id) === own.version;
    outcomes.set(item.pack.id, ok ? "installed" : "failed");
  }
  return outcomes;
}
