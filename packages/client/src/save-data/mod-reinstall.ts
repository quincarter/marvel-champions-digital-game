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
  /** Not in the catalog, withdrawn, too new for this game, or needing a pack that is: listed, never installed. */
  readonly unavailable: readonly SavedPack[];
}

/**
 * Sorts the missing packs into what the catalog can install now and what it cannot, by the Mod Store's own rules:
 * `canInstall` is the store's (`canInstallIn`), and a pack whose plan has a needed pack it cannot install is out, as
 * the store's Install would refuse it. With no catalog every pack is unavailable.
 */
export function reinstallPlanOf(
  missing: readonly SavedPack[],
  index: PackIndex | null,
  installed: ReadonlyMap<string, InstalledPack>,
  canInstall: (entry: PackIndexEntry) => boolean,
): ReinstallPlan {
  const available: ReinstallItem[] = [];
  const unavailable: SavedPack[] = [];
  const requires = installedRequiresOf(installed);
  const includes = installedIncludesOf(installed);
  for (const pack of missing) {
    const entry = index?.packs.find((one) => one.id === pack.id);
    // The planner checks the packs a plan fetches for the pressed one; the pressed pack itself is the store page's.
    if (!index || !entry || !canInstall(entry)) {
      unavailable.push(pack);
      continue;
    }
    const plan = installPlanOf(index, pack.id, requires, canInstall, new Set(), includes);
    if (plan.items.length === 0 || plan.unavailable.some((one) => one.role === "required")) unavailable.push(pack);
    else available.push({ pack, entry, steps: plan.items });
  }
  return { available, unavailable };
}

export type ReinstallOutcome = "installed" | "failed";

export interface ReinstallDeps {
  readonly store: PackStorage;
  /** The install; defaults to the Mod Store's (`installPack`), at the version the plan pinned. */
  readonly install?: (entry: PackIndexEntry, deps: InstallDeps, version: string) => Promise<unknown>;
  /** Loads the active packs again and answers how each did, or null when the load failed (`reloadActivePacks`). */
  readonly reload: (store: PackStorage) => Promise<readonly ActivePackStatus[] | null>;
  /** Plan packs an earlier run stored (a Try again): not fetched again. */
  readonly stored?: ReadonlySet<string>;
  /** After each plan pack, with how many of all of them are done. */
  readonly onProgress?: (done: number, total: number) => void;
}

export interface ReinstallResult {
  /** Each item's pack: installed and loading, or not. */
  readonly outcomes: ReadonlyMap<string, ReinstallOutcome>;
  /** Every plan pack stored by now, this run's and the earlier ones'. */
  readonly stored: ReadonlySet<string>;
}

/**
 * The items' plans merged in order (a pack two plans need is installed once), installed one after another; a pack whose
 * needed pack failed is not tried. Then the active packs load again, and an item counts as installed only when its own
 * pack and every pack its plan brings stored, and its own pack loaded at the version stored.
 */
export async function reinstallPacks(items: readonly ReinstallItem[], deps: ReinstallDeps): Promise<ReinstallResult> {
  const install = deps.install ?? ((entry, installDeps, version) => installPack(entry, installDeps, version));
  const stored = new Set(deps.stored ?? []);
  const merged = new Map<string, InstallPlanItem>();
  for (const item of items) for (const step of item.steps) if (!merged.has(step.id)) merged.set(step.id, step);
  const steps = [...merged.values()].filter((step) => !stored.has(step.id));
  const failed = new Set<string>();
  let done = 0;
  for (const step of steps) {
    if (step.needs.some((id) => failed.has(id))) failed.add(step.id);
    else {
      try {
        await install(step.entry, { store: deps.store }, step.version);
        stored.add(step.id);
      } catch {
        failed.add(step.id);
      }
    }
    deps.onProgress?.(++done, steps.length);
  }
  const statuses = (await deps.reload(deps.store)) ?? [];
  const loaded = new Map(statuses.filter((one) => one.loaded).map((one) => [one.id, one.version]));
  const outcomes = new Map<string, ReinstallOutcome>();
  for (const item of items) {
    const own = merged.get(item.pack.id);
    const ok =
      own !== undefined &&
      item.steps.every((step) => stored.has(step.id) && !failed.has(step.id)) &&
      loaded.get(item.pack.id) === own.version;
    outcomes.set(item.pack.id, ok ? "installed" : "failed");
  }
  return { outcomes, stored };
}
