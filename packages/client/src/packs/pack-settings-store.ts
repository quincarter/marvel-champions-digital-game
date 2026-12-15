/**
 * The player's values for the settings a pack declares in its `pack.json` (`PackSetting`, docs/custom-content-packs.md
 * §5), kept per pack id and setting id in `localStorage` (`mc-pack-settings`) with the storage passed in so the rules
 * are tested without a browser. Local to the device and offline-safe: a missing, blocked or full store only means the
 * declared defaults hold. Nothing here reaches the engine.
 *
 * A saved value is only ever read back through the pack's declaration (`resolvePackSettingValues`): a value of the
 * wrong type, a choice that is no longer one of its options and a setting the pack no longer declares are dropped, so a
 * pack update that changes a setting cannot leave the game holding something the pack never offered.
 */
import { checklistOptionOn, type PackSetting } from "@mc/content";
import { loadedPacks } from "./pack-registry.js";
import type { PackRuntime } from "./pack-runtime.js";

export const PACK_SETTINGS_KEY = "mc-pack-settings";

let writes = 0;
/** Counts the writes to the saved settings (this tab's, and another tab's), so a reader can keep what it derived until one lands. */
export const packSettingsEpoch = (): number => writes;
if (typeof window !== "undefined" && typeof window.addEventListener === "function")
  window.addEventListener("storage", (event) => {
    if (event.key === PACK_SETTINGS_KEY || event.key === null) writes += 1;
  });

/** Tells readers the saved settings were written some other way (a device sync's replace or merge). */
export function notePackSettingsWritten(): void {
  writes += 1;
}

/** A checklist's value: each option's value to whether it is on. */
export type PackChecklistValue = Readonly<Record<string, boolean>>;

/** A toggle's value is a boolean, a choice's is the `value` of one of its options, a checklist's is a record. */
export type PackSettingValue = boolean | string | PackChecklistValue;

/** One pack's values by setting id. */
export type PackSettingValues = Readonly<Record<string, PackSettingValue>>;

type PrefStorage = Pick<Storage, "getItem" | "setItem">;

const browserStorage = (): PrefStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Whether `value` is one this setting can hold. */
export function isValidPackSettingValue(setting: PackSetting, value: unknown): value is PackSettingValue {
  if (setting.kind === "toggle") return typeof value === "boolean";
  // A checklist takes a record of its own options' booleans (to save a press: the full record, every option).
  if (setting.kind === "checklist")
    return (
      isRecord(value) &&
      Object.entries(value).every(
        ([key, on]) => typeof on === "boolean" && setting.options.some((option) => option.value === key),
      )
    );
  return typeof value === "string" && setting.options.some((option) => option.value === value);
}

/**
 * A checklist's value with every option present: the saved boolean when there is one, else the option's default. A key
 * the pack no longer declares and a value that is no boolean are dropped.
 */
export function resolveChecklistValue(
  setting: Extract<PackSetting, { kind: "checklist" }>,
  saved: unknown,
): PackChecklistValue {
  const from = isRecord(saved) ? saved : undefined;
  return Object.fromEntries(setting.options.map((option) => [option.value, checklistOptionOn(option, from)] as const));
}

/** Every declared setting's value: the saved one when it fits the declaration, else the declared default. */
export function resolvePackSettingValues(settings: readonly PackSetting[], saved: unknown): PackSettingValues {
  const from = isRecord(saved) ? saved : {};
  const out: Record<string, PackSettingValue> = {};
  for (const setting of settings) {
    const value = Object.hasOwn(from, setting.id) ? from[setting.id] : undefined;
    if (setting.kind === "checklist") {
      out[setting.id] = resolveChecklistValue(setting, value);
      continue;
    }
    out[setting.id] = isValidPackSettingValue(setting, value) ? value : setting.default;
  }
  return out;
}

function readAll(storage: PrefStorage | null): Record<string, unknown> {
  try {
    const raw = storage?.getItem(PACK_SETTINGS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** What is saved for `packId`, unchecked: pass it to `resolvePackSettingValues`. */
export function savedPackSettings(packId: string, storage: PrefStorage | null = browserStorage()): unknown {
  const all = readAll(storage);
  return Object.hasOwn(all, packId) ? all[packId] : undefined;
}

/**
 * Saves `value` for one setting of `packId`. A value the setting cannot hold is refused (false); so is a store that
 * cannot be written. True once saved.
 */
export function setPackSetting(
  packId: string,
  setting: PackSetting,
  value: unknown,
  storage: PrefStorage | null = browserStorage(),
): boolean {
  if (!storage || !isValidPackSettingValue(setting, value)) return false;
  try {
    const all = readAll(storage);
    const mine = isRecord(all[packId]) ? all[packId] : {};
    storage.setItem(PACK_SETTINGS_KEY, JSON.stringify({ ...all, [packId]: { ...mine, [setting.id]: value } }));
    writes += 1;
  } catch {
    return false;
  }
  return true;
}

/**
 * The values of a pack's settings as the player has them now (#1135): every setting the pack declares, the saved value
 * when it still fits the declaration and its declared default otherwise. A pack that is not loaded, or declares none,
 * gives `{}`. Main thread only: it reads the loaded packs (`pack-registry.ts`) and `localStorage`, and in a worker the
 * loaded list is empty, so it gives `{}` there. A feature that depends on a setting reads it where the game is set up
 * and passes it along. `pack` and `saved` are injectable for tests.
 */
export function packSettingValues(
  packId: string,
  pack: Pick<PackRuntime, "settings"> | undefined = loadedPacks().find((one) => one.id === packId),
  saved: unknown = savedPackSettings(packId),
): PackSettingValues {
  return resolvePackSettingValues(pack?.settings ?? [], saved);
}
