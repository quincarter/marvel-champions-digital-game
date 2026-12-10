/**
 * "Every card" for a scenario (#1387): one set-cards sheet (`scenes/set-cards.ts`) with every card the villain brings, so
 * a player can build a deck against it before the first game. Choose a scenario opens it from the picked scenario, and
 * Table setup from the villain's own set.
 *
 * Sections, in order: the villain's stages and the main scheme's stages (every stage of every villain and main scheme
 * the scenario names or prints in its own sets, both difficulties, both sides of a scheme), then each of its own sets,
 * then, when asked, the recommended modular sets. Pure: the pool goes in, plain data comes out.
 */
import type { AnyCard, MainSchemeCard, Scenario, VillainCard } from "@mc/content";
import { cardsBySet, faceRefOf, type SetSheetCard, type SetSheetView } from "./civil-war-builder-art.js";
import { setSheetFor } from "./civil-war-builder-model.js";

/** The pool to read: the installed packs' cards and sets too (`currentCardsById`, `currentEncounterSets`). */
export type ScenarioCardsContext = Parameters<typeof setSheetFor>[0];

/** The words the sheet's headings use, already in the player's language. */
export interface ScenarioCardsWords {
  /** The stages section's heading ("Villain and main scheme"). */
  readonly stagesHeading: string;
  /** Under it ("Every stage, both difficulties"). */
  readonly stagesNote: string;
  /** Under a set always in the game ("The villain's own set · always in the game"). */
  readonly ownNote: string;
  /** Under the set of one villain the scenario may be played against: in the game only with that villain. */
  readonly optionNote: string;
  /** Under a shared set the villain is drawn from: only the chosen villain's linked cards enter the encounter deck. */
  readonly poolNote: string;
  /** Under the set of a villain only Expert mode brings. */
  readonly expertNote: string;
  /** Under a set a main scheme always sets aside with itself, shuffled in when that scheme is revealed. */
  readonly schemeNote: string;
  /** Under a set that is one option of a main scheme's "choose 1", set aside with it the same way. */
  readonly schemeChoiceNote: string;
  /** Under a recommended modular set ("Recommended modular set"). */
  readonly recommendedNote: string;
  readonly villainWord: string;
  readonly mainSchemeWord: string;
}

/** One section of the sheet: a set (or the stages), its heading, and the cards worked out here. */
export interface ScenarioCardsSection {
  readonly setId: string;
  readonly heading: string;
  readonly note: string;
  readonly chosen: boolean;
  readonly sheet: SetSheetView;
}

/** The stages section's id: not a set id, so it never collides with one. */
export const STAGES_SECTION_ID = "scenario-cards:stages";

const NUMERALS: readonly string[] = ["", "I", "II", "III", "IV", "V"];

/** Every face of a villain: each stage on each side ("Rhino I", "Rhino II", "Rhino III"). */
function villainFaces(card: VillainCard, word: string): readonly SetSheetCard[] {
  return card.sides.flatMap((side, sideIndex) =>
    side.stages.map((stage, stageIndex) => {
      const label = stage.stageLabel ?? NUMERALS[stage.stageNumber] ?? String(stage.stageNumber);
      const name = `${side.name} ${label}`;
      return {
        face: faceRefOf(card, { kind: "villainStage", sideIndex, stageIndex }, name),
        type: "villain",
        copies: 1,
        typeWord: word,
      };
    }),
  );
}

/** Every face of a main scheme: each stage's A side, then its B side ("The Break-In! 1A", "The Break-In! 1B"). */
function mainSchemeFaces(card: MainSchemeCard, word: string): readonly SetSheetCard[] {
  return card.stages.flatMap((stage, stageIndex) =>
    (["A", "B"] as const).map((side) => {
      // A branching stage's letter ("2a") stays apart from the side: "2a (B)", never "2aB".
      const number = stage.stageLetter
        ? `${stage.stageNumber}${stage.stageLetter} (${side})`
        : `${stage.stageNumber}${side}`;
      const name = `${stage.name ?? card.name} ${number}`;
      return {
        face: faceRefOf(card, { kind: "mainSchemeStage", stageIndex, side }, name),
        type: "main_scheme",
        copies: 1,
        typeWord: word,
      };
    }),
  );
}

/**
 * When a set of the scenario's is in the game: `always`; `option`, with one of the villains it may be played against;
 * `pool`, the shared set a card-keyed choice draws its villain from, of which only that villain's linked cards play;
 * `expert`, in Expert mode only; `scheme`, set aside with a main scheme and shuffled in when that scheme is revealed;
 * `schemeChoice`, the same for one option of a main scheme's "choose 1" (`Scenario.mainSchemeModularSets`, #1193).
 */
export type ScenarioSetKind = "always" | "option" | "pool" | "expert" | "scheme" | "schemeChoice";

export interface ScenarioSet {
  readonly setId: string;
  readonly kind: ScenarioSetKind;
}

/**
 * The scenario's own sets and when each is in the game, each once, in this order (a set listed twice keeps its first,
 * surest kind): its encounter sets and every villain's sets that are always there (each of several in The Wrecking
 * Crew, which lists none of its own; the set-aside ones); the sets main schemes always set aside; each villain option's
 * set (Shadows in the Night keeps Dark Protégé out of `encounterSetIds` on purpose, since the villain is drawn from it);
 * the sets of the villains Expert mode swaps in (Kang's `exp_kang`); then each main scheme option's sets.
 */
export function scenarioSets(scenario: Scenario, cards: ReadonlyMap<string, AnyCard>): readonly ScenarioSet[] {
  const kinds = new Map<string, ScenarioSetKind>();
  const setsOfVillains = (ids: readonly string[]): readonly string[] =>
    ids.flatMap((id) => {
      const card = cards.get(id);
      return card && "encounterSetIds" in card ? (card.encounterSetIds as readonly string[]) : [];
    });
  // A set-keyed villain option's sets are in the game only with that villain, even the default one's: The Raft
  // Breakout lists Hammerhead's set among its own, but picking Bullseye plays Bullseye's set in its place.
  const options = scenario.villainOptions;
  const byCard = options?.keyedBy === "card";
  const optionSets = new Set<string>(
    byCard
      ? []
      : (options?.options ?? []).flatMap((option) => [
          option.villainSetId as string,
          ...setsOfVillains([option.villainCardId as string]),
        ]),
  );
  // A card-keyed choice draws every villain from one shared set (Shadows in the Night's Dark Protégé), and only the
  // chosen villain's linked cards enter the encounter deck.
  const poolSets = new Set<string>(byCard ? options!.options.map((option) => option.villainSetId as string) : []);
  const add = (id: string, kind: ScenarioSetKind): void => {
    if (kinds.has(id)) return;
    if (poolSets.has(id)) kinds.set(id, "pool");
    else kinds.set(id, (kind === "always" || kind === "scheme") && optionSets.has(id) ? "option" : kind);
  };
  for (const id of scenario.encounterSetIds as readonly string[]) add(id, "always");
  for (const villain of scenario.multipleVillains?.villains ?? [])
    for (const id of villain.encounterSetIds) add(id as string, "always");
  for (const id of setsOfVillains(alwaysVillainIdsOf(scenario))) add(id, "always");
  for (const entry of scenario.mainSchemeModularSets ?? [])
    for (const id of entry.always ?? []) add(id as string, "scheme");
  for (const option of scenario.villainOptions?.options ?? []) {
    add(option.villainSetId as string, "option");
    for (const id of setsOfVillains([option.villainCardId as string])) add(id, "option");
  }
  for (const id of setsOfVillains(expertVillainIdsOf(scenario))) add(id, "expert");
  for (const entry of scenario.mainSchemeModularSets ?? [])
    for (const choice of entry.choices ?? []) for (const id of choice) add(id as string, "schemeChoice");
  return [...kinds].map(([setId, kind]) => ({ setId, kind }));
}

/** The ids of the scenario's own sets, as `scenarioSets` lists them. */
export const scenarioOwnSetIds = (scenario: Scenario, cards: ReadonlyMap<string, AnyCard>): readonly string[] =>
  scenarioSets(scenario, cards).map((set) => set.setId);

/** The villains in every game of the scenario: its own, each of several, the set-aside ones. */
function alwaysVillainIdsOf(scenario: Scenario): readonly string[] {
  return [
    scenario.villainCardId,
    ...(scenario.multipleVillains?.villains ?? []).flatMap((v) => [
      v.villainCardId,
      ...(v.sideBCardId ? [v.sideBCardId] : []),
    ]),
    ...(scenario.setAsideVillainCardIds ?? []),
  ] as readonly string[];
}

/** The villains only Expert mode brings: an option's Expert villain, the scenario's Expert villains. */
function expertVillainIdsOf(scenario: Scenario): readonly string[] {
  return [
    ...(scenario.villainOptions?.options ?? []).flatMap((o) => (o.expertVillainCardId ? [o.expertVillainCardId] : [])),
    ...(scenario.expertVillains
      ? [scenario.expertVillains.villainCardId, ...scenario.expertVillains.setAsideVillainCardIds]
      : []),
  ] as readonly string[];
}

/** Every villain card the scenario names: its own, each of several, the set-aside ones, the options, Expert's. */
function villainCardIdsOf(scenario: Scenario): readonly string[] {
  return [
    ...alwaysVillainIdsOf(scenario),
    ...(scenario.villainOptions?.options ?? []).map((o) => o.villainCardId as string),
    ...expertVillainIdsOf(scenario),
  ];
}

/**
 * The villains and main schemes of `scenario`: the ones it names, then every other one printed in its own sets (a
 * villain set aside, a main scheme to choose), each once, villains first.
 */
export function scenarioStageCards(scenario: Scenario, cards: ReadonlyMap<string, AnyCard>): readonly AnyCard[] {
  const bySet = cardsBySet(cards);
  // A set a main scheme sets aside is a modular set: no villain or main scheme of the scenario's is printed in it.
  const own = scenarioSets(scenario, cards)
    .filter((set) => set.kind !== "scheme" && set.kind !== "schemeChoice")
    .map((set) => set.setId);
  const found = new Map<string, AnyCard>();
  const add = (card: AnyCard | undefined, type: "villain" | "main_scheme"): void => {
    if (card?.type === type) found.set(card.id as string, card);
  };
  for (const id of villainCardIdsOf(scenario)) add(cards.get(id), "villain");
  for (const setId of own) for (const card of bySet.get(setId) ?? []) add(card, "villain");
  add(cards.get(scenario.mainSchemeCardId as string), "main_scheme");
  for (const id of scenario.mainSchemeChoice?.cardIds ?? []) add(cards.get(id as string), "main_scheme");
  for (const setId of own) for (const card of bySet.get(setId) ?? []) add(card, "main_scheme");
  return [...found.values()];
}

/** The stages section's cards: every villain face, then every main scheme face. */
export function stageSheetOf(scenario: Scenario, cards: ReadonlyMap<string, AnyCard>, words: ScenarioCardsWords) {
  const stageCards = scenarioStageCards(scenario, cards);
  const faces = stageCards.flatMap((card) =>
    card.type === "villain"
      ? villainFaces(card, words.villainWord)
      : card.type === "main_scheme"
        ? mainSchemeFaces(card, words.mainSchemeWord)
        : [],
  );
  return {
    setId: STAGES_SECTION_ID,
    name: words.stagesHeading,
    cards: faces,
    // Printed cards: a villain prints each stage on a card of its own, a main scheme each stage on one card's two sides.
    totalCards: stageCards.reduce(
      (sum, card) =>
        sum +
        (card.type === "villain" ? card.sides[0].stages.length : card.type === "main_scheme" ? card.stages.length : 0),
      0,
    ),
  } satisfies SetSheetView;
}

/**
 * The sheet's sections for `scenario`. A set with no cards besides its villain and main scheme (they are in the stages
 * section) is left out; a recommended set is listed once, and not at all when it is one of the scenario's own.
 */
export function scenarioCardSections(
  scenario: Scenario,
  ctx: ScenarioCardsContext,
  words: ScenarioCardsWords,
  options: { readonly recommended?: boolean } = {},
): readonly ScenarioCardsSection[] {
  const sections: ScenarioCardsSection[] = [];
  const stages = stageSheetOf(scenario, ctx.cards, words);
  if (stages.cards.length > 0)
    sections.push({
      setId: STAGES_SECTION_ID,
      heading: words.stagesHeading,
      note: words.stagesNote,
      chosen: true,
      sheet: stages,
    });
  const seen = new Set<string>();
  const addSet = (setId: string, note: string): void => {
    if (seen.has(setId)) return;
    seen.add(setId);
    const sheet = setSheetFor(ctx, setId);
    if (sheet.cards.length === 0) return;
    sections.push({ setId, heading: sheet.name, note, chosen: false, sheet });
  };
  const notes: Record<ScenarioSetKind, string> = {
    always: words.ownNote,
    option: words.optionNote,
    pool: words.poolNote,
    expert: words.expertNote,
    scheme: words.schemeNote,
    schemeChoice: words.schemeChoiceNote,
  };
  for (const set of scenarioSets(scenario, ctx.cards)) addSet(set.setId, notes[set.kind]);
  if (options.recommended)
    for (const id of scenario.recommendedModularSetIds) addSet(id as string, words.recommendedNote);
  return sections;
}

/** How many printed cards the sections hold, copies counted. */
export const scenarioCardsTotal = (sections: readonly ScenarioCardsSection[]): number =>
  sections.reduce((sum, section) => sum + section.sheet.totalCards, 0);
