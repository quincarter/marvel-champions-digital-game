/**
 * The missing mods an import still has to offer (issue #1424 §2), carried over the reload that ends every import:
 * `replace-save-data.ts` writes the list, the reloaded app goes to Title, which opens Save data, which shows the
 * missing-mods step and only then clears the list, so a reload before that loses nothing and one after it repeats nothing.
 *
 * Kept in `sessionStorage`, which outlives a reload and is this tab's alone: the app's other tabs reload after an import too
 * (`other-tabs.ts`) and must not make the same offer. It is never exported or synced, nor is its `mcrestore.*` name an
 * `mc-*` one. Boot and Title read it on every start, so this module loads nothing.
 */
export const PENDING_MODS_KEY = "mcrestore.missing-mods";

export type PendingModsStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStorage(): PendingModsStorage | null {
  try {
    return globalThis.sessionStorage ?? null;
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

/** The list as it was left (`parseSavedPacks` checks it), still there; null when there is none, `[]` when it does not read. */
export function pendingMods(storage: PendingModsStorage | null = browserStorage()): unknown {
  try {
    const raw = storage?.getItem(PENDING_MODS_KEY) ?? null;
    return raw === null ? null : ((JSON.parse(raw) as unknown) ?? []);
  } catch {
    return [];
  }
}

/** The list has been shown (or holds nothing to show): it is not offered again. */
export function clearPendingMods(storage: PendingModsStorage | null = browserStorage()): void {
  try {
    storage?.removeItem(PENDING_MODS_KEY);
  } catch {
    // Storage went away: nothing to offer from either.
  }
}
