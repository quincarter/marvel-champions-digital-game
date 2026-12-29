/**
 * The card groups of a small table (a phone, a tablet held upright), for any layout: they fan out, and the one that is
 * out takes a row of its own under the schemes (`view/open-row.ts`). A villain phase along the foot or grown over the
 * table leaves no room for that, and neither does a table so low that the row would press your allies or the enemies
 * out of sight.
 */

import { headingsFit, LOWEST_GROUP, smallPlayRects } from "../view/card-group.js";
import { insertOpenRow } from "../view/open-row.js";
import { roomToOpen } from "../view/stack-state.js";
import type { PlacedZones, PlaceInput, UngroupedZones } from "./table-layout.js";

/** `placed` with its cards loose and in groups; `fixed` names the zones the opened row never moves. */
export function withSmallGroups(
  placed: UngroupedZones,
  { viewport, options }: PlaceInput,
  fixed: readonly string[] = [],
): PlacedZones {
  const opens = roomToOpen(options) && rowLeavesRoom(placed.zones, viewport.height, fixed);
  // The player's way with their minions reaches every small shape: tiles, where Automatic is the grid.
  const minions = { choice: options.minionLayout ?? "auto", compact: true };
  const cards = { ...placed, looseCards: true as const, pictureTiles: true, cardGroups: { opens }, minions };
  if (!opens || !options.openGroup) return cards;
  const { zones, opened } = insertOpenRow(placed.zones, options.openGroup, viewport.height, fixed);
  return { ...cards, zones, opened };
}

/** Whether the tallest opened row still leaves your allies and the enemies height enough to read their health. */
function rowLeavesRoom(placed: PlacedZones["zones"], screenHeight: number, fixed: readonly string[]): boolean {
  const { zones, opened } = insertOpenRow(placed, { group: "upgrade", sideways: false }, screenHeight, fixed);
  const { playArea, me, myPiles, enemies } = zones;
  if (!playArea || !enemies) return true;
  const { allies, rest } = smallPlayRects(playArea, me ?? null, myPiles ?? null, opened.rect);
  return Math.min(allies.height, enemies.height) >= LOWEST_GROUP && headingsFit(allies, rest);
}
