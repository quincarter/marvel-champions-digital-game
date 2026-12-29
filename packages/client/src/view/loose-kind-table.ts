/**
 * The few things a mark needs that no card data says, in one place: which counters count down or fill up (the card's
 * own script does the counting, and no client can read a direction from it), and which environments replace each other
 * without the Setting trait. Everything else in `loose-marks.ts` comes from card data or the engine.
 */

export interface CounterRule {
  /** The count that sets the card off when it fills up; absent for a counter that counts down to nothing. */
  readonly fillsAt?: number;
}

/** By counter name: only these scenarios use these counters. */
export const COUNTDOWN_COUNTERS: Readonly<Record<string, CounterRule>> = {
  // Ebony Maw's Spells (21076–21079): discarded after the last invocation counter is removed.
  invocation: {},
  // Hypnotic Gaze and the other enchantments (55007a–55011a): "If there are 5 or more charm counters here, … flip".
  charm: { fillsAt: 5 },
  // Creeping Corruption (65072a): "If there are at least 5 corruption counters here, … flip this card".
  corruption: { fillsAt: 5 },
};

/** Absorbing Man's places (04080–04083): each takes the last one's place, with no trait that says so. */
export const REPLACING_PLACES: ReadonlySet<string> = new Set(["04080", "04081", "04082", "04083"]);

/** An environment with one of these traits is a place, a show or a ship: it lies beside the schemes. */
export const PLACE_TRAITS: ReadonlySet<string> = new Set([
  "SETTING",
  "SHOW",
  "VEHICLE",
  "SPINNING",
  "STOPPED",
  "VILLAIN POSITION",
  "HERO POSITION",
]);
