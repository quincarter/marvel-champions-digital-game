/**
 * Sinister Motives' expert heal: the facedown encounter cards a player takes to heal to their printed hit points, or to
 * rejoin after being defeated, by scenario number (MC27 pp. 6, 11, 13, 15 and 17). The one table the client's wording
 * reads; `sm-heal-cards.test.ts` holds it to what `@mc/cards` charges.
 */
export const SM_HEAL_CARDS = { 2: 1, 3: 2, 4: 2, 5: 3 } as const;

/** `SM_HEAL_CARDS` as `[scenario, cards]` pairs, in play order. */
export const SM_HEAL_SCENARIOS: readonly (readonly [scenario: number, cards: number])[] = Object.entries(
  SM_HEAL_CARDS,
).map(([scenario, cards]) => [Number(scenario), cards]);

/** Whether a hero who sits this scenario out will be asked to rejoin again: Venom Goblin (scenario 5) is the last one. */
export const smAsksAgainAfter = (scenario: number): boolean => scenario < 5;
