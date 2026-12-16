/**
 * The unlock splash's clock: when each stage of the reveal starts, in ms after the page opens. Pure, so the order and the pacing are
 * tested without a timer. The seal cracks, the box opens, then the heroes line up one after another, then the scenarios, then the
 * rewards stamp down, and the buttons come up last. A tile's own stagger is 90 ms (`mc-unlock-shelf`), so a shelf is given the time
 * its tiles take (at most 16 count: the shelf's later tiles all share one delay) before the next part starts.
 */
import { UNLOCK_STAGE } from "../../../components/unlock-splash/unlock-splash.types.js";

export interface UnlockStep {
  readonly stage: number;
  /** ms after the page opens. */
  readonly at: number;
}

const TILE_STAGGER_MS = 90;
const TILE_MS = 500;

/** How long a shelf of `count` tiles takes to finish rising. */
const shelfMs = (count: number): number => (count === 0 ? 0 : (Math.min(count, 16) - 1) * TILE_STAGGER_MS + TILE_MS);

export interface UnlockCounts {
  readonly heroes: number;
  readonly scenarios: number;
  /** The Expert and points stamps: how many there are. */
  readonly rewards: number;
}

/** The stages after the first, in order, each with when it begins. */
export function unlockSchedule(counts: UnlockCounts): readonly UnlockStep[] {
  const cracked = 1100;
  const open = cracked + 900;
  const heroes = open + 900;
  const scenarios = heroes + shelfMs(counts.heroes) + 200;
  const rewards = scenarios + shelfMs(counts.scenarios) + 200;
  const done = rewards + (counts.rewards > 0 ? 550 + (counts.rewards - 1) * 250 : 0) + 250;
  return [
    { stage: UNLOCK_STAGE.cracked, at: cracked },
    { stage: UNLOCK_STAGE.open, at: open },
    { stage: UNLOCK_STAGE.heroes, at: heroes },
    { stage: UNLOCK_STAGE.scenarios, at: scenarios },
    { stage: UNLOCK_STAGE.rewards, at: rewards },
    { stage: UNLOCK_STAGE.done, at: done },
  ];
}
