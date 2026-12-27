/**
 * A card in play as a tile of its picture, for a screen too small for whole cards: its stats at the top left, its name
 * over the bar along its foot, and what the game has put on it (statuses, keywords, counters, attached cards) in the
 * room between. Pure geometry; `scenes/board/loose/tiles/picture-tile.ts` draws it.
 */

import type { Rect } from "./layout.js";

export interface TilePlate {
  readonly words: string;
  /** What it says a player has to see before the rest: a lower number gets its room first. */
  readonly rank: number;
}

export interface PictureTileInput {
  readonly rect: Rect;
  /** The stats' words, in reading order: "THW", "ATK". */
  readonly stats: readonly {
    readonly label: string;
    readonly value: string;
    /** What is written after it. */ extra?: string;
  }[];
  readonly bar: boolean;
  readonly hero: boolean;
  /** What else lies on the tile (a first player token, a dealt pile), which nothing here covers. */
  readonly keep?: readonly Rect[];
  readonly counters: number;
  readonly attachments: number;
  readonly plates: readonly TilePlate[];
  /** The name's length, for how many lines it may take. */
  readonly name: string;
}

export interface PictureTilePlan {
  /** One a stat; `labelled` is false where only the numbers fit. */
  readonly stats: readonly Rect[];
  readonly labelled: boolean;
  readonly bar: Rect | null;
  readonly name: { readonly rect: Rect; readonly lines: 1 | 2 };
  readonly counters: readonly Rect[];
  readonly thumbs: readonly Rect[];
  /** "+N" for the attached cards with no picture of their own. */
  readonly moreAttached: { readonly rect: Rect; readonly count: number } | null;
  /** In the order given; null for one that is counted in `morePlates` instead. */
  readonly plates: readonly (Rect | null)[];
  readonly morePlates: { readonly rect: Rect; readonly count: number } | null;
}

export const TILE_INSET = 3;
export const PLATE_HEIGHT = 14;
const GAP = 2;
const CHIP_HEIGHT = 15;
/** What a character of a stat chip or a plate takes, bold, at the size it is drawn. */
const CHIP_CHAR = 6.1;
const PLATE_CHAR = 5.9;
const THUMB = { width: 22, height: 31 } as const;
const MORE = { width: 22, height: PLATE_HEIGHT } as const;
const COUNTER = 20;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export const plateWidth = (words: string): number => Math.ceil(words.length * PLATE_CHAR) + 8;

const chipWidth = (stat: PictureTileInput["stats"][number], labelled: boolean): number =>
  Math.ceil(((labelled ? stat.label.length + 0.6 : 0) + stat.value.length + (stat.extra?.length ?? 0)) * CHIP_CHAR) + 7;

/** The stats side by side, else one under another, else their numbers alone. */
function placeStats(
  input: PictureTileInput,
  top: number,
  floor: number,
): { readonly rects: readonly Rect[]; readonly labelled: boolean } {
  const { rect, stats } = input;
  const left = rect.x + TILE_INSET + 1;
  const corner = (input.keep ?? []).filter((at) => at.y < top + CHIP_HEIGHT && at.x > left);
  const room = Math.min(rect.width - (TILE_INSET + 1) * 2, ...corner.map((at) => at.x - GAP - left));
  const row = (labelled: boolean): Rect[] => {
    let x = left;
    return stats.map((stat) => {
      const at = { x, y: top, width: chipWidth(stat, labelled), height: CHIP_HEIGHT };
      x += at.width + GAP;
      return at;
    });
  };
  const reach = (rects: readonly Rect[]): number => Math.max(0, ...rects.map((at) => at.x + at.width - left));
  const wide = row(true);
  if (reach(wide) <= room) return { rects: wide, labelled: true };
  const column = stats.map((stat, index): Rect => ({
    x: left,
    y: top + index * (CHIP_HEIGHT + 1),
    width: Math.min(room, chipWidth(stat, true)),
    height: CHIP_HEIGHT,
  }));
  if (top + stats.length * (CHIP_HEIGHT + 1) <= floor) return { rects: column, labelled: true };
  return { rects: row(false).filter((at) => at.x + at.width <= left + room + 1), labelled: false };
}

/** The first free place for a `width` by `height` box, from the top down against the right edge, then the left. */
function free(area: Rect, width: number, height: number, taken: readonly Rect[], up = false): Rect | null {
  for (const x of [area.x + area.width - width, area.x]) {
    for (let step = 0; step + height <= area.height; step += 1) {
      const at: Rect = { x, y: up ? area.y + area.height - height - step : area.y + step, width, height };
      if (!taken.some((other) => overlaps(at, { ...other, height: other.height + 1 }))) return at;
    }
  }
  return null;
}

export function pictureTilePlan(input: PictureTileInput): PictureTilePlan {
  // A small tile with no room even to count what it cannot say gives up a picture's room for that, then the name's
  // second line.
  const unsaid = (plan: PictureTilePlan): boolean => plan.plates.includes(null) && !plan.morePlates;
  let plan = planWith(input, Infinity, 2);
  if (unsaid(plan) && plan.thumbs.length > 0) plan = planWith(input, 0, 2);
  if (unsaid(plan) && plan.name.lines === 2) plan = planWith(input, 0, 1);
  return plan;
}

function planWith(input: PictureTileInput, mostThumbs: number, nameLines: 1 | 2): PictureTilePlan {
  const { rect, hero } = input;
  const small = rect.height < 64;
  const barHeight = hero ? 18 : small ? 13 : 16;
  const bar: Rect | null = input.bar
    ? {
        x: rect.x + TILE_INSET + 1,
        y: rect.y + rect.height - TILE_INSET - 1 - barHeight,
        width: rect.width - (TILE_INSET + 1) * 2,
        height: barHeight,
      }
    : null;
  const foot = bar ? bar.y - 1 : rect.y + rect.height - TILE_INSET - 2;
  const lineHeight = hero ? 20 : 12;
  // A second line for a name that needs it, where the picture stays the larger part.
  const long = input.name.length * 6 > rect.width - 10 && input.name.includes(" ");
  const lines = nameLines === 2 && !hero && long && rect.height >= (bar ? 84 : 46) ? 2 : 1;
  const nameHeight = lineHeight * lines;
  const name: Rect = {
    x: rect.x + TILE_INSET + 1,
    y: foot - nameHeight,
    width: rect.width - (TILE_INSET + 1) * 2,
    height: nameHeight,
  };

  const top = rect.y + TILE_INSET + 1;
  const { rects: stats, labelled } = placeStats(input, top, name.y - 1);
  const area: Rect = { x: name.x, y: top, width: name.width, height: Math.max(0, name.y - 1 - top) };
  const taken: Rect[] = [...stats, ...(input.keep ?? [])];

  const counters: Rect[] = [];
  for (let index = 0; index < input.counters; index++) {
    const at = free(area, COUNTER, COUNTER, taken);
    if (!at) break;
    counters.push(at);
    taken.push(at);
  }

  // The attached cards stand in a row over the name, from the right; what does not fit is counted.
  const thumbs: Rect[] = [];
  let moreAttached: PictureTilePlan["moreAttached"] = null;
  if (input.attachments > 0) {
    const y = name.y - 1 - THUMB.height;
    const slots: Rect[] = [];
    for (let x = area.x + area.width - THUMB.width; x >= area.x; x -= THUMB.width + GAP) {
      const at: Rect = { x, y, ...THUMB };
      if (y < area.y || taken.some((other) => overlaps(at, other))) break;
      slots.push(at);
    }
    const all = Math.min(slots.length, mostThumbs) >= input.attachments;
    const pictured = all ? input.attachments : Math.min(mostThumbs, Math.max(0, slots.length - 1));
    thumbs.push(...slots.slice(0, pictured));
    if (!all) {
      const spare = slots[pictured];
      const at = spare
        ? { x: spare.x, y: spare.y + spare.height - MORE.height, ...MORE }
        : (free(area, MORE.width, MORE.height, taken, true) ?? {
            x: area.x + area.width - MORE.width,
            y: name.y,
            ...MORE,
          });
      moreAttached = { rect: at, count: input.attachments - pictured };
      taken.push(at);
    }
    taken.push(...thumbs);
  }

  const plates: (Rect | null)[] = input.plates.map(() => null);
  const order = input.plates
    .map((_plate, index) => index)
    .sort((a, b) => input.plates[a]!.rank - input.plates[b]!.rank);
  const placed: number[] = [];
  for (const index of order) {
    const at = free(area, Math.min(area.width, plateWidth(input.plates[index]!.words)), PLATE_HEIGHT, taken);
    if (!at) continue;
    plates[index] = at;
    placed.push(index);
    taken.push(at);
  }
  let left = plates.filter((at) => at === null).length;
  let morePlates: PictureTilePlan["morePlates"] = null;
  if (left > 0) {
    let at = free(area, MORE.width, MORE.height, taken);
    // The least important plate drawn gives its place to the count.
    while (!at && placed.length > 0) {
      const index = placed.pop()!;
      taken.splice(taken.indexOf(plates[index]!), 1);
      plates[index] = null;
      left += 1;
      at = free(area, MORE.width, MORE.height, taken);
    }
    if (at) morePlates = { rect: at, count: left };
  }
  return { stats, labelled, bar, name: { rect: name, lines }, counters, thumbs, moreAttached, plates, morePlates };
}
