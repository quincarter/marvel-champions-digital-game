/**
 * Where the parts of a captive's tile lie (`scenes/board/loose/captive-tile.ts`). Some rows are barely higher than a
 * name and a health bar, so those two are placed first and keep the tile's whole width; the plates and attached cards
 * share what is left above them, the most pressing first, and what has no room is counted.
 */

import type { Rect } from "./layout.js";
import { PLATE_HEIGHT, plateWidth, TILE_INSET, type PictureTilePlan, type TilePlate } from "./picture-tile.js";

export interface CaptiveTileInput {
  readonly rect: Rect;
  readonly bar: boolean;
  readonly name: string;
  readonly plates: readonly TilePlate[];
  readonly attachments: number;
}

const GAP = 2;
const THUMB = { width: 22, height: 31 } as const;
/** A "+N", for plates or attached cards. */
const MORE = 22;
/**
 * The count of attached cards with no picture is pressed, so with two rows it takes its place before any plate; a single
 * row is for what has to be acted on.
 */
const attachedRank = (rows: number): number => (rows > 1 ? 0 : 2.5);

interface Item {
  readonly rank: number;
  width: number;
  /** The plate's place in the input, or what is counted. */
  readonly of: number | "attached" | "more";
}

export function captiveTilePlan({ rect, bar, name, plates, attachments }: CaptiveTileInput): PictureTilePlan {
  const x = rect.x + TILE_INSET + 1;
  const width = rect.width - (TILE_INSET + 1) * 2;
  const barHeight = rect.height < 64 ? 13 : 16;
  const barRect = bar ? { x, y: rect.y + rect.height - TILE_INSET - 1 - barHeight, width, height: barHeight } : null;
  const foot = barRect ? barRect.y - 1 : rect.y + rect.height - TILE_INSET - 2;
  const lines = rect.height >= 84 && name.includes(" ") && name.length * 6 > width ? 2 : 1;
  const nameRect = { x, y: foot - 12 * lines, width, height: 12 * lines };

  const top = rect.y + TILE_INSET + 1;
  const room = nameRect.y - 1 - top;
  const pictured =
    room >= THUMB.height + PLATE_HEIGHT + GAP
      ? Math.min(attachments, Math.floor((width + GAP) / (THUMB.width + GAP)))
      : 0;
  const all = pictured === attachments;
  // A "+N" for the rest takes the last picture's place.
  const thumbCount = all ? pictured : Math.max(0, pictured - 1);
  const thumbs = Array.from({ length: thumbCount }, (_unused, index) => ({
    x: x + width - (index + 1) * THUMB.width - index * GAP,
    y: nameRect.y - 1 - THUMB.height,
    ...THUMB,
  }));
  const above = thumbCount > 0 ? room - THUMB.height - GAP : room;
  const rowCount = Math.max(0, Math.floor((above + GAP) / (PLATE_HEIGHT + GAP)));

  const short: boolean[] = plates.map(() => false);
  const items: Item[] = plates.map((plate, index) => {
    const whole = plateWidth(plate.words);
    short[index] = whole > width && plate.short !== undefined;
    return {
      rank: plate.rank,
      width: Math.min(width, plateWidth(short[index] ? plate.short! : plate.words)),
      of: index,
    };
  });
  if (attachments > thumbCount) items.push({ rank: attachedRank(rowCount), width: MORE, of: "attached" });
  items.sort((a, b) => a.rank - b.rank);

  const rows: Item[][] = Array.from({ length: rowCount }, () => []);
  const free = (row: readonly Item[]): number => width - row.reduce((sum, item) => sum + item.width + GAP, 0);
  const place = (item: Item): boolean => {
    const row = rows.find((each) => free(each) >= item.width);
    row?.push(item);
    return row !== undefined;
  };
  let uncounted = 0;
  for (const item of items) if (!place(item) && item.of !== "attached") uncounted += 1;
  // The plates with no place are counted, the least pressing giving up its own for the count.
  const more: Item = { rank: 9, width: MORE, of: "more" };
  while (uncounted > 0 && rows.length > 0 && !place(more)) {
    const plated = rows.flat().filter((item) => typeof item.of === "number");
    const least = plated.sort((a, b) => b.rank - a.rank)[0];
    if (!least) break;
    const row = rows.find((each) => each.includes(least))!;
    // The most pressing one is never narrowed or counted away: the large view says the rest.
    if (plated.length === 1) break;
    row.splice(row.indexOf(least), 1);
    uncounted += 1;
  }

  const placedPlates: (Rect | null)[] = plates.map(() => null);
  let moreAttached: PictureTilePlan["moreAttached"] = null;
  let morePlates: PictureTilePlan["morePlates"] = null;
  rows.forEach((row, line) => {
    let right = x + width;
    for (const item of row) {
      right -= item.width;
      const at = { x: right, y: top + line * (PLATE_HEIGHT + GAP), width: item.width, height: PLATE_HEIGHT };
      right -= GAP;
      if (item.of === "attached") moreAttached = { rect: at, count: attachments - thumbCount };
      else if (item.of === "more") morePlates = { rect: at, count: uncounted };
      else placedPlates[item.of] = at;
    }
  });

  return {
    stats: [],
    labelled: false,
    bar: barRect,
    name: { rect: nameRect, lines },
    form: null,
    rings: [],
    counters: [],
    thumbs,
    moreAttached,
    plates: placedPlates,
    shortened: short.some(Boolean),
    morePlates,
    saysAll: uncounted === 0,
  };
}
