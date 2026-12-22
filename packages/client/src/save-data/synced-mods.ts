/**
 * The mods a player uses, shared between their synced devices (issue #1159): one `mc-installed-mod:<id>` entry per mod,
 * naming it as a save file does (`saved-packs.ts`). A pack's files are never synced. Another device offers to install
 * what it lacks from the Mod Store, and nothing is installed or removed by sync itself.
 *
 * Each device notes a mod once, when it is installed or updated there (`mc-installed-mods-noted`, kept on the device).
 * So a mod removed on one device leaves the list for good, though another device still has it installed.
 */
import type { InstalledPack } from "../packs/pack-store.js";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";
import type { KeyValueStorage } from "./save-data.js";
import { parseSavedPacks, savedPackOf, type SavedPack } from "./saved-packs.js";

export const SYNCED_MOD_PREFIX = "mc-installed-mod:";
export const MODS_NOTED_KEY = "mc-installed-mods-noted";

function browserStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The version of each mod this device last put on the list. */
function readNoted(storage: KeyValueStorage): Map<string, string> {
  try {
    const value: unknown = JSON.parse(storage.getItem(MODS_NOTED_KEY) ?? "{}");
    if (typeof value !== "object" || value === null || Array.isArray(value)) return new Map();
    return new Map(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch {
    return new Map();
  }
}

const writeNoted = (storage: KeyValueStorage, noted: ReadonlyMap<string, string>): void =>
  storage.setItem(MODS_NOTED_KEY, JSON.stringify(Object.fromEntries(noted)));

/** Puts the mods installed or updated here since the last time on the list. Never takes one off: a list may be short. */
export function noteInstalledMods(
  installed: readonly InstalledPack[],
  storage: KeyValueStorage | null = browserStorage(),
): void {
  if (!storage) return;
  try {
    const noted = readNoted(storage);
    const fresh = installed.filter((pack) => noted.get(pack.id) !== pack.version);
    if (fresh.length === 0) return;
    for (const pack of fresh) {
      storage.setItem(SYNCED_MOD_PREFIX + pack.id, JSON.stringify(savedPackOf(pack)));
      noted.set(pack.id, pack.version);
    }
    writeNoted(storage, noted);
    notifySaveDataChanged("progress");
  } catch {
    // A full or blocked storage: noted on a later read of the pack store.
  }
}

/** The player removed a mod here: it leaves the list, and the other devices keep what they have installed. */
export function forgetInstalledMod(id: string, storage: KeyValueStorage | null = browserStorage()): void {
  if (!storage) return;
  try {
    const noted = readNoted(storage);
    if (noted.delete(id)) writeNoted(storage, noted);
    if (storage.getItem(SYNCED_MOD_PREFIX + id) === null) return;
    storage.removeItem(SYNCED_MOD_PREFIX + id);
    notifySaveDataChanged("progress");
  } catch {
    // Blocked storage has no list to take it off.
  }
}

/** The mods on the list, by name. */
export function listedMods(storage: KeyValueStorage | null = browserStorage()): SavedPack[] {
  if (!storage) return [];
  const raw: unknown[] = [];
  try {
    const { length } = storage;
    for (let i = 0; i < length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(SYNCED_MOD_PREFIX)) continue;
      try {
        raw.push(JSON.parse(storage.getItem(key) ?? "null"));
      } catch {
        // One damaged entry hides that mod only.
      }
    }
  } catch {
    return [];
  }
  return (parseSavedPacks(raw) ?? []).sort((a, b) => a.name.localeCompare(b.name));
}

/** The listed mods this device lacks. */
export const modsOnOtherDevices = (
  installed: ReadonlySet<string>,
  storage: KeyValueStorage | null = browserStorage(),
): SavedPack[] => listedMods(storage).filter((pack) => !installed.has(pack.id));
