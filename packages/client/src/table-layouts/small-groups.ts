/**
 * The card groups of a small table (a phone, a tablet held upright), for any layout: they fan out, and the one that is
 * out takes a row of its own under the schemes (`view/open-row.ts`). A villain phase along the foot or grown over the
 * table leaves no room for that.
 */

import { insertOpenRow } from "../view/open-row.js";
import type { PlacedZones, PlaceInput } from "./table-layout.js";

/** `placed` with its groups; `fixed` names the zones the opened row never moves. */
export function withSmallGroups(
  placed: PlacedZones,
  { viewport, options }: PlaceInput,
  fixed: readonly string[] = [],
): PlacedZones {
  const opens = (options.villainFoot ?? 0) === 0 && !options.villainBand?.tall;
  const cards = { ...placed, pictureTiles: true, cardGroups: { opens } };
  if (!opens || !options.openGroup) return cards;
  const { zones, opened } = insertOpenRow(placed.zones, options.openGroup, viewport.height, fixed);
  return { ...cards, zones, opened };
}
