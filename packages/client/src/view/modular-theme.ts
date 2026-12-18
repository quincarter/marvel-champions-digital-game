/**
 * "Random (thematic)" (#1559): a second way to draw the modular sets, which favours sets that share something with the
 * scenario: its recommended sets, its box or wave, and the traits of its villain and the villain's own minions. A
 * preference, never a filter: every set the table could pick keeps a weight of at least 1, so a looser pick still comes
 * up now and then. Pure: the weights are read from the cards and sets passed in.
 */
import type { AnyCard, EncounterSet, Scenario } from "@mc/content";
import { cycleIdOfPack, cycleOfSet } from "./modular-candidates.js";

/** What a scenario's sets are measured against. */
export interface ModularTheme {
  readonly recommended: ReadonlySet<string>;
  readonly packCode: string;
  readonly cycleId: string | null;
  /** The traits of the scenario's villain cards and of the minions in its own sets. */
  readonly traits: ReadonlySet<string>;
}

/** What one candidate set brings to the comparison. */
export interface ThemedSet {
  readonly id: string;
  readonly packCodes: readonly string[];
  readonly cycleId: string | null;
  readonly traits: ReadonlySet<string>;
}

/** The weight bonuses: a recommended set is the strongest pull, then the same box, the same wave and each shared trait. */
export const THEME_WEIGHTS = {
  base: 1,
  recommended: 4,
  samePack: 2,
  sameCycle: 2,
  perTrait: 1.5,
  maxTraits: 3,
} as const;

const traitsOf = (card: AnyCard): readonly string[] =>
  "traits" in card && Array.isArray(card.traits) ? (card.traits as readonly string[]) : [];

/** Every encounter set's traits (the union of its cards'), by set id. */
export function setTraitsIndex(cardsById: ReadonlyMap<string, AnyCard>): ReadonlyMap<string, ReadonlySet<string>> {
  const index = new Map<string, Set<string>>();
  for (const card of cardsById.values()) {
    if (!("encounterSetIds" in card)) continue;
    const traits = traitsOf(card);
    if (traits.length === 0) continue;
    for (const setId of card.encounterSetIds as readonly string[]) {
      let set = index.get(setId);
      if (!set) index.set(setId, (set = new Set()));
      for (const trait of traits) set.add(trait);
    }
  }
  return index;
}

/** The scenario's theme: its recommendation, box, wave, and its villains' and own minions' traits. */
export function modularThemeOf(scenario: Scenario, cardsById: ReadonlyMap<string, AnyCard>): ModularTheme {
  const own = new Set(scenario.encounterSetIds.map((id) => id as string));
  const traits = new Set<string>(traitsOf(cardsById.get(scenario.villainCardId as string) ?? ({} as AnyCard)));
  for (const card of cardsById.values()) {
    if ((card.type !== "villain" && card.type !== "minion") || !("encounterSetIds" in card)) continue;
    if ((card.encounterSetIds as readonly string[]).some((id) => own.has(id)))
      for (const trait of traitsOf(card)) traits.add(trait);
  }
  return {
    recommended: new Set(scenario.recommendedModularSetIds.map((id) => id as string)),
    packCode: scenario.packCode as string,
    cycleId: cycleIdOfPack(scenario.packCode as string),
    traits,
  };
}

/** The candidate as the theme reads it. */
export function themedSetOf(set: EncounterSet, traitsIndex: ReadonlyMap<string, ReadonlySet<string>>): ThemedSet {
  return {
    id: set.id as string,
    packCodes: set.packCodes.map((code) => code as string),
    cycleId: cycleOfSet(set)?.id ?? null,
    traits: traitsIndex.get(set.id as string) ?? new Set(),
  };
}

/** How strongly the thematic draw favours `set` at a scenario with `theme`: 1 for a set that shares nothing. */
export function thematicWeightOf(set: ThemedSet, theme: ModularTheme): number {
  let weight: number = THEME_WEIGHTS.base;
  if (theme.recommended.has(set.id)) weight += THEME_WEIGHTS.recommended;
  if (set.packCodes.includes(theme.packCode)) weight += THEME_WEIGHTS.samePack;
  if (set.cycleId !== null && set.cycleId === theme.cycleId) weight += THEME_WEIGHTS.sameCycle;
  let shared = 0;
  for (const trait of set.traits) if (theme.traits.has(trait)) shared += 1;
  weight += Math.min(THEME_WEIGHTS.maxTraits, shared) * THEME_WEIGHTS.perTrait;
  return weight;
}
