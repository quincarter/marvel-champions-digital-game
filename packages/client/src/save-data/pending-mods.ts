/**
 * The missing mods an import still has to offer (issue #1424 §2), carried over the reload that ends every import:
 * `replace-save-data.ts` writes the list, the reloaded app goes to Title, which opens Save data, which takes it
 * (`takePendingMods`) and shows the missing-mods step, once.
 *
 * Kept under `mcrestore.*`, deliberately NOT `mc-*` (like the recovery code, `sync/sync-credentials.ts`): every `mc-*` entry
 * travels in an export, is replaced by an import and is synced, and this list is only about this device, now. Boot and
 * Title read it on every start, so this module loads nothing.
 */
export const PENDING_MODS_KEY = "mcrestore.missing-mods";

export type PendingModsStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStorage(): PendingModsStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Leaves the list for the reloaded app; an empty one clears what an earlier import left. Best effort. */
export function leavePendingMods(
  packs: readonly unknown[],
  storage: PendingModsStorage | null = browserStorage(),
): void {
  try {
    if (packs.length === 0) storage?.removeItem(PENDING_MODS_KEY);
    else storage?.setItem(PENDING_MODS_KEY, JSON.stringify(packs));
  } catch {
    // A full quota: the import stands, only the offer to reinstall is lost (the Mod Store still has the mods).
  }
}

export function hasPendingMods(storage: PendingModsStorage | null = browserStorage()): boolean {
  try {
    return (storage?.getItem(PENDING_MODS_KEY) ?? null) !== null;
  } catch {
    return false;
  }
}

/** The list as it was left (`parseSavedPacks` checks it), removed as it is read; null when there is none. */
export function takePendingMods(storage: PendingModsStorage | null = browserStorage()): unknown {
  try {
    const raw = storage?.getItem(PENDING_MODS_KEY) ?? null;
    if (raw === null) return null;
    storage?.removeItem(PENDING_MODS_KEY);
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}
