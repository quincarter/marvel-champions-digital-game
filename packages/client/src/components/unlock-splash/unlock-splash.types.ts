import type { HintGlyph, PictureSource } from "@mc/ui";

/**
 * What the unlock splash says to the scene: one `mc-unlock-splash` event whose `detail` is an `UnlockSplashEvent` (a feature's own
 * events share one name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `skip` is any press while
 * the reveal plays (it jumps to the end state), `continue` goes on to the next box (its run's Cover, or signing one), `back` leaves for the Saga.
 */
export const UNLOCK_SPLASH_EVENT = "mc-unlock-splash";

export type UnlockSplashEvent = { readonly type: "skip" | "continue" | "back" };

declare global {
  interface FeatureEvents {
    [UNLOCK_SPLASH_EVENT]: UnlockSplashEvent;
  }
}

/**
 * The reveal's stages, in order. Each stage shows one more part; `done` is the end state (every part shown, the two buttons up).
 * A skip, or reduced motion, goes straight to `done`.
 */
export const UNLOCK_STAGE = { sealed: 0, cracked: 1, open: 2, heroes: 3, scenarios: 4, rewards: 5, done: 6 } as const;

export interface UnlockBoxModel {
  readonly key: string;
  readonly name: string;
  /** "Vol. 3". */
  readonly volume: string;
  /** The box's cover (or its last villain); null draws the box's ink cover with its name. */
  readonly picture: PictureSource | null;
}

export interface UnlockHeroModel {
  readonly key: string;
  /** The identity card the mouse hover opens; empty for none (a locked hero shows no card). */
  readonly cardId: string;
  readonly name: string;
  readonly picture: PictureSource | null;
  /** Seated now; false draws the silhouette with `hint` under it. */
  readonly open: boolean;
  /** "Beat Rhino"; empty for an open hero. */
  readonly hint: string;
}

export interface UnlockScenarioModel {
  readonly key: string;
  readonly name: string;
  readonly picture: PictureSource | null;
}

export interface UnlockRewardsModel {
  /** "Expert campaign unlocked"; null when it was already open. */
  readonly expert: string | null;
  /** "+3 champion points"; null when they are not news. */
  readonly points: string | null;
}

export interface UnlockActionsModel {
  /** "Press to skip". */
  readonly skip: string;
  /** "Continue to NeXt Evolution ▸"; null when the win opens no box to continue to. */
  readonly continueLabel: string | null;
  readonly back: string;
  readonly glyph: HintGlyph | null;
}

export interface UnlockSplashPageModel {
  readonly phone: boolean;
  /** Motion is reduced: nothing animates (the page is already at its end state). */
  readonly reduced: boolean;
  /** The reveal's stage (`UNLOCK_STAGE`). */
  readonly stage: number;
  readonly title: string;
  /** "New campaign". */
  readonly boxKicker: string;
  readonly boxes: readonly UnlockBoxModel[];
  readonly heroesLabel: string;
  readonly heroes: readonly UnlockHeroModel[];
  readonly scenariosLabel: string;
  readonly scenarios: readonly UnlockScenarioModel[];
  readonly rewards: UnlockRewardsModel;
  readonly actions: UnlockActionsModel;
}
