/**
 * The saved modular set combinations (#1383) in local storage. The key starts `mc-`, so a save file and device sync
 * carry it with the rest of the player's data (`save-data/databases.ts`).
 */
import {
  cleanModularComboName,
  MODULAR_COMBOS_MAX,
  modularComboNamed,
  parseModularCombos,
  withModularCombo,
  withoutModularCombo,
  type ModularCombo,
} from "../view/modular-combos.js";

const KEY = "mc-modular-combos";

export function savedModularCombos(): ModularCombo[] {
  try {
    return parseModularCombos(globalThis.localStorage?.getItem(KEY) ?? null);
  } catch {
    return [];
  }
}

function write(list: readonly ModularCombo[]): boolean {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** What a save did: kept, nothing to keep (an empty name or no sets), the list is full, or storage refused it. */
export type ModularComboSave = "saved" | "empty" | "full" | "failed";

/**
 * Saves the sets under `name`, replacing one of the same name (the dialog asks first). A new name past
 * `MODULAR_COMBOS_MAX` is refused rather than forgetting the oldest: the player deletes one first.
 */
export function saveModularCombo(
  name: string,
  setIds: readonly string[],
  setNames: readonly string[],
  now = Date.now(),
): ModularComboSave {
  const clean = cleanModularComboName(name);
  if (clean === "" || setIds.length === 0) return "empty";
  const list = savedModularCombos();
  if (!modularComboNamed(list, clean) && list.length >= MODULAR_COMBOS_MAX) return "full";
  const id = `${now.toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return write(withModularCombo(list, { id, name: clean, setIds, setNames, savedAt: now })) ? "saved" : "failed";
}

/** False when the list could not be written (storage full or blocked): the combination is still saved. */
export function deleteModularCombo(id: string): boolean {
  return write(withoutModularCombo(savedModularCombos(), id));
}
