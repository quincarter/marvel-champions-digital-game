/**
 * Where a card group's heading lies and what it takes from the group's place: over the cards, or read upward beside
 * them where the place is too low for both. The drawer and whatever budgets a group's room read this one rule.
 */
import { GROUP_HEADING } from "./card-group.js";
import type { Rect } from "./layout.js";

/** The width of an upright heading, and the gap between it and the cards. */
export const HEADING_BESIDE = 26;
const BESIDE_GAP = 4;
/** The lowest tile a heading may stand over. */
const LOWEST_TILE = 40;

export const headingBeside = (height: number): boolean => height < GROUP_HEADING + LOWEST_TILE;

/** The width an upright heading takes from a place of this height: none where the heading stands over the cards. */
export const headingWidth = (height: number): number => (headingBeside(height) ? HEADING_BESIDE + BESIDE_GAP : 0);

/** The room past an upright heading. */
export const pastHeading = (area: Rect): Rect => ({
  ...area,
  x: area.x + HEADING_BESIDE + BESIDE_GAP,
  width: area.width - HEADING_BESIDE - BESIDE_GAP,
});
