/**
 * Where a "jump to price" scrolls the stall to. The stall's scrollport ends at the action bar, so a tier's cards are on screen exactly
 * when they end above the scrollport's bottom. The heading goes to the top (with a little air) when the whole tier fits; a tier taller
 * than the scrollport cannot show its heading and its last card together, so its cards are brought up to end at the scrollport's
 * bottom instead (the heading is above, and the chip says which tier it is).
 *
 * All positions are in the same space (the page's viewport pixels): `headingTop` and `tierBottom` of the tier, `portTop` and
 * `portHeight` of the scrollport. Returns the scroll change to apply (positive scrolls down).
 */
/** The air left above a heading scrolled to the top, px. */
export const TIER_AIR = 12;

export function tierScrollDelta(input: {
  readonly headingTop: number;
  readonly tierBottom: number;
  readonly portTop: number;
  readonly portHeight: number;
  readonly air?: number;
}): number {
  const air = input.air ?? TIER_AIR;
  const toHeading = input.headingTop - input.portTop - air;
  const portBottom = input.portTop + input.portHeight;
  // Scrolling by `toHeading` moves the tier's bottom to `tierBottom - toHeading`: it must still end above the scrollport's bottom.
  const bottomAfter = input.tierBottom - toHeading;
  if (bottomAfter <= portBottom) return toHeading;
  return input.tierBottom - portBottom;
}
