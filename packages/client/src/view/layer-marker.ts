/**
 * Where the pad's hold-layer marker sits on the play area: the rest-state RT glyph and, under RT, the "LB RB page n/m"
 * marker (`scenes/board.ts#registerLayerHints`). Both live in the zone's header row, just past the "YOUR PLAY AREA"
 * caption, on the long table and the phone's tabbed board alike.
 *
 * The header's right end holds the Sort button (#1584) and, on a row that scrolls, "N CARDS"
 * (`scenes/board/zones.ts#drawPlayArea`), and a side column (Doctor Strange's Invocation deck, Spectrum's forms) takes
 * the zone's right side. `drawPlayArea` records where the first of those starts (`BoardFrame.playAreaHeader`). When the
 * marker would run into it it moves just above the zone instead, over the gutter, rather than covering either text or
 * the tabs.
 */

import type { Rect } from "./layout.js";

/** The caption's own left inset and its width (the "YOUR PLAY AREA" label at the label size). */
export const CAPTION_INSET = 8;
export const CAPTION_WIDTH = 124;
/** The widest the play area's Sort button is drawn, at the header's right end (#1584), with the count left of it. */
export const SORT_CHIP_WIDTH = 140;
/** Whether the Sort button is drawn: with two cards or more, where an order can change anything. */
export const sortChipShown = (cards: number): boolean => cards >= 2;
/** The header row's centre line below the zone's top. */
export const HEADER_CENTER = 12;
const GAP = 8;

export interface MarkerSpot {
  /** The marker's left edge. */
  readonly x: number;
  /** Its vertical centre. */
  readonly y: number;
}

export function layerMarkerSpot(
  zone: Rect,
  marker: {
    readonly width: number;
    readonly height: number;
    /** Where the header's right-hand contents start, as last drawn (`BoardFrame.playAreaHeader`); null for the zone's edge. */
    readonly headerRight: number | null;
  },
): MarkerSpot {
  const x = zone.x + CAPTION_INSET + CAPTION_WIDTH;
  const right = (marker.headerRight ?? zone.x + zone.width) - GAP;
  if (x + marker.width <= right) return { x, y: zone.y + HEADER_CENTER };
  return { x: zone.x + CAPTION_INSET, y: Math.max(marker.height / 2, zone.y - marker.height / 2 - 2) };
}
