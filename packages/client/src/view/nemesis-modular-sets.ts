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
import {
  nemesisModularPickProblem,
  PLAYABLE_NEMESIS_SETS,
  scenarioTakesNemesisSets as builderTakesNemesisSets,
  type NemesisModularProblemKind,
} from "@mc/cards";
import type { AnyCard, EncounterSet, Scenario } from "@mc/content";
import { currentEncounterSets, isPackScenario } from "../content/pool.js";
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

/** Whether the scenario can take a nemesis set among its modular sets at all (never a custom pack's scenario). */
export function scenarioTakesNemesisSets(scenario: Scenario): boolean {
  return builderTakesNemesisSets(scenario) && !isPackScenario(scenario.id as string);
}

/**
 * Why `setId` cannot be a modular set at this table under the house option, or null when it can: the card builder's
 * rule (`nemesisModularPickProblem`, so what Random draws is what the game deals) with the player's open packs, and a
 * custom pack's scenario taking none. Only the builder's own nemesis sets are known to it, so a custom pack's set or one
 * not scripted yet is `notNemesis`. `villainId` is the draft's villain pick (`SetupDraft.villainId`, a set at Fear No
 * Evil, a card at Shadowland), so a nemesis set is never drawn against the villain the table chose.
 */
export function nemesisModularProblemAt(
  scenario: Scenario,
  setId: string,
  cardsById: ReadonlyMap<string, AnyCard>,
  scope: ModularScope,
  seatedIdentityIds: readonly string[],
  villainId: string | null = null,
): NemesisModularProblemKind | null {
  if (!scenarioTakesNemesisSets(scenario)) return "scenario";
  return (
    nemesisModularPickProblem(scenario, setId, {
      encounterSets: PLAYABLE_NEMESIS_SETS,
      cardsById,
      seatedIdentityIds,
      isOpen: (set) => setIsUnlocked(set, scope),
      // The pick names a set or a card as the scenario's choice is keyed; the rule reads the one that applies.
      ...(villainId ? { villain: { villainSetId: villainId, villainCardId: villainId } } : {}),
    })?.kind ?? null
  );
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
  villainId: string | null = null,
): readonly string[] {
  if (!scenarioTakesNemesisSets(scenario)) return [];
  return encounterSets
    .filter(
      (set) =>
        set.nemesisOfIdentityId !== undefined &&
        nemesisModularProblemAt(scenario, set.id as string, cardsById, scope, seatedIdentityIds, villainId) === null,
    )
    .map((set) => set.id as string);
}

/**
 * The chance one Random draw takes a nemesis set: their share of everything the player could draw now (the unlocked
 * modular sets and nemesis sets), capped at `NEMESIS_DRAW_CAP` so they stay rare. None to take is 0.
 */
export function nemesisDrawChance(nemesisCount: number, modularCount: number): number {
  if (nemesisCount <= 0) return 0;
  return Math.min(NEMESIS_DRAW_CAP, nemesisCount / (nemesisCount + Math.max(0, modularCount)));
}
