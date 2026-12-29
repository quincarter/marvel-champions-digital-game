/**
 * The player's cards in play on a table of loose cards, as pure geometry: groups (allies, supports, upgrades), each with
 * its own heading beside it. As the table fills, things give way in this order:
 *
 * 1. one row of full-size cards (`row`);
 * 2. copies of one card lie as a stack (`stacked`);
 * 3. two rows, allies and supports above, upgrades below (`two`);
 * 4. a row scrolls sideways (`scroll`), never drawing a card under `LOOSE_PLAY_FLOOR`.
 *
 * In a tall area, before anything has to scroll, upgrades and supports fold into one tile each (`tiles`,
 * `view/loose-group-tile.ts`). `scenes/board/loose/play-area.ts` draws what this decides.
 */
import { EDGE_MIN_STEP, edgeStepFor } from "./attachment-edges.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { groupTileLayout } from "./loose-group-tile.js";
import type { PlayGroup } from "./play-sheet.js";

/** The line over the cards: whose area, how many cards, Sort. */
export const LOOSE_PLAY_HEADER = 20;
/** A group's heading beside its cards: as wide as a finger. */
export const LOOSE_HEAD_WIDTH = 44;
const HEAD_GAP = 6;
const CARD_GAP = 8;
const ROW_GAP = 6;
/** Between one group and the next heading in a row. */
const GROUP_GAP = 8;
/** A full card is never shorter than this, where the area is tall enough to give it. */
export const LOOSE_PLAY_FLOOR = 120;
/** The Sort button's own column, where two rows leave no height for the line over the cards. */
export const LOOSE_PLAY_END = 84;
/** A card of another group beside an ally in one row. */
const OTHER_SHARE = 0.82;
const OTHER_ALONE_SHARE = 0.9;
/** A row's cards shrink this far, or to the drawn card heights, before anything else gives way. */
const ROW_SHRINK = 0.85;
const ALLY_DRAWN = 223;
const OTHER_DRAWN = 182;
/** A scrolling single row's cards, as a share of full height. */
const SCROLL_SHARE = 0.7;
/** A picture in a tile narrower than this says too little: the cards scroll instead. */
export const LOOSE_THUMB_LEAST = 28;
/** On an upright screen, an area at least this tall folds into tiles before it scrolls. */
const TALL_HEIGHT = 240;
/** An ally tile is at most this wide for its height. */
const ALLY_TILE_SHAPE = 1.36;
const ALLY_TILE_SHARE = 0.54;
/** The most of a row the allies take from a group beside them that overruns too. */
const ALLY_LEAD = 0.6;
/** The most attachments an ally makes room for as edges. */
const ROOMY_EDGES = 3;
/** The least the column of form cards and second decks leaves the cards: a heading and two cards at the floor. */
export const LOOSE_PLAY_KEEP = LOOSE_HEAD_WIDTH + HEAD_GAP + 2 * Math.floor(LOOSE_PLAY_FLOOR * CARD_ASPECT) + CARD_GAP;

export interface LooseCardInput {
  /** Copies with the same key may lie as one stack; null never does. */
  readonly stack: string | null;
  /** Attachments, for an ally that may show them as edges. */
  readonly attachments: number;
}

export interface LooseGroupInput {
  readonly kind: PlayGroup;
  readonly cards: readonly LooseCardInput[];
}

export interface LoosePlayAreaInput {
  /** The play area, its heading line included. */
  readonly area: Rect;
  /** In reading order: allies first. Empty groups are left out. */
  readonly groups: readonly LooseGroupInput[];
  readonly cardScale: number;
  /** The same area as the standard card size gives it: a larger size draws no card smaller than it is there. */
  readonly standard?: Rect | undefined;
  /** False while the game asks to choose among these cards: every card then keeps its own place in a row. */
  readonly fold: boolean;
  /** An upright screen (a tablet held tall): the only place groups fold into tiles. */
  readonly portrait: boolean;
}

export interface LooseEntry {
  readonly kind: PlayGroup;
  /** Indices into the group's cards, those lying together first to last. */
  readonly members: readonly number[];
  /** Before any scroll. */
  readonly slot: Rect;
  /** The room to the left of an ally for its attachments' edges. */
  readonly edgeRoom: Rect | null;
}

export interface LooseLane {
  /** Which group's scroll it keeps: its first. */
  readonly key: PlayGroup;
  readonly area: Rect;
  /** Row by row, left to right. */
  readonly entries: readonly LooseEntry[];
  readonly scrolls: boolean;
  /** Whether its cards are landscape tiles (name band over a cut picture). */
  readonly landscape: boolean;
}

export interface LooseGroupTile {
  readonly kind: PlayGroup;
  readonly rect: Rect;
  /** The pictures inside, copies together. */
  readonly stacks: readonly (readonly number[])[];
}

export type LoosePlayMode = "row" | "stacked" | "two" | "scroll" | "tiles";

export interface LoosePlayAreaLayout {
  readonly mode: LoosePlayMode;
  readonly heads: readonly { readonly kind: PlayGroup; readonly rect: Rect }[];
  readonly lanes: readonly LooseLane[];
  readonly tiles: readonly LooseGroupTile[];
  /** The column at the right end that takes the Sort button when there is no line over the cards; null with the line. */
  readonly end: Rect | null;
}

interface Stack {
  readonly members: readonly number[];
  readonly attachments: number;
}

interface Group {
  readonly kind: PlayGroup;
  readonly cards: readonly Stack[];
}

interface Sizes {
  readonly ally: number;
  readonly other: number;
}

const widthOf = (height: number): number => Math.floor(height * CARD_ASPECT);
const rowWidth = (count: number, width: number): number => (count > 0 ? count * (width + CARD_GAP) - CARD_GAP : 0);
const heightOf = (sizes: Sizes, kind: PlayGroup): number => (kind === "ally" ? sizes.ally : sizes.other);

function grouped(groups: readonly LooseGroupInput[], stacking: boolean): readonly Group[] {
  return groups
    .filter((group) => group.cards.length > 0)
    .map((group) => {
      const stacks: { members: number[]; attachments: number }[] = [];
      const byKey = new Map<string, number[]>();
      group.cards.forEach((card, index) => {
        const held = stacking && card.stack !== null ? byKey.get(card.stack) : undefined;
        if (held) {
          held.push(index);
          return;
        }
        const members = [index];
        stacks.push({ members, attachments: card.attachments });
        if (card.stack !== null) byKey.set(card.stack, members);
      });
      return { kind: group.kind, cards: stacks };
    });
}

/** The width headings and the gaps between groups take from a row of `count` groups. */
const headsWidth = (count: number): number =>
  count * (LOOSE_HEAD_WIDTH + HEAD_GAP) + Math.max(0, count - 1) * GROUP_GAP;

/** The column beside the cards, no wider than leaves them `LOOSE_PLAY_KEEP` (`gap` and the 8 px margins too). */
export const looseSideColumnWidth = (rectWidth: number, wanted: number, gap: number): number =>
  Math.min(wanted, Math.max(0, rectWidth - 8 - gap - LOOSE_PLAY_KEEP));

/** One row holding everything without a scroll, or null. */
function oneRow(area: Rect, groups: readonly Group[], floor: Sizes, scale: number): Sizes | null {
  const full = Math.max(0, area.height - 2);
  const allies = groups.some((group) => group.kind === "ally");
  const sizes = { ally: full, other: Math.floor(full * (allies ? OTHER_SHARE : OTHER_ALONE_SHARE)) };
  const cardsAt = (shrink: number): number =>
    groups.reduce(
      (sum, group) => sum + rowWidth(group.cards.length, widthOf(Math.floor(heightOf(sizes, group.kind) * shrink))),
      0,
    );
  const room = area.width - headsWidth(groups.length);
  // The least this row may shrink to: no card under the floor, the drawn height, or most of its full height.
  const least = Math.max(
    ...groups.map((group) => {
      const height = heightOf(sizes, group.kind);
      const drawn = group.kind === "ally" ? ALLY_DRAWN : OTHER_DRAWN;
      const min = heightOf(floor, group.kind);
      return Math.max(Math.min(ROW_SHRINK, drawn / Math.max(1, height)), Math.min(1, min / Math.max(1, height)));
    }),
  );
  // A larger card size keeps full cards rather than shrinking them to fit.
  const min = scale > 1 ? 1 : least;
  for (let shrink = 1; shrink >= min - 1e-9; shrink -= 0.01) {
    if (cardsAt(shrink) <= room)
      return { ally: Math.floor(sizes.ally * shrink), other: Math.floor(sizes.other * shrink) };
  }
  return null;
}

/** Which groups go on which of two rows: allies and supports above, the rest below. */
function twoRows(groups: readonly Group[]): readonly (readonly Group[])[] {
  const upper = groups.filter((group) => group.kind === "ally" || group.kind === "support");
  const lower = groups.filter((group) => group.kind === "upgrade" || group.kind === "other");
  if (upper.length > 0 && lower.length > 0) return [upper, lower];
  const only = upper.length > 0 ? upper : lower;
  return only.length > 1 ? [only.slice(0, 1), only.slice(1)] : [only];
}

interface Body {
  /** The cards' room, headings included. */
  readonly rect: Rect;
  readonly end: Rect | null;
}

/** The room for two rows of at least `floor`: under the heading line, or the whole area with Sort at its end. */
function twoRowBody(area: Rect, floor: number): Body | null {
  const need = floor * 2 + ROW_GAP;
  if (area.height - LOOSE_PLAY_HEADER >= need) return { rect: underHeader(area), end: null };
  if (area.height < need || area.width - LOOSE_PLAY_END - GROUP_GAP < LOOSE_PLAY_KEEP) return null;
  const rect = { ...area, width: area.width - LOOSE_PLAY_END - GROUP_GAP };
  return { rect, end: { ...area, x: area.x + area.width - LOOSE_PLAY_END, width: LOOSE_PLAY_END } };
}

const underHeader = (area: Rect): Rect => ({
  ...area,
  y: area.y + LOOSE_PLAY_HEADER,
  height: Math.max(0, area.height - LOOSE_PLAY_HEADER),
});

interface Placed {
  readonly heads: LoosePlayAreaLayout["heads"][number][];
  readonly lanes: LooseLane[];
}

/** Lays `groups` side by side in one row of `rect`, each behind its heading, sharing the width by what they need. */
function placeRow(into: Placed, rect: Rect, groups: readonly Group[], sizes: Sizes): void {
  const needs = groups.map((group) => rowWidth(group.cards.length, widthOf(heightOf(sizes, group.kind))));
  const room = rect.width - headsWidth(groups.length);
  const widths = [...shareWidth(room, needs, groups[0]!.kind === "ally")];
  // What the cards leave over goes to the lanes with attachments to show as edges, moving the groups after them along.
  let spare = room - widths.reduce((sum, width) => sum + width, 0);
  groups.forEach((group, i) => {
    if (group.kind !== "ally") return;
    const wanted = group.cards.reduce(
      (sum, card) => sum + Math.min(card.attachments, ROOMY_EDGES) * edgeStepFor(heightOf(sizes, group.kind)),
      0,
    );
    const given = Math.min(Math.max(0, spare), wanted);
    widths[i] = widths[i]! + given;
    spare -= given;
  });
  // A lane that would scroll with less than two cards in sight: one row for all of them, the headings stacked beside it.
  if (
    groups.length > 1 &&
    groups.some(
      (group, i) => widths[i]! < needs[i]! && widths[i]! < 2 * widthOf(heightOf(sizes, group.kind)) + CARD_GAP,
    )
  ) {
    const each = Math.floor((rect.height - (groups.length - 1) * 2) / groups.length);
    groups.forEach((group, i) =>
      into.heads.push({
        kind: group.kind,
        rect: { x: rect.x, y: rect.y + i * (each + 2), width: LOOSE_HEAD_WIDTH, height: each },
      }),
    );
    const x = rect.x + LOOSE_HEAD_WIDTH + HEAD_GAP;
    into.lanes.push(lane({ ...rect, x, width: rect.x + rect.width - x }, groups, sizes, 1));
    return;
  }
  let x = rect.x;
  groups.forEach((group, i) => {
    into.heads.push({ kind: group.kind, rect: { x, y: rect.y, width: LOOSE_HEAD_WIDTH, height: rect.height } });
    x += LOOSE_HEAD_WIDTH + HEAD_GAP;
    into.lanes.push(lane({ ...rect, x, width: widths[i]! }, [group], sizes, 1));
    x += widths[i]! + GROUP_GAP;
  });
}

/**
 * Each lane what it needs when all fit; else the small ones keep theirs and the rest share what is left. Allies lead:
 * beside other groups that overrun, they take up to `ALLY_LEAD` of the room.
 */
function shareWidth(room: number, needs: readonly number[], alliesLead: boolean): readonly number[] {
  if (alliesLead && needs.length === 2 && needs[0]! + needs[1]! > room) {
    const first = Math.min(needs[0]!, Math.max(Math.floor(room * ALLY_LEAD), room - needs[1]!));
    return [first, room - first];
  }
  const widths = needs.map(() => 0);
  let left = Math.max(0, room);
  const order = needs.map((_, i) => i).sort((a, b) => needs[a]! - needs[b]!);
  order.forEach((i, at) => {
    widths[i] = Math.min(needs[i]!, Math.floor(left / (order.length - at)));
    left -= widths[i]!;
  });
  return widths;
}

/** The groups' cards in one lane, `rows` high. */
function lane(area: Rect, groups: readonly Group[], sizes: Sizes, rows: number): LooseLane {
  const cards = groups.flatMap((group) => group.cards.map((card) => ({ kind: group.kind, card })));
  const columns = Math.ceil(cards.length / rows);
  const rowHeight = (area.height - (rows - 1) * ROW_GAP) / rows;
  let x = area.x;
  const entries = cards.map(({ kind, card }, index): LooseEntry => {
    // Never wider than the lane, or it could not be scrolled wholly into it.
    const height = Math.min(heightOf(sizes, kind), Math.floor(rowHeight), Math.floor(area.width / CARD_ASPECT));
    const width = widthOf(height);
    if (index % columns === 0) x = area.x;
    const slot = {
      x,
      y: area.y + Math.floor(index / columns) * (rowHeight + ROW_GAP) + Math.floor((rowHeight - height) / 2),
      width,
      height,
    };
    x += width + CARD_GAP;
    return { kind, members: card.members, slot, edgeRoom: null };
  });
  const withRooms = rows === 1 ? makeEdgeRoom(area, entries, cards) : entries;
  const right = withRooms.reduce((most, entry) => Math.max(most, entry.slot.x + entry.slot.width), area.x);
  return {
    key: groups[0]!.kind,
    area,
    entries: withRooms,
    scrolls: right > area.x + area.width + 0.5,
    landscape: false,
  };
}

/** Room for edges comes only out of what is spare: it never shrinks a card or starts the row scrolling. */
function makeEdgeRoom(
  area: Rect,
  entries: readonly LooseEntry[],
  cards: readonly { readonly kind: PlayGroup; readonly card: Stack }[],
): readonly LooseEntry[] {
  const placed = [...entries];
  const last = placed.at(-1);
  let spare = last ? area.x + area.width - last.slot.x - last.slot.width : 0;
  cards.forEach(({ kind, card }, index) => {
    if (kind !== "ally" || card.attachments <= 0 || spare < EDGE_MIN_STEP) return;
    const slot = placed[index]!.slot;
    const room = Math.min(spare, Math.min(card.attachments, ROOMY_EDGES) * edgeStepFor(slot.height));
    spare -= room;
    for (let at = index; at < placed.length; at += 1) {
      const moved = placed[at]!;
      placed[at] = { ...moved, slot: { ...moved.slot, x: moved.slot.x + room } };
    }
    placed[index] = { ...placed[index]!, edgeRoom: { x: slot.x, y: slot.y, width: room, height: slot.height } };
  });
  return placed;
}

/** Two rows of one height; a lone group takes both rows as one scroll. */
function placeTwo(body: Body, groups: readonly Group[]): LoosePlayAreaLayout {
  const rows = twoRows(groups);
  const height = Math.floor((body.rect.height - ROW_GAP) / 2);
  const sizes = { ally: height, other: height };
  const into: Placed = { heads: [], lanes: [] };
  if (rows.length === 1) {
    const x = body.rect.x + LOOSE_HEAD_WIDTH + HEAD_GAP;
    into.heads.push({ kind: rows[0]![0]!.kind, rect: { ...body.rect, width: LOOSE_HEAD_WIDTH } });
    into.lanes.push(lane({ ...body.rect, x, width: body.rect.x + body.rect.width - x }, rows[0]!, sizes, 2));
  } else
    rows.forEach((row, i) =>
      placeRow(into, { ...body.rect, y: body.rect.y + i * (height + ROW_GAP), height }, row, sizes),
    );
  const scrolls = into.lanes.some((each) => each.scrolls);
  return { mode: scrolls ? "scroll" : "two", ...into, tiles: [], end: body.end };
}

/** A tall area: allies out as tiles on top, every other group folded into one tile of its own under them. */
function placeTiles(area: Rect, input: LoosePlayAreaInput): LoosePlayAreaLayout | null {
  const body = underHeader(area);
  const stacked = grouped(input.groups, true);
  const allies = stacked.find((group) => group.kind === "ally");
  const rest = stacked.filter((group) => group.kind !== "ally");
  if (rest.length === 0) return null;
  const into: Placed = { heads: [], lanes: [] };
  let top = body.y;
  if (allies) {
    const x = body.x + LOOSE_HEAD_WIDTH + HEAD_GAP;
    const width = body.x + body.width - x;
    const count = allies.cards.length;
    const share = Math.floor((width - CARD_GAP * (count - 1)) / count);
    // Shorter before any ally goes out of sight, though never under the floor.
    const height = Math.min(
      Math.floor((body.height - ROW_GAP) * ALLY_TILE_SHARE),
      Math.max(LOOSE_PLAY_FLOOR, Math.floor((share + 1) / CARD_ASPECT)),
    );
    const tile = Math.max(widthOf(height), Math.min(Math.floor(height * ALLY_TILE_SHAPE), share));
    into.heads.push({ kind: "ally", rect: { ...body, width: LOOSE_HEAD_WIDTH, height } });
    const entries = allies.cards.map((card, i): LooseEntry => ({
      kind: "ally",
      members: card.members,
      slot: { x: x + i * (tile + CARD_GAP), y: top, width: tile, height },
      edgeRoom: null,
    }));
    into.lanes.push({
      key: "ally",
      area: { x, y: top, width, height },
      entries,
      scrolls: rowWidth(count, tile) > width + 0.5,
      landscape: tile > height * CARD_ASPECT * 1.15,
    });
    top += height + ROW_GAP;
  }
  // The tiles share the width by how many pictures each holds, none squeezed under two fifths of an even share.
  const room = body.width - GROUP_GAP * (rest.length - 1);
  const even = room / rest.length;
  const weights = rest.map((group) => Math.max(group.cards.length, 1));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const wanted = weights.map((weight) => Math.max(even * 0.6, (room * weight) / total));
  const scale = room / wanted.reduce((sum, width) => sum + width, 0);
  let x = body.x;
  const tiles = rest.map((group, i): LooseGroupTile => {
    const width = Math.floor(wanted[i]! * scale);
    const rect = { x, y: top, width, height: body.y + body.height - top };
    x += width + GROUP_GAP;
    return { kind: group.kind, rect, stacks: group.cards.map((card) => card.members) };
  });
  const legible = tiles.every((tile) =>
    groupTileLayout(tile.rect, tile.stacks.length).thumbs.every((thumb) => thumb.width >= LOOSE_THUMB_LEAST),
  );
  return legible ? { mode: "tiles", ...into, tiles, end: null } : null;
}

/** One row that scrolls, for an area too short for two. */
function placeScrollingRow(area: Rect, groups: readonly Group[], floor: Sizes, scale: number): LoosePlayAreaLayout {
  const body = underHeader(area);
  const full = Math.max(0, body.height - 2);
  const share = scale > 1 ? 1 : SCROLL_SHARE;
  const sized = (min: number): number => Math.min(full, Math.max(min, Math.floor(full * share)));
  const ally = sized(floor.ally);
  const sizes = { ally, other: Math.min(ally, sized(floor.other)) };
  const into: Placed = { heads: [], lanes: [] };
  placeRow(into, body, groups, sizes);
  return { mode: "scroll", ...into, tiles: [], end: null };
}

/** The least each kind of card may be drawn: the floor, or what the standard card size draws where that is more. */
function floors(standard: LoosePlayAreaLayout | null): Sizes {
  const drawn = (allies: boolean): number => {
    const heights = (standard?.lanes ?? []).flatMap((each) =>
      each.entries.filter((entry) => (entry.kind === "ally") === allies).map((entry) => entry.slot.height),
    );
    return Math.max(LOOSE_PLAY_FLOOR, heights.length > 0 ? Math.min(...heights) : 0);
  };
  return { ally: drawn(true), other: drawn(false) };
}

export function loosePlayAreaLayout(input: LoosePlayAreaInput): LoosePlayAreaLayout {
  const { area, cardScale } = input;
  const loose = grouped(input.groups, false);
  if (loose.length === 0) return { mode: "row", heads: [], lanes: [], tiles: [], end: null };
  const standard =
    cardScale > 1 && input.standard ? loosePlayAreaLayout({ ...input, area: input.standard, cardScale: 1 }) : null;
  const floor = floors(standard);
  const body = underHeader(area);
  const single = (groups: readonly Group[], sizes: Sizes, mode: LoosePlayMode): LoosePlayAreaLayout => {
    const into: Placed = { heads: [], lanes: [] };
    placeRow(into, body, groups, sizes);
    return { mode, ...into, tiles: [], end: null };
  };

  const row = oneRow(body, loose, floor, cardScale);
  if (row) return single(loose, row, "row");
  const groups = input.fold ? grouped(input.groups, true) : loose;
  if (input.fold) {
    const stacked = oneRow(body, groups, floor, cardScale);
    if (stacked) return single(groups, stacked, "stacked");
  }
  const twoBody = twoRowBody(area, Math.max(floor.ally, floor.other));
  const two = twoBody ? placeTwo(twoBody, groups) : null;
  if (two && two.mode === "two") return two;
  // A larger card size never turns cards the standard size draws whole into pictures.
  const mayFold =
    input.fold && input.portrait && area.height >= TALL_HEIGHT && (!standard || standard.mode === "tiles");
  if (mayFold) {
    const tiles = placeTiles(area, input);
    if (tiles) return tiles;
  }
  return two ?? placeScrollingRow(area, groups, floor, cardScale);
}

/** A second deck or form card is never cut smaller than this to match small cards in play: its count has to read. */
const COLUMN_CARD_LEAST = 96;

/** How tall a card lies in this layout: the cards that are not allies, which keep the row's full height. */
export function looseCardHeight(layout: LoosePlayAreaLayout): number {
  const entries = layout.lanes.flatMap((each) => each.entries);
  const others = entries.filter((entry) => entry.kind !== "ally");
  const heights = (others.length > 0 ? others : entries).map((entry) => entry.slot.height);
  return heights.length > 0 ? Math.min(...heights) : 0;
}

/**
 * How tall the column's piles and form cards are: as tall as a card in play, less where its rows would not all end
 * above `bottom`. `rows` gives each row's own lines (heading, footer), and the rows are `gap` apart from `top` down.
 */
export function looseColumnCardHeight(input: {
  readonly inPlay: number;
  readonly top: number;
  readonly bottom: number;
  readonly rows: readonly number[];
  readonly gap: number;
}): number {
  const { inPlay, top, bottom, rows, gap } = input;
  if (rows.length === 0) return 0;
  const lines = rows.reduce((sum, row) => sum + row, 0) + gap * (rows.length - 1);
  const fit = Math.floor((bottom - top - lines) / rows.length);
  return Math.max(0, Math.min(Math.max(inPlay, COLUMN_CARD_LEAST), fit));
}
