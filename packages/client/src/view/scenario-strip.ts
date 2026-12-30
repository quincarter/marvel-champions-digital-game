/**
 * The one strip of a loose-cards table for what only some scenarios have: scenario decks and areas, the victory
 * display, set-aside cards, evidence, and the cards of the neutral or mission areas. It lies under the schemes and
 * takes the room they leave, so it is the first thing to give way. Pure geometry and what goes in it.
 */

import { CARD_ASPECT, type Rect } from "./layout.js";
import { SCHEME_CARD_ASPECT } from "./scheme-list-layout.js";

export type StripKind = "pile" | "card" | "character" | "scheme" | "setAside" | "evidence" | "reference" | "empty";

export interface StripEntry {
  readonly kind: StripKind;
  /** Entries of one group lie together, under the group's heading when it has one. */
  readonly group: number;
}

/** Width of an entry as a share of its height. */
const ASPECT: Readonly<Record<StripKind, number>> = {
  pile: CARD_ASPECT,
  card: CARD_ASPECT,
  character: CARD_ASPECT,
  scheme: 1.2,
  setAside: 1.2,
  evidence: CARD_ASPECT,
  reference: 1.6,
  empty: 1.2,
};

/** A character is its whole card from this height; lower, that says nothing, and it is a wide tile of its picture. */
const WHOLE_CHARACTER = 120;
const CHARACTER_TILE = 1.35;
/** A scheme is its whole card from this height, its words large enough to miss where the picture is cut. */
const WHOLE_SCHEME = 160;
const aspectOf = (kind: StripKind, height: number): number => {
  if (kind === "character" && height < WHOLE_CHARACTER) return CHARACTER_TILE;
  return kind === "scheme" && height >= WHOLE_SCHEME ? 1 / SCHEME_CARD_ASPECT : ASPECT[kind];
};

const GAP = 8;
const GROUP_GAP = 18;
export const STRIP_HEADING = 16;
/** An entry never drawn shorter than this; past it the strip takes a second row. */
export const STRIP_ENTRY_FLOOR = 40;
/** No pile is narrower: under this its words say nothing. */
export const STRIP_ENTRY_MIN_WIDTH = 56;
/** The height with piles only, and with area cards, which have numbers to read. */
const HEIGHT = { piles: { min: 80, max: 112 }, cards: { min: 104, max: 144 } } as const;
/** The tallest an area's cards get on an ultrawide table (`isWideTable`): no larger than the main scheme beside them. */
const besideMain = ({ width, height }: { readonly width: number; readonly height: number }): number =>
  Math.max(HEIGHT.cards.max, Math.floor(Math.min(height, width * SCHEME_CARD_ASPECT)));
export const STRIP_SPACE = 8;
/** The width the schemes keep when the strip takes a column beside them: a main scheme still near its drawn size. */
const SCHEMES_KEEP_WIDTH = 360;
/** The least height of room the schemes leave that the strip is drawn in as it is. */
// Cards need the height that draws them as wide as a pile may be (78), under their heading.
const WORTH = { piles: 56, cards: 94 } as const;
/** A pile shows its name, some of its back and its whole count; shorter than this it is a line of words. */
export const STRIP_PILE_FLOOR = 80;
/** A folded pile: a small labelled chip that opens what it stands for. */
export const FOLD_HEIGHT = 26;
const FOLD_GAP = 4;
const FOLD_WIDTH = 92;

const hasCards = (entries: readonly StripEntry[]): boolean =>
  entries.some(({ kind }) => kind === "card" || kind === "character" || kind === "scheme");

/** How much of `zone` the schemes' own drawing reaches. */
export interface SchemesExtent {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  /** The smallest main scheme as drawn. */
  readonly main?: { readonly width: number; readonly height: number };
}

export interface StripPlace {
  /** The rect the schemes are laid out in: the whole zone wherever the strip finds room they leave. */
  readonly schemes: Rect;
  readonly strip: Rect;
  /** True where there is no room for the cards themselves: each pile or area is one tile (`foldTiles`) or a chip. */
  readonly folded: boolean;
  /** The strip lies beside the schemes in their own zone, so they have to keep to the side they were measured at. */
  readonly beside: boolean;
  /** How tall its entries may grow there, for `stripLayout`; absent where they keep to their usual height. */
  readonly tallest?: number;
}

/** `count` chips in `width`, as many to a row as keep their words. */
export function foldRows(width: number, count: number): { readonly columns: number; readonly height: number } {
  const columns = Math.max(1, Math.min(count, Math.floor((width + FOLD_GAP) / (FOLD_WIDTH + FOLD_GAP))));
  const rows = Math.max(1, Math.ceil(count / columns));
  return { columns, height: rows * FOLD_HEIGHT + (rows - 1) * FOLD_GAP };
}

const foldRowsIn = (height: number): number => Math.max(1, Math.floor((height + FOLD_GAP) / (FOLD_HEIGHT + FOLD_GAP)));

export function foldLayout(rect: Rect, count: number): readonly Rect[] {
  // Never more rows than the rect holds: past that the chips are narrower, not higher.
  const columns = Math.max(foldRows(rect.width, count).columns, Math.ceil(count / foldRowsIn(rect.height)));
  const rows = Math.ceil(count / columns);
  const width = Math.floor((rect.width - (columns - 1) * FOLD_GAP) / columns);
  const top = rect.y + rect.height - (rows * (FOLD_HEIGHT + FOLD_GAP) - FOLD_GAP);
  return Array.from({ length: count }, (_unused, index) => ({
    x: rect.x + (index % columns) * (width + FOLD_GAP),
    y: top + Math.floor(index / columns) * (FOLD_HEIGHT + FOLD_GAP),
    width,
    height: FOLD_HEIGHT,
  }));
}

/** The least a folded pile's picture is, with its name and count on it, and how tall it grows for its width. */
const FOLD_TILE = { width: 42, height: 48, tallest: 1.45 } as const;

/**
 * The folded piles as picture tiles, where `rect` has the height and the width for `count` of them: in the rows that
 * draw them largest, along its foot. Null where they are chips (`foldLayout`).
 */
export function foldTiles(rect: Rect, count: number): readonly Rect[] | null {
  let best: { readonly columns: number; readonly width: number; readonly height: number } | null = null;
  for (let rows = 1; rows <= count; rows++) {
    const columns = Math.ceil(count / rows);
    const width = Math.floor((rect.width - (columns - 1) * FOLD_GAP) / columns);
    const room = Math.floor((rect.height - (rows - 1) * FOLD_GAP) / rows);
    if (width < FOLD_TILE.width || room < FOLD_TILE.height) continue;
    const height = Math.min(room, Math.floor(width * FOLD_TILE.tallest));
    if (!best || Math.min(width, height) > Math.min(best.width, best.height)) best = { columns, width, height };
  }
  if (!best) return null;
  const { columns, width, height } = best;
  const top = rect.y + rect.height - Math.ceil(count / columns) * (height + FOLD_GAP) + FOLD_GAP;
  return Array.from({ length: count }, (_unused, index) => ({
    x: rect.x + (index % columns) * (width + FOLD_GAP),
    y: top + Math.floor(index / columns) * (height + FOLD_GAP),
    width,
    height,
  }));
}

/** For schemes in one low row: the chips stand folded at its end, in as many columns as its height needs. */
export function stripAtEnd(zone: Rect, chips: number): { readonly schemes: Rect; readonly strip: Rect } {
  const columns = Math.max(1, Math.ceil(chips / foldRowsIn(zone.height)));
  // Past half the row the chips share what there is: every scheme has to stay in sight.
  const width = Math.min(columns * (FOLD_WIDTH + FOLD_GAP) - FOLD_GAP, Math.floor(zone.width / 2));
  const x = zone.x + zone.width - width;
  return { schemes: { ...zone, width: x - STRIP_SPACE - zone.x }, strip: { ...zone, x, width } };
}

/**
 * Where the strip lies in the schemes' zone: in the room they leave under them or beside them, whichever draws it
 * larger; else a column off the side of a wide zone; and on a narrow one it folds to a row of chips, the least it can
 * take. `chips` is how many the folded row has. A column goes on the zone's `inner` side, the one facing the table's
 * middle, so a layout may put the schemes on either side of the table.
 */
export function placeStrip(
  zone: Rect,
  used: SchemesExtent,
  entries: readonly StripEntry[],
  headed: ReadonlySet<number> = new Set(),
  chips: number = entries.length,
  inner: "left" | "right" = "right",
  wide = false,
): StripPlace {
  const kind = hasCards(entries) ? "cards" : "piles";
  const bottom = zone.y + zone.height;
  const grows = wide && kind === "cards";
  const tallest = grows ? (used.main ? besideMain(used.main) : HEIGHT.cards.max) : undefined;
  const grown = tallest === undefined ? {} : { tallest };
  const slotIn = (rect: Rect): number =>
    Math.min(...stripLayout(rect, entries, headed, tallest).slots.map((slot) => slot.height));
  const piled = entries.some((entry) => entry.kind === "pile" || entry.kind === "evidence");
  const tallEnough = (slot: number): boolean =>
    slot >= WORTH[kind] - (headed.size > 0 ? STRIP_HEADING : 0) && (!piled || slot >= STRIP_PILE_FLOOR);
  const spare = Math.floor(bottom - used.bottom - STRIP_SPACE);
  const height = Math.min(spare, tallest ?? HEIGHT[kind].max);
  const under: Rect = { ...zone, y: bottom - height, height };
  const after = Math.ceil(used.right + GROUP_GAP);
  const sides: readonly Rect[] = [
    { x: after, y: zone.y, width: zone.x + zone.width - after, height: zone.height },
    { x: zone.x, y: zone.y, width: Math.floor(used.left - GROUP_GAP) - zone.x, height: zone.height },
  ];
  const room = [under, ...sides]
    .filter((rect) => rect.width >= WORTH[kind] && rect.height >= WORTH[kind])
    .map((rect) => ({ rect, slot: slotIn(rect) }))
    .filter((each) => tallEnough(each.slot))
    .sort((a, b) => b.slot - a.slot)[0];
  if (room) return { schemes: zone, strip: room.rect, folded: false, beside: room.rect !== under, ...grown };
  // A column off the side costs a scheme card nothing while its height decides its size; a band off the foot does.
  const least = Math.ceil(HEIGHT[kind].min * ASPECT[kind === "cards" ? "scheme" : "pile"]) + 2 * STRIP_SPACE;
  // Several characters stand side by side in it, as far as the schemes can spare the width.
  const alone = entries.every((entry) => entry.kind === "character");
  const column = Math.max(
    least,
    alone ? Math.min(oneRow(zone, entries, headed), zone.width - GROUP_GAP - SCHEMES_KEEP_WIDTH) : 0,
  );
  const left = zone.width - column - GROUP_GAP;
  const atRight = inner === "right";
  const side: Rect = { ...zone, x: atRight ? zone.x + zone.width - column : zone.x, width: column };
  // Piles alone read as well as lines, which cost the schemes nothing while there is a line's room under them.
  const lines = kind === "piles" && spare >= foldRows(zone.width, chips).height;
  if (!lines && left >= SCHEMES_KEEP_WIDTH && tallEnough(slotIn(side))) {
    return {
      schemes: { ...zone, x: atRight ? zone.x : zone.x + zone.width - left, width: left },
      strip: side,
      folded: false,
      beside: false,
      ...(grows ? { tallest: HEIGHT.cards.max } : {}),
    };
  }
  const row = foldRows(zone.width, chips).height;
  const strip: Rect = { ...zone, y: bottom - row, height: row };
  const taken = spare >= row ? 0 : row + FOLD_GAP;
  return { schemes: { ...zone, height: zone.height - taken }, strip, folded: true, beside: false };
}

/**
 * `placeStrip` on an ultrawide table, where the entries may grow and the side schemes may be packed in rows of larger
 * cards: the first that leaves every entry as large as on any other table. `used`: how far the schemes reach either way.
 */
export function placeWideStrip(
  zone: Rect,
  used: (packs: boolean) => SchemesExtent,
  entries: readonly StripEntry[],
  headed: ReadonlySet<number>,
  chips: number,
  inner: "left" | "right",
): StripPlace & { readonly packs: boolean } {
  const [loose, close] = [used(false), used(true)];
  const placed = (packs: boolean, grows: boolean) => ({
    ...placeStrip(zone, packs ? close : loose, entries, headed, chips, inner, grows),
    packs,
  });
  const usual = placed(false, false);
  const keeps = (place: StripPlace, was: StripPlace): boolean => stripKeeps(place, was, entries, headed);
  const grown = placed(true, true);
  if (keeps(grown, usual)) return grown;
  const packed = placed(true, false);
  // Not where only a card cut to the strip's width is larger.
  if (keeps(packed, usual) && keeps(usual, packed)) return packed;
  const beside = placed(false, true);
  return keeps(beside, usual) ? beside : usual;
}

/** Whether every entry is drawn as large in `place` as in `usual`. */
function stripKeeps(
  place: StripPlace,
  usual: StripPlace,
  entries: readonly StripEntry[],
  headed: ReadonlySet<number>,
): boolean {
  if (usual.folded || place.folded) return usual.folded;
  const slotsIn = ({ strip, tallest }: StripPlace): readonly Rect[] =>
    stripLayout(strip, entries, headed, tallest).slots;
  const was = slotsIn(usual);
  return slotsIn(place).every(({ width, height }, at) => width >= was[at]!.width && height >= was[at]!.height);
}

/** How wide the entries stand in one row at `zone`'s full height. */
function oneRow(zone: Rect, entries: readonly StripEntry[], headed: ReadonlySet<number>): number {
  const height = Math.min(zone.height - (headed.size > 0 ? STRIP_HEADING : 0), HEIGHT.cards.max);
  const last = rowsFor({ ...zone, width: Infinity }, entries, height).at(-1)!;
  return Math.ceil(last.x + last.width);
}

export interface StripLayout {
  /** One per entry, in order. */
  readonly slots: readonly Rect[];
  /** Where each group's heading goes, by group number; absent for a group without one. */
  readonly headings: ReadonlyMap<number, Rect>;
}

function rowsFor(
  rect: Rect,
  entries: readonly StripEntry[],
  height: number,
): { readonly x: number; readonly row: number; readonly width: number }[] {
  const placed: { x: number; row: number; width: number }[] = [];
  let x = 0;
  let row = 0;
  entries.forEach((entry, index) => {
    const floor = entry.kind === "pile" || entry.kind === "evidence" ? STRIP_ENTRY_MIN_WIDTH : 0;
    const wanted = Math.max(floor, Math.floor(height * aspectOf(entry.kind, height)));
    const width = Math.min(wanted, rect.width);
    const gap = x === 0 ? 0 : entry.group === entries[index - 1]!.group ? GAP : GROUP_GAP;
    if (x + gap + width > rect.width + 0.5) {
      row += 1;
      x = 0;
    } else x += gap;
    placed.push({ x, row, width });
    x += width;
  });
  return placed;
}

/** Every entry in `rect` at the largest one height that holds them all, in one row where it can. */
export function stripLayout(
  rect: Rect,
  entries: readonly StripEntry[],
  headed: ReadonlySet<number> = new Set(),
  /** How tall they may grow (`StripPlace.tallest`). */
  tallest?: number,
): StripLayout {
  const head = headed.size > 0 ? STRIP_HEADING : 0;
  const room = Math.max(1, rect.height - head);
  let height = Math.floor(Math.min(room, tallest ?? HEIGHT[hasCards(entries) ? "cards" : "piles"].max));
  let placed = rowsFor(rect, entries, height);
  const fits = (): boolean => {
    const rows = 1 + (placed.at(-1)?.row ?? 0);
    // Where they may grow, none is cut to the strip's width.
    const cut =
      tallest !== undefined && entries.some(({ kind }) => Math.floor(height * aspectOf(kind, height)) > rect.width);
    return !cut && rows * height + (rows - 1) * GAP <= room + 0.5;
  };
  while (height > 1 && !fits()) {
    height -= 1;
    placed = rowsFor(rect, entries, height);
  }
  const slots = placed.map(({ x, row, width }) => ({
    x: rect.x + x,
    y: rect.y + head + row * (height + GAP),
    width,
    height,
  }));
  const headings = new Map<number, Rect>();
  entries.forEach((entry, index) => {
    if (!headed.has(entry.group)) return;
    const slot = slots[index]!;
    const at = headings.get(entry.group);
    if (!at) headings.set(entry.group, { x: slot.x, y: rect.y, width: slot.width, height: STRIP_HEADING });
    else headings.set(entry.group, { ...at, width: Math.max(at.width, slot.x + slot.width - at.x) });
  });
  // A heading may run on to the next group's, or the strip's end: a lone narrow card has a long name over it.
  const starts = [...headings.values()].map((heading) => heading.x).sort((a, b) => a - b);
  for (const [group, heading] of headings) {
    const next = starts.find((x) => x > heading.x) ?? rect.x + rect.width + GROUP_GAP;
    headings.set(group, { ...heading, width: next - heading.x - GAP });
  }
  return { slots, headings };
}
