/**
 * What of a save-data file only means something on some platforms (issue #1424 §2), and how an import keeps the
 * importing device's own values for those instead of another platform's.
 *
 * The file carries the `mc-settings` record and every other `mc-*` entry verbatim. Most of that is the player's and
 * travels everywhere: card size, house rules on by default, music volume, each mod's settings (`mc-pack-settings`). A
 * few fields and keys describe one kind of device:
 *
 *  - `PLATFORM_ONLY_SETTINGS`: `mc-settings` fields with no meaning off their platforms. An import takes the file's value
 *    only where both the device that wrote the file and this one can use the field; otherwise this device keeps its
 *    own (Android never gets the Windows app's window mode, and a file from a phone never resets it on the PC). With no
 *    platform in the file (one written before it said), the file's value is taken when this device can use it.
 *  - `HARDWARE_SETTINGS`: fields every platform reads but each device tunes to its own screen and GPU (render
 *    resolution, frame rate, couch mode; the owner's call A, 2026-12-11). Taken from a file this same platform wrote;
 *    otherwise, an older file of unknown origin included, the device keeps its own.
 *  - `DEVICE_LOCAL_KEYS` / `DEVICE_LOCAL_KEY_PREFIXES`: whole `mc-*` entries about this machine or install. Restored
 *    from a file this same platform wrote; otherwise the device keeps its own.
 *
 * The Windows volume mixer level itself is the OS's (`platform/app-volume.ts`) and is never in a file. A new setting
 * that only one platform reads is added to `PLATFORM_ONLY_SETTINGS` with the platforms it means something on.
 */
import type { PlayPlatform } from "../platform/play-platform.js";
import type { Settings } from "../settings.js";

const DESKTOP_APP: readonly PlayPlatform[] = ["windows", "macos", "linux"];

/**
 * The `mc-settings` fields that only some platforms read, and those platforms. `PlayPlatform` "web" is any browser,
 * whatever the hardware: the desktop app's window and Discord rows are not there.
 */
export const PLATFORM_ONLY_SETTINGS: Readonly<Partial<Record<keyof Settings, readonly PlayPlatform[]>>> = {
  // The desktop app's window: windowed, borderless or fullscreen (`platform/desktop-window.ts`).
  displayMode: DESKTOP_APP,
  // The desktop app's draw resolution in the monitor's pixels.
  resolution: DESKTOP_APP,
  // Discord Rich Presence runs in the desktop app only (`platform/discord-presence.ts`).
  discordPresence: DESKTOP_APP,
  // Only the Android app can read the OS's power saving mode (`platform/power-saving.ts`).
  powerSavingAdjust: ["android"],
};

/** `mc-settings` fields tuned to a device's hardware: only a file from the same platform sets them. */
export const HARDWARE_SETTINGS: readonly (keyof Settings)[] = ["renderScale", "frameRate", "couchMode"];

/**
 * `mc-*` entries about this machine, not the player: the WebGL fallback notice (its GPU), the release this install's update
 * banner was closed for, a layout choice for this screen, the worker crash guard. Sync leaves them out too
 * (`sync/sync-local.ts`).
 */
export const DEVICE_LOCAL_KEYS: ReadonlySet<string> = new Set([
  "mc-canvas-fallback-seen",
  "mc-update-dismissed",
  "mc-seats-recommended-collapsed",
]);
export const DEVICE_LOCAL_KEY_PREFIXES: readonly string[] = ["mc-worker-crash:"];

export const isDeviceLocalKey = (key: string): boolean =>
  DEVICE_LOCAL_KEYS.has(key) || DEVICE_LOCAL_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));

/** Whether `field` means something on `platform`. Every field not listed means something everywhere. */
export function settingMeansSomethingOn(field: string, platform: PlayPlatform | null): boolean {
  const on = (PLATFORM_ONLY_SETTINGS as Readonly<Record<string, readonly PlayPlatform[]>>)[field];
  if (on === undefined) return true;
  return platform !== null && on.includes(platform);
}

const parseObject = (raw: string | null): Record<string, unknown> | null => {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

/**
 * Whether the file's value (or its absence) decides `field`, rather than this device's own: a platform-only field when
 * both platforms read it (a file that does not say where it was written, when it holds the field and this device reads
 * it), a hardware field only from the same platform, any other field always.
 */
function fileDecides(
  field: string,
  file: Readonly<Record<string, unknown>>,
  from: PlayPlatform | null,
  here: PlayPlatform | null,
): boolean {
  if ((HARDWARE_SETTINGS as readonly string[]).includes(field)) return from !== null && from === here;
  if (!settingMeansSomethingOn(field, here)) return false;
  return from === null ? Object.hasOwn(file, field) : settingMeansSomethingOn(field, from);
}

const DEVICE_FIELDS: readonly string[] = [...Object.keys(PLATFORM_ONLY_SETTINGS), ...HARDWARE_SETTINGS];

/**
 * The `mc-settings` record an import writes, or null for none: the file's, with each platform-only or hardware field
 * the file does not decide (`fileDecides`) kept from this device's record. Every other field, a newer build's included,
 * is the file's verbatim. A file with no record at all still keeps those fields of this device's (a record of only
 * them), and writes none when there are none. A file record that isn't a JSON object is returned as it is (the
 * settings store reads it as no record, as it would have before).
 */
export function mergeSettingsForPlatform(
  fileRaw: string | null,
  deviceRaw: string | null,
  from: PlayPlatform | null,
  here: PlayPlatform | null,
): string | null {
  const file = fileRaw === null ? {} : parseObject(fileRaw);
  if (!file) return fileRaw;
  const device = parseObject(deviceRaw) ?? {};
  const out: Record<string, unknown> = fileRaw === null ? { version: 1 } : { ...file };
  let changed = false;
  let kept = false;
  for (const field of DEVICE_FIELDS) {
    if (fileDecides(field, file, from, here)) continue;
    const keep = Object.hasOwn(device, field) ? device[field] : undefined;
    if (keep === undefined ? Object.hasOwn(out, field) : out[field] !== keep) changed = true;
    if (keep === undefined) delete out[field];
    else {
      out[field] = keep;
      kept = true;
    }
  }
  if (fileRaw === null) return kept ? JSON.stringify(out) : null;
  return changed ? JSON.stringify(out) : fileRaw;
}
