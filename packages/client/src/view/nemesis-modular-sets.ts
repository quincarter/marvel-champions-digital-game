/**
 * The "Nemesis sets as modular sets" house option (#1559): Random may take a hero's nemesis set as one of the scenario's
 * modular sets. RRG v1.8 only brings a nemesis set into play with its own hero (and Shadow of the Past), so this is a
 * house option, off by default. A nemesis pick rides in the draft's `modularSetIds` with the counted picks (so every
 * count on the picker holds); `toSessionConfig` sends it apart as `nemesisModularSetIds`, which `@mc/cards` builds.
 *
 * Which sets: the nemesis sets of heroes whose pack is open, never one of a hero at the table (that hero's setup sets
 * it aside), never one whose nemesis is the scenario's own villain, never a custom pack's, and none at a scenario whose
 * modular sets are not a plain count (a pool, set-aside sets, a Civil War side or range) or a custom pack's scenario.
 */
import { PLAYABLE_NEMESIS_SETS } from "@mc/cards";

/** The nemesis sets the card builder takes as modular sets: Random offers no other, so the two never drift apart. */
const BUILDABLE_NEMESIS_SET_IDS: ReadonlySet<string> = new Set(PLAYABLE_NEMESIS_SETS.map((set) => set.id as string));
import type { AnyCard, EncounterSet, Scenario } from "@mc/content";
import { currentEncounterSets, isPackEncounterSet, isPackScenario } from "../content/pool.js";
import { houseModularAllowed } from "./house-modular-sets.js";
import { setIsUnlocked, type ModularScope } from "./modular-candidates.js";

/** At most this share of Random draws brings a nemesis set, however many the player has unlocked (#1559). */
export const NEMESIS_DRAW_CAP = 0.2;

/** Whether `setId` is a hero's nemesis set. */
export function isNemesisSetId(
  setId: string,
  encounterSets: readonly EncounterSet[] = currentEncounterSets(),
): boolean {
  return encounterSets.some((set) => (set.id as string) === setId && set.nemesisOfIdentityId !== undefined);
}

/** The nemesis sets among `ids`, in order. */
export function nemesisSetIdsAmong(
  ids: readonly string[],
  encounterSets: readonly EncounterSet[] = currentEncounterSets(),
): readonly string[] {
  return ids.filter((id) => isNemesisSetId(id, encounterSets));
}

/** An identity's card id without its side letter, so either side of a hero names the same hero. */
const heroOf = (identityCardId: string): string => identityCardId.replace(/[ab]$/, "");

/**
 * The nemesis sets among `ids` that belong to a hero at the table (#1559): a hero's own nemesis set is never a modular
 * set (the builder refuses it), so a pick drawn before that hero was seated has to go.
 */
export function seatedNemesisSetIdsAmong(
  ids: readonly string[],
  seatedIdentityIds: readonly string[],
  encounterSets: readonly EncounterSet[] = currentEncounterSets(),
): readonly string[] {
  const seated = new Set(seatedIdentityIds.map(heroOf));
  return ids.filter((id) => {
    const owner = encounterSets.find((set) => (set.id as string) === id)?.nemesisOfIdentityId;
    return owner !== undefined && seated.has(heroOf(owner as string));
  });
}

/** Whether the scenario can take a nemesis set among its modular sets at all. */
export function scenarioTakesNemesisSets(scenario: Scenario): boolean {
  return (
    houseModularAllowed(scenario) &&
    scenario.side === undefined &&
    (scenario.modularSetCount ?? 1) > 0 &&
    !isPackScenario(scenario.id as string)
  );
}

/** A name as compared: lower case, letters and digits only, words split by one space. */
const plainName = (name: string): string =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** "baron zemo" names "zemo", and the other way round: one name's words appear, whole, in the other's. */
const namesMeet = (a: string, b: string): boolean => {
  if (a === "" || b === "") return false;
  return ` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `);
};

/** The names of the scenario's villains: the villain card's and every villain card in its own sets. */
function villainNamesOf(scenario: Scenario, cardsById: ReadonlyMap<string, AnyCard>): readonly string[] {
  const own = new Set(scenario.encounterSetIds.map((id) => id as string));
  const names = new Set<string>();
  const main = cardsById.get(scenario.villainCardId as string);
  if (main) names.add(plainName(main.name));
  for (const card of cardsById.values()) {
    if (card.type !== "villain" || !("encounterSetIds" in card)) continue;
    if ((card.encounterSetIds as readonly string[]).some((id) => own.has(id))) names.add(plainName(card.name));
  }
  return [...names];
}

/** The sets among `setIds` whose minion or villain is one of `villains` (by plain name), in one pass over the cards. */
function setsNamingVillains(
  setIds: ReadonlySet<string>,
  villains: readonly string[],
  cardsById: ReadonlyMap<string, AnyCard>,
): ReadonlySet<string> {
  const out = new Set<string>();
  for (const card of cardsById.values()) {
    if ((card.type !== "minion" && card.type !== "villain") || !("encounterSetIds" in card)) continue;
    const ids = (card.encounterSetIds as readonly string[]).filter((id) => setIds.has(id) && !out.has(id));
    if (ids.length === 0) continue;
    const name = plainName(card.name);
    if (villains.some((villain) => namesMeet(name, villain))) for (const id of ids) out.add(id);
  }
  return out;
}

/** Whether the nemesis set's minion or villain is the scenario's own villain (Taskmaster's set at Taskmaster). */
export function nemesisIsTheVillain(
  set: EncounterSet,
  scenario: Scenario,
  cardsById: ReadonlyMap<string, AnyCard>,
): boolean {
  return setsNamingVillains(new Set([set.id as string]), villainNamesOf(scenario, cardsById), cardsById).size > 0;
}

/**
 * The nemesis sets Random may take at `scenario` (see the module comment): `seatedIdentityIds` are the heroes at the
 * table (their identity card ids, as `EncounterSet.nemesisOfIdentityId` names them).
 */
export function nemesisModularCandidatesFor(
  scenario: Scenario,
  cardsById: ReadonlyMap<string, AnyCard>,
  scope: ModularScope,
  seatedIdentityIds: readonly string[],
  encounterSets: readonly EncounterSet[] = currentEncounterSets(),
): readonly string[] {
  if (!scenarioTakesNemesisSets(scenario)) return [];
  const seated = new Set(seatedIdentityIds.map(heroOf));
  const own = new Set(scenario.encounterSetIds.map((id) => id as string));
  const eligible = encounterSets
    .filter(
      (set) =>
        set.nemesisOfIdentityId !== undefined &&
        !seated.has(heroOf(set.nemesisOfIdentityId as string)) &&
        !own.has(set.id as string) &&
        BUILDABLE_NEMESIS_SET_IDS.has(set.id as string) &&
        !isPackEncounterSet(set.id as string) &&
        setIsUnlocked(set, scope),
    )
    .map((set) => set.id as string);
  const theVillain = setsNamingVillains(new Set(eligible), villainNamesOf(scenario, cardsById), cardsById);
  return eligible.filter((id) => !theVillain.has(id));
}

/**
 * The chance one Random draw takes a nemesis set: their share of everything the player could draw now (the unlocked
 * modular sets and nemesis sets), capped at `NEMESIS_DRAW_CAP` so they stay rare. None to take is 0.
 */
export function nemesisDrawChance(nemesisCount: number, modularCount: number): number {
  if (nemesisCount <= 0) return 0;
  return Math.min(NEMESIS_DRAW_CAP, nemesisCount / (nemesisCount + Math.max(0, modularCount)));
}
