/** What every layout's phone arrangement starts from: which way up the phone is, and the sizes a thumb needs. */

import { CHROME_HEIGHT, isShortTable, PHONE_ONE_ROW, type Rect } from "../view/layout.js";
import { hasOneRowBar } from "../view/loose-online.js";
import type { PlaceInput, PlaceOptions } from "./table-layout.js";

/** Held sideways by its shape, not its form factor: an iPhone SE's 667 by 375 is no wider than a phone. */
export const isSideways = ({ width, height }: Pick<Rect, "width" | "height">): boolean => width > height;

/** An upright phone's table of loose cards: a replay's bar stands on one row at its foot, and its menu holds the rest. */
export const replayStandsOnFoot = (
  layout: Parameters<typeof hasOneRowBar>[0],
  viewport: Pick<Rect, "width" | "height">,
): boolean => hasOneRowBar(layout) && !isSideways(viewport);

/** What docks beside a short table can leave less than this, too little for two sides to face each other. */
const FACING_LEAST = 440;

/** The two sides lie side by side: on a phone held sideways, and on a short table with the room for it. */
export const liesSideways = ({ viewport, area }: Pick<PlaceInput, "viewport" | "area">): boolean =>
  isSideways(viewport) && !(isShortTable(viewport) && area.width < FACING_LEAST);

/** The title bar a short table shares with the larger ones, which lets no picture show behind it. */
export const shortBar = ({ formFactor, viewport, options }: PlaceInput): Rect | null =>
  isShortTable(viewport) ? { ...viewport, height: CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0) } : null;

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

/** An upright phone's title bar: one row. */
export const uprightBarHeight = (options: PlaceOptions): number => PHONE_ONE_ROW + (options.chromeExtra ?? 0);
