/**
 * "Reinstall missing mods" after an import (issue #1424 §2): which of the file's packs this device lacks can come from
 * the Mod Store's catalog, and installing them one after another through the store's own install (`installPack`:
 * download, checksum, unpack in a worker, one transaction). Kept apart from `saved-packs.ts` so export, import and
 * device sync never load the install code.
 */
import type { PackIndex, PackIndexEntry } from "@mc/content";
import { installPack, type InstallDeps } from "../packs/install-pack.js";
import { unmetRequirement } from "../packs/pack-state.js";
import type { PackStorage } from "../packs/pack-store.js";
import type { SavedPack } from "./saved-packs.js";

/** A missing pack the catalog can install, with the entry it installs from. */
export interface ReinstallItem {
  readonly pack: SavedPack;
  readonly entry: PackIndexEntry;
}

export interface ReinstallPlan {
  readonly available: readonly ReinstallItem[];
  /** Not in the catalog, withdrawn from it, or needing a newer game: listed, never installed. */
  readonly unavailable: readonly SavedPack[];
}

/**
 * Sorts the missing packs into what the catalog can install now (its latest version, as the Mod Store would) and what
 * it cannot. With no catalog (offline, nothing cached) every pack is unavailable.
 */
export function reinstallPlanOf(
  missing: readonly SavedPack[],
  index: PackIndex | null,
  appVersion: string,
  supportedDslFeatures: readonly string[],
): ReinstallPlan {
  const available: ReinstallItem[] = [];
  const unavailable: SavedPack[] = [];
  for (const pack of missing) {
    const entry = index?.packs.find((one) => one.id === pack.id);
    const latest = entry?.versions[entry.latest];
    if (!entry || entry.withdrawn || !latest || unmetRequirement(latest, appVersion, supportedDslFeatures)) {
      unavailable.push(pack);
    } else available.push({ pack, entry });
  }
  return { available, unavailable };
}

export type ReinstallOutcome = "installed" | "failed";

export interface ReinstallDeps {
  readonly store: PackStorage;
  /** The install; defaults to the Mod Store's (`installPack`). */
  readonly install?: (entry: PackIndexEntry, deps: InstallDeps) => Promise<unknown>;
  /** After each pack, with how many are done. */
  readonly onEach?: (id: string, outcome: ReinstallOutcome, done: number) => void;
}

/** Installs each pack in turn; one that fails is marked and the rest go on. */
export async function reinstallPacks(
  items: readonly ReinstallItem[],
  deps: ReinstallDeps,
): Promise<ReadonlyMap<string, ReinstallOutcome>> {
  const install = deps.install ?? installPack;
  const outcomes = new Map<string, ReinstallOutcome>();
  for (const item of items) {
    let outcome: ReinstallOutcome = "installed";
    try {
      await install(item.entry, { store: deps.store });
    } catch {
      outcome = "failed";
    }
    outcomes.set(item.pack.id, outcome);
    deps.onEach?.(item.pack.id, outcome, outcomes.size);
  }
  return outcomes;
}
