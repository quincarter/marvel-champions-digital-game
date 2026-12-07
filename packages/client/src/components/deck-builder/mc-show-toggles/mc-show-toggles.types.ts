import type { ShowKey } from "../shared/deck-builder-events.types.js";

/** One Hero, Basic or Locked switch: on shows that kind of card in the pool. */
export interface ShowToggleModel {
  readonly id: "show-hero" | "show-basic" | "show-locked";
  readonly key: ShowKey;
  readonly label: string;
  /** Shown (on): the chip reads with a tick. */
  readonly shown: boolean;
  /** Why the toggle can't be pressed (everything is already unlocked): the chip is dimmed and says so; null or absent: pressable. */
  readonly unavailable?: string | null;
}

/** The Hero, Basic and Locked toggles (issues #977, #1302), and, inline, the pool's card count at the row's end. */
export interface ShowTogglesModel {
  readonly label: string;
  readonly toggles: readonly ShowToggleModel[];
  /** "128 cards": shown at the end of the row when `inline`. */
  readonly count: string;
}
