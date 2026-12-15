/**
 * Custom content in a game (docs/custom-content-packs.md §5, §11.9): a pack's scenarios and modular encounter sets
 * played beside the base game's. The playable builders know only the base pool, so this is the one seam that takes a
 * pack's cards, encounter sets and scenario records as arguments:
 *
 * - **A pack scenario** is built generically from its `Scenario` record, the way `coreScenario` builds a Core one: the
 *   villain's stages, the main scheme, the scenario's own sets, the picked modular sets, the Standard (and Expert) set,
 *   each hero's obligation and nemesis set. A pack scenario may use only the plain fields, `setAsideCardIds` and
 *   `setAsideModularSetCount` (`CUSTOM_SCENARIO_FIELDS`);
 *   anything a printed scenario needs a hand-written builder for (several villains, a set-aside deck, a villain choice)
 *   is refused by `customScenarioProblems` rather than built wrong.
 * - **A pack modular set at a base scenario** is added to the base builder's own game: the base picks go through
 *   `playableScenario` unchanged, and the pack set's cards are shuffled in on top of them, counted as one of the
 *   scenario's modular sets (RRG 1.8 "Modular Encounter Set", p. 29: a modular set is "added to a scenario ... as an
 *   entire set").
 *
 * Base behaviour is untouched: with no custom content `playableScenarioWithCustom` is `playableScenario`.
 */
import {
  PLAYABLE_CARDS,
  WAVE10_SCENARIOS,
  WAVE11_SCENARIOS,
  autoIncludedSetsOf,
  difficultyEncounterSetIds,
  difficultyOf,
  setAsideModularSetCountFor,
  type AnyCard,
  type CardId,
  type EncounterSet,
  type MainSchemeModularSets,
  type Scenario,
} from "@mc/content";
import { createRng, shuffle, type GameSetupConfig } from "@mc/engine";
import {
  encounterCardsOf,
  modularSetContents,
  modularSetupCardIds,
  resolveModes,
  setSeparateDecks,
  withModularSetContents,
} from "../core/setup.js";
import {
  PLAYABLE_ENCOUNTER_SETS,
  PLAYABLE_SCENARIO_RECORDS,
  checkModularPickCount,
  chosenModularSetIds,
  extraModularCardIds,
  modularPickCountProblem,
  modularPickProblem,
} from "../modular-pool.js";
import { encounterSetAside, revealCard, selectCards } from "../dsl/effects.js";
import { chosen, query } from "../dsl/values.js";
import { playableScenario, playableStarterDeckSetup, type PlayableScenarioOptions } from "./index.js";
import { checkPlayableDifficultySets, setupVariantsFor, skirmishOffer } from "./scenario-options.js";
import { UNSCRIPTED_ENCOUNTER_SET_IDS } from "./unscripted.js";

/**
 * The house rule's sets (#761) at a scenario of the custom path, checked as a counted pick is (`customModularPickProblem`,
 * which includes `modularPickProblem`) with only the count relaxed: not twice, not already dealt (`dealt`), not gated.
 */
function checkHouseSets(
  scenario: Scenario,
  ids: readonly string[],
  dealt: ReadonlySet<string>,
  custom: CustomContent,
): void {
  if (new Set(ids).size !== ids.length) throw new Error(`${scenario.name}: a house modular set is added twice`);
  for (const id of ids) {
    if (UNSCRIPTED_ENCOUNTER_SET_IDS.has(id)) throw new Error(`${scenario.name}: ${id} is not playable yet`);
    if (dealt.has(id)) throw new Error(`${scenario.name}: ${id} is already in the game`);
    const problem = customModularPickProblem(scenario, id, custom);
    if (problem) throw new Error(`${scenario.name}: ${problem}`);
  }
}

/** What a game takes from custom packs: their cards, encounter sets and scenario records, whole. */
export interface CustomContent {
  readonly cards: readonly AnyCard[];
  readonly encounterSets: readonly EncounterSet[];
  readonly scenarios: readonly Scenario[];
}

/** The fields a pack's `Scenario` record may carry. Everything else needs a builder only the base game has. */
export const CUSTOM_SCENARIO_FIELDS: ReadonlySet<string> = new Set([
  "id",
  "name",
  "packCode",
  "villainCardId",
  "mainSchemeCardId",
  "encounterSetIds",
  "recommendedModularSetIds",
  "standardEncounterSetIds",
  "expertEncounterSetIds",
  "villainStages",
  "modularSetCount",
  "modularSetCountRange",
  "setAsideCardIds",
  // Modular sets set aside at setup for the scenario's own cards to call on (The Rose's mini-boss set): the picks are
  // `PlayableScenarioOptions.setAsideModularSetIds`, or seeded random modular choices when the seat gives none.
  "setAsideModularSetCount",
  // The authors' default for those picks (#943), used when the seat gives none; random only when it is absent.
  "recommendedSetAsideModularSetIds",
  // Decks the scenario's own text creates ("set aside the four environment cards ... to create the Stabilized Powers
  // deck", `buildScenarioDeck`): each starts empty in `GameSetupConfig.scenarioDecks` (#1191).
  "separateDecks",
  // Optional setup variants with their own villain stage range, e.g. Doom Mode (#1194): `setupVariantsFor`.
  "setupVariants",
  // Modular sets set aside with a main scheme, shuffled in by its When Revealed (#1193).
  "mainSchemeModularSets",
]);

/** The base pool with custom cards added; a custom card that reuses a base id is an error, never an override. */
function widenedPool(base: readonly AnyCard[], custom: CustomContent): readonly AnyCard[] {
  if (custom.cards.length === 0) return base;
  const known = new Set(base.map((card) => card.id as string));
  for (const card of custom.cards)
    if (known.has(card.id as string)) throw new Error(`custom card ${card.id} is already in the card pool`);
  return [...base, ...custom.cards];
}

const baseScenarioIds: ReadonlySet<string> = new Set(
  [...PLAYABLE_SCENARIO_RECORDS, ...WAVE10_SCENARIOS, ...WAVE11_SCENARIOS].map((scenario) => scenario.id as string),
);
const baseSetIds: ReadonlySet<string> = new Set([
  ...PLAYABLE_ENCOUNTER_SETS.map((set) => set.id as string),
  ...PLAYABLE_CARDS.flatMap((card) => ("encounterSetIds" in card ? (card.encounterSetIds as readonly string[]) : [])),
]);

/** Whether `id` is a base-game scenario id: a pack's scenario may never take it (the base game always wins). */
export const isBaseScenarioId = (id: string): boolean => baseScenarioIds.has(id);
/** Whether `id` is a base-game encounter set id: a pack's set may never take it. */
export const isBaseEncounterSetId = (id: string): boolean => baseSetIds.has(id);

/**
 * Why `custom` cannot join a game as it stands: a scenario or set whose id is a base id or is used twice (two packs
 * whose ids meet, `foo`'s `foo-bar-x` and `foo-bar`'s). Base content is never shadowed and never merged.
 */
export function customContentProblems(custom: CustomContent): readonly string[] {
  const problems: string[] = [];
  const once = (kind: string, ids: readonly string[], isBase: (id: string) => boolean): void => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (isBase(id)) problems.push(`${kind} id "${id}" is a base-game id`);
      else if (seen.has(id)) problems.push(`${kind} id "${id}" is used by two packs`);
      seen.add(id);
    }
  };
  once(
    "scenario",
    custom.scenarios.map((scenario) => scenario.id as string),
    isBaseScenarioId,
  );
  once(
    "encounter set",
    custom.encounterSets.map((set) => set.id as string),
    isBaseEncounterSetId,
  );
  // `EncounterSet.setAsideCardIds` (#1238): cards of the packs (a required pack's included), never a card a scenario's
  // own fields place. Which pack each belongs to is the pack validator's check (it knows `requires.packs`).
  for (const set of custom.encounterSets) {
    const seen = new Set<string>();
    for (const id of set.setAsideCardIds ?? []) {
      const card = custom.cards.find((candidate) => candidate.id === id);
      if (seen.has(id)) problems.push(`encounter set ${set.id}: setAsideCardIds lists "${id}" twice`);
      seen.add(id);
      if (!card) problems.push(`encounter set ${set.id}: setAsideCardIds "${id}" is not a card of a pack`);
      else if (card.type === "villain" || card.type === "main_scheme" || card.type === "evidence")
        problems.push(`encounter set ${set.id}: setAsideCardIds "${id}" is a ${card.type}, which a scenario places`);
      else if ("encounterSetIds" in card && !(card.encounterSetIds as readonly string[]).includes(set.id as string))
        problems.push(`encounter set ${set.id}: setAsideCardIds "${id}" belongs to another encounter set`);
    }
  }
  return problems;
}

const allSets = (custom: CustomContent): readonly EncounterSet[] => [
  ...PLAYABLE_ENCOUNTER_SETS,
  ...custom.encounterSets,
];

/** Ids of the sets that hold a villain or main scheme card in `pool`: they belong to the scenario those cards name. */
function scenarioSpecificSetIds(pool: readonly AnyCard[]): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const card of pool)
    if ("encounterSetIds" in card && (card.type === "villain" || card.type === "main_scheme"))
      for (const id of card.encounterSetIds as readonly string[]) ids.add(id);
  return ids;
}

/** Why custom set `id` cannot be a modular pick at `scenario`, or null when it can. */
export function customModularPickProblem(scenario: Scenario, id: string, custom: CustomContent): string | null {
  const problem = modularPickProblem(scenario, id, allSets(custom));
  if (problem) return problem;
  // RRG 1.8 "Standard Set" (p. 40) and "Expert Set" (p. 19): a scenario's Standard or Expert set, a pack's included,
  // is never a modular choice, at that scenario or at any other.
  if (
    [scenario, ...custom.scenarios].some((s) =>
      [...s.standardEncounterSetIds, ...s.expertEncounterSetIds].includes(id as never),
    )
  )
    return `${id} is a Standard or Expert set, never a modular choice (RRG pp. 40, 19)`;
  // `modularPickProblem` knows the base pool's scenario-specific sets only; a custom scenario's own set is one too.
  const pool = [...PLAYABLE_CARDS, ...custom.cards];
  if (scenarioSpecificSetIds(pool).has(id)) return `${id} belongs to another scenario`;
  const hasCards = pool.some(
    (card) => "encounterSetIds" in card && (card.encounterSetIds as readonly string[]).includes(id),
  );
  return hasCards ? null : `${id} has no cards`;
}

/** The custom encounter sets `scenario` (a base or custom scenario record) may take as a modular pick. */
export function customModularSetChoices(scenario: Scenario, custom: CustomContent): readonly EncounterSet[] {
  return custom.encounterSets.filter((set) => customModularPickProblem(scenario, set.id, custom) === null);
}

/**
 * Why a pack's scenario record cannot be played, as plain sentences (empty when it can): a field a pack scenario may
 * not use, a villain or main scheme that is not one, a stage the villain lacks, a set nobody has, a set with no cards.
 */
export function customScenarioProblems(scenario: Scenario, custom: CustomContent): readonly string[] {
  const problems: string[] = [];
  for (const key of Object.keys(scenario))
    if (!CUSTOM_SCENARIO_FIELDS.has(key)) problems.push(`field "${key}" is not available to a pack scenario yet`);
  const pool = [...PLAYABLE_CARDS, ...custom.cards];
  const sets = allSets(custom);
  const range = (value: unknown): value is readonly [number, number] =>
    Array.isArray(value) && value.length === 2 && value.every(Number.isSafeInteger) && value[0] <= value[1];
  for (const mode of ["standard", "expert"] as const)
    if (!range(scenario.villainStages?.[mode]))
      problems.push(`villainStages.${mode} must be [first stage, last stage] with first at most last`);
  if (!scenario.standardEncounterSetIds?.length)
    problems.push("standardEncounterSetIds is empty: a scenario needs a Standard set (RRG 1.8 p. 40)");
  const villain = pool.find((card) => card.id === scenario.villainCardId);
  if (!villain) problems.push(`villain ${scenario.villainCardId} is in neither the pack nor the base game`);
  else if (villain.type !== "villain") problems.push(`${scenario.villainCardId} is not a villain card`);
  else {
    const stages = new Set(villain.sides[0]?.stages.map((stage) => stage.stageNumber) ?? []);
    for (const mode of ["standard", "expert"] as const) {
      if (!range(scenario.villainStages?.[mode])) continue;
      const [first, last] = scenario.villainStages[mode];
      const ends = first === last ? [first] : [first, last];
      const missingEnds = ends.filter((stage) => !stages.has(stage));
      for (const stage of missingEnds) problems.push(`the villain has no stage ${stage} (needed in ${mode} mode)`);
      if (missingEnds.length > 0) continue;
      // Every stage from first to last, not only the two ends: skirmish offers each one as a version (`skirmishOffer`).
      // The work is bounded by the villain's own stages: a span wider than the villain has stages is a gap at once.
      const span = last - first + 1;
      if (span > stages.size) {
        problems.push(`the villain lacks a stage between ${first} and ${last} (needed in ${mode} mode)`);
        continue;
      }
      for (let stage = first + 1; stage < last; stage++)
        if (!stages.has(stage)) problems.push(`the villain has no stage ${stage} (needed in ${mode} mode)`);
    }
  }
  problems.push(...setupVariantProblems(scenario, pool));
  problems.push(...mainSchemeModularSetProblems(scenario, pool, sets, custom));
  const scheme = pool.find((card) => card.id === scenario.mainSchemeCardId);
  if (!scheme) problems.push(`main scheme ${scenario.mainSchemeCardId} is in neither the pack nor the base game`);
  else if (scheme.type !== "main_scheme") problems.push(`${scenario.mainSchemeCardId} is not a main scheme card`);
  const named: [string, readonly string[] | undefined][] = [
    ["encounterSetIds", scenario.encounterSetIds],
    ["standardEncounterSetIds", scenario.standardEncounterSetIds],
    ["expertEncounterSetIds", scenario.expertEncounterSetIds],
    ["recommendedModularSetIds", scenario.recommendedModularSetIds],
  ];
  for (const [field, ids] of named) {
    for (const id of ids ?? []) {
      if (!sets.some((set) => set.id === id))
        problems.push(`${field}: "${id}" is in neither the pack nor the base game`);
      else if (field !== "recommendedModularSetIds") {
        const set = sets.find((candidate) => candidate.id === id)!;
        const expected =
          field === "standardEncounterSetIds" ? "standard" : field === "expertEncounterSetIds" ? "expert" : undefined;
        if (expected && set.classification !== expected)
          problems.push(`${field}: "${id}" needs classification "${expected}" (RRG 1.8 pp. 40, 19)`);
        if (field === "encounterSetIds" && (set.nemesisOfIdentityId !== undefined || set.campaignSpecific))
          problems.push(`${field}: "${id}" is a nemesis or campaign set, never a scenario's own set`);
        // A Standard or Expert set among the scenario's own sets would be dealt even when Standard II / III or
        // Expert II replaces it: it belongs in standardEncounterSetIds or expertEncounterSetIds only (#786).
        if (field === "encounterSetIds" && (set.classification === "standard" || set.classification === "expert"))
          problems.push(
            `${field}: "${id}" is a ${set.classification} set; list it in ${set.classification}EncounterSetIds`,
          );
        try {
          encounterCardsOf([id], pool);
        } catch {
          problems.push(`${field}: "${id}" has no cards to deal`);
        }
      }
    }
  }
  for (const id of scenario.recommendedModularSetIds ?? []) {
    if (!sets.some((set) => set.id === id)) continue;
    const problem = customModularPickProblem(scenario, id, custom);
    if (problem) problems.push(`recommendedModularSetIds: ${problem}`);
  }
  // `setAsideCardIds`: cards the scenario's Setup sets aside, out of play (RRG 1.8 "Set Aside", p. 39). A card must
  // belong to one of the scenario's own sets (or its Standard or Expert set), so it is dealt out of the deck it would
  // otherwise sit in and not conjured from outside the game.
  const setAside = scenario.setAsideCardIds;
  if (setAside !== undefined) {
    const own = new Set<string>([
      ...scenario.encounterSetIds,
      ...scenario.standardEncounterSetIds,
      ...scenario.expertEncounterSetIds,
    ]);
    const seen = new Set<string>();
    for (const id of setAside) {
      if (seen.has(id)) problems.push(`setAsideCardIds: "${id}" is listed twice`);
      seen.add(id);
      const card = pool.find((candidate) => candidate.id === id);
      if (!card) problems.push(`setAsideCardIds: "${id}" is in neither the pack nor the base game`);
      else if (card.type === "villain" || card.type === "main_scheme" || card.type === "evidence")
        problems.push(`setAsideCardIds: "${id}" is a ${card.type}, which a scenario's own fields place`);
      // A card with no encounter set (a required pack's player card, the Franklin Richards ally; #1238) is set aside as
      // it is. This run-time check is looser on purpose (any pack's card): `mc-pack validate` limits it to the pack's
      // own cards and those of the packs it requires.
      else if (
        "encounterSetIds" in card &&
        !(card.encounterSetIds as readonly string[]).some((setId) => own.has(setId))
      )
        problems.push(`setAsideCardIds: "${id}" is not a card of the scenario's own, Standard or Expert sets`);
      else if (!("encounterSetIds" in card) && !custom.cards.some((candidate) => candidate.id === id))
        problems.push(`setAsideCardIds: "${id}" is a base-game card with no encounter set, not one of a pack`);
    }
  }
  // `separateDecks`: the shape is `validateScenario`'s; here, the names of cards and sets that must exist, and a name a
  // base set's deck (the Infinity Stones) does not already use, which the engine would refuse as listed twice.
  const baseDeckNames = new Set(PLAYABLE_ENCOUNTER_SETS.flatMap((set) => (set.separateDecks ?? []).map((d) => d.name)));
  for (const deck of scenario.separateDecks ?? []) {
    if (baseDeckNames.has(deck.name)) problems.push(`separateDecks: "${deck.name}" is the name of a base-game deck`);
    for (const id of deck.contents.cardIds ?? [])
      if (!pool.some((card) => card.id === id))
        problems.push(`separateDecks ${deck.name}: card "${id}" is in neither the pack nor the base game`);
    for (const id of [...(deck.contents.encounterSetIds ?? []), ...(deck.contents.wholeEncounterSetIds ?? [])])
      if (!sets.some((set) => set.id === id))
        problems.push(`separateDecks ${deck.name}: set "${id}" is in neither the pack nor the base game`);
  }
  const count = modularPickCountProblem(scenario, scenario.recommendedModularSetIds?.length ?? 0);
  if (count) problems.push(`recommendedModularSetIds: ${count}`);
  problems.push(...recommendedSetAsideProblems(scenario, sets, custom));
  return problems;
}

/**
 * `Scenario.mainSchemeModularSets` (#1193) against the cards and sets: the scheme is a main scheme, every set could be a
 * modular pick at this scenario and is not also shuffled in, and a fixed set is not another entry's or an option's.
 */
function mainSchemeModularSetProblems(
  scenario: Scenario,
  pool: readonly AnyCard[],
  sets: readonly EncounterSet[],
  custom: CustomContent,
): readonly string[] {
  const problems: string[] = [];
  // A scenarioBound set belongs to the scenarios that name it, and a main scheme of this scenario setting it aside names
  // it, which makes this scenario one of its owners as `encounterSetIds` would (#1256): it is judged here as if unbound,
  // so every other check still applies.
  const unbound: CustomContent = {
    ...custom,
    encounterSets: custom.encounterSets.map(({ scenarioBound: _bound, ...set }) => set),
  };
  const entries = Array.isArray(scenario.mainSchemeModularSets) ? scenario.mainSchemeModularSets : [];
  const shuffled = new Set<string>(scenario.recommendedModularSetIds ?? []);
  const always = new Set<string>();
  const optional = new Set<string>();
  for (const entry of entries) {
    const at = `mainSchemeModularSets ${entry.mainSchemeCardId}`;
    const card = pool.find((candidate) => candidate.id === entry.mainSchemeCardId);
    // Or a stage of one: schemes modelled as named stages of one card (#1192) each set their own sets aside.
    const stageOf = pool.find(
      (candidate) =>
        candidate.type === "main_scheme" &&
        candidate.stages.some((stage) => stage.printedCardId === entry.mainSchemeCardId),
    );
    if (!card && !stageOf)
      problems.push(`${at}: the main scheme or main scheme stage is in neither the pack nor the base game`);
    else if (card && card.type !== "main_scheme")
      problems.push(`${at}: ${entry.mainSchemeCardId} is not a main scheme card or stage`);
    for (const id of entry.always ?? []) {
      if (always.has(id)) problems.push(`${at}: "${id}" is set aside with two main schemes`);
      always.add(id);
    }
    for (const option of entry.choices ?? []) {
      for (const [i, id] of option.entries())
        if (option.indexOf(id) === i && option.lastIndexOf(id) !== i)
          problems.push(`${at}: an option lists "${id}" twice`);
      for (const id of option) optional.add(id);
    }
    for (const id of [...(entry.always ?? []), ...(entry.choices ?? []).flat()]) {
      if (!sets.some((set) => set.id === id)) problems.push(`${at}: "${id}" is in neither the pack nor the base game`);
      else {
        const problem = customModularPickProblem(scenario, id, unbound);
        if (problem) problems.push(`${at}: ${problem}`);
      }
      if (shuffled.has(id)) problems.push(`${at}: "${id}" is also shuffled in (recommendedModularSetIds)`);
    }
  }
  for (const id of always)
    if (optional.has(id)) problems.push(`mainSchemeModularSets: "${id}" is both fixed and an option`);
  if (problems.length === 0) {
    const unsatisfiable = mainSchemeAssignmentProblem(entries);
    if (unsatisfiable) problems.push(`mainSchemeModularSets: ${unsatisfiable}`);
  }
  return problems;
}

/**
 * The sets a game sets aside with their main schemes (`Scenario.mainSchemeModularSets`, #1193), each bound to its scheme:
 * the fixed ones, then the option taken at each `choices` (the seat's, else `recommendedChoice`, else seeded random).
 */
function mainSchemeBoundSets(
  scenario: Scenario,
  options: PlayableScenarioOptions,
): readonly { readonly encounterSetId: string; readonly boundTo: CardId }[] {
  const entries = scenario.mainSchemeModularSets ?? [];
  const taken = new Set<string>();
  for (const entry of entries)
    for (const id of entry.always ?? []) {
      if (taken.has(id)) throw new Error(`${scenario.name}: a modular set is set aside with two main schemes`);
      taken.add(id);
    }
  // The candidate options per entry, in the order tried: the one fixed pick (the seat's, else the booklet's), else every
  // option in a seeded order (the first stable draw per seed, as before; later ones are only reached on a conflict).
  const candidates = new Map<number, readonly number[]>();
  for (const [index, entry] of entries.entries()) {
    const choices = entry.choices;
    if (!choices) continue;
    const asked = options.mainSchemeModularChoices?.[entry.mainSchemeCardId];
    if (asked !== undefined && !(Number.isInteger(asked) && asked >= 0 && asked < choices.length))
      throw new Error(`${scenario.name}: ${entry.mainSchemeCardId} has no option ${asked}`);
    const fixed = asked ?? entry.recommendedChoice;
    candidates.set(
      index,
      fixed !== undefined
        ? [fixed]
        : shuffle(
            choices.map((_, i) => i),
            createRng(options.seed + 100 + index),
          )[0]!,
    );
  }
  const picks = solveMainSchemeSets(entries, (index) => candidates.get(index) ?? []);
  if (!picks) {
    // Name the seat-picked (or booklet-fixed) entries whose options clash with another's fixed or always sets.
    const fixedIds = (index: number): readonly string[] => {
      const entry = entries[index]!;
      const pick = candidates.get(index);
      return entry.choices && pick?.length === 1 ? entry.choices[pick[0]!]! : [];
    };
    const clashing = entries.filter((entry, index) =>
      fixedIds(index).some((id) =>
        entries.some(
          (other, otherIndex) =>
            otherIndex !== index &&
            ((fixedIds(otherIndex) as readonly string[]).includes(id) ||
              (other.always as readonly string[] | undefined)?.includes(id)),
        ),
      ),
    );
    throw new Error(
      `${scenario.name}: a modular set is set aside with two main schemes${clashing.length > 0 ? ` (the chosen options of ${clashing.map((entry) => entry.mainSchemeCardId).join(", ")} share a set)` : ""}`,
    );
  }
  const out: { encounterSetId: string; boundTo: CardId }[] = [];
  for (const [index, entry] of entries.entries()) {
    for (const id of entry.always ?? []) out.push({ encounterSetId: id, boundTo: entry.mainSchemeCardId });
    const pick = picks.get(index);
    if (pick !== undefined)
      for (const id of entry.choices![pick]!) out.push({ encounterSetId: id, boundTo: entry.mainSchemeCardId });
  }
  return out;
}

/**
 * The one assignment search for `Scenario.mainSchemeModularSets`: a pick for each entry with `choices` (its index, by
 * entry index) so that no modular set is set aside with two main schemes, the fixed `always` sets included, or null when
 * there is none. `candidatesOf` gives the option indices to try for an entry, in order: a pinned pick is one index, a free
 * entry every index (a seeded order at setup). Deterministic: the first assignment in candidate order wins. An option that
 * lists a set twice is never taken.
 */
export function solveMainSchemeSets(
  entries: readonly MainSchemeModularSets[],
  candidatesOf: (index: number) => readonly number[],
): ReadonlyMap<number, number> | null {
  const picks = new Map<number, number>();
  const taken = new Set<string>();
  for (const entry of entries)
    for (const id of entry.always ?? []) {
      if (taken.has(id)) return null;
      taken.add(id);
    }
  const solve = (index: number, used: ReadonlySet<string>): boolean => {
    if (index >= entries.length) return true;
    const choices = entries[index]!.choices;
    if (!choices) return solve(index + 1, used);
    for (const pick of candidatesOf(index)) {
      const ids = choices[pick];
      if (!ids || new Set(ids).size !== ids.length || ids.some((id) => used.has(id))) continue;
      picks.set(index, pick);
      if (solve(index + 1, new Set([...used, ...ids]))) return true;
    }
    picks.delete(index);
    return false;
  };
  return solve(0, taken) ? picks : null;
}

/** Whether the entries can each take an option without two main schemes sharing a set (`recommendedChoice` kept where given). */
function mainSchemeAssignmentProblem(entries: readonly MainSchemeModularSets[]): string | undefined {
  const picks = solveMainSchemeSets(entries, (index) => {
    const entry = entries[index]!;
    return entry.recommendedChoice === undefined ? entry.choices!.map((_, i) => i) : [entry.recommendedChoice];
  });
  if (picks) return undefined;
  const owners = new Map<string, Set<string>>();
  for (const entry of entries)
    for (const id of [...(entry.always ?? []), ...(entry.choices ?? []).flat()])
      owners.set(id, (owners.get(id) ?? new Set()).add(entry.mainSchemeCardId));
  const shared = [...owners].filter(([, schemes]) => schemes.size > 1);
  const detail = shared.map(([id, schemes]) => `"${id}" (${[...schemes].join(", ")})`).join(", ");
  return `no choice of options keeps every modular set with only one main scheme${detail ? `: shared sets ${detail}` : ""}`;
}

/**
 * `Scenario.setupVariants` (#1194) against the cards: each variant's stages exist on the villain (every one from first to
 * last, as skirmish offers them) and its card to reveal is a card the scenario's setup may set aside, as
 * `setAsideCardIds` allows. The shape is `validateScenario`'s.
 */
function setupVariantProblems(scenario: Scenario, pool: readonly AnyCard[]): readonly string[] {
  const problems: string[] = [];
  const villain = pool.find((card) => card.id === scenario.villainCardId);
  const stages =
    villain?.type === "villain" ? new Set(villain.sides[0]?.stages.map((stage) => stage.stageNumber) ?? []) : null;
  for (const variant of Array.isArray(scenario.setupVariants) ? scenario.setupVariants : []) {
    const at = `setupVariants ${variant.id}`;
    const [first, last] = variant.villainStages ?? [];
    if (stages && Number.isSafeInteger(first) && Number.isSafeInteger(last) && first <= last)
      for (let stage = first; stage <= Math.min(last, first + stages.size); stage++)
        if (!stages.has(stage)) problems.push(`${at}: the villain has no stage ${stage}`);
    if (variant.revealCardId === undefined) continue;
    const card = pool.find((candidate) => candidate.id === variant.revealCardId);
    if (!card) problems.push(`${at}: revealCardId "${variant.revealCardId}" is in neither the pack nor the base game`);
    else if (card.type === "villain" || card.type === "main_scheme" || card.type === "evidence")
      problems.push(
        `${at}: revealCardId "${variant.revealCardId}" is a ${card.type}, which a scenario's own fields place`,
      );
  }
  return problems;
}

/** `recommendedSetAsideModularSetIds` (#943): exactly the fixed set-aside count, each a modular pick, none shuffled in. */
function recommendedSetAsideProblems(
  scenario: Scenario,
  sets: readonly EncounterSet[],
  custom: CustomContent,
): readonly string[] {
  const ids = scenario.recommendedSetAsideModularSetIds;
  if (ids === undefined) return [];
  const field = "recommendedSetAsideModularSetIds";
  const problems: string[] = [];
  const count = scenario.setAsideModularSetCount;
  if (typeof count !== "number") problems.push(`${field}: needs a whole-number setAsideModularSetCount`);
  else if (ids.length !== count) problems.push(`${field}: lists ${ids.length} sets, but ${count} are set aside`);
  if (new Set(ids).size !== ids.length) problems.push(`${field}: lists a set twice`);
  for (const id of ids) {
    if (!sets.some((set) => set.id === id)) problems.push(`${field}: "${id}" is not an encounter set`);
    else if ((scenario.recommendedModularSetIds as readonly string[]).includes(id))
      problems.push(`${field}: "${id}" is also shuffled in`);
    else {
      const problem = customModularPickProblem(scenario, id, custom);
      if (problem) problems.push(`${field}: ${problem}`);
    }
  }
  return problems;
}

/**
 * The modular sets a pack scenario sets aside (`Scenario.setAsideModularSetCount`): the seat's picks when given, checked
 * as modular picks (`customModularPickProblem`, as a shuffled-in pick is: never another scenario's own set, a Standard or
 * Expert set, or a set with no cards) and kept apart from the shuffled-in ones; otherwise the scenario's
 * `recommendedSetAsideModularSetIds` when none of them is shuffled in; otherwise seeded random choices among the sets
 * that pass the same check (a generic pack scenario has no restricted pool to draw from).
 */
function customSetAsideModularSetIds(
  scenario: Scenario,
  options: PlayableScenarioOptions,
  modular: readonly string[],
  sets: readonly EncounterSet[],
  custom: CustomContent,
): readonly string[] {
  const count = setAsideModularSetCountFor(scenario, options.players.length);
  if (count === 0) return [];
  const picks = options.setAsideModularSetIds;
  if (picks) {
    if (picks.length !== count) throw new Error(`${scenario.name}: expected ${count} set-aside modular sets`);
    if (new Set(picks).size !== picks.length) throw new Error(`${scenario.name}: a set-aside set is chosen twice`);
    for (const id of picks) {
      const problem = customModularPickProblem(scenario, id, custom);
      if (problem) throw new Error(`${scenario.name}: ${id} cannot be set aside (${problem})`);
      if (modular.includes(id)) throw new Error(`${scenario.name}: ${id} is both shuffled in and set aside`);
    }
    return picks;
  }
  // The authors' default (#943), unless a set of it is shuffled in this game (the table picked it as a modular set).
  const recommended = (scenario.recommendedSetAsideModularSetIds ?? []) as readonly string[];
  if (recommended.length === count && !recommended.some((id) => modular.includes(id))) return recommended;
  const candidates = sets
    .map((set) => set.id as string)
    .filter((id) => !modular.includes(id) && customModularPickProblem(scenario, id, custom) === null);
  if (candidates.length < count) throw new Error(`${scenario.name}: not enough modular sets to set ${count} aside`);
  const [shuffled] = shuffle(candidates, createRng(options.seed + 1));
  return shuffled.slice(0, count);
}

/** A custom scenario record by id, or undefined. */
const customScenarioOf = (scenarioId: string, custom: CustomContent): Scenario | undefined =>
  custom.scenarios.find((scenario) => scenario.id === scenarioId);

/**
 * A pack scenario set up from its record, as `coreScenario` sets up a Core one (RRG Appendix II). Seats may be any
 * playable starter deck or an explicit identity and deck list (a pack hero's).
 */
function customScenario(
  scenario: Scenario,
  options: PlayableScenarioOptions,
  custom: CustomContent,
  /** Sets shuffled in beside the counted picks (the house rule's), which a set-aside pick must not repeat. */
  houseSetIds: readonly string[] = [],
): GameSetupConfig {
  const unsupported: string[] = [];
  if (options.setAsideModularSetIds && setAsideModularSetCountFor(scenario, options.players.length) === 0)
    unsupported.push("setAsideModularSetIds");
  if (options.setupOptions) unsupported.push("setupOptions");
  if (options.mainSchemeStageIds) unsupported.push("mainSchemeStageIds");
  if (options.villainSetId !== undefined || options.villainCardId !== undefined) unsupported.push("the villain choice");
  if (options.mainSchemePicks) unsupported.push("mainSchemePicks");
  if (options.horsemanSides) unsupported.push("horsemanSides");
  if (options.easierStart) unsupported.push("easierStart");
  if (options.genePoolThreatPerPlayer !== undefined) unsupported.push("genePoolThreatPerPlayer");
  if (unsupported.length > 0)
    throw new Error(`${scenario.name}: ${unsupported.join(", ")} is not offered at a pack scenario`);
  const problems = [...customContentProblems(custom), ...customScenarioProblems(scenario, custom)];
  if (problems.length > 0) throw new Error(`${scenario.name} cannot be played: ${problems.join("; ")}`);
  const modes = resolveModes(options.difficulty, options.modes);
  if (options.difficulty === "extreme") throw new Error(`${scenario.name}: "extreme" is Breakout's own challenge`);
  const heroic = modes.heroic ?? 0;
  if (!Number.isInteger(heroic) || heroic < 0) throw new Error(`heroic level ${heroic} is not a whole number`);
  const difficulty = difficultyOf(modes);

  const pool = widenedPool(PLAYABLE_CARDS, custom);
  const sets = allSets(custom);
  const villain = pool.find((card) => card.id === scenario.villainCardId);
  if (villain?.type !== "villain") throw new Error(`${scenario.villainCardId} is not a villain`);
  const side = villain.sides[0];
  if (!side) throw new Error(`${villain.name} has no sides`);
  const stageIndex = (stageNumber: number): number => {
    const index = side.stages.findIndex((stage) => stage.stageNumber === stageNumber);
    if (index < 0) throw new Error(`${villain.name} has no stage ${stageNumber}`);
    return index;
  };
  // Skirmish mode (RRG 1.8 p. 29) keeps one version of the villain, as at a base scenario (`skirmishOffer`, #786).
  const skirmish = modes.skirmish ? skirmishOffer(scenario, modes) : null;
  if (modes.skirmish && !skirmish) throw new Error(`${scenario.name} has no skirmish mode`);
  const version = modes.skirmish?.villainVersion;
  if (skirmish && (version === undefined || !skirmish.versions.includes(version)))
    throw new Error(`${scenario.name}: villain version ${version} is not one of ${skirmish.versions.join(", ")}`);
  // An optional setup variant (#1194): its stage range stands in for the mode's, and its card is revealed at setup.
  const variantId = options.setupVariantId;
  const variant =
    variantId === undefined
      ? undefined
      : setupVariantsFor(scenario, modes).find((candidate) => candidate.id === variantId);
  if (variantId !== undefined && !variant)
    throw new Error(`${scenario.name}: setup variant "${variantId}" is not offered in this mode`);
  const [firstStage, lastStage] = skirmish
    ? [Number(version), Number(version)]
    : (variant?.villainStages ?? scenario.villainStages[difficulty]);
  if (options.modularSetIds) checkModularPickCount(scenario, options.modularSetIds);
  const modular = chosenModularSetIds(scenario, options.modularSetIds, sets);
  for (const id of modular) {
    const problem = customModularPickProblem(scenario, id, custom);
    if (problem) throw new Error(`${scenario.name}: ${problem}`);
  }
  const boundSets = mainSchemeBoundSets(scenario, options);
  const boundIds = boundSets.map((set) => set.encounterSetId);
  for (const id of boundIds)
    if (modular.includes(id) || houseSetIds.includes(id))
      throw new Error(`${scenario.name}: ${id} is both shuffled in and set aside with a main scheme`);
  const setAsideModular = customSetAsideModularSetIds(
    scenario,
    options,
    [...modular, ...houseSetIds, ...boundIds],
    sets,
    custom,
  );
  const ownAndModular = [...scenario.encounterSetIds, ...modular];
  // An extra modular set (Longshot, MojoMania insert p. 2: "can be included in any scenario") is shuffled in beside the
  // picks and never counts toward the scenario's modular set count, as `withExtraModularSets` does for a base scenario.
  const extraModular = options.extraModularSetIds ?? [];
  if (new Set(extraModular).size !== extraModular.length)
    throw new Error(`${scenario.name}: an extra modular set is added twice`);
  // `sets` includes the pack's own sets, so a pack set marked `extraModular` is allowed here, at a pack scenario only, on
  // purpose; base scenarios take only the base extras (`withExtraModularSets`).
  for (const id of extraModular) {
    const set = sets.find((candidate) => candidate.id === id);
    if (!set?.extraModular || UNSCRIPTED_ENCOUNTER_SET_IDS.has(id))
      throw new Error(`${scenario.name}: ${id} is not an extra modular set`);
    if ((ownAndModular as readonly string[]).includes(id))
      throw new Error(`${scenario.name}: ${id} is already in the game`);
  }
  // Standard II / III and Expert II stand in for a pack scenario's plain Standard or Expert set under the base game's
  // rule (The Hood insert p. 2, "Alternative Sets"; Q10 = A for Standard III), checked the same way (#786).
  checkPlayableDifficultySets(scenario, options.difficultySets);
  const difficultySets = difficultyEncounterSetIds(scenario, difficulty, options.difficultySets);
  if (options.players.length < 1 || options.players.length > 4) throw new Error("a game has 1–4 players");
  const autoIncludedSets = autoIncludedSetsOf(PLAYABLE_ENCOUNTER_SETS, pool);
  // `Scenario.setAsideCardIds`, as the wave 7 builder reads it: `quantityInSet` copies of each card go to
  // `GameSetupConfig.setAside` and every copy leaves the encounter deck dealt from its set.
  // A card of a set this game does not use (the Expert set on standard, the Standard set Standard III replaced) is
  // not in the game to set aside (RRG 1.8 "Set Aside", p. 39).
  const inGame = new Set<string>([...ownAndModular, ...difficultySets]);
  // The variant's card is never dealt: off, it is not in the game; on, it is set aside for the reveal below.
  const variantCardId = scenario.setupVariants?.flatMap((candidate) => candidate.revealCardId ?? []) ?? [];
  const setAside = (scenario.setAsideCardIds ?? []).flatMap((id) => {
    const card = pool.find((candidate) => candidate.id === id);
    if (!card) throw new Error(`${scenario.name}: unknown set-aside card ${id}`);
    if (!("encounterSetIds" in card)) return [id]; // a pack's player card: set aside, ownerless (#1238)
    if (!(card.encounterSetIds as readonly string[]).some((set) => inGame.has(set))) return [];
    return Array.from({ length: "quantityInSet" in card ? card.quantityInSet : 1 }, () => id);
  });
  // A set's own set-aside cards (#1238), when the set is in the game: an own or chosen modular set, a Standard or
  // Expert set, an extra modular set, or a set set aside to be shuffled in later (a house set is added after the build,
  // by `withPackSetAsideCards`) (a main scheme's bound set, a set the
  // scenario calls in). For a set set aside whole, its listed cards are set aside from the start and left out of the
  // set's own cards, so shuffling the set in brings everything but them, as its setup would have set them aside.
  const setAsideListed = new Set<string>(setAside);
  const setsInGame = new Set<string>([
    ...inGame,
    ...(options.extraModularSetIds ?? []),
    ...setAsideModular,
    ...boundIds,
  ]);
  for (const set of sets) {
    if (!setsInGame.has(set.id as string)) continue;
    for (const id of set.setAsideCardIds ?? []) {
      if (setAsideListed.has(id)) continue;
      setAsideListed.add(id);
      const card = pool.find((candidate) => candidate.id === id);
      if (!card) throw new Error(`${scenario.name}: unknown set-aside card ${id} (set ${set.id})`);
      const copies = "quantityInSet" in card ? card.quantityInSet : 1;
      for (let copy = 0; copy < copies; copy++) setAside.push(id);
    }
  }
  const setAsideIds = new Set<string>([...setAside, ...variantCardId]);
  const dealt = (ids: CardId[]): CardId[] => (setAsideIds.size > 0 ? ids.filter((id) => !setAsideIds.has(id)) : ids);
  const revealed = variant?.revealCardId;
  // The reveal takes a copy already set aside by `setAsideCardIds` rather than creating another, so the game holds
  // exactly the printed copies; a card set aside nowhere else is created set aside, one copy.
  const revealCopies = revealed === undefined ? 0 : setAside.filter((id) => id === revealed).length;
  if (revealed !== undefined && revealCopies === 0) setAside.push(revealed);
  return {
    seed: options.seed,
    cards: pool,
    villainCardId: scenario.villainCardId,
    villainSide: side.side,
    villainStartStageIndex: stageIndex(firstStage),
    villainLastStageIndex: stageIndex(lastStage),
    mainSchemeCardId: scenario.mainSchemeCardId,
    encounterDeck: [
      ...dealt(encounterCardsOf(ownAndModular, pool)),
      // A set-aside card may come from the Standard or Expert set too (`customScenarioProblems` allows it).
      ...dealt(encounterCardsOf(difficultySets, pool)),
      // Also dealt through `dealt`: a set-aside card of a modular's setup list or an extra set is not shuffled in too.
      ...dealt(modularSetupCardIds(modular, pool)),
      ...dealt(extraModularCardIds(extraModular, pool)),
    ],
    ...(setAside.length > 0 ? { setAside } : {}),
    ...(variant && revealed !== undefined
      ? {
          // RRG 1.8 Appendix II step 12 (p. 51): the card's own text is scenario setup the first player resolves.
          scenarioSetupInstructions: [
            {
              id: `${scenario.id as string}.setup-variant.${variant.id}`,
              text: `${variant.name}: reveal this card. ${variant.description}`,
              citation: `${scenario.name} setup variant`,
              effects: [
                // One copy of several identical ones, by the seeded RNG; a single copy draws no random number.
                selectCards(
                  "setupVariantCard",
                  encounterSetAside(query([], { printedId: revealed }), revealCopies > 1 ? { random: 1 } : {}),
                ),
                revealCard(chosen("setupVariantCard")),
              ],
            },
          ],
        }
      : {}),
    ...(setAsideModular.length > 0 || boundSets.length > 0
      ? {
          // As the wave 9 builder sets them aside: whole sets, called in by the scenario's own text
          // (`shuffleInSetAsideModularSet`, `encounterSetAside`); a setup-keyword card in one stays aside too.
          setAsideModularSets: [
            ...setAsideModular.map((encounterSetId) => ({
              encounterSetId,
              cardIds: dealt(encounterCardsOf([encounterSetId], pool)),
            })),
            // Set aside with a main scheme, which alone shuffles them in (`shuffleInBoundModularSet`).
            ...boundSets.map(({ encounterSetId, boundTo }) => ({
              encounterSetId,
              cardIds: dealt(encounterCardsOf([encounterSetId], pool)),
              boundTo,
            })),
          ],
          setAsideUntilCalled: { encounterSetIds: [...setAsideModular, ...boundIds] },
        }
      : {}),
    players: options.players.map((seat) => {
      if ("starterDeckId" in seat) {
        const setup = playableStarterDeckSetup(seat.starterDeckId);
        return {
          ...setup,
          ...(seat.identityPrinting !== undefined ? { identityPrinting: seat.identityPrinting as CardId } : {}),
          ...(seat.deckLifts !== undefined ? { deckLifts: seat.deckLifts } : {}),
        };
      }
      return {
        identityCardId: seat.identityCardId as CardId,
        deck: seat.deck as readonly CardId[],
        ...(seat.aspects ? { aspects: seat.aspects } : {}),
        ...(seat.identityPrinting !== undefined ? { identityPrinting: seat.identityPrinting as CardId } : {}),
        ...(seat.deckLifts !== undefined ? { deckLifts: seat.deckLifts } : {}),
      };
    }),
    requireIdentitySets: true,
    requireLegalDecks: true,
    // Decks a set brings (Infinity Gauntlet's stones, MC21 p. 16), as `coreScenario` builds them.
    ...(setSeparateDecks(ownAndModular).length > 0 || scenario.separateDecks
      ? { scenarioDecks: [...(scenario.separateDecks ?? []), ...setSeparateDecks(ownAndModular)] }
      : {}),
    ...(difficulty === "expert" ? { difficulty: "expert" as const } : {}),
    ...(heroic > 0 ? { heroicLevel: heroic } : {}),
    ...(autoIncludedSets.length > 0 ? { autoIncludedSets } : {}),
    ...(options.firstPlayerIndex !== undefined ? { firstPlayerIndex: options.firstPlayerIndex } : {}),
    ...(options.stack ? { stack: options.stack } : {}),
    ...(options.gameMode !== undefined ? { gameMode: options.gameMode } : {}),
  };
}

/**
 * A game at any scenario the app knows, base or a pack's, with the packs' cards in the pool and any of the packs'
 * modular sets among the picks (`options.modularSetIds` may mix base and pack set ids). The game runs on
 * `PLAYABLE_DEPS` plus the packs' abilities. With no custom content this is `playableScenario`.
 *
 * Refused, with a sentence, rather than built wrong: a pack set picked at a scenario the generic path does not serve
 * (a Civil War leader, a Fear No Evil scenario, a scenario drawing its modular sets from a pool), and a pack scenario
 * option the scenario does not offer.
 */
export function playableScenarioWithCustom(
  scenarioId: string,
  rawOptions: PlayableScenarioOptions,
  custom: CustomContent,
): GameSetupConfig {
  const clashes = customContentProblems(custom);
  if (clashes.length > 0) throw new Error(`custom content cannot join a game: ${clashes.join("; ")}`);
  const own = customScenarioOf(scenarioId, custom);
  if (own) {
    // A pack scenario builds no set-dependent option, so every house set (base or pack) is added after, from its pool.
    const { houseModularSetIds: ownHouse = [], ...ownOptions } = rawOptions;
    // The house sets are shuffled in too: never also set aside (`customSetAsideModularSetIds`).
    const built = customScenario(own, ownOptions, custom, ownHouse);
    checkHouseSets(
      own,
      ownHouse,
      new Set<string>([
        ...own.encounterSetIds,
        ...(ownOptions.modularSetIds ?? own.recommendedModularSetIds),
        ...(built.setAsideModularSets ?? []).map((set) => set.encounterSetId as string),
      ]),
      custom,
    );
    const withHouse = withModularSetContents(built, modularSetContents(ownHouse, built.cards ?? PLAYABLE_CARDS));
    return withPackSetAsideCards(withHouse, ownHouse, custom);
  }
  if (rawOptions.setupVariantId !== undefined)
    throw new Error(`${scenarioId}: setupVariantId is not offered at this scenario`);
  const customIds = new Set(custom.encounterSets.map((set) => set.id as string));
  // The house rule's sets (#761): the base ones go to `playableScenario`, which builds them ahead of its set-dependent
  // options; a pack's are added here, after, from the widened pool (a pack set brings no such option).
  const houseIds = rawOptions.houseModularSetIds ?? [];
  const customHouse = houseIds.filter((id) => customIds.has(id));
  const withCustomHouse = (config: GameSetupConfig): GameSetupConfig =>
    customHouse.length > 0
      ? withModularSetContents(config, modularSetContents(customHouse, config.cards ?? PLAYABLE_CARDS))
      : config;
  const options = { ...rawOptions, houseModularSetIds: houseIds.filter((id) => !customIds.has(id)) };
  const picks = options.modularSetIds;
  if (customHouse.length > 0) {
    // A pack set added beyond the count is checked as a counted pack pick is, and is not also a counted pick.
    const houseRecord = PLAYABLE_SCENARIO_RECORDS.find((s) => s.id === scenarioId);
    if (!houseRecord) throw new Error(`${scenarioId}: pack modular sets are not offered at this scenario`);
    if (houseRecord.modularSetPool || houseRecord.side !== undefined)
      throw new Error(
        `${houseRecord.name}: pack modular sets are not offered at a scenario with a modular set pool or a side`,
      );
    if (new Set(houseIds).size !== houseIds.length)
      throw new Error(`${houseRecord.name}: a house modular set is added twice`);
    checkHouseSets(
      houseRecord,
      customHouse,
      new Set<string>([...(picks ?? []), ...(options.extraModularSetIds ?? [])]),
      custom,
    );
  }
  const customPicks = (picks ?? []).filter((id) => customIds.has(id));
  const basePicks = (picks ?? []).filter((id) => !customIds.has(id));
  if (customPicks.length === 0) {
    const built = playableScenario(scenarioId, options);
    return withPackSetAsideCards(
      withCustomHouse({ ...built, cards: widenedPool(built.cards, custom) }),
      customHouse,
      custom,
    );
  }
  const record = PLAYABLE_SCENARIO_RECORDS.find((s) => s.id === scenarioId);
  if (!record) throw new Error(`${scenarioId}: pack modular sets are not offered at this scenario`);
  if (record.modularSetPool || record.side !== undefined)
    throw new Error(
      `${record.name}: pack modular sets are not offered at a scenario with a modular set pool or a side`,
    );
  if (new Set(picks).size !== picks?.length) throw new Error(`${record.name}: a modular set is chosen twice`);
  for (const id of customPicks) {
    const problem = customModularPickProblem(record, id, custom);
    if (problem) throw new Error(`${record.name}: ${problem}`);
  }
  const built = playableScenario(scenarioId, { ...options, modularSetIds: basePicks }, customPicks.length);
  const pool = widenedPool(built.cards, custom);
  const withPicks = withCustomHouse({
    ...built,
    cards: pool,
    encounterDeck: [
      ...(built.encounterDeck ?? []),
      ...encounterCardsOf(customPicks, pool),
      ...modularSetupCardIds(customPicks, pool),
    ],
  });
  return withPackSetAsideCards(withPicks, [...customPicks, ...customHouse], custom);
}

/**
 * `config` with the set-aside cards (`EncounterSet.setAsideCardIds`, #1238) of these pack sets, shuffled in by a pick or
 * a house rule after the scenario was built: `quantityInSet` copies of each go to `setAside` and every copy leaves the
 * encounter decks, as a pack scenario's own sets do in `customScenario`. A card already set aside is not added again.
 */
function withPackSetAsideCards(
  config: GameSetupConfig,
  setIds: readonly string[],
  custom: CustomContent,
): GameSetupConfig {
  const pool = config.cards ?? PLAYABLE_CARDS;
  const already = new Set<string>((config.setAside ?? []).map(String));
  const added: CardId[] = [];
  for (const setId of setIds) {
    const set = custom.encounterSets.find((candidate) => candidate.id === setId);
    for (const id of set?.setAsideCardIds ?? []) {
      if (already.has(id)) continue;
      already.add(id);
      const card = pool.find((candidate) => candidate.id === id);
      if (!card) throw new Error(`unknown set-aside card ${id} (set ${setId})`);
      const copies = "quantityInSet" in card ? card.quantityInSet : 1;
      for (let copy = 0; copy < copies; copy++) added.push(id as CardId);
    }
  }
  if (added.length === 0) return config;
  const aside = new Set<string>(added.map(String));
  const kept = (deck: readonly CardId[]): CardId[] => deck.filter((id) => !aside.has(String(id)));
  return {
    ...config,
    encounterDeck: kept(config.encounterDeck ?? []),
    ...(config.villains
      ? { villains: config.villains.map((v) => ({ ...v, encounterDeck: kept(v.encounterDeck) })) }
      : {}),
    setAside: [...(config.setAside ?? []), ...added],
  };
}
