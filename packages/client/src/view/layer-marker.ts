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
 * The same marker among a small table's headings, which have no caption beside them: on the highest line of `words`
 * (the headings and Sort) with room for it, as far right as it lies on none of them nor on `inWay` (the hero's card,
 * your piles). Where every line is full it goes under the first one, at the right end, and never above the zone,
 * where the main scheme's threat may be.
 */
export function layerMarkerAmong(
  zone: Rect,
  marker: { readonly width: number; readonly height: number },
  words: readonly Rect[],
  inWay: readonly (Rect | null | undefined)[],
): MarkerSpot {
  const taken = [...words, ...inWay.filter((rect) => rect !== null && rect !== undefined)];
  const ends = [zone.x + zone.width, ...taken.map((rect) => rect.x - MARKER_GAP)].sort((a, b) => b - a);
  /** The clear spot furthest right on the line `y`. */
  const on = (y: number, clearOf: readonly Rect[]): MarkerSpot | undefined =>
    ends
      .map((end) => ({ x: end - marker.width, y }))
      .find(
        ({ x }) =>
          x >= zone.x && !clearOf.some((rect) => rectsOverlap({ ...marker, x, y: y - marker.height / 2 }, rect)),
      );
  const lines = [...words].sort((a, b) => a.y - b.y);
  const first = lines[0];
  if (!first) return on(zone.y + HEADER_CENTER, taken) ?? { x: zone.x, y: zone.y + HEADER_CENTER };
  for (const { y, height } of lines) {
    const spot = on(y + height / 2, taken);
    if (spot) return spot;
  }
  const under = first.y + first.height + MARKER_GAP + marker.height / 2;
  return on(under, taken) ?? { x: Math.max(zone.x, zone.x + zone.width - marker.width), y: under };
}

const MARKER_GAP = 4;
