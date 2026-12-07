/**
 * Which packs the player has not opened yet, for the deck builder's "Locked packs" toggle (issue #1302): with it off,
 * the card pool and the hero picker show only what the player has unlocked, pack by pack, as MarvelCDB's owned-packs
 * filter does for a collection.
 *
 * A pack is open by the first of these that applies, on the unlock path (`progression/unlocks.ts`):
 * - a pack with heroes (a hero pack, a campaign box with its cast) is open once any of its heroes may sit at a table,
 *   by play, by its own switch, by its campaign's switch or by Unlock everything (a box's scenarios opened one at a
 *   time don't open its player cards);
 * - a pack with scenarios and no hero (a scenario pack) is open once any of its scenarios may be played;
 * - any other pack (print-and-play sets, a pack this list knows nothing about) follows its wave, and a wave the unlock
 *   path does not list is open, as `Unlocks.waveLock` reads it.
 *
 * The Core Set is always open. Pure: the caller hands in the packs, heroes and scenarios it shows.
 */
import type { Scenario } from "@mc/content";
import type { Unlocks } from "./unlocks.js";

/** A pack as the deck builder's Pack filter lists it. */
export interface LockablePack {
  readonly code: string;
  readonly cycleId: string;
}

/** A hero identity, by the pack (`setCode`) its card is printed in. */
export interface LockableHero {
  readonly id: unknown;
  readonly setCode: unknown;
}

/** A scenario, by the pack it ships in. */
export type LockableScenario = Pick<Scenario, "id" | "packCode">;

/** The kinds of unlock `packLocked` asks about: `Unlocks` itself, or a stand-in in a test. */
export type PackUnlocks = Pick<Unlocks, "everything" | "heroLock" | "scenarioLock" | "waveLock">;

/** True when nothing `pack` brings is open yet. */
export function packLocked(
  unlocks: PackUnlocks,
  pack: LockablePack,
  heroes: readonly LockableHero[],
  scenarios: readonly LockableScenario[],
): boolean {
  if (unlocks.everything) return false;
  const packHeroes = heroes.filter((hero) => hero.setCode === pack.code);
  if (packHeroes.length > 0) return packHeroes.every((hero) => unlocks.heroLock(hero.id as string) !== null);
  const packScenarios = scenarios.filter((scenario) => (scenario.packCode as string) === pack.code);
  if (packScenarios.length > 0) {
    return packScenarios.every((scenario) => unlocks.scenarioLock(scenario) !== null);
  }
  return unlocks.waveLock(pack.cycleId) !== null;
}

/** The codes of every pack in `packs` the player has not opened yet, in the order given. */
export function lockedPackCodes(
  unlocks: PackUnlocks,
  packs: readonly LockablePack[],
  heroes: readonly LockableHero[],
  scenarios: readonly LockableScenario[],
): readonly string[] {
  if (unlocks.everything) return [];
  return packs.filter((pack) => packLocked(unlocks, pack, heroes, scenarios)).map((pack) => pack.code);
}
