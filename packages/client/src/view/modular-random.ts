/**
 * Table setup's Random button for modular sets: a legal set of picks drawn at random from the sets the picker would let
 * the table choose by hand (the scenario's candidates, minus another product's locked sets, barred pairings and the
 * other side's sets). A scenario with its own pool (MojoMania) keeps its Random chip instead, and one that takes no
 * modular set (Breakout) has nothing to draw. The draw only fills the draft's picks: the game log records them, so a
 * replay never draws again.
 *
 * Three opt-in settings change the draw (#1559, each off by default), all through `RandomDrawOptions`:
 * - `thematic` ("Random (thematic)", its own button): the picks lean towards sets that share something with the
 *   scenario (`modular-theme.ts`), a weighting and never a filter.
 * - `extraSet` ("Random extra set"): with "Allow extra modular sets" on, the draw sometimes adds one set beyond the
 *   scenario's number (`RANDOM_EXTRA_SET_CHANCE`), never more; and, less often (`RANDOM_UNCOUNTED_SET_CHANCE`), one of
 *   the sets that never count (Longshot, Hope Summers) where the scenario may take it. With it on, a draw replaces both.
 * - `nemesis` ("Nemesis sets as modular sets", a house option): now and then one counted pick is a hero's nemesis set
 *   (`nemesis-modular-sets.ts`), at most `NEMESIS_DRAW_CAP` of draws.
 *
 * `random` is injected (`Math.random` in the app), so every branch is testable with a fixed sequence.
 */
import type { AnyCard, EncounterSet, Scenario } from "@mc/content";
import { POOL_ENCOUNTER_SETS, currentEncounterSets } from "../content/pool.js";
import { houseModularAllowed, houseModularSetIdsOf, withHouseModularSetIds } from "./house-modular-sets.js";
import { ALL_OPEN, extraSetIsOffered } from "./modular-candidates.js";
import { modularExclusionReason } from "./modular-exclusions.js";
import { modularPickRangeFor, modularSetOptionsFor, type ModularPickerContext } from "./modular-sets.js";
import { modularThemeOf, setTraitsIndex, thematicWeightOf, themedSetOf } from "./modular-theme.js";
import {
  nemesisDrawChance,
  nemesisModularCandidatesFor,
  nemesisSetIdsAmong,
  seatedNemesisSetIdsAmong,
} from "./nemesis-modular-sets.js";
import { setModularSetIds, type SetupDraft } from "./setup-draft.js";
import type { Settings } from "../settings.js";

/** How often "Random extra set" adds one set beyond the scenario's number. */
export const RANDOM_EXTRA_SET_CHANCE = 0.25;
/** How often it adds one of the sets that never count (Longshot, Hope Summers): rarer than a counted extra. */
export const RANDOM_UNCOUNTED_SET_CHANCE = 0.1;

/** The opt-in ways a draw can go (#1559). Absent fields are off: the draw is the plain one. */
export interface RandomDrawOptions {
  /** "Random (thematic)": lean towards sets that share something with the scenario. */
  readonly thematic?: boolean;
  /** The "Random extra set" setting. */
  readonly extraSet?: boolean;
  /** The "Allow extra modular sets" house rule (#761): without it no set beyond the number is added. */
  readonly allowMore?: boolean;
  /** The "Nemesis sets as modular sets" house option. */
  readonly nemesis?: boolean;
  /** The heroes at the table (identity card ids): their nemesis sets are never drawn. */
  readonly seatedIdentityIds?: readonly string[];
}

/** One draw: the counted picks, and what the draw says of the sets beyond them (null: left as they are). */
export interface RandomModularDraw {
  readonly picks: readonly string[];
  /** The set beyond the scenario's number (none or one); null when "Random extra set" is off. */
  readonly house: readonly string[] | null;
  /** The set that never counts (none or one); null when "Random extra set" is off. */
  readonly extras: readonly string[] | null;
}

/** Whether the scenario offers the Random button: it takes modular sets and has no pool of its own. */
export function offersRandomModularSets(scenario: Scenario, playerCount: number): boolean {
  if (scenario.modularSetPool) return false;
  return modularPickRangeFor(scenario, playerCount).max > 0;
}

/** An index into a list of `length`, from `random`'s [0, 1). */
const indexOf = (random: () => number, length: number): number => Math.min(length - 1, Math.floor(random() * length));

/** `count` of `pool`, no repeats, each as likely as the next (the plain draw; one `random()` per pick). */
function uniformDraw(pool: readonly string[], count: number, random: () => number): string[] {
  const picks: string[] = [];
  const left = [...pool];
  while (picks.length < count && left.length > 0) picks.push(left.splice(indexOf(random, left.length), 1)[0]!);
  return picks;
}

/** `count` of `pool`, no repeats, each pick in proportion to its weight (one `random()` per pick). */
export function weightedDraw(
  pool: readonly string[],
  weightOf: (id: string) => number,
  count: number,
  random: () => number,
): string[] {
  const picks: string[] = [];
  const left = pool.map((id) => ({ id, weight: Math.max(0, weightOf(id)) }));
  while (picks.length < count && left.length > 0) {
    const total = left.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = random() * total;
    let at = left.length - 1;
    for (let i = 0; i < left.length; i++) {
      roll -= left[i]!.weight;
      if (roll < 0) {
        at = i;
        break;
      }
    }
    picks.push(left.splice(at, 1)[0]!.id);
  }
  return picks;
}

/** The sets that never count (Longshot, Hope Summers) this scenario may take, as the picker offers them. */
function uncountedExtrasFor(scenario: Scenario, context: ModularPickerContext): readonly string[] {
  const scope = context.scope ?? ALL_OPEN;
  return POOL_ENCOUNTER_SETS.filter(
    (set) =>
      set.extraModular === true &&
      extraSetIsOffered(set, scope) &&
      modularExclusionReason(scenario.id as string, set.id as string, context.exclusions) === null,
  ).map((set) => set.id as string);
}

/**
 * One Random draw, or null when the scenario offers no Random button or has too few candidates. `random` returns a
 * number in [0, 1), like `Math.random`. With no options set this draws exactly as the plain Random always has.
 */
export function randomModularDraw(
  draft: SetupDraft,
  scenario: Scenario,
  cardsById: ReadonlyMap<string, AnyCard>,
  random: () => number = Math.random,
  context: ModularPickerContext = {},
  options: RandomDrawOptions = {},
): RandomModularDraw | null {
  const playerCount = draft.seats.length;
  if (!offersRandomModularSets(scenario, playerCount)) return null;
  const count = modularPickRangeFor(scenario, playerCount).max;
  // With nothing chosen no tile is held back by the cap, so every disabled tile is one the table may never pick. A set
  // already added beyond the count stays where it is unless this draw replaces those too, so it is not drawn again.
  const kept = options.extraSet ? [] : houseModularSetIdsOf(draft);
  const pool = modularSetOptionsFor(setModularSetIds(draft, []), scenario, cardsById, context)
    .filter((option) => option.kind === "set" && option.disabledReason === null && !kept.includes(option.id))
    .map((option) => option.id);
  if (pool.length < count) return null;

  const encounterSets: readonly EncounterSet[] = context.encounterSets ?? currentEncounterSets();
  let weightOf: ((id: string) => number) | null = null;
  if (options.thematic) {
    const theme = modularThemeOf(scenario, cardsById);
    const traits = setTraitsIndex(cardsById);
    const setsById = new Map(encounterSets.map((set) => [set.id as string, set]));
    weightOf = (id) => {
      const set = setsById.get(id);
      return set ? thematicWeightOf(themedSetOf(set, traits), theme) : 1;
    };
  }
  const draw = (from: readonly string[], n: number): string[] =>
    weightOf ? weightedDraw(from, weightOf, n, random) : uniformDraw(from, n, random);

  const picks = draw(pool, count);

  // Now and then one counted pick is a hero's nemesis set (the house option), never more than one.
  if (options.nemesis && picks.length > 0) {
    const nemesis = nemesisModularCandidatesFor(
      scenario,
      cardsById,
      context.scope ?? ALL_OPEN,
      options.seatedIdentityIds ?? [],
      encounterSets,
    );
    if (random() < nemesisDrawChance(nemesis.length, pool.length))
      picks[picks.length - 1] = nemesis[indexOf(random, nemesis.length)]!;
  }

  if (!options.extraSet) return { picks, house: null, extras: null };
  // One set beyond the number at most, and only with the house rule on where the scenario takes one.
  let house: string[] = [];
  if (options.allowMore && houseModularAllowed(scenario) && random() < RANDOM_EXTRA_SET_CHANCE) {
    const rest = pool.filter((id) => !picks.includes(id));
    house = draw(rest, 1);
  }
  // A set that never counts, rarer, where it is legal at this scenario.
  let extras: string[] = [];
  const uncounted = uncountedExtrasFor(scenario, context);
  if (uncounted.length > 0 && random() < RANDOM_UNCOUNTED_SET_CHANCE)
    extras = [uncounted[indexOf(random, uncounted.length)]!];
  return { picks, house, extras };
}

/**
 * `count` sets drawn without repeats from the sets the table could pick by hand, or null when the scenario offers no
 * Random button or has too few candidates. `random` returns a number in [0, 1), like `Math.random`.
 */
export function randomModularSetIds(
  draft: SetupDraft,
  scenario: Scenario,
  cardsById: ReadonlyMap<string, AnyCard>,
  random: () => number = Math.random,
  context: ModularPickerContext = {},
  options: RandomDrawOptions = {},
): readonly string[] | null {
  return randomModularDraw(draft, scenario, cardsById, random, context, options)?.picks ?? null;
}

/**
 * How Random draws from the settings (#1559): the extra set and nemesis options as set, the heroes at the table. In an
 * online room (`inRoom`) the players bring their heroes after setup, so a nemesis set could turn out to be a seated
 * hero's own: no nemesis set is drawn there.
 */
export function randomDrawOptionsOf(
  settings: Pick<Settings, "randomExtraModularSet" | "allowExtraModularSets" | "nemesisModularSets">,
  seatedIdentityIds: readonly string[],
  inRoom: boolean,
): RandomDrawOptions {
  return {
    extraSet: settings.randomExtraModularSet,
    allowMore: settings.allowExtraModularSets,
    nemesis: settings.nemesisModularSets && !inRoom,
    seatedIdentityIds,
  };
}

/**
 * The draft without the nemesis sets among its picks: all of them (the option turned off, or an online room, where the
 * heroes come later) or, given `seatedIdentityIds`, only those of the heroes at the table. The same draft when none go.
 */
export function withoutNemesisModularSets(draft: SetupDraft, seatedIdentityIds?: readonly string[]): SetupDraft {
  const picks = draft.modularSetIds;
  if (!picks) return draft;
  const nemesis = seatedIdentityIds ? seatedNemesisSetIdsAmong(picks, seatedIdentityIds) : nemesisSetIdsAmong(picks);
  return nemesis.length === 0
    ? draft
    : setModularSetIds(
        draft,
        picks.filter((id) => !nemesis.includes(id)),
      );
}

/** The draft with its modular picks replaced by a random draw, or unchanged when the scenario offers no draw. */
export function withRandomModularSets(
  draft: SetupDraft,
  scenario: Scenario,
  cardsById: ReadonlyMap<string, AnyCard>,
  random: () => number = Math.random,
  context: ModularPickerContext = {},
  options: RandomDrawOptions = {},
): SetupDraft {
  const drawn = randomModularDraw(draft, scenario, cardsById, random, context, options);
  if (!drawn) return draft;
  let next = setModularSetIds(draft, drawn.picks);
  if (drawn.house !== null) next = withHouseModularSetIds(next, drawn.house);
  if (drawn.extras !== null) next = { ...next, extraModularSetIds: drawn.extras };
  return next;
}
