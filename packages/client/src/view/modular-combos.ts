/**
 * Saved modular set combinations (#1383): a named list of encounter sets the player saved on Set up the table and can
 * load again for any villain. A combination is villain-agnostic: loading it goes through the same picker rules a tap on
 * each tile does (`toggleModularSet`), so a set this scenario cannot take (its own required set, a barred pairing, a
 * locked product, a mod pack that is not installed) is left out, and the load says what it left out and how the count
 * compares with the scenario's.
 */
import type { AnyCard, Scenario } from "@mc/content";
import {
  effectiveIncludedSetIds,
  hasSetAsideModularChoice,
  includedCountFor,
  setAsideCandidateIdsFor,
} from "./hood-modular-sets.js";
import { houseModularAllowed, houseModularSetIdsOf, withHouseModularSetIds } from "./house-modular-sets.js";
import { ALL_OPEN } from "./modular-candidates.js";
import {
  effectiveModularSetIds,
  modularPickRangeFor,
  modularSetOptionsFor,
  toggleModularSet,
  type ModularPickRange,
  type ModularPickerContext,
} from "./modular-sets.js";
import { modularPicksAreSetAside, picksNoModularSets } from "./modular-summary.js";
import type { NemesisModularProblemKind } from "@mc/cards";
import { isNemesisSetId, nemesisModularProblemAt } from "./nemesis-modular-sets.js";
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

/**
 * A saved set's name: its name now when the game still has it, else the name it was saved with (a mod pack removed
 * since), else its id.
 */
export function comboSetNameOf(
  combo: ModularCombo,
  setId: string,
  current: (setId: string) => string | null | undefined,
): string {
  const at = combo.setIds.indexOf(setId);
  return current(setId) ?? (at >= 0 ? combo.setNames[at] : undefined) ?? setId;
}

export const withoutModularCombo = (list: readonly ModularCombo[], id: string): ModularCombo[] =>
  list.filter((c) => c.id !== id);

/**
 * The sets a combination saved from this draft records: the scenario's picks (Mojo's set-aside picks, the sets The Hood
 * keeps in the game, a nemesis set Random took under its house option), the sets chosen beyond the count under the house
 * rule, and extra sets such as Longshot.
 */
export function modularComboSetIdsOf(draft: SetupDraft, scenario: Scenario, allowMore: boolean): string[] {
  const house = allowMore && houseModularAllowed(scenario) ? houseModularSetIdsOf(draft) : [];
  const hood = hasSetAsideModularChoice(scenario) ? effectiveIncludedSetIds(draft, scenario) : [];
  return [...new Set([...effectiveModularSetIds(draft, scenario), ...hood, ...house, ...draft.extraModularSetIds])];
}

/**
 * Why a saved nemesis set did not come back: the option is off, an online room (its heroes come later), or the card
 * builder's own reason at this table (`nemesisModularPickProblem`).
 */
export type NemesisComboReason = "off" | "room" | NemesisModularProblemKind;

export interface NemesisComboRefusal {
  readonly setId: string;
  readonly reason: NemesisComboReason;
}

/** What loading a combination did. */
export interface ModularComboLoad {
  readonly draft: SetupDraft;
  /** The sets now chosen from it. */
  readonly loaded: readonly string[];
  /** Sets this scenario cannot take here (its own set, a barred pairing, a locked or missing pack). */
  readonly unavailable: readonly string[];
  /** Nemesis sets the combination names that this table cannot take as modular sets (#1559), each with why. */
  readonly nemesisRefused: readonly NemesisComboRefusal[];
  /** Nemesis sets it could take, but the count was already full: one never goes beyond the count, house rule or not. */
  readonly nemesisLeftOver: readonly string[];
  /** Sets it could take, but the count was already full (the house rule is off). */
  readonly leftOver: readonly string[];
  /** Sets the combination did not name, kept in so the count is full (The Hood, loaded with fewer of its sets). */
  readonly filled: readonly string[];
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
 * `draft` with only its modular choice taken from `built`, settled against the scenario's offer once. The sets are
 * added one at a time on a scratch draft, and each step there settles the other setup choices against a selection
 * that is not complete yet (a Gene Pool amount would go to 0 while Infinites is not added back); the player's other
 * choices are judged against the finished selection only.
 */
function withModularChoiceOf(draft: SetupDraft, built: SetupDraft): SetupDraft {
  // Random's record comes from the scratch draft too: a set the combination names is the player's from now on (#1559).
  const { randomAddedSetIds: _record, ...rest } = draft;
  const merged = withHouseModularSetIds(
    {
      ...rest,
      setAsideModularSetIds: built.setAsideModularSetIds,
      extraModularSetIds: built.extraModularSetIds,
      ...(built.randomAddedSetIds?.length ? { randomAddedSetIds: built.randomAddedSetIds } : {}),
    },
    houseModularSetIdsOf(built),
  );
  return setModularSetIds(merged, built.modularSetIds);
}

/**
 * The Hood keeps a fixed number of its own sets in the game and sets the rest aside: the saved sets among its
 * candidates go in first, up to that number (the rest are left over), and any place still open keeps the set the
 * player had in (or, when the player had too few in, the scenario's default), so the game never starts short.
 */
function loadHoodSets(
  draft: SetupDraft,
  scenario: Scenario,
  saved: readonly string[],
): { draft: SetupDraft; loaded: string[]; leftOver: string[]; filled: string[]; cap: number } {
  const candidates = setAsideCandidateIdsFor(scenario);
  const cap = includedCountFor(scenario, candidates.length);
  const loaded: string[] = [];
  const leftOver: string[] = [];
  for (const id of saved) (loaded.length < cap ? loaded : leftOver).push(id);
  if (loaded.length === 0) return { draft, loaded, leftOver, filled: [], cap };
  const kept = effectiveIncludedSetIds(draft, scenario).filter((id) => !loaded.includes(id));
  const included = [...loaded, ...kept.slice(Math.max(0, kept.length - (cap - loaded.length)))].slice(0, cap);
  // The player had fewer in than it keeps (deselected some): the rest come from the default end of the list.
  for (const id of [...candidates].reverse()) {
    if (included.length >= cap) break;
    if (!included.includes(id)) included.push(id);
  }
  const next = setSetAsideModularSetIds(
    draft,
    candidates.filter((id) => !included.includes(id)),
  );
  return { draft: next, loaded, leftOver, filled: included.slice(loaded.length), cap };
}

/**
 * The "Nemesis sets as modular sets" house option at this table (#1559): off, an online room (where the heroes come
 * later), or on with the heroes seated there.
 */
export type NemesisComboContext =
  | { readonly kind: "off" }
  | { readonly kind: "room" }
  | { readonly kind: "on"; readonly seatedIdentityIds: readonly string[] };

/**
 * The draft with its modular sets replaced by `setIds`, each added as a tap on its tile would add it. A fixed count
 * that is already full takes no more (a tap there would swap out an earlier set) unless the house rule lets it add
 * them beyond the count. A nemesis set comes back as one of the counted picks, as Random took it, where the nemesis
 * option is on and the table can take it.
 */
export function loadModularCombo(
  draft: SetupDraft,
  scenario: Scenario,
  cardsById: ReadonlyMap<string, AnyCard>,
  setIds: readonly string[],
  context: ModularPickerContext = {},
  nemesis: NemesisComboContext = { kind: "off" },
): ModularComboLoad {
  const allowMore = context.allowMore === true;
  const noneByCount = picksNoModularSets(scenario) && !(allowMore && houseModularAllowed(scenario));
  const nemesisReason = (id: string): NemesisComboReason | null =>
    nemesis.kind === "on"
      ? nemesisModularProblemAt(
          scenario,
          id,
          cardsById,
          context.scope ?? ALL_OPEN,
          nemesis.seatedIdentityIds,
          draft.villainId,
        )
      : nemesis.kind;
  const nemesisRefused: NemesisComboRefusal[] = [];
  const nemesisLeftOver: string[] = [];
  let range = modularPickRangeFor(scenario, draft.seats.length);
  let next = clearedOf(draft, scenario);
  const offered = new Map(modularSetOptionsFor(next, scenario, cardsById, context).map((o) => [o.id, o]));
  const loaded: string[] = [];
  const unavailable: string[] = [];
  const leftOver: string[] = [];
  let counted = 0;
  let filled: readonly string[] = [];
  let rest = [...new Set(setIds)];
  if (hasSetAsideModularChoice(scenario)) {
    const candidates = new Set(setAsideCandidateIdsFor(scenario));
    const hood = loadHoodSets(
      next,
      scenario,
      rest.filter((id) => candidates.has(id)),
    );
    next = hood.draft;
    loaded.push(...hood.loaded);
    leftOver.push(...hood.leftOver);
    filled = hood.filled;
    // The Hood's count is the sets it keeps in, and a load that names none keeps the player's own.
    counted = hood.loaded.length > 0 ? hood.cap : effectiveIncludedSetIds(next, scenario).length;
    range = { min: hood.cap, max: hood.cap };
    rest = rest.filter((id) => !candidates.has(id));
  }
  for (const id of rest) {
    if (isNemesisSetId(id, context.encounterSets)) {
      const reason = nemesisReason(id);
      if (reason !== null) nemesisRefused.push({ setId: id, reason });
      else if (counted >= range.max) nemesisLeftOver.push(id);
      else {
        next = setModularSetIds(next, [...(next.modularSetIds ?? []), id]);
        loaded.push(id);
        counted += 1;
      }
      continue;
    }
    const option = offered.get(id);
    // A scenario that takes no modular set leaves it out by its count, below, where the house rule's hint belongs.
    const barred = option?.disabledReason != null && !(noneByCount && option.kind === "set");
    if (!option || option.kind === "random" || barred) {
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
    draft: withModularChoiceOf(draft, next),
    loaded,
    unavailable,
    nemesisRefused,
    nemesisLeftOver,
    leftOver,
    filled,
    counted,
    range,
    houseAllowed: houseModularAllowed(scenario),
    pooled: scenario.modularSetPool !== undefined,
  };
}
