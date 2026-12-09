/**
 * The saved modular set combinations (#1383) in local storage. The key starts `mc-`, so a save file and device sync
 * carry it with the rest of the player's data (`save-data/databases.ts`).
 */
import {
  cleanModularComboName,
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

/** Saves the sets under `name` (replacing one of the same name); false when the name is empty or storage refused it. */
export function saveModularCombo(
  name: string,
  setIds: readonly string[],
  setNames: readonly string[],
  now = Date.now(),
): boolean {
  const clean = cleanModularComboName(name);
  if (clean === "" || setIds.length === 0) return false;
  const id = `${now.toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return write(withModularCombo(savedModularCombos(), { id, name: clean, setIds, setNames, savedAt: now }));
}

export function deleteModularCombo(id: string): void {
  write(withoutModularCombo(savedModularCombos(), id));
}
