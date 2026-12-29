/**
 * The player's cards in play on a table of loose cards, as pure geometry: groups (allies, supports, upgrades), each with
 * its own heading beside it. Every way of laying them whole is measured, and the one whose smallest card is largest is
 * taken:
 *
 * 1. one row (`row`), or with copies of one card lying as a stack (`stacked`);
 * 2. two rows (`two`), the groups parted between them, or one group wrapping onto the second.
 *
 * At the same size the earlier one wins, so copies lie apart and the row stays single until another way draws larger
 * cards. With no way that keeps every card at its floor they are `crowded`: groups that fan out (`view/card-group.ts`).
 *
 * `scenes/board/loose/play-area.ts` draws what this decides.
 */
import { EDGE_MIN_STEP, edgeStepFor } from "./attachment-edges.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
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
/** A crowded area too short for two rows measures its cards, for the column beside them, at this share of its height. */
const CROWDED_SHARE = 0.7;
/** The gap between two headings stacked beside one lane, and the lowest each still says its count and ready count. */
const HEAD_STACK_GAP = 2;
const HEAD_LEAST = 80;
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
  readonly area: Rect;
  /** Row by row, left to right. */
  readonly entries: readonly LooseEntry[];
}

export type LoosePlayMode = "row" | "stacked" | "two" | "crowded";

export interface LoosePlayAreaLayout {
  readonly mode: LoosePlayMode;
  /** Empty, as `lanes` is, when `crowded`: the groups are laid by `view/card-group.ts`. */
  readonly heads: readonly { readonly kind: PlayGroup; readonly rect: Rect }[];
  readonly lanes: readonly LooseLane[];
  /** The column at the right end that takes the Sort button when there is no line over the cards; null with the line. */
  readonly end: Rect | null;
  /** How tall a card in play measures here, the column of second decks and form cards beside them sized to it. */
  readonly cardHeight: number;
}

type Arranged = Omit<LoosePlayAreaLayout, "cardHeight">;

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

/** The width an ally's attachments show as edges in, beside a card of this height. */
const edgesWanted = (kind: PlayGroup, card: Stack, height: number): number =>
  kind === "ally" ? Math.min(card.attachments, ROOMY_EDGES) * edgeStepFor(height) : 0;

/** A group's cards side by side, with the room for their attachments where `edges` asks for it. */
const laneWidth = (group: Group, sizes: Sizes, edges: boolean): number => {
  const height = heightOf(sizes, group.kind);
  return group.cards.reduce(
    (sum, card) => sum + (edges ? edgesWanted(group.kind, card, height) : 0),
    rowWidth(group.cards.length, widthOf(height)),
  );
};

/**
 * What an arrangement may give up to fit. Nothing (`apart`); the room for attachments' edges, which then lie on their
 * ally (`bare`); the groups' own lanes too, their headings stacked beside one (`shared`). The last two are tried in turn
 * only where nothing fits before them, and only at the floor, so a card added never draws the others larger.
 */
type Give = "apart" | "bare" | "shared";

/** One row of one or more groups: each behind its own heading, or all in one lane with their headings stacked. */
interface Row {
  readonly groups: readonly Group[];
  readonly shared: boolean;
  /** Its width counts the room for attachments' edges. */
  readonly edges: boolean;
}

/** A row of `groups` of these sizes in `width` by `height`, giving up what `give` allows. Null where too narrow. */
function rowOf(groups: readonly Group[], sizes: Sizes, width: number, height: number, give: Give): Row | null {
  const edges = give === "apart";
  const own = groups.reduce((sum, group) => sum + laneWidth(group, sizes, edges), headsWidth(groups.length));
  if (own <= width) return { groups, shared: false, edges };
  if (give !== "shared") return null;
  const headHeight = Math.floor((height - (groups.length - 1) * HEAD_STACK_GAP) / groups.length);
  if (groups.length < 2 || headHeight < HEAD_LEAST) return null;
  const lane = groups.reduce((sum, group) => sum + laneWidth(group, sizes, false) + CARD_GAP, -CARD_GAP);
  return lane + headsWidth(1) <= width ? { groups, shared: true, edges: false } : null;
}

/** An arrangement at the largest size it fits. */
interface Plan {
  readonly mode: LoosePlayMode;
  readonly body: Body;
  readonly rows: readonly Row[];
  /** A lone group wrapping onto a second row. */
  readonly wrap: boolean;
  readonly sizes: Sizes;
  /** The height of its smallest card. */
  readonly least: number;
}

const leastOf = (groups: readonly Group[], sizes: Sizes): number =>
  Math.min(...groups.map((group) => heightOf(sizes, group.kind)));

/** One row, as large as fits and no card under its floor: at the floor itself once something is given up. */
function oneRow(body: Body, groups: readonly Group[], floor: Sizes, mode: LoosePlayMode, give: Give): Plan | null {
  const full = Math.max(0, body.rect.height - 2);
  const share = groups.some((group) => group.kind === "ally") ? OTHER_SHARE : OTHER_ALONE_SHARE;
  const top = give === "apart" ? full : Math.min(full, Math.max(floor.ally, Math.ceil(floor.other / share)));
  for (let height = top; height > 0; height -= 1) {
    const sizes = { ally: height, other: Math.floor(height * share) };
    if (groups.some((group) => heightOf(sizes, group.kind) < heightOf(floor, group.kind))) return null;
    const row = rowOf(groups, sizes, body.rect.width, body.rect.height, give);
    if (row) return { mode, body, rows: [row], wrap: false, sizes, least: leastOf(groups, sizes) };
  }
  return null;
}

/**
 * The ways of parting the groups between two rows, in reading order: allies and supports above first, then every other
 * cut. A lone group wraps instead.
 */
function partings(groups: readonly Group[]): readonly (readonly (readonly Group[])[])[] {
  if (groups.length === 1) return groups[0]!.cards.length > 1 ? [[groups]] : [];
  const upper = groups.filter((group) => group.kind === "ally" || group.kind === "support");
  const lower = groups.filter((group) => group.kind !== "ally" && group.kind !== "support");
  const cuts = groups.slice(1).map((_group, at) => [groups.slice(0, at + 1), groups.slice(at + 1)]);
  return upper.length > 0 && lower.length > 0 ? [[upper, lower], ...cuts] : cuts;
}

/** Two rows of one height, every card the same size, as large as fits and none under its floor. */
function twoRows(body: Body, groups: readonly Group[], floor: Sizes, mode: LoosePlayMode, give: Give): readonly Plan[] {
  const rowHeight = Math.floor((body.rect.height - ROW_GAP) / 2);
  const lowest = Math.max(...groups.map((group) => heightOf(floor, group.kind)));
  return partings(groups).flatMap((parting): readonly Plan[] => {
    for (let height = give === "apart" ? rowHeight : Math.min(rowHeight, lowest); height >= lowest; height -= 1) {
      const sizes = { ally: height, other: height };
      if (parting.length === 1) {
        const [only] = parting[0]!;
        const columns = Math.ceil(only!.cards.length / 2);
        if (headsWidth(1) + rowWidth(columns, widthOf(height)) > body.rect.width) continue;
        return [
          { mode, body, rows: [{ groups: parting[0]!, shared: true, edges: false }], wrap: true, sizes, least: height },
        ];
      }
      const rows = parting.map((each) => rowOf(each, sizes, body.rect.width, rowHeight, give));
      if (rows.every((row) => row !== null)) return [{ mode, body, rows, wrap: false, sizes, least: height }];
    }
    return [];
  });
}

interface Placed {
  readonly heads: LoosePlayAreaLayout["heads"][number][];
  readonly lanes: LooseLane[];
}

/** Lays a row's groups side by side in `rect`, each behind its heading, or in one lane past a column of headings. */
function placeRow(into: Placed, rect: Rect, { groups, shared, edges }: Row, sizes: Sizes): void {
  if (shared) {
    const each = Math.floor((rect.height - (groups.length - 1) * HEAD_STACK_GAP) / groups.length);
    groups.forEach((group, i) =>
      into.heads.push({
        kind: group.kind,
        rect: { x: rect.x, y: rect.y + i * (each + HEAD_STACK_GAP), width: LOOSE_HEAD_WIDTH, height: each },
      }),
    );
    const x = rect.x + LOOSE_HEAD_WIDTH + HEAD_GAP;
    into.lanes.push(lane({ ...rect, x, width: rect.x + rect.width - x }, groups, sizes, 1));
    return;
  }
  let x = rect.x;
  const needs = groups.map((group) => laneWidth(group, sizes, edges));
  // What the cards leave over goes to the lanes with attachments still wanting room, moving the groups after them along.
  let spare = rect.width - headsWidth(groups.length) - needs.reduce((sum, need) => sum + need, 0);
  groups.forEach((group, i) => {
    const wanted = laneWidth(group, sizes, true) - needs[i]!;
    const given = Math.min(Math.max(0, spare), wanted);
    needs[i] = needs[i]! + given;
    spare -= given;
  });
  groups.forEach((group, i) => {
    into.heads.push({ kind: group.kind, rect: { x, y: rect.y, width: LOOSE_HEAD_WIDTH, height: rect.height } });
    x += LOOSE_HEAD_WIDTH + HEAD_GAP;
    into.lanes.push(lane({ ...rect, x, width: needs[i]! }, [group], sizes, 1));
    x += needs[i]! + GROUP_GAP;
  });
}

/** The groups' cards in one lane, `rows` high. */
function lane(area: Rect, groups: readonly Group[], sizes: Sizes, rows: number): LooseLane {
  const cards = groups.flatMap((group) => group.cards.map((card) => ({ kind: group.kind, card })));
  const columns = Math.ceil(cards.length / rows);
  const rowHeight = (area.height - (rows - 1) * ROW_GAP) / rows;
  let x = area.x;
  const entries = cards.map(({ kind, card }, index): LooseEntry => {
    const height = heightOf(sizes, kind);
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
  return { area, entries: rows === 1 ? makeEdgeRoom(area, entries, cards) : entries };
}

/** Room for edges comes only out of what is spare: it never pushes a card past the lane. */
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
    const room = Math.min(spare, edgesWanted(kind, card, slot.height));
    spare -= room;
    for (let at = index; at < placed.length; at += 1) {
      const moved = placed[at]!;
      placed[at] = { ...moved, slot: { ...moved.slot, x: moved.slot.x + room } };
    }
    placed[index] = { ...placed[index]!, edgeRoom: { x: slot.x, y: slot.y, width: room, height: slot.height } };
  });
  return placed;
}

function placePlan({ mode, body, rows, wrap, sizes }: Plan): Arranged {
  const into: Placed = { heads: [], lanes: [] };
  const { rect, end } = body;
  if (wrap) {
    const x = rect.x + LOOSE_HEAD_WIDTH + HEAD_GAP;
    const { groups } = rows[0]!;
    into.heads.push({ kind: groups[0]!.kind, rect: { ...rect, width: LOOSE_HEAD_WIDTH } });
    into.lanes.push(lane({ ...rect, x, width: rect.x + rect.width - x }, groups, sizes, 2));
  } else {
    const height = rows.length === 1 ? rect.height : Math.floor((rect.height - ROW_GAP) / 2);
    rows.forEach((row, i) => placeRow(into, { ...rect, y: rect.y + i * (height + ROW_GAP), height }, row, sizes));
  }
  return { mode, ...into, end };
}

/** The least each kind of card may be drawn: the floor, or what the standard card size draws where that is more. */
function floors(standard: Chosen | null): Sizes {
  const drawn = (allies: boolean): number => {
    const heights = (standard?.lanes ?? []).flatMap((each) =>
      each.entries.filter((entry) => (entry.kind === "ally") === allies).map((entry) => entry.slot.height),
    );
    // Crowded, it draws no lanes: its cards are still the size the next card size is held to.
    return Math.max(LOOSE_PLAY_FLOOR, heights.length > 0 ? Math.min(...heights) : (standard?.cardHeight ?? 0));
  };
  return { ally: drawn(true), other: drawn(false) };
}

/** What was arranged, and how tall a card measures there. */
type Chosen = Arranged & { readonly cardHeight: number };

function arrange(input: LoosePlayAreaInput): Chosen {
  const { area, cardScale } = input;
  const loose = grouped(input.groups, false);
  if (loose.length === 0) return { mode: "row", heads: [], lanes: [], end: null, cardHeight: 0 };
  const standard = cardScale > 1 && input.standard ? arrange({ ...input, area: input.standard, cardScale: 1 }) : null;
  const floor = floors(standard);
  const stacked = input.fold ? grouped(input.groups, true) : loose;
  const folds = stacked.some((group, i) => group.cards.length < loose[i]!.cards.length);
  const one: Body = { rect: underHeader(area), end: null };
  const two = twoRowBody(area, Math.max(floor.ally, floor.other));
  const plansWith = (give: Give): readonly Plan[] =>
    [
      oneRow(one, loose, floor, "row", give),
      folds ? oneRow(one, stacked, floor, "stacked", give) : null,
      ...(two ? twoRows(two, loose, floor, "two", give) : []),
      ...(two && folds ? twoRows(two, stacked, floor, "two", give) : []),
    ].filter((plan) => plan !== null);
  let plans = plansWith("apart");
  if (plans.length === 0) plans = plansWith("bare");
  if (plans.length === 0) plans = plansWith("shared");
  // The first of the largest: apart before stacked, one row before two.
  const best = plans.reduce<Plan | null>((held, plan) => (held && held.least >= plan.least ? held : plan), null);
  if (best) {
    const placed = placePlan(best);
    return { ...placed, cardHeight: measuredHeight(placed.lanes) };
  }
  // Crowded, the column beside the cards is measured against two rows of them, or one short of its area.
  const full = Math.max(0, one.rect.height - 2);
  const share = cardScale > 1 ? 1 : CROWDED_SHARE;
  const cardHeight = two
    ? Math.floor((two.rect.height - ROW_GAP) / 2)
    : Math.min(full, Math.max(Math.min(floor.ally, floor.other), Math.floor(full * share)));
  return { mode: "crowded", heads: [], lanes: [], end: null, cardHeight };
}

/** How tall the cards that are not allies lie, which keep the row's full height; the allies' own where they are alone. */
function measuredHeight(lanes: readonly LooseLane[]): number {
  const entries = lanes.flatMap((each) => each.entries);
  const others = entries.filter((entry) => entry.kind !== "ally");
  const heights = (others.length > 0 ? others : entries).map((entry) => entry.slot.height);
  return heights.length > 0 ? Math.min(...heights) : 0;
}

export const loosePlayAreaLayout = (input: LoosePlayAreaInput): LoosePlayAreaLayout => arrange(input);

/** A second deck or form card is never cut smaller than this to match small cards in play: its count has to read. */
const COLUMN_CARD_LEAST = 96;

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
