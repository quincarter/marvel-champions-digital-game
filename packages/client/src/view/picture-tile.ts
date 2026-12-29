/**
 * A card in play as a tile of its picture, for a screen too small for whole cards: its stats at the top left, its name
 * over the bar along its foot, and what the game has put on it (statuses, keywords, counters, attached cards) in the
 * room between. Pure geometry; `scenes/board/loose/tiles/picture-tile.ts` draws it.
 */

import type { Rect } from "./layout.js";
import { chipWidth, type StatWords } from "./stat-chip.js";

/** A count toward a limit as places for cards, the `filled` ones taken. */
export interface PlateSlots {
  readonly filled: number;
  readonly of: number;
}

export interface TilePlate {
  readonly words: string;
  /** Drawn in place of the words. */
  readonly slots?: PlateSlots;
  /** Said instead where the words have no room: a status's initial. */
  readonly short?: string;
  /** Its words are cut short already, for a tile this narrow ("R1"). */
  readonly abridged?: true;
  /** What it says a player has to see before the rest: a lower number gets its room first. */
  readonly rank: number;
  /** Worth saying only in room nothing else wants: without it, it is left off and not counted. */
  readonly spare?: true;
}

export interface PictureTileInput {
  readonly rect: Rect;
  /** The stats' words, in reading order: "THW", "ATK". */
  readonly stats: readonly StatWords[];
  readonly bar: boolean;
  readonly hero: boolean;
  /** The hero's form and aspect, on a line of its own over the name: under the face, never across it. */
  readonly form?: string;
  /** What else lies on the tile (a first player token, a dealt pile), which nothing here covers. */
  readonly keep?: readonly Rect[];
  /** Team-Up pictures on a hero: all of them, or none where they have no room. */
  readonly rings?: number;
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
  /** Null on a tile so low that the line would lie over the face; `morePlates` counts it then. */
  readonly form: { readonly rect: Rect; readonly words: string } | null;
  /** Squares, one a Team-Up picture; empty where they have no room, and words have to stand for them. */
  readonly rings: readonly Rect[];
  readonly counters: readonly Rect[];
  readonly thumbs: readonly Rect[];
  /** "+N" for the attached cards with no picture of their own. */
  readonly moreAttached: { readonly rect: Rect; readonly count: number } | null;
  /** In the order given; null for one that is counted in `morePlates` instead. */
  readonly plates: readonly (Rect | null)[];
  /** The plates with a `short` are to be written with it. */
  readonly shortened: boolean;
  /** "+N" for the plates and counters with no place. */
  readonly morePlates: { readonly rect: Rect; readonly count: number } | null;
  /** Nothing had to be left out, whether or not the count of it had a place. */
  readonly saysAll: boolean;
}

export const TILE_INSET = 3;
export const PLATE_HEIGHT = 14;
const GAP = 2;
const FORM_HEIGHT = 13;
/** How far down a tile its face reaches, as a share of the tile's height. */
const FACE_FOOT = 0.41;
/** The least of its own width the form's line is drawn at, its letters a little smaller. */
const FORM_LEAST = 0.77;
const CHIP_HEIGHT = 15;
/** The narrowest a stat's number is read in. */
const LEAST_CHIP = 12;
const PLATE_CHAR = 5.9;
const THUMB = { width: 22, height: 31 } as const;
const MORE = { width: 22, height: PLATE_HEIGHT } as const;
/** The least height "+N" is read at. */
const LOW_MORE = 11;
/** A bare "+N", where there is no more room. */
const NARROW_MORE = 18;
/** A counter's coin, and its size where that finds no place. */
const COUNTERS = [20, 16] as const;
/** A Team-Up picture's largest size, and the smallest worth drawing. */
const RING = { most: 48, least: 26 } as const;
/** How much of a tile's width a ring may take from the right, beside the face. */
const RING_SIDE = 0.3;
/** The widest plate that may stand beside a hero's face, as a share of the tile's width. */
const SIGN_SIDE = 0.2;
/** What a health bar keeps for its numbers. */
const LEAST_BAR = 28;
/** The narrowest bar that still says a small character's health ("2/2"). */
const LEAST_HEALTH = 18;
/** A name with less room than this says nothing. */
const NAME_ROOM = 30;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** All in capitals a word runs wider than the letters `PLATE_CHAR` is measured on. */
const CAPITAL = 0.9;

export const plateWidth = (words: string): number =>
  Math.ceil(words.length * PLATE_CHAR + (words.match(/\p{Lu}(?=\p{Lu})/gu)?.length ?? 0) * CAPITAL) + 8;

/** One place on a plate of `PlateSlots`: a card lying sideways. */
const SLOT = { width: 12, height: 8, gap: 2 } as const;
const SLOTS_EDGE = 4;

const slotsWidth = ({ of }: PlateSlots): number => of * (SLOT.width + SLOT.gap) - SLOT.gap + SLOTS_EDGE * 2;

/** The places on their plate at `at`, narrower where the plate is. */
export function slotRects(at: Rect, { of }: PlateSlots): readonly Rect[] {
  const width = Math.min(SLOT.width, (at.width - SLOTS_EDGE * 2 - SLOT.gap * (of - 1)) / of);
  const left = at.x + (at.width - of * (width + SLOT.gap) + SLOT.gap) / 2;
  const y = at.y + (at.height - SLOT.height) / 2;
  return Array.from({ length: of }, (_unused, index) => ({
    x: left + index * (width + SLOT.gap),
    y,
    width,
    height: SLOT.height,
  }));
}

/** The stats side by side, else one under another, else their numbers alone. */
function placeStats(
  input: PictureTileInput,
  top: number,
  floor: number,
  worded: boolean,
  /** Where the health bar starts, which a second line of numbers may not cover. */
  barTop: number,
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
  if (worded && reach(wide) <= room) return { rects: wide, labelled: true };
  const column = stats.map((stat, index): Rect => ({
    x: left,
    y: top + index * (CHIP_HEIGHT + 1),
    width: Math.min(room, chipWidth(stat, true)),
    height: CHIP_HEIGHT,
  }));
  if (worded && top + stats.length * (CHIP_HEIGHT + 1) <= floor) return { rects: column, labelled: true };
  // The numbers alone, on a second line where one does not hold them.
  let x = left;
  let y = top;
  const numbers = stats.map((stat): Rect => {
    const width = chipWidth(stat, false);
    if (x > left && x + width > left + room) {
      x = left;
      y += CHIP_HEIGHT + 1;
    }
    const at = { x, y, width: Math.min(room, width), height: CHIP_HEIGHT };
    x += width + GAP;
    return at;
  });
  const each = Math.floor((room - GAP * (stats.length - 1)) / stats.length);
  if (y > top && y + CHIP_HEIGHT > barTop && each >= LEAST_CHIP)
    return {
      rects: stats.map((_stat, index) => ({
        x: left + index * (each + GAP),
        y: top,
        width: each,
        height: CHIP_HEIGHT,
      })),
      labelled: false,
    };
  return { rects: numbers, labelled: false };
}

/**
 * The first free place for a `width` by `height` box, from the top down: against the right edge, then the left, then
 * beside what is already there.
 */
function free(area: Rect, width: number, height: number, taken: readonly Rect[], up = false): Rect | null {
  const edges = [area.x + area.width - width, area.x];
  for (const at of taken) edges.push(at.x - GAP - width, at.x + at.width + GAP);
  for (const x of edges) {
    if (x < area.x || x + width > area.x + area.width) continue;
    for (let step = 0; step + height <= area.height; step += 1) {
      const at: Rect = { x, y: up ? area.y + area.height - height - step : area.y + step, width, height };
      if (!taken.some((other) => overlaps(at, { ...other, height: other.height + 1 }))) return at;
    }
  }
  return null;
}

/**
 * Team-Up pictures under the stats at the left, else in a column at the right beside the face; none where neither holds
 * them all at a size worth drawing.
 */
function placeRings(
  area: Rect,
  faceFoot: number,
  count: number,
  stats: readonly Rect[],
  taken: readonly Rect[],
): readonly Rect[] {
  if (count === 0) return [];
  const foot = area.y + area.height;
  const under = Math.max(area.y, ...stats.map((at) => at.y + at.height + GAP));
  const right = area.x + area.width;
  const row = (size: number): Rect[] =>
    Array.from({ length: count }, (_, index) => ({
      x: area.x + index * (size + GAP),
      y: foot - size,
      width: size,
      height: size,
    }));
  const column = (size: number): Rect[] =>
    Array.from({ length: count }, (_, index) => ({
      x: right - size,
      y: foot - size - index * (size + GAP),
      width: size,
      height: size,
    }));
  const largest = Math.floor(Math.min(RING.most, foot - under, area.width / count - GAP));
  const beside = Math.floor(Math.min(RING.most, area.width * RING_SIDE));
  for (const [at, most] of [
    [row, largest],
    [column, beside],
  ] as const)
    for (let size = most; size >= RING.least; size -= 1) {
      const rings = at(size);
      // A second picture in the row starts under the face.
      const clear = (ring: Rect, index: number): boolean =>
        ring.y >= (at === row && index > 0 ? faceFoot : area.y) && !taken.some((other) => overlaps(ring, other));
      if (rings.every(clear)) return rings;
    }
  return [];
}

const formLineTop = (name: Rect): number => name.y - FORM_HEIGHT;
const underTheFace = (rect: Rect, y: number): boolean => y >= rect.y + rect.height * FACE_FOOT;

/**
 * The form's line on the name; null where it would lie over the face, or where the stats and what is kept clear leave it
 * no room. Beside either of those it is the aspect alone: the stats say which side is up.
 */
function placeForm(
  { rect, form, keep = [] }: PictureTileInput,
  name: Rect,
  stats: readonly Rect[],
): PictureTilePlan["form"] {
  const y = formLineTop(name);
  if (!form || !underTheFace(rect, y)) return null;
  const line: Rect = { x: name.x, y, width: name.width, height: FORM_HEIGHT };
  const x = Math.max(line.x, ...stats.filter((at) => overlaps(at, line)).map((at) => at.x + at.width + GAP));
  const right = Math.min(line.x + line.width, ...keep.filter((at) => overlaps(at, line)).map((at) => at.x - GAP));
  const room = right - x;
  const aspects = form.split(" · ").slice(1).join(" · ");
  for (const words of [form, aspects]) {
    const wide = plateWidth(words);
    if (words && room >= wide * FORM_LEAST) return { words, rect: { ...line, x, width: Math.min(room, wide) } };
  }
  // With the whole line and still too long (a deck of every aspect), as much of it as fits.
  return room >= name.width ? { words: aspects || form, rect: line } : null;
}

/** What a crowded tile gives up, in this order, until it can say every status and count the rest it cannot. */
interface Concessions {
  readonly mostThumbs: number;
  readonly nameLines: 1 | 2;
  readonly wordedStats: boolean;
  readonly short: boolean;
}
const CONCESSIONS: readonly Concessions[] = [
  { mostThumbs: Infinity, nameLines: 2, wordedStats: true, short: false },
  { mostThumbs: 0, nameLines: 2, wordedStats: true, short: false },
  { mostThumbs: 0, nameLines: 1, wordedStats: true, short: false },
  { mostThumbs: 0, nameLines: 1, wordedStats: true, short: true },
  { mostThumbs: 0, nameLines: 1, wordedStats: false, short: true },
];

/** A plate of this rank or lower changes what the player may do now (a status, a mark), so it is never only counted. */
const MUST_SAY = 2;
/** The rank of the "▶" that says a card can be used, beside its gold edge. */
export const USABLE_RANK = 4;

const MINI = { sliver: 40, narrow: 58, tall: 84 } as const;

/**
 * Too small for a name to say more than its first letters: such a card is its picture in a card's pale edge, so it still
 * looks like a card to press, and the group it fans out into says the rest. A narrow one with the height for a name on
 * two lines still says it.
 */
export const isMiniCard = ({ width, height }: Rect): boolean =>
  height < 34 || width < MINI.sliver || (width < MINI.narrow && height < MINI.tall);

/** What a mini card still says: what the player must know, and the sign that it can be used where that has room. */
export const miniPlates = <Plate extends TilePlate>(plates: readonly Plate[], rect: Rect): readonly Plate[] => {
  const roomy = (words: string): boolean =>
    plateWidth(words) + (TILE_INSET + 1) * 2 <= rect.width && PLATE_HEIGHT + (TILE_INSET + 1) * 2 <= rect.height;
  return plates.filter((plate) => plate.rank <= MUST_SAY || (plate.rank === USABLE_RANK && roomy(plate.words)));
};

export function pictureTilePlan(input: PictureTileInput): PictureTilePlan {
  const plan = planWithout(input);
  if (!input.plates.some((plate) => plate.spare)) return plan;
  const { name, form, bar, morePlates, moreAttached } = plan;
  // Beside a "+1" or anything cut short it would only look like the reason for them.
  const full =
    !plan.saysAll ||
    plan.shortened ||
    !plan.labelled ||
    moreAttached !== null ||
    input.plates.some((plate) => plate.abridged);
  const area: Rect = {
    x: input.rect.x + TILE_INSET + 1,
    y: input.rect.y + TILE_INSET + 1,
    width: input.rect.width - (TILE_INSET + 1) * 2,
    height: Math.max(0, (form?.rect ?? name.rect).y - 1 - (input.rect.y + TILE_INSET + 1)),
  };
  const drawn = [...plan.stats, ...plan.rings, ...plan.counters, ...plan.thumbs, ...plan.plates, ...(input.keep ?? [])];
  const taken = [...drawn, form?.rect, bar, morePlates?.rect, moreAttached?.rect].filter((at) => at != null);
  const said = plan.plates[Symbol.iterator]();
  const plates = input.plates.map((plate) => {
    if (!plate.spare) return said.next().value ?? null;
    const at = full ? null : free(area, plateWidth(plate.words), PLATE_HEIGHT, taken);
    if (at) taken.push(at);
    return at;
  });
  return { ...plan, plates };
}

/** The plan of everything but the spare plates, whose places `pictureTilePlan` finds in what this leaves. */
function planWithout(all: PictureTileInput): PictureTilePlan {
  const input = { ...all, plates: all.plates.filter((plate) => !plate.spare) };
  let plan: PictureTilePlan | null = null;
  /** The first that says all but the form: what stands where nothing the tile gives up makes room for that. */
  let formless: PictureTilePlan | null = null;
  for (const concessions of CONCESSIONS) {
    plan = planWith(input, concessions);
    const { plates, morePlates } = plan;
    const unsaid = plates.some((at, index) => at === null && (!morePlates || input.plates[index]!.rank <= MUST_SAY));
    // The stats as numbers leave the form its line, where the face does.
    const crowdedOut = input.form && !plan.form && underTheFace(input.rect, formLineTop(plan.name.rect));
    if (unsaid || plan.counters.length !== input.counters || plan.name.rect.width < NAME_ROOM) continue;
    if (!crowdedOut) return plan;
    formless ??= plan;
  }
  return formless ?? plan!;
}

function planWith(
  input: PictureTileInput,
  { mostThumbs, nameLines, wordedStats, short }: Concessions,
): PictureTilePlan {
  const { rect, hero } = input;
  const small = rect.height < 64;
  const low = hero && rect.height < 72;
  const barHeight = low ? 14 : hero ? 18 : small ? 13 : 16;
  let bar: Rect | null = input.bar
    ? {
        x: rect.x + TILE_INSET + 1,
        y: rect.y + rect.height - TILE_INSET - 1 - barHeight,
        width: rect.width - (TILE_INSET + 1) * 2,
        height: barHeight,
      }
    : null;
  const foot = bar ? bar.y - 1 : rect.y + rect.height - TILE_INSET - 2;
  const lineHeight = low ? 14 : hero ? (input.form ? 17 : 20) : 12;
  // A second line for a name that needs it, where the picture stays the larger part.
  const long = input.name.length * 6 > rect.width - 10 && input.name.includes(" ");
  const lines = nameLines === 2 && !hero && long && rect.height >= (bar ? 84 : 46) ? 2 : 1;
  const nameHeight = lineHeight * lines;
  let name: Rect = {
    x: rect.x + TILE_INSET + 1,
    y: foot - nameHeight,
    width: rect.width - (TILE_INSET + 1) * 2,
    height: nameHeight,
  };

  const top = rect.y + TILE_INSET + 1;
  const { rects, labelled } = placeStats(input, top, name.y - 1, wordedStats, bar && !hero ? bar.y : Infinity);
  // Lower still, they reach the health bar, which starts past them; where that leaves it no room they are not said.
  let stats = rects;
  if (bar && !hero) {
    const { x, y, width, height } = bar;
    const past = Math.max(x, ...stats.filter((at) => overlaps(at, bar!)).map((at) => at.x + at.width + GAP));
    if (x + width - past >= LEAST_HEALTH) bar = { x: past, y, width: x + width - past, height };
    else stats = [];
  }
  const form = placeForm(input, name, stats);
  const areaFoot = (form?.rect ?? name).y;
  const area: Rect = { x: name.x, y: top, width: name.width, height: Math.max(0, areaFoot - 1 - top) };
  const faceFoot = Math.min(areaFoot - 1, Math.max(top, rect.y + rect.height * FACE_FOOT));
  const underFace: Rect = { ...area, y: faceFoot, height: Math.max(0, areaFoot - 1 - faceFoot) };
  // On the lowest tiles the stats reach down into the name's line: the name takes what is left beside them.
  const reaching = stats.filter((at) => overlaps(at, name));
  if (reaching.length > 0) {
    const right = Math.max(...reaching.map((at) => at.x + at.width)) + GAP;
    name = { ...name, x: right, width: Math.max(0, name.x + name.width - right) };
  }
  const taken: Rect[] = [...stats, ...(form ? [form.rect] : []), ...(input.keep ?? [])];
  const rings = placeRings(area, faceFoot, input.rings ?? 0, stats, taken);
  taken.push(...rings);
  /** Where what has no free place goes: the end of the name's line, or of the bar's once the name has given it all. */
  const offLine = (width: number = MORE.width, least = LEAST_BAR): Rect | null => {
    const line = name.width >= width || !bar ? name : bar;
    if (line.width - width - GAP < (line === name ? -GAP : least)) return null;
    const left = { ...line, width: Math.max(0, line.width - width - GAP) };
    if (line === name) name = left;
    else bar = left;
    return { x: left.x + left.width + GAP, y: line.y, width, height: Math.min(MORE.height, line.height) };
  };
  const widthOf = ({ words, short: brief, slots }: TilePlate): number =>
    slots ? slotsWidth(slots) : plateWidth(short ? (brief ?? words) : words);

  const plates: (Rect | null)[] = input.plates.map(() => null);
  const placed: number[] = [];
  const placePlates = (wanted: (rank: number) => boolean): void => {
    const order = input.plates.map((_plate, index) => index).filter((index) => wanted(input.plates[index]!.rank));
    for (const index of order.sort((a, b) => input.plates[a]!.rank - input.plates[b]!.rank)) {
      // A hero's lesser words go as low as they can and never over the face: the rest are counted.
      const fromFoot = hero && input.plates[index]!.rank > MUST_SAY;
      const width = Math.min(area.width, widthOf(input.plates[index]!));
      const at =
        free(fromFoot ? underFace : area, width, PLATE_HEIGHT, taken, fromFoot) ??
        // A sign ("▶") is small enough to stand beside the face.
        (fromFoot && width <= area.width * SIGN_SIDE ? free(area, width, PLATE_HEIGHT, taken, true) : null);
      if (!at) continue;
      plates[index] = at;
      placed.push(index);
      taken.push(at);
    }
  };
  placePlates((rank) => rank <= MUST_SAY);
  if (short)
    input.plates.forEach((plate, index) => {
      if (plate.rank <= MUST_SAY) plates[index] ??= offLine(Math.min(area.width / 2, widthOf(plate)));
    });

  const counters: Rect[] = [];
  for (let index = 0; index < input.counters; index++) {
    const at = free(area, COUNTERS[0], COUNTERS[0], taken) ?? free(area, COUNTERS[1], COUNTERS[1], taken);
    if (!at) break;
    counters.push(at);
    taken.push(at);
  }

  // The attached cards stand in a row over the name, from the right; what does not fit is counted.
  const thumbs: Rect[] = [];
  let moreAttached: PictureTilePlan["moreAttached"] = null;
  /** Numbers left out, and attached cards with no room for a count of their own, which join the other one. */
  let uncounted = rects.length - stats.length;
  if (input.attachments > 0) {
    const y = areaFoot - 1 - THUMB.height;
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
        : (free(area, MORE.width, MORE.height, taken, true) ?? offLine());
      const count = input.attachments - pictured;
      if (at) {
        moreAttached = { rect: at, count };
        taken.push(at);
      } else uncounted += count;
    }
    taken.push(...thumbs);
  }

  placePlates((rank) => rank > MUST_SAY);
  // On a hero the count keeps to the right of the face, a little lower where the token leaves it less.
  const beside: Rect = { ...area, x: area.x + area.width - MORE.width, width: MORE.width };
  const moreSpot = (): Rect | null =>
    (hero
      ? (free(beside, MORE.width, MORE.height, taken, true) ?? free(beside, MORE.width, LOW_MORE, taken, true))
      : null) ?? free(area, MORE.width, MORE.height, taken, hero);
  const formless = input.form && !form ? 1 : 0;
  let left = plates.filter((at) => at === null).length + formless + input.counters - counters.length + uncounted;
  let morePlates: PictureTilePlan["morePlates"] = null;
  if (left > 0) {
    let at = moreSpot();
    // The least important plate drawn gives its place to the count.
    while (!at && placed.length > 0 && input.plates[placed.at(-1)!]!.rank > MUST_SAY) {
      const index = placed.pop()!;
      taken.splice(taken.indexOf(plates[index]!), 1);
      plates[index] = null;
      left += 1;
      at = moreSpot();
    }
    at ??= offLine() ?? offLine(NARROW_MORE);
    if (at) morePlates = { rect: at, count: left };
    else if (moreAttached) moreAttached = { ...moreAttached, count: moreAttached.count + left };
    else {
      // On a sliver of a tile not even the count has a place: it never takes a character's health.
      const last = input.bar ? offLine(NARROW_MORE, LEAST_HEALTH) : offLine(MORE.width, 0);
      if (last) morePlates = { rect: last, count: left };
    }
  }
  // A sliver says nothing.
  if (name.width < 12) name = { ...name, width: 0 };
  return {
    stats,
    labelled,
    bar,
    name: { rect: name, lines },
    form,
    rings,
    counters,
    thumbs,
    moreAttached,
    plates,
    shortened: short,
    morePlates,
    saysAll: left === 0,
  };
}

/** What a tag laid on a tile has to keep clear of, measured from the tile's own corner, so it holds as the tile moves. */
export interface TagRoom {
  readonly area: Rect;
  readonly avoid: readonly Rect[];
  /** Covered only where the tag has no other place: whoever the tag is about, its numbers are not. */
  readonly stats: readonly Rect[];
  /** What a tag may stand in for, first to last, covering the whole of it, and a line that may have room beside it. */
  readonly words?: {
    readonly line: Rect;
    readonly plates: readonly Rect[];
    /** They are given up only once no shorter tag fits beside them. */
    readonly kept?: boolean;
  };
  /** The part of the picture under the face, where a tag goes if any wording of it fits, over words before a face. */
  readonly underFace?: Rect;
  /** Every plate has its place, so the tile itself says all there is to say about the card. */
  readonly saysAll: boolean;
}

/** The box round them all. */
const around = (boxes: readonly Rect[]): Rect => {
  const x = Math.min(...boxes.map((at) => at.x));
  const y = Math.min(...boxes.map((at) => at.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((at) => at.x + at.width)) - x,
    height: Math.max(...boxes.map((at) => at.y + at.height)) - y,
  };
};

/** `namePlate`: a hero's name as it was drawn, which leaves the rest of its line free. */
export function tagRoomOf(
  rect: Rect,
  plan: PictureTilePlan,
  keep: readonly Rect[] = [],
  namePlate: Rect | null = null,
): TagRoom {
  const own = (at: Rect): Rect => ({ ...at, x: at.x - rect.x, y: at.y - rect.y });
  const { counters, thumbs, plates, moreAttached, morePlates, name, form, rings, stats } = plan;
  const held = [moreAttached?.rect, morePlates?.rect, ...plates].filter((at) => at !== null && at !== undefined);
  const faceFoot = Math.ceil(rect.height * FACE_FOOT);
  const line = own(name.rect);
  return {
    area: {
      x: TILE_INSET,
      y: TILE_INSET,
      width: rect.width - TILE_INSET * 2,
      height: Math.max(0, (form?.rect ?? name.rect).y - 1 - rect.y - TILE_INSET),
    },
    avoid: [...held, ...counters, ...thumbs, ...rings, ...keep].map(own),
    stats: stats.map(own),
    ...(namePlate
      ? {
          underFace: { ...line, y: faceFoot, height: Math.max(0, line.y + line.height - faceFoot) },
          words: {
            line,
            plates: [...(form ? [form.rect] : []), namePlate].map(own),
          },
        }
      : {}),
    saysAll: plan.saysAll,
  };
}

/** How much taller than what it covers a tag may be. */
const TAG_OVER = 8;

/** Free of `others`, and between the ends of the words' line. */
const clearOnLine = ({ line }: NonNullable<TagRoom["words"]>, at: Rect, others: readonly Rect[]): boolean =>
  at.x >= line.x && at.x + at.width <= line.x + line.width && !others.some((other) => overlaps(at, other));

/** Beside the words on their line, where that leaves room: it keeps off a face. */
function spotBesideWords({ area, avoid, stats, words }: TagRoom, width: number, height: number): Rect | null {
  if (!words) return null;
  const { line, plates } = words;
  const at = { x: line.x + line.width - width, y: line.y + line.height - height, width, height };
  return at.y >= area.y && clearOnLine(words, at, [...avoid, ...stats, ...plates]) ? at : null;
}

/** In the place of some of the words, covering the whole of them: the picture tells whose card it is, its numbers not. */
function spotOverWords({ area, avoid, stats, words }: TagRoom, width: number, height: number): Rect | null {
  if (!words) return null;
  const { line, plates } = words;
  const right = line.x + line.width;
  // Two lines of a tag take the place of them all.
  for (const plate of plates.length > 1 ? [...plates, around(plates)] : plates) {
    if (height > plate.height + TAG_OVER) continue;
    const at = {
      x: Math.max(line.x, Math.min(plate.x, right - Math.max(width, plate.width))),
      y: Math.max(area.y, plate.y + plate.height - Math.max(height, plate.height)),
      width: Math.max(width, plate.width),
      height: Math.max(height, plate.height),
    };
    const others = plates.filter((other) => !within(other, plate));
    if (clearOnLine(words, at, [...avoid, ...stats, ...others])) return at;
  }
  return null;
}

const within = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

/** In `area`, as near its middle (or its foot) as it can, over none of `taken`. */
function spotInArea(area: Rect, taken: readonly Rect[], width: number, height: number, atFoot = false): Rect | null {
  const spareX = area.width - width;
  const spareY = area.height - height;
  if (spareX < 0 || spareY < 0) return null;
  const steps = Array.from({ length: Math.floor(spareY) + 1 }, (_, step) => step);
  const wanted = atFoot ? spareY : spareY / 2;
  steps.sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
  for (const x of [
    area.x + spareX / 2,
    area.x + spareX,
    area.x,
    ...taken.flatMap((at) => [at.x - GAP - width, at.x + at.width + GAP]),
  ])
    for (const step of steps) {
      const at = { x, y: area.y + step, width, height };
      if (x < area.x || x > area.x + spareX) break;
      if (!taken.some((other) => overlaps(at, other))) return at;
    }
  return null;
}

/**
 * Where a tag goes on a card, given in several sizes, its fullest words first: a shorter one that covers nothing that
 * must be read before a longer one that does. `index` says which. Null when even the shortest would hide what the card
 * has to say.
 */
export function tagPlace(
  room: TagRoom,
  sizes: readonly { readonly width: number; readonly height: number }[],
): { readonly spot: Rect; readonly index: number } | null {
  type Way = (width: number, height: number) => Rect | null;
  const beside: Way = (width, height) => spotBesideWords(room, width, height);
  const over: Way = (width, height) => spotOverWords(room, width, height);
  const { area, underFace, avoid, stats } = room;
  const plates = room.words?.plates ?? [];
  const low =
    (taken: readonly Rect[]): Way =>
    (width, height) =>
      underFace ? spotInArea(underFace, taken, width, height, true) : null;
  const ways: readonly Way[] = [
    ...(room.words?.kept
      ? [beside, over]
      : [(width: number, height: number) => beside(width, height) ?? over(width, height)]),
    low([...avoid, ...stats, ...plates]),
    low([...avoid, ...stats]),
    (width, height) => spotInArea(area, [...avoid, ...stats, ...plates], width, height),
    (width, height) => spotInArea(area, [...avoid, ...stats], width, height),
    (width, height) => spotInArea(area, avoid, width, height),
  ];
  for (const way of ways)
    for (const [index, { width, height }] of sizes.entries()) {
      const spot = way(width, height);
      if (spot) return { spot, index };
    }
  return null;
}

/** Where a tag of this size lies in `room`; null when it would cover what must be read. */
export const tagSpot = (room: TagRoom, width: number, height: number): Rect | null =>
  tagPlace(room, [{ width, height }])?.spot ?? null;
