/**
 * What a save-data import leaves for the app that starts after it (issue #1424 §2): the mods its file lists, of which the
 * missing ones are still to offer, or why it failed. The page that imported is the one that starts (`session-start.ts`); it goes to Title, which opens Save data,
 * which shows the missing-mods step (or closes again, with every mod here and loading) and clears the list once the player leaves it or every mod on it is back, so a
 * reload before that loses nothing and one after it repeats nothing.
 *
 * In a browser it is kept in `sessionStorage`, which outlives a reload and is this tab's alone: the other tabs reload for an
 * import too (`session-gate.ts`) and must not make the same offer. An app has one window, and its `sessionStorage` ends with
 * its process, which a phone may end while the player is still reinstalling: there it is kept in `localStorage`. It is never
 * exported or synced: its `mcrestore.*` names are no `mc-*` ones. Boot and Title read it on every start, so this module
 * loads next to nothing.
 */
import { isNativeShell } from "../platform/platform.js";
import type { RestoreRefusal } from "./restore-request.js";

export const PENDING_MODS_KEY = "mcrestore.missing-mods";

export type PendingModsStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function storageOf(name: "localStorage" | "sessionStorage"): PendingModsStorage | null {
  try {
    return globalThis[name] ?? null;
  } catch {
    return null;
  }
}

/** An app's: `device`, and `session` for what a full `device` does not take (an import has just filled it). */
const appStorage = (device: PendingModsStorage, session: PendingModsStorage): PendingModsStorage => ({
  getItem: (key) => device.getItem(key) ?? session.getItem(key),
  setItem(key, value) {
    try {
      device.setItem(key, value);
    } catch {
      // An earlier import's would be read before this one.
      device.removeItem(key);
      session.setItem(key, value);
    }
  },
  removeItem(key) {
    device.removeItem(key);
    session.removeItem(key);
  },
});

function browserStorage(): PendingModsStorage | null {
  const session = storageOf("sessionStorage");
  const device = isNativeShell() ? storageOf("localStorage") : null;
  return device && session ? appStorage(device, session) : (device ?? session);
}

/** Leaves the list for the starting app; an empty one clears what an earlier import left. Best effort. */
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

const FAILURE_KEY = "mcrestore.failed";

export function leaveRestoreFailure(
  reason: RestoreRefusal,
  storage: PendingModsStorage | null = browserStorage(),
): void {
  try {
    storage?.setItem(FAILURE_KEY, reason);
  } catch {
    // Nowhere to keep it: the player finds the data as it was.
  }
}

/** Why the import failed, once: it is removed as it is read. */
export function takeRestoreFailure(storage: PendingModsStorage | null = browserStorage()): RestoreRefusal | null {
  try {
    const raw = storage?.getItem(FAILURE_KEY) ?? null;
    if (raw !== null) storage?.removeItem(FAILURE_KEY);
    return raw as RestoreRefusal | null;
  } catch {
    return null;
  }
}

/** Whether an import left something to show: Title opens Save data for it. */
export function hasImportNews(storage: PendingModsStorage | null = browserStorage()): boolean {
  try {
    return [PENDING_MODS_KEY, FAILURE_KEY].some((key) => (storage?.getItem(key) ?? null) !== null);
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

/** The player has answered the list (or it holds nothing to show): it is not offered again. */
export function clearPendingMods(storage: PendingModsStorage | null = browserStorage()): void {
  try {
    storage?.removeItem(PENDING_MODS_KEY);
  } catch {
    // Storage went away: nothing to offer from either.
  }
}
