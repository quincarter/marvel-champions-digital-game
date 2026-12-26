/**
 * The `mc-*` `localStorage` entries that are about this device, not the player: the one list that a save-data import
 * (`save-data.ts`) and device sync (`sync/sync-local.ts`) both go by. Every other `mc-*` entry is the player's and travels
 * with both. A new entry only one machine can use is added here, and nowhere else.
 * `stored-keys.test.ts` lists every entry and database with its verdict, and fails on one that has none.
 *
 * Synced on purpose: `mc-unlocks`, `mc-unlocked-everything`, `mc-guide`, `mc-deck-feats`, `mc-achievements-seen`,
 * `mc-rank-seen`, `mc-unlock-splash-seen`, `mc-dossier-seen`, `mc-story-pages-seen`, `mc-retained-progress:*`
 * (what games removed from history earned) and `mc-deck-freeze-optin:*` (progress, preferences about the player, and a
 * campaign's choices).
 */

import { isDeviceSettingEntry } from "./synced-settings.js";

/**
 * About this machine or install: the WebGL fallback notice (its GPU), the release this install's update banner was closed
 * for, a layout choice for this screen. An import takes them only from a file this same platform wrote.
 */
const DEVICE_LOCAL_KEYS: ReadonlySet<string> = new Set([
  "mc-canvas-fallback-seen",
  // What battle banter has already said in this device's games (`platform/banter-memory.ts`).
  "mc-banter-memory",
  "mc-update-dismissed",
  "mc-seats-recommended-collapsed",
  // The installed app's first-launch media flow (#1486): which media this install has, chosen and downloaded.
  "mc-media-setup",
  // The Mod Store's saved copy of its public list and previews: every device fetches its own.
  "mc-pack-catalog",
  "mc-pack-previews",
]);

/**
 * The worker crash guard's marks (`platform/worker-crash-guard.ts`): what crashed on this very PC, and, while a worker is
 * at work, that it has not answered yet. Another PC's, of whatever platform, says nothing here, and a mark of a worker at
 * work reads as a crash anywhere but in the page that set it.
 */
const WORKER_CRASH_PREFIX = "mc-worker-crash:";

/**
 * The device's room secret (`platform/device-room-secret.ts`): every room key of this machine comes from it, so a copy on
 * another machine, of any platform, would make two machines one device.
 */
const DEVICE_ROOM_SECRET_KEY = "mc-device-room-secret";

/**
 * What sync leaves out beyond those. A file carries both (a restore on the same machine wants them): the settings record,
 * whose player settings sync one by one instead (`synced-settings.ts`; an import merges it, see `platform-settings.ts`),
 * which of this device's mods it has put on the synced list (`synced-mods.ts`), and a running break timer of this session.
 */
const NOT_SYNCED_KEYS: ReadonlySet<string> = new Set(["mc-settings", "mc-installed-mods-noted", "mc-break-time-start"]);

/** An entry no save file carries or sets: it holds for this machine alone. */
export const isMachineOnlyKey = (key: string): boolean =>
  key.startsWith(WORKER_CRASH_PREFIX) || key === DEVICE_ROOM_SECRET_KEY;

/**
 * An entry no save file carries, and an import clears: which of this device's mods are on the synced list
 * (`synced-mods.ts`). The list is replaced by the file's, and the mods installed here then join it again.
 */
export const isClearedByImport = (key: string): boolean => key === "mc-installed-mods-noted";

/** An entry about this machine or install: not synced, and not taken from another platform's file. */
export const isDeviceLocalKey = (key: string): boolean => DEVICE_LOCAL_KEYS.has(key) || isMachineOnlyKey(key);

/** An entry sync neither sends nor applies, and whose absence is never a delete. */
export const isSyncExcludedKey = (key: string): boolean =>
  NOT_SYNCED_KEYS.has(key) || isDeviceLocalKey(key) || isDeviceSettingEntry(key);
