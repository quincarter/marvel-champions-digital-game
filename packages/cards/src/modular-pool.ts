/**
 * Which modular encounter sets a scenario's setup uses (docs/phase7-wave6.md §3.63): the sets shuffled in, the sets
 * set aside, and the extra sets the players add on top. Generic over `Scenario.modularSetPool`,
 * `Scenario.setAsideModularSetCount` and `EncounterSet.extraModular`; a scenario builder calls it and turns the ids into
 * `GameSetupConfig.encounterDeck` / `setAsideModularSets`.
 *
 * - A restricted pool (Spiral 39015a, Mojo 39025a; §4 Q44): every pick, the players' or a random one, comes from it.
 * - An unrestricted pool (MaGog 39002a's italic "1 random modular set from the MojoMania scenario pack"): the players
 *   may name any modular set; a random pick draws from the pool.
 * - Without a pool the scenario keeps its old default, `recommendedModularSetIds`.
 * - An extra modular set (Longshot; §4 Q43, MojoMania insert p. 2: "Longshot does not count as one of those sets") is
 *   added only when the players ask for it, never counted, never a random pick and never set aside.
 *
 * Random picks use their own stream seeded from the game's seed, so the same seed always builds the same game and the
 * engine's own RNG (`GameState.rng`, started from the same seed) is untouched.
 */
import {
  CORE_ENCOUNTER_SETS,
  CORE_SCENARIOS,
  PLAYABLE_CARDS,
  WAVE1_SCENARIOS,
  WAVE2_SCENARIOS,
  WAVE3_SCENARIOS,
  WAVE4_SCENARIOS,
  WAVE5_SCENARIOS,
  WAVE6_SCENARIOS,
  WAVE7_SCENARIOS,
  WAVE8_SCENARIOS,
  WAVE9_SCENARIOS,
  WAVE10_SCENARIOS,
  WAVE1_ENCOUNTER_SETS,
  WAVE2_ENCOUNTER_SETS,
  WAVE3_ENCOUNTER_SETS,
  WAVE4_ENCOUNTER_SETS,
  WAVE5_ENCOUNTER_SETS,
  WAVE6_ENCOUNTER_SETS,
  WAVE7_ENCOUNTER_SETS,
  WAVE8_ENCOUNTER_SETS,
  WAVE9_ENCOUNTER_SETS,
  WAVE10_ENCOUNTER_SETS,
  modularSetCountRangeOf,
  setAsideModularSetCountFor,
  type AnyCard,
  type CardId,
  type EncounterSet,
  type Scenario,
} from "@mc/content";
import { createRng, shuffle, type RngState } from "@mc/engine";
import { UNSCRIPTED_ENCOUNTER_SET_IDS, playableScenarioRecord, scenarioIsScripted } from "./playable/unscripted.js";

/** Every encounter set of the playable pool, each once, in wave order: what a modular pick is checked against at any scenario. */
export const PLAYABLE_ENCOUNTER_SETS: readonly EncounterSet[] = [
  ...new Map(
    [
      ...CORE_ENCOUNTER_SETS,
      ...WAVE1_ENCOUNTER_SETS,
      ...WAVE2_ENCOUNTER_SETS,
      ...WAVE3_ENCOUNTER_SETS,
      ...WAVE4_ENCOUNTER_SETS,
      ...WAVE5_ENCOUNTER_SETS,
      ...WAVE6_ENCOUNTER_SETS,
      ...WAVE7_ENCOUNTER_SETS,
      ...WAVE8_ENCOUNTER_SETS,
      // Wave 9 (cycle 9) minus the sets not scripted yet (`playable/unscripted.ts`).
      ...WAVE9_ENCOUNTER_SETS,
      // Wave 10 (cycle 10): Civil War's sets and the Wonder Man and Hercules packs' own (nemesis sets, All Versus All).
      ...WAVE10_ENCOUNTER_SETS,
    ]
      .filter((set) => !UNSCRIPTED_ENCOUNTER_SET_IDS.has(set.id))
      .map((set) => [set.id as string, set] as const),
  ).values(),
];

export interface ModularSetChoiceOptions {
  readonly playerCount: number;
  readonly seed: number;
  /** The players' modular sets. Absent: random picks from the pool, or the recommendation when there is none. */
  readonly modularSetIds?: readonly string[];
  /** The players' set-aside modular sets. Absent: random picks from the pool. */
  readonly setAsideModularSetIds?: readonly string[];
  /** Extra modular sets to shuffle in on top (`EncounterSet.extraModular`). Absent: none. */
  readonly extraModularSetIds?: readonly string[];
}

export interface ModularSetChoice {
  /** Shuffled into the encounter deck; exactly `modularSetCount` of them when the scenario has a pool. */
  readonly modularSetIds: readonly string[];
  /** Set aside (`GameSetupConfig.setAsideModularSets`); `setAsideModularSetCountFor(scenario, playerCount)` of them. */
  readonly setAsideModularSetIds: readonly string[];
  /** Shuffled into the encounter deck, never counted. */
  readonly extraModularSetIds: readonly string[];
}

/**
 * A set the players may choose as a modular set: not the scenario's own, a Standard/Expert (by classification or as the
 * scenario's difficulty set; RRG 1.8 "Standard Set", p. 40), nemesis, campaign, competitive or extra set, or one a setup
 * condition includes (`autoIncluded`: Dreadpool, in the game when a player chooses the 'Pool aspect).
 */
export function isModularChoice(set: EncounterSet, scenario: Scenario): boolean {
  return (
    set.classification === undefined &&
    !scenario.standardEncounterSetIds.includes(set.id) &&
    !scenario.expertEncounterSetIds.includes(set.id) &&
    set.nemesisOfIdentityId === undefined &&
    !set.competitiveOnly &&
    !set.campaignSpecific &&
    !set.scenarioBound &&
    !set.extraModular &&
    !set.autoIncluded &&
    !SCENARIO_BOUND_SET_IDS.has(set.id) &&
    !scenario.encounterSetIds.includes(set.id)
  );
}

/**
 * Sets that are never a modular choice because the scenarios that use them bring them in themselves. Hope Summers
 * (MC40 p. 5, "required when playing" Juggernaut, Mister Sinister and Stryfe; docs/phase7-wave7.md §1.12): her card has
 * the setup keyword and "if Hope Summers leaves play, the players lose the game", so shuffling her into any other
 * scenario is not a choice the game offers. The spec calls the set `extraModular`, which the data does not carry and
 * which would offer her at every scenario, so the exclusion lives here until that is settled.
 *
 * Prelates (MC45 p. 14; docs/phase7-wave8.md section 1.12): the five Prelate minions are the reverse sides of the
 * campaign's Overseer minions and are set aside by the Apocalypse scenario, whose own cards are the only ones that put
 * one into play. The set holds no villain or main scheme card, so the data alone would call it modular.
 */
export const SCENARIO_BOUND_SET_IDS: ReadonlySet<string> = new Set([
  "hope_summers",
  "prelates",
  // Executive Board Evidence (50185 to 50193): Baron Zemo's hidden evidence piles, never in the encounter deck
  // (docs/phase7-wave9.md section 1.10). The set holds no villain or scheme card, so the data alone would call it modular.
  "executive_board_evidence",
]);

/** Every scenario of the playable pool, in wave order. */
export const PLAYABLE_SCENARIO_RECORDS: readonly Scenario[] = [
  ...CORE_SCENARIOS,
  ...WAVE1_SCENARIOS,
  ...WAVE2_SCENARIOS,
  ...WAVE3_SCENARIOS,
  ...WAVE4_SCENARIOS,
  ...WAVE5_SCENARIOS,
  ...WAVE6_SCENARIOS,
  ...WAVE7_SCENARIOS,
  ...WAVE8_SCENARIOS,
  // Wave 9 (cycle 9): the scripted scenarios, each with its pool of modular sets cut to the scripted ones.
  ...WAVE9_SCENARIOS.filter(scenarioIsScripted).map(playableScenarioRecord),
  // Wave 10 (cycle 10): Civil War's four leaders.
  ...WAVE10_SCENARIOS.filter(scenarioIsScripted).map(playableScenarioRecord),
];

/** Every set some scenario names as its Standard or Expert set: never a modular choice anywhere (RRG 1.8 pp. 40, 19). */
const DIFFICULTY_SET_IDS: ReadonlySet<string> = new Set(
  PLAYABLE_SCENARIO_RECORDS.flatMap((scenario) => [
    ...(scenario.standardEncounterSetIds as readonly string[]),
    ...(scenario.expertEncounterSetIds as readonly string[]),
  ]),
);

/**
 * A set that belongs to one scenario (RRG 1.8 Appendix IV FAQ, "Modular Encounter Sets": a set is modular unless it is
 * scenario-specific): it holds a villain or main scheme card, which names the scenario it is for.
 */
const SCENARIO_SPECIFIC_SET_IDS: ReadonlySet<string> = (() => {
  const ids = new Set<string>();
  for (const card of PLAYABLE_CARDS)
    if ("encounterSetIds" in card && (card.type === "villain" || card.type === "main_scheme"))
      for (const id of card.encounterSetIds as readonly string[]) ids.add(id);
  return ids;
})();

export function isScenarioSpecificSet(setId: string): boolean {
  return SCENARIO_SPECIFIC_SET_IDS.has(setId);
}

/** Every set a scenario builds its game from itself: its own sets and each villain's. (A separate deck's set, Future Past, is drawn from the cards the set brings: it is a modular set.) */
export function scenarioOwnSetIds(scenario: Scenario): ReadonlySet<string> {
  return new Set<string>([
    ...(scenario.encounterSetIds as readonly string[]),
    ...(scenario.multipleVillains?.villains.flatMap((v) => v.encounterSetIds as readonly string[]) ?? []),
  ]);
}

/**
 * Who leads a sided scenario and which side, as a refusal says it: "Captain America leads the resistance", "Iron Man
 * leads the registration side". The leader is the scenario's villain card (docs/phase7-wave10.md §1.4).
 */
export function scenarioSideClause(scenario: Scenario): string {
  const leader = PLAYABLE_CARDS.find((card) => card.id === scenario.villainCardId)?.name ?? scenario.name;
  return `${leader} leads the ${scenario.side === "resistance" ? "resistance" : "registration side"}`;
}

/**
 * Why `id` cannot be one of `scenario`'s modular sets, or null when it can. RRG 1.8 "Modular Encounter Set" (p. 29):
 * "added to a scenario ... as an entire set"; the Standard and Expert sets are never a modular choice (pp. 40, 19), a
 * nemesis set is its hero's (p. 30), a campaign-specific set is for its campaign (p. 11); MC21 p. 16: the Infinity
 * Gauntlet set "cannot be used" with more than one villain.
 *
 * The Civil War side rule (MC56 p. 4: "You cannot mix registration and resistance modular sets."; ruling Jan 11, 2026:
 * "you cannot use Registration modular sets with a Resistance leader, nor vice versa"): a set of the other side is
 * refused. A set with no side is neutral and allowed at a sided scenario (MC56 p. 5, "modular sets from other products
 * may be included"), and a sided set is allowed at a scenario with no side (p. 5, "fully compatible with the rest of
 * Marvel Champions").
 */
export function modularPickProblem(
  scenario: Scenario,
  id: string,
  encounterSets: readonly EncounterSet[],
): string | null {
  const set = encounterSets.find((candidate) => candidate.id === id);
  if (!set) return `${id} is not an encounter set`;
  if (set.extraModular) return `${id} is an extra modular set and never counts as one (Q43)`;
  if (set.autoIncluded) return `${id} is included by a setup condition, never chosen (wave 7 Q44)`;
  if (SCENARIO_BOUND_SET_IDS.has(id)) return `${id} is brought in by the scenarios that require it, never chosen`;
  if (scenarioOwnSetIds(scenario).has(id)) return `${id} is already part of ${scenario.name}`;
  if (set.classification !== undefined || DIFFICULTY_SET_IDS.has(id))
    return `${id} is a Standard or Expert set, never a modular choice (RRG pp. 40, 19)`;
  if (set.nemesisOfIdentityId !== undefined) return `${id} is a hero's nemesis set`;
  if (set.campaignSpecific) return `${id} is a campaign set`;
  if (set.scenarioBound)
    return `${id} belongs to the scenarios that list it; list it in a scenario's encounterSetIds instead of choosing it as a modular set`;
  if (set.competitiveOnly) return `${id} is a competitive-mode set`;
  if (isScenarioSpecificSet(id)) return `${id} belongs to another scenario`;
  if (set.side !== undefined && scenario.side !== undefined && set.side !== scenario.side)
    return `${set.name} is a ${set.side} set; ${scenarioSideClause(scenario)} (MC56 p. 4)`;
  if (set.singleVillainOnly && scenario.multipleVillains)
    return `${id} cannot be used with more than one villain (MC21 p. 16)`;
  return null;
}

/** Why a nemesis set cannot be one of a scenario's modular sets under the house option (#1559), by cause. */
export type NemesisModularProblemKind =
  /** The scenario's modular sets are not a plain count (a pool, set-aside sets, a Civil War side or range, none). */
  | "scenario"
  /** Not a hero's nemesis set, or not one the game can play yet. */
  | "notNemesis"
  /** Already one of the scenario's own sets. */
  | "own"
  /** The set of a hero at the table: that hero's own setup brings it (RRG v1.8 "Nemesis"). */
  | "seated"
  /** Its nemesis is the scenario's villain (Black Widow's Taskmaster at the Taskmaster scenario). */
  | "villain"
  /** Its pack is not open to the player (the app's progression; the builder takes every pack as open). */
  | "locked";

export interface NemesisModularProblem {
  readonly kind: NemesisModularProblemKind;
  readonly message: string;
}

export interface NemesisModularPickContext {
  /** Every encounter set the game knows. */
  readonly encounterSets: readonly EncounterSet[];
  /** The card pool, by id: the villain rule reads villain and minion names from it. */
  readonly cardsById: ReadonlyMap<string, AnyCard>;
  /** The heroes at the table, by identity card id (either side). */
  readonly seatedIdentityIds: readonly string[];
  /** Whether the set's pack is open; every set when left out. */
  readonly isOpen?: (set: EncounterSet) => boolean;
  /** The villain chosen at a scenario whose villain is a setup choice; the default one when left out. */
  readonly villain?: NemesisVillainChoice;
}

/** A name as compared: lower case, letters and digits only, words split by one space. */
const plainName = (name: string): string =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** "baron zemo" names "zemo", and the other way round: one name's words appear, whole, in the other's. */
const namesMeet = (a: string, b: string): boolean =>
  a !== "" && b !== "" && (` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `));

/** An identity's card id without its side letter, so either side of a hero names the same hero. */
const heroOf = (identityCardId: string): string => identityCardId.replace(/[ab]$/, "");

interface VillainIndex {
  /** Each encounter set's villain and minion names. */
  readonly foesBySet: ReadonlyMap<string, readonly string[]>;
  /** Each encounter set's villain names. */
  readonly villainsBySet: ReadonlyMap<string, readonly string[]>;
}

const VILLAIN_INDEXES = new WeakMap<ReadonlyMap<string, AnyCard>, VillainIndex>();

/** The pool's villain and minion names by encounter set, worked out once per pool. */
function villainIndexOf(cardsById: ReadonlyMap<string, AnyCard>): VillainIndex {
  const known = VILLAIN_INDEXES.get(cardsById);
  if (known) return known;
  const foesBySet = new Map<string, string[]>();
  const villainsBySet = new Map<string, string[]>();
  for (const card of cardsById.values()) {
    if ((card.type !== "minion" && card.type !== "villain") || !("encounterSetIds" in card)) continue;
    const name = plainName(card.name);
    for (const setId of card.encounterSetIds as readonly string[]) {
      foesBySet.set(setId, [...(foesBySet.get(setId) ?? []), name]);
      if (card.type === "villain") villainsBySet.set(setId, [...(villainsBySet.get(setId) ?? []), name]);
    }
  }
  const index = { foesBySet, villainsBySet };
  VILLAIN_INDEXES.set(cardsById, index);
  return index;
}

/** A scenario's villain choice as a game names it: the set at a set-keyed choice, the card at a card-keyed one. */
export interface NemesisVillainChoice {
  readonly villainSetId?: string;
  readonly villainCardId?: string;
}

type VillainOptionRecord = NonNullable<Scenario["villainOptions"]>["options"][number];

/**
 * The villain options a game may be played against: the one chosen, or the default one; at a card-keyed choice left to
 * the game's seeded draw, every option, since any of them may come up.
 */
function villainOptionsInPlay(scenario: Scenario, choice: NemesisVillainChoice): readonly VillainOptionRecord[] {
  const villains = scenario.villainOptions;
  if (!villains) return [];
  if (villains.keyedBy === "card") {
    const wanted = choice.villainCardId ?? (villains.selection === "random" ? undefined : villains.defaultCardId);
    const chosen = villains.options.find((option) => option.villainCardId === wanted);
    return chosen ? [chosen] : villains.options;
  }
  const wanted = choice.villainSetId ?? villains.defaultSetId;
  return villains.options.filter((option) => option.villainSetId === wanted);
}

/**
 * The names of the villains a game of `scenario` is played against: its villain card's and every villain card in its own
 * sets, with a chosen villain (Fear No Evil, Shadowland) in place of the record's default one.
 */
function scenarioVillainNames(
  scenario: Scenario,
  cardsById: ReadonlyMap<string, AnyCard>,
  choice: NemesisVillainChoice,
): readonly string[] {
  const names = new Set<string>();
  const { villainsBySet } = villainIndexOf(cardsById);
  const nameOf = (id: string): void => {
    const card = cardsById.get(id);
    if (card) names.add(plainName(card.name));
  };
  const options = villainOptionsInPlay(scenario, choice);
  const villains = scenario.villainOptions;
  // A set-keyed choice played in place of the record's own villain swaps the default villain and its set out.
  const replaced =
    villains !== undefined &&
    villains.keyedBy !== "card" &&
    villains.chosenVillain !== "setAside" &&
    !options.some((option) => option.villainSetId === villains.defaultSetId);
  const own = new Set(scenarioOwnSetIds(scenario));
  if (replaced) own.delete(villains.defaultSetId as string);
  else nameOf(scenario.villainCardId as string);
  for (const option of options) {
    nameOf(option.villainCardId as string);
    if (villains?.keyedBy !== "card") own.add(option.villainSetId as string);
  }
  for (const setId of own) for (const name of villainsBySet.get(setId) ?? []) names.add(name);
  return [...names];
}

/** Whether a nemesis set can be one of a scenario's modular sets at all: a plain count of one or more, no side. */
export function scenarioTakesNemesisSets(scenario: Scenario): boolean {
  return (
    scenario.modularSetPool === undefined &&
    scenario.modularSetCountRange === undefined &&
    scenario.setAsideModularSetCount === undefined &&
    scenario.side === undefined &&
    modularPickCountRange(scenario).max > 0
  );
}

/**
 * Why `id` cannot be one of `scenario`'s modular sets under the "Nemesis sets as modular sets" house option (#1559), or
 * null when it can. RRG v1.8 puts a nemesis set in play only with its own hero, so this option is never the printed
 * game: one rule for what the app's Random may draw and what the builder takes. Whether a nemesis set is wanted at all
 * (the option, an online room) is the app's to say.
 */
export function nemesisModularPickProblem(
  scenario: Scenario,
  id: string,
  context: NemesisModularPickContext,
): NemesisModularProblem | null {
  const problem = (kind: NemesisModularProblemKind, message: string): NemesisModularProblem => ({ kind, message });
  if (!scenarioTakesNemesisSets(scenario))
    return problem("scenario", `${scenario.name} takes no nemesis set as a modular set`);
  const set = context.encounterSets.find((candidate) => candidate.id === id);
  if (!set?.nemesisOfIdentityId || UNSCRIPTED_ENCOUNTER_SET_IDS.has(id))
    return problem("notNemesis", `${id} is not a playable nemesis set`);
  if (scenarioOwnSetIds(scenario).has(id)) return problem("own", `${id} is already part of ${scenario.name}`);
  const seated = new Set(context.seatedIdentityIds.map(heroOf));
  if (seated.has(heroOf(set.nemesisOfIdentityId as string)))
    return problem("seated", `${id} belongs to a hero at the table`);
  const villains = scenarioVillainNames(scenario, context.cardsById, context.villain ?? {});
  const foes = villainIndexOf(context.cardsById).foesBySet.get(id) ?? [];
  if (foes.some((foe) => villains.some((villain) => namesMeet(foe, villain))))
    return problem("villain", `${id}'s nemesis is ${scenario.name}'s villain`);
  if (context.isOpen && !context.isOpen(set)) return problem("locked", `${id}'s pack is not open`);
  return null;
}

/**
 * The picks for a scenario without a modular pool, checked: a scenario that takes no modular set (Breakout, The Hood, The
 * Sinister Six) takes none, each pick is a set `modularPickProblem` accepts, none twice. No picks (`undefined`) is the
 * scenario's recommendation, unchecked. How many picks a scenario wants is `checkModularPickCount`, asked by the app's
 * entry point (`playableScenario`): the builders also serve tests that seat a partial list on purpose.
 */
export function chosenModularSetIds(
  scenario: Scenario,
  picks: readonly string[] | undefined,
  encounterSets: readonly EncounterSet[] = PLAYABLE_ENCOUNTER_SETS,
): readonly string[] {
  if (picks === undefined) return scenario.recommendedModularSetIds;
  const label = scenario.name;
  if (modularPickCountRange(scenario).max === 0 && picks.length > 0)
    throw new Error(`${label} uses no modular encounter sets, got ${picks.length}`);
  if (new Set(picks).size !== picks.length) throw new Error(`${label}: a modular set is chosen twice`);
  for (const id of picks) {
    const problem = modularPickProblem(scenario, id, encounterSets);
    if (problem) throw new Error(`${label}: ${problem}`);
  }
  return picks;
}

/**
 * How many modular sets the players pick at a scenario without a pool: the record's range when it has one (a Civil War
 * leader's three or four, MC56 p. 4, through `modularSetCountRangeOf`), otherwise exactly `modularSetCount` (the
 * recommendation's length when unset).
 */
export function modularPickCountRange(scenario: Scenario): { readonly min: number; readonly max: number } {
  if (scenario.modularSetCountRange) return modularSetCountRangeOf(scenario);
  const count = scenario.modularSetCount ?? scenario.recommendedModularSetIds.length;
  return { min: count, max: count };
}

/** Why `count` modular picks is not a number this scenario takes, or null when it is (or the scenario draws from a pool). */
export function modularPickCountProblem(scenario: Scenario, count: number): string | null {
  if (scenario.modularSetPool) return null;
  const { min, max } = modularPickCountRange(scenario);
  if (count >= min && count <= max) return null;
  return min === max
    ? `${scenario.name} uses ${min} modular set(s), got ${count}`
    : `${scenario.name} uses ${min} to ${max} modular sets, got ${count}`;
}

/** A scenario without a modular pool wants a number of picks in its range (`modularPickCountRange`). */
export function checkModularPickCount(
  scenario: Scenario,
  picks: readonly string[] | undefined,
  /** Picks from a custom pack, counted with the base ones (`playableScenario`'s `customModularPicks`). */
  customPicks = 0,
): void {
  if (picks === undefined) return;
  const problem = modularPickCountProblem(scenario, picks.length + customPicks);
  if (problem) throw new Error(problem);
}

function randomPicks(from: readonly string[], count: number, rng: RngState): readonly [string[], RngState] {
  const [shuffled, next] = shuffle(from, rng);
  return [shuffled.slice(0, count), next];
}

/** The modular, set-aside and extra sets for one game of `scenario`. Throws on a choice the scenario forbids. */
export function chooseModularSets(
  scenario: Scenario,
  encounterSets: readonly EncounterSet[],
  options: ModularSetChoiceOptions,
): ModularSetChoice {
  const label = scenario.name;
  const byId = new Map<string, EncounterSet>(encounterSets.map((set) => [set.id, set]));
  const pool = scenario.modularSetPool;
  const poolIds: readonly string[] = pool?.setIds ?? [];
  const checkPicks = (ids: readonly string[], what: string): void => {
    if (new Set(ids).size !== ids.length) throw new Error(`${label}: a ${what} set is chosen twice`);
    for (const id of ids) {
      const set = byId.get(id);
      if (set?.extraModular) throw new Error(`${label}: ${id} is an extra modular set and never counts as one (Q43)`);
      if (pool?.restricted) {
        if (!poolIds.includes(id)) throw new Error(`${label}: ${id} is not in the scenario's modular set pool (Q44)`);
      } else {
        const problem = modularPickProblem(scenario, id, encounterSets);
        if (problem) throw new Error(`${label}: ${id} is not a modular set (${problem})`);
      }
    }
  };

  let rng = createRng(options.seed);
  let modularSetIds: readonly string[];
  if (!pool) modularSetIds = chosenModularSetIds(scenario, options.modularSetIds, encounterSets);
  else {
    const count = scenario.modularSetCount ?? 1;
    if (options.modularSetIds) {
      if (options.modularSetIds.length !== count)
        throw new Error(`${label} uses ${count} modular set(s), got ${options.modularSetIds.length}`);
      checkPicks(options.modularSetIds, "modular");
      modularSetIds = options.modularSetIds;
    } else [modularSetIds, rng] = randomPicks(poolIds, count, rng);
  }

  const setAsideCount = setAsideModularSetCountFor(scenario, options.playerCount);
  let setAsideModularSetIds: readonly string[] = [];
  if (options.setAsideModularSetIds || setAsideCount > 0) {
    if (options.setAsideModularSetIds) {
      if (options.setAsideModularSetIds.length !== setAsideCount)
        throw new Error(`${label}: expected ${setAsideCount} set-aside modular sets`);
      checkPicks(options.setAsideModularSetIds, "set-aside");
      setAsideModularSetIds = options.setAsideModularSetIds;
    } else {
      if (!pool) throw new Error(`${label}: choose its ${setAsideCount} set-aside modular sets`);
      [setAsideModularSetIds] = randomPicks(
        poolIds.filter((id) => !modularSetIds.includes(id)),
        setAsideCount,
        rng,
      );
    }
    const both = setAsideModularSetIds.filter((id) => modularSetIds.includes(id));
    if (both.length > 0) throw new Error(`${label}: ${both.join(", ")} is both shuffled in and set aside`);
  }

  const extraModularSetIds = options.extraModularSetIds ?? [];
  if (new Set(extraModularSetIds).size !== extraModularSetIds.length)
    throw new Error(`${label}: an extra modular set is added twice`);
  for (const id of extraModularSetIds)
    if (!byId.get(id)?.extraModular) throw new Error(`${label}: ${id} is not an extra modular set`);

  return { modularSetIds, setAsideModularSetIds, extraModularSetIds };
}

/**
 * The cards an extra modular set shuffles in. Longshot's set is one player-type ally with an encounter card back
 * (39071, MojoMania insert p. 2: "has an encounter card back and forms its own one-card modular encounter set"), so
 * its card names the set through `specificTo` rather than `encounterSetIds`; either link counts.
 */
export function extraModularCardIds(setIds: readonly string[], pool: readonly AnyCard[]): CardId[] {
  const deck: CardId[] = [];
  for (const setId of setIds) {
    const members = pool.filter(
      (card) =>
        ("encounterSetIds" in card && (card.encounterSetIds as readonly string[]).includes(setId)) ||
        ("specificTo" in card &&
          card.specificTo?.kind === "scenario" &&
          card.specificTo.encounterSetId === setId &&
          card.cardBack === "encounter"),
    );
    if (members.length === 0) throw new Error(`extra modular set ${setId} has no cards in this pool`);
    for (const card of members) for (let copy = 0; copy < card.quantityInSet; copy++) deck.push(card.id);
  }
  return deck;
}
