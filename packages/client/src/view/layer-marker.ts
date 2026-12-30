/**
 * Where the pad's hold-layer marker sits on the play area: the rest-state RT glyph and, under RT, the "LB RB page n/m"
 * marker (`scenes/board.ts#registerLayerHints`). Both live in the zone's header row, just past the "YOUR PLAY AREA"
 * caption, on the long table and the phone's tabbed board alike.
 *
 * The header's right end holds the Sort button (#1584) and, on a row that scrolls, "N CARDS"
 * (`scenes/board/zones.ts#drawPlayArea`), and a side column (Doctor Strange's Invocation deck, Spectrum's forms) takes
 * the zone's right side. `drawPlayArea` records where the first of those starts (`BoardFrame.playAreaHeader`, laid out by `view/play-area-header.ts`). When the
 * marker would run into it it moves just above the zone instead, over the gutter, rather than covering either text or
 * the tabs.
 */

import { rectsOverlap, type Rect } from "./layout.js";
import { CAPTION_INSET, CAPTION_WIDTH } from "./play-area-header.js";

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
    /** Where the caption ends, for a table that does not start it at the zone's left edge. */
    readonly captionRight?: number | undefined;
  },
): MarkerSpot {
  const x = marker.captionRight ?? zone.x + CAPTION_INSET + CAPTION_WIDTH;
  const right = (marker.headerRight ?? zone.x + zone.width) - GAP;
  if (x + marker.width <= right) return { x, y: zone.y + HEADER_CENTER };
  return aboveZone(zone, marker.height);
}

/** Over the gutter above the zone, and never off the top of the screen. */
const aboveZone = (zone: Rect, height: number): MarkerSpot => ({
  x: zone.x + CAPTION_INSET,
  y: Math.max(height / 2, zone.y - height / 2 - 2),
});

/**
 * The same marker among a small table's headings, which have no caption beside them: on the first line of `words` (the
 * headings and Sort), as far right as it lies on none of them nor on the hero's card, `hero`. Where the line is full it
 * goes just above the zone, as the other marker does.
 */
export function layerMarkerAmong(
  zone: Rect,
  marker: { readonly width: number; readonly height: number },
  words: readonly Rect[],
  hero: Rect | null,
): MarkerSpot {
  const first = [...words].sort((a, b) => a.y - b.y)[0];
  const y = first ? first.y + first.height / 2 : zone.y + HEADER_CENTER;
  const inWay = hero ? [...words, hero] : words;
  const ends = [zone.x + zone.width, ...inWay.map((rect) => rect.x - MARKER_GAP)].sort((a, b) => b - a);
  for (const end of ends) {
    const spot = { x: end - marker.width, y: y - marker.height / 2, width: marker.width, height: marker.height };
    if (spot.x >= zone.x && !inWay.some((rect) => rectsOverlap(spot, rect))) return { x: spot.x, y };
  }
  return aboveZone(zone, marker.height);
}

const MARKER_GAP = 4;
