/**
 * The player's cards in play on a table of loose cards, as pure geometry: groups (allies, upgrades, supports), each with
 * its own heading beside it, whole and as large as the room allows:
 *
 * - in one row (`row`);
 * - in two rows (`two`): the groups parted between them in reading order, or allies and supports over the rest; or the
 *   allies at the full height with the others in two rows beside them. A lone group wraps onto the second row.
 *
 * The way whose smallest card is largest is taken. Within `CLEAR` of it the larger allies win, and then the fewer rows.
 * So the smallest card is never clearly larger for a card added, but allies may be: a step from one row to allies
 * beside two rows draws them up to half as large again. Only where no way keeps every card at its floor do copies of
 * one card lie as a stack (`stacked`, or in two rows still `two`), and with none then either they are `crowded`: groups
 * that fan out (`view/card-group.ts`).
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
/** In an area too short for that a row near its full height will do, down to this: smaller, picture tiles say more. */
const SHORT_FLOOR = 80;
/** The Sort button's own column, where two rows leave no height for the line over the cards. */
export const LOOSE_PLAY_END = 84;
/** A card of another group beside an ally in one row. */
const OTHER_SHARE = 0.82;
const OTHER_ALONE_SHARE = 0.9;
/** In an area too short for two rows, copies are stacked only for cards of at least this share of a full-height row's. */
const STACKED_SHARE = 0.85;
/** A crowded area too short for two rows measures its cards, for the column beside them, at this share of its height. */
const CROWDED_SHARE = 0.7;
/** A way that draws cards larger than another by no more than this draws them as large. */
const CLEAR = 1.1;
/** The gap between two headings stacked beside one lane. */
const HEAD_STACK_GAP = 2;
/**
 * The lowest headings may be stacked over one another: never, then where each still says its ready count, then as low
 * as a finger. A later one is taken where nothing fits before it, or where its cards then fill two rows (`fillsRows`)
 * and are clearly larger. Taken for any clear gain it would put mixed groups in one lane on ordinary tables.
 */
const HEAD_LEAST = [Infinity, 80, 44] as const;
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
  /** The same area as the standard card size gives it: a larger size draws none clearly smaller than the smallest there. */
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
const edgesOf = (group: Group, sizes: Sizes): number =>
  group.cards.reduce((sum, card) => sum + edgesWanted(group.kind, card, sizes.ally), 0);

/** A group's cards side by side. */
const laneWidth = (group: Group, sizes: Sizes): number =>
  rowWidth(group.cards.length, widthOf(heightOf(sizes, group.kind)));

/** One row of one or more groups: each behind its own heading, or all in one lane with their headings stacked. */
interface Row {
  readonly groups: readonly Group[];
  readonly shared: boolean;
}

/** One or two rows of groups, or a lone group wrapping onto the second of two. */
type Lay = { readonly rows: readonly Row[] } | { readonly wrapped: Group };

/** An arrangement at the largest size it fits. */
interface Plan {
  readonly mode: LoosePlayMode;
  readonly body: Body;
  /** The allies at the full height, before the others' two rows. */
  readonly lead: Group | null;
  readonly lay: Lay;
  readonly sizes: Sizes;
}

const rowNeeds = ({ groups, shared }: Row, sizes: Sizes): number =>
  groups.reduce((sum, group) => sum + laneWidth(group, sizes), 0) +
  (shared ? headsWidth(1) + (groups.length - 1) * CARD_GAP : headsWidth(groups.length));

const layNeeds = (lay: Lay, sizes: Sizes): number =>
  "wrapped" in lay
    ? headsWidth(1) + rowWidth(Math.ceil(lay.wrapped.cards.length / 2), widthOf(heightOf(sizes, lay.wrapped.kind)))
    : Math.max(...lay.rows.map((row) => rowNeeds(row, sizes)));

/** A row of `groups` of these sizes in `width` by `height`, its headings stacked from `headLeast` up. Null where too narrow. */
function rowOf(groups: readonly Group[], sizes: Sizes, width: number, height: number, headLeast: number): Row | null {
  const stacks = groups.length > 1 && stackedHead(height, groups.length) >= headLeast;
  const ways: readonly Row[] = [{ groups, shared: false }, ...(stacks ? [{ groups, shared: true }] : [])];
  return ways.find((row) => rowNeeds(row, sizes) <= width) ?? null;
}

const stackedHead = (height: number, count: number): number =>
  Math.floor((height - (count - 1) * HEAD_STACK_GAP) / count);

/** The largest whole height from `least` to `most` that `fits`: a row only grows wider with its height. */
function largest<Fit>(least: number, most: number, fits: (height: number) => Fit | null): Fit | null {
  let best = least <= most ? fits(least) : null;
  if (best === null) return null;
  let low = least;
  let high = most;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const fit = fits(middle);
    if (fit === null) high = middle - 1;
    else {
      best = fit;
      low = middle;
    }
  }
  return best;
}

/** The height of a card that is not an ally in one row of this height. */
const otherIn = (groups: readonly Group[], height: number): number =>
  Math.floor(height * (groups.some((group) => group.kind === "ally") ? OTHER_SHARE : OTHER_ALONE_SHARE));
const alliesAlone = (groups: readonly Group[]): boolean => groups.every((group) => group.kind === "ally");
/** The tallest card of one row. */
const rowMost = (body: Body): number => Math.max(0, body.rect.height - 2);

/** One row, no card under its floor. */
function oneRow(body: Body, groups: readonly Group[], floor: number, headLeast: number): Plan | null {
  const other = (height: number): number => otherIn(groups, height);
  let least = floor;
  if (!alliesAlone(groups)) while (other(least) < floor) least += 1;
  return largest(least, rowMost(body), (height): Plan | null => {
    const sizes = { ally: height, other: other(height) };
    const row = rowOf(groups, sizes, body.rect.width, body.rect.height, headLeast);
    return row && { mode: "row", body, lead: null, lay: { rows: [row] }, sizes };
  });
}

/** The ways of parting the groups between two rows: every cut in reading order, and allies and supports over the rest. */
function partings(groups: readonly Group[]): readonly (readonly (readonly Group[])[])[] {
  const cuts = groups.slice(1).map((_group, at) => [groups.slice(0, at + 1), groups.slice(at + 1)]);
  const upper = groups.filter((group) => group.kind === "ally" || group.kind === "support");
  if (upper.length === 0 || upper.length === groups.length) return cuts;
  const over = [upper, groups.filter((group) => !upper.includes(group))];
  return groups[0]!.kind === "ally" ? [over, ...cuts] : [...cuts, over];
}

const rowHeightOf = (rect: Rect): number => Math.floor((rect.height - ROW_GAP) / 2);

type LayAt = (sizes: Sizes, width: number) => Lay | null;

/** Every way of laying `groups` in two rows. */
function twoRowWays(groups: readonly Group[], rowHeight: number, headLeast: number): readonly LayAt[] {
  if (groups.length === 1) {
    const lay = { wrapped: groups[0]! };
    return lay.wrapped.cards.length > 1 ? [(sizes, width) => (layNeeds(lay, sizes) <= width ? lay : null)] : [];
  }
  return partings(groups).map((parting): LayAt => (sizes, width) => {
    const rows = parting.map((each) => rowOf(each, sizes, width, rowHeight, headLeast));
    return rows.every((row) => row !== null) ? { rows } : null;
  });
}

/** Two rows of one height, every card the same size, none under its floor. */
function twoRows(body: Body, groups: readonly Group[], floor: number, headLeast: number): readonly Plan[] {
  const rowHeight = rowHeightOf(body.rect);
  return twoRowWays(groups, rowHeight, headLeast).flatMap((way) => {
    const plan = largest(floor, rowHeight, (height): Plan | null => {
      const sizes = { ally: height, other: height };
      const lay = way(sizes, body.rect.width);
      return lay && { mode: "two", body, lead: null, lay, sizes };
    });
    return plan ?? [];
  });
}

/** The allies in a row as tall as the area and the others in two rows beside it: these first as large as they fit. */
function alliesBeside(body: Body, groups: readonly Group[], floor: number, headLeast: number): readonly Plan[] {
  const lead = groups.find((group) => group.kind === "ally");
  if (!lead) return [];
  const { rect } = body;
  const rowHeight = rowHeightOf(rect);
  const others = groups.filter((group) => group !== lead);
  return twoRowWays(others, rowHeight, headLeast).flatMap((way) => {
    const at = (sizes: Sizes): Plan | null => {
      const lay = way(sizes, rect.width - leadWidth(lead, sizes));
      return lay && { mode: "two", body, lead, lay, sizes };
    };
    const first = largest(floor, rowHeight, (height) => at({ ally: height, other: height }));
    return (first && largest(first.sizes.ally, rect.height - 2, (ally) => at({ ...first.sizes, ally }))) ?? [];
  });
}

const leadWidth = (lead: Group, sizes: Sizes): number => headsWidth(1) + laneWidth(lead, sizes) + GROUP_GAP;

/** The best of `plans`, which come with the fewer rows first. */
function bestOf(plans: readonly Plan[]): Plan | null {
  const within = (from: readonly Plan[], size: (plan: Plan) => number): readonly Plan[] => {
    const most = Math.max(...from.map(size));
    return from.filter((plan) => size(plan) * CLEAR >= most);
  };
  const near = within(within(plans, leastOf), allyHeight);
  return near.reduce<Plan | null>(
    (held, plan) => (held && (held.mode !== plan.mode || leastOf(held) >= leastOf(plan)) ? held : plan),
    null,
  );
}

const groupsOf = ({ lead, lay }: Plan): readonly Group[] => [
  ...(lead ? [lead] : []),
  ...("wrapped" in lay ? [lay.wrapped] : lay.rows.flatMap((row) => row.groups)),
];
const hasAllies = (plan: Plan): boolean => groupsOf(plan).some((group) => group.kind === "ally");
/** The height of its smallest card. */
const leastOf = (plan: Plan): number => Math.min(...groupsOf(plan).map((group) => heightOf(plan.sizes, group.kind)));
const allyHeight = (plan: Plan): number => (hasAllies(plan) ? plan.sizes.ally : 0);
/** Two rows of cards as tall as the rows are. */
const fillsRows = (plan: Plan): boolean => plan.mode === "two" && leastOf(plan) === rowHeightOf(plan.body.rect);

interface Placed {
  readonly heads: LoosePlayAreaLayout["heads"][number][];
  readonly lanes: LooseLane[];
}

/** Lays a row's groups side by side in `rect`, each behind its heading, or in one lane past a column of headings. */
function placeRow(into: Placed, rect: Rect, row: Row, sizes: Sizes): void {
  const { groups, shared } = row;
  if (shared) {
    const height = stackedHead(rect.height, groups.length);
    groups.forEach((group, i) =>
      into.heads.push({
        kind: group.kind,
        rect: { x: rect.x, y: rect.y + i * (height + HEAD_STACK_GAP), width: LOOSE_HEAD_WIDTH, height },
      }),
    );
    const x = rect.x + LOOSE_HEAD_WIDTH + HEAD_GAP;
    into.lanes.push(lane({ ...rect, x, width: rect.x + rect.width - x }, groups, sizes, 1));
    return;
  }
  let x = rect.x;
  // What the cards leave over goes to attachments' edges, moving the groups after them along.
  let spare = rect.width - rowNeeds(row, sizes);
  for (const group of groups) {
    const given = Math.min(spare, edgesOf(group, sizes));
    spare -= given;
    const width = laneWidth(group, sizes) + given;
    into.heads.push({ kind: group.kind, rect: { x, y: rect.y, width: LOOSE_HEAD_WIDTH, height: rect.height } });
    x += LOOSE_HEAD_WIDTH + HEAD_GAP;
    into.lanes.push(lane({ ...rect, x, width }, [group], sizes, 1));
    x += width + GROUP_GAP;
  }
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

function placePlan({ body, lead, lay, sizes }: Plan): Placed {
  const into: Placed = { heads: [], lanes: [] };
  let { rect } = body;
  if (lead) {
    const width = Math.min(rect.width - layNeeds(lay, sizes), leadWidth(lead, sizes) + edgesOf(lead, sizes));
    placeRow(into, { ...rect, width: width - GROUP_GAP }, { groups: [lead], shared: false }, sizes);
    rect = { ...rect, x: rect.x + width, width: rect.width - width };
  }
  if ("wrapped" in lay) {
    const x = rect.x + LOOSE_HEAD_WIDTH + HEAD_GAP;
    into.heads.push({ kind: lay.wrapped.kind, rect: { ...rect, width: LOOSE_HEAD_WIDTH } });
    into.lanes.push(lane({ ...rect, x, width: rect.x + rect.width - x }, [lay.wrapped], sizes, 2));
    return into;
  }
  const height = lay.rows.length === 1 ? rect.height : rowHeightOf(rect);
  lay.rows.forEach((row, i) => placeRow(into, { ...rect, y: rect.y + i * (height + ROW_GAP), height }, row, sizes));
  return into;
}

export function loosePlayAreaLayout(input: LoosePlayAreaInput): LoosePlayAreaLayout {
  const { area, cardScale } = input;
  const loose = grouped(input.groups, false);
  if (loose.length === 0) return { mode: "row", heads: [], lanes: [], end: null, cardHeight: 0 };
  const standard =
    cardScale > 1 && input.standard
      ? loosePlayAreaLayout({ ...input, area: input.standard, cardScale: 1, fold: false })
      : null;
  const one: Body = { rect: underHeader(area), end: null };
  const full = rowMost(one);
  // At a larger card size, what the standard one draws or, crowded, measures; in an area too short, a full row's.
  const wanted = Math.max(LOOSE_PLAY_FLOOR, standard ? smallestIn(standard) : 0);
  const fullLeast = alliesAlone(loose) ? full : otherIn(loose, full);
  const floor = Math.min(wanted, Math.max(SHORT_FLOOR, fullLeast));
  // Before they turn to tiles cards may fall short of that by `CLEAR`. Exact, it would turn them to tiles and back with
  // each pixel of the window, since both it and the room grow with the area.
  const lowest = Math.max(floor < LOOSE_PLAY_FLOOR ? SHORT_FLOOR : LOOSE_PLAY_FLOOR, Math.ceil(floor / CLEAR));
  const plansWith = (groups: readonly Group[], least: number, headLeast: number): readonly Plan[] => {
    const row = oneRow(one, groups, least, headLeast);
    const two = twoRowBody(area, least);
    return [
      ...(row ? [row] : []),
      ...(two ? twoRows(two, groups, least, headLeast) : []),
      ...(two ? alliesBeside(two, groups, least, headLeast) : []),
    ];
  };
  const bestAt = (groups: readonly Group[], least: number): Plan | null =>
    HEAD_LEAST.reduce<Plan | null>((held, headLeast) => {
      const plans = plansWith(groups, least, headLeast);
      if (!held) return bestOf(plans);
      const lower = bestOf(plans.filter(fillsRows));
      return lower && leastOf(lower) > leastOf(held) * CLEAR ? lower : held;
    }, null);
  const bestWith = (groups: readonly Group[]): Plan | null => bestAt(groups, floor) ?? bestAt(groups, lowest);
  // Stacked copies part again when the game asks to choose among the cards. Cards that move as the player reaches for
  // one are worse than smaller ones, so copies are stacked only where nothing else fits, and in an area too short for
  // two rows, whose cards then turn to tiles, only for one of nearly full height.
  const bestStacked = (groups: readonly Group[]): Plan | null =>
    twoRowBody(area, lowest)
      ? bestWith(groups)
      : oneRow(one, groups, Math.max(lowest, Math.floor(fullLeast * STACKED_SHARE)), Infinity);
  const apart = bestWith(loose);
  const best = apart ?? (input.fold ? bestStacked(grouped(input.groups, true)) : null);
  if (best) {
    const { heads, lanes } = placePlan(best);
    const mode = !apart && best.mode === "row" ? "stacked" : best.mode;
    return { mode, heads, lanes, end: best.body.end, cardHeight: measuredHeight(lanes) };
  }
  // Crowded, the column beside the cards is measured against two rows of them, or one short of its area.
  const share = cardScale > 1 ? 1 : CROWDED_SHARE;
  const two = twoRowBody(area, floor);
  const cardHeight = two ? rowHeightOf(two.rect) : Math.min(full, Math.max(floor, Math.floor(full * share)));
  return { mode: "crowded", heads: [], lanes: [], end: null, cardHeight };
}

const smallestIn = ({ lanes, cardHeight }: LoosePlayAreaLayout): number =>
  Math.min(cardHeight, ...lanes.flatMap((each) => each.entries.map((entry) => entry.slot.height)));

/** How tall the smallest card lies that is not an ally; the allies' own height where they are alone. */
function measuredHeight(lanes: readonly LooseLane[]): number {
  const entries = lanes.flatMap((each) => each.entries);
  const others = entries.filter((entry) => entry.kind !== "ally");
  const heights = (others.length > 0 ? others : entries).map((entry) => entry.slot.height);
  return heights.length > 0 ? Math.min(...heights) : 0;
}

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
