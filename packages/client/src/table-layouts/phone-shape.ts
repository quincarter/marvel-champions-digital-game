/** What every layout's phone arrangement starts from: which way up the phone is, and the sizes a thumb needs. */

import { CHROME_HEIGHT, isShortTable, PHONE_ONE_ROW, type Rect } from "../view/layout.js";
import type { PlaceOptions } from "./table-layout.js";

/** Held sideways by its shape, not its form factor: an iPhone SE's 667 by 375 is no wider than a phone. */
export const isSideways = (viewport: Rect): boolean => viewport.width > viewport.height;

/** One row of buttons at the thumb. */
export const PHONE_BAR = { upright: 56, sideways: 52, short: 64 } as const;
/** The other heroes, in a row. */
export const PHONE_TEAM_ROW = 52;

/** The hand's height at the Standard card size. */
export const phoneHand = (viewport: Rect): number =>
  isShortTable(viewport)
    ? Math.round(viewport.height * 0.2)
    : isSideways(viewport)
      ? Math.min(96, Math.max(66, Math.round(viewport.height * 0.21)))
      : Math.min(138, Math.max(84, Math.round(viewport.height * 0.135)));

/** A replay watched, its controls at the top or the foot: the player's own buttons have no use. */
export const isReplay = (options: PlaceOptions): boolean => Boolean(options.replay || options.replayBar);

/** An upright phone's title bar: one row, or a replay's two, whose play and steps stand over the first. */
export const uprightBarHeight = (options: PlaceOptions): number =>
  (isReplay(options) ? CHROME_HEIGHT.phone : PHONE_ONE_ROW) + (options.chromeExtra ?? 0);
