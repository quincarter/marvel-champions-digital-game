/**
 * Saved modular set combinations (#1383): a named list of encounter sets the player saved on Set up the table and can
 * load again for any villain. A combination is villain-agnostic: loading it goes through the same picker rules a tap on
 * each tile does (`toggleModularSet`), so a set this scenario cannot take (its own required set, a barred pairing, a
 * locked product, a mod pack that is not installed) is left out, and the load says what it left out and how the count
 * compares with the scenario's.
 */
import type { AnyCard, Scenario } from "@mc/content";
import { houseModularAllowed, houseModularSetIdsOf, withHouseModularSetIds } from "./house-modular-sets.js";
import {
  effectiveModularSetIds,
  modularPickRangeFor,
  modularSetOptionsFor,
  toggleModularSet,
  type ModularPickRange,
  type ModularPickerContext,
} from "./modular-sets.js";
import { modularPicksAreSetAside } from "./modular-summary.js";
import { setModularSetIds, setSetAsideModularSetIds, type SetupDraft } from "./setup-draft.js";

export interface ModularCombo {
  readonly id: string;
  /** The player's name for it. */
  readonly name: string;
  /** The sets, in the order they were chosen. */
  readonly setIds: readonly string[];
  /** Each set's name when it was saved, by position: a set from a pack that is gone later is still named. */
  readonly setNames: readonly string[];
  readonly savedAt: number;
}

/** The longest name a combination takes. */
export const MODULAR_COMBO_NAME_MAX = 40;
/** The most combinations kept; saving another past it forgets the oldest. */
export const MODULAR_COMBOS_MAX = 50;

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/** The saved list from its stored text; anything malformed is dropped, never thrown. */
export function parseModularCombos(raw: string | null): ModularCombo[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return (
      list
        .filter(
          (c): c is ModularCombo =>
            typeof c === "object" &&
            c !== null &&
            typeof c.id === "string" &&
            typeof c.name === "string" &&
            c.name.trim() !== "" &&
            isStringList(c.setIds) &&
            c.setIds.length > 0 &&
            isStringList(c.setNames) &&
            typeof c.savedAt === "number",
        )
        // An id twice (a hand-edited save) would make two rows answer one Delete: the first copy wins.
        .filter((c, i, all) => all.findIndex((other) => other.id === c.id) === i)
        .slice(0, MODULAR_COMBOS_MAX)
    );
  } catch {
    return [];
  }
}

/** A name as typed, made fit to keep: spaces collapsed and trimmed, at most `MODULAR_COMBO_NAME_MAX` characters. */
export const cleanModularComboName = (text: string): string =>
  text.replace(/\s+/g, " ").trim().slice(0, MODULAR_COMBO_NAME_MAX).trim();

const sameName = (a: string, b: string): boolean => a.toLocaleLowerCase() === b.toLocaleLowerCase();

/** The combination already saved under `name` (any case), if one is. */
export const modularComboNamed = (list: readonly ModularCombo[], name: string): ModularCombo | undefined =>
  list.find((c) => sameName(c.name, name));

/**
 * The name a new combination is offered under: its sets' names joined, cut to fit, and never one already saved (a
 * name cut short can match another combination's, so it takes " (2)", " (3)", ... instead of replacing it).
 */
export function defaultModularComboName(setNames: readonly string[], saved: readonly ModularCombo[] = []): string {
  const base = cleanModularComboName(setNames.join(" + "));
  if (!modularComboNamed(saved, base)) return base;
  for (let n = 2; ; n += 1) {
    const suffix = ` (${n})`;
    const name = `${cleanModularComboName(base.slice(0, MODULAR_COMBO_NAME_MAX - suffix.length))}${suffix}`;
    if (!modularComboNamed(saved, name)) return name;
  }
}

/** The list with `combo` first; one already saved under the same name (any case) is replaced. */
export function withModularCombo(list: readonly ModularCombo[], combo: ModularCombo): ModularCombo[] {
  return [combo, ...list.filter((c) => c.id !== combo.id && !sameName(c.name, combo.name))].slice(
    0,
    MODULAR_COMBOS_MAX,
  );
}

export const withoutModularCombo = (list: readonly ModularCombo[], id: string): ModularCombo[] =>
  list.filter((c) => c.id !== id);

/**
 * The sets a combination saved from this draft records: the scenario's picks (Mojo's set-aside picks), the sets chosen
 * beyond the count under the house rule, and extra sets such as Longshot.
 */
export function modularComboSetIdsOf(draft: SetupDraft, scenario: Scenario, allowMore: boolean): string[] {
  const house = allowMore && houseModularAllowed(scenario) ? houseModularSetIdsOf(draft) : [];
  return [...new Set([...effectiveModularSetIds(draft, scenario), ...house, ...draft.extraModularSetIds])];
}

/** What loading a combination did. */
export interface ModularComboLoad {
  readonly draft: SetupDraft;
  /** The sets now chosen from it. */
  readonly loaded: readonly string[];
  /** Sets this scenario cannot take here (its own set, a barred pairing, a locked or missing pack). */
  readonly unavailable: readonly string[];
  /** Sets it could take, but the count was already full (the house rule is off). */
  readonly leftOver: readonly string[];
  /** The scenario's own modular sets among `loaded` (extra sets like Longshot never count). */
  readonly counted: number;
  readonly range: ModularPickRange;
  /** The "Allow extra modular sets" house rule can take sets past this scenario's count (not a pool, Mojo or a range). */
  readonly houseAllowed: boolean;
  /** The scenario draws its sets at random from a pool unless the pick is complete (Magog, Spiral, Mojo). */
  readonly pooled: boolean;
}

/** The draft with no modular set chosen: no picks (a pooled scenario's draw at random), no house sets, no extra sets. */
function clearedOf(draft: SetupDraft, scenario: Scenario): SetupDraft {
  const write = modularPicksAreSetAside(scenario) ? setSetAsideModularSetIds : setModularSetIds;
  const cleared = write(withHouseModularSetIds(draft, []), scenario.modularSetPool ? null : []);
  return { ...cleared, extraModularSetIds: [] };
}

/**
 * The draft with its modular sets replaced by `setIds`, each added as a tap on its tile would add it. A fixed count
 * that is already full takes no more (a tap there would swap out an earlier set) unless the house rule lets it add
 * them beyond the count.
 */
export function loadModularCombo(
  draft: SetupDraft,
  scenario: Scenario,
  cardsById: ReadonlyMap<string, AnyCard>,
  setIds: readonly string[],
  context: ModularPickerContext = {},
): ModularComboLoad {
  const allowMore = context.allowMore === true;
  const range = modularPickRangeFor(scenario, draft.seats.length);
  let next = clearedOf(draft, scenario);
  const offered = new Map(modularSetOptionsFor(next, scenario, cardsById, context).map((o) => [o.id, o]));
  const loaded: string[] = [];
  const unavailable: string[] = [];
  const leftOver: string[] = [];
  let counted = 0;
  for (const id of new Set(setIds)) {
    const option = offered.get(id);
    if (!option || option.kind === "random" || option.disabledReason !== null) {
      unavailable.push(id);
      continue;
    }
    const counts = option.kind === "set";
    if (counts && counted >= range.max && !(allowMore && houseModularAllowed(scenario))) {
      leftOver.push(id);
      continue;
    }
    const after = toggleModularSet(next, scenario, id, draft.seats.length, allowMore);
    if (!modularComboSetIdsOf(after, scenario, allowMore).includes(id)) {
      leftOver.push(id);
      continue;
    }
    next = after;
    loaded.push(id);
    if (counts) counted += 1;
  }
  return {
    draft: next,
    loaded,
    unavailable,
    leftOver,
    counted,
    range,
    houseAllowed: houseModularAllowed(scenario),
    pooled: scenario.modularSetPool !== undefined,
  };
}
