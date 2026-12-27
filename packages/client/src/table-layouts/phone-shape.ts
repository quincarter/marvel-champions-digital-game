/** What every layout's phone arrangement starts from: which way up the phone is, and the sizes a thumb needs. */

import type { Rect } from "../view/layout.js";

/** Held sideways by its shape, not its form factor: an iPhone SE's 667 by 375 is no wider than a phone. */
export const isSideways = (viewport: Rect): boolean => viewport.width > viewport.height;

/** One row of buttons at the thumb. */
export const PHONE_BAR = { upright: 56, sideways: 52 } as const;
/** The other heroes, in a row. */
export const PHONE_TEAM_ROW = 52;

/** The hand's height at the Standard card size. */
export const phoneHand = (viewport: Rect): number =>
  isSideways(viewport)
    ? Math.min(96, Math.max(66, Math.round(viewport.height * 0.21)))
    : Math.min(138, Math.max(84, Math.round(viewport.height * 0.135)));
