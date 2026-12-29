/**
 * Where a hero's own cards (`own-cards.ts`: form cards, second decks) lie on a small table: tiles among the player's
 * groups. Every place that could take them is laid out, and the one that leaves the groups seen best is theirs
 * (`scoreOf`). Pure geometry.
 */
import {
  closedPlayLie,
  headingBeside,
  LOWEST_GROUP,
  smallPlayLie,
  sortPlace,
  type GearPlace,
  type SmallPlayLie,
} from "./card-group.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { ownColumn } from "./own-cards.js";

const GAP = 6;
/** A tile's width: with the gap beside it the least is a finger's 44, and from `words` on a deck's name fits in it. */
const WIDTH = { least: 38, words: 56, most: 72, step: 2 } as const;
/** A tile under the least, where the allies could not be read beside a wider one. */
const CRAMPED = { width: 22, height: 28, step: 4 } as const;
const TALLEST = 112;
/** The least the groups beside the tiles keep of a place. */
const GROUPS_LEAST = 56;
/** A row of tiles of their own at the foot of a place: its shares of the height, the first more with nothing in play. */
const OWN_ROW = { shares: [0.3, 0.2], alone: [0.5], least: 44 } as const;
/** The least a heading has room for its count and its mark in: Sort gives up its place before that. */
const COUNT_LEAST = 32;
/** The most allies a place is kept readable for. */
const ALLIES_KEPT = 4;

interface Held<Group> {
  readonly group: Group;
  readonly count: number;
  /** How wide its heading is with its words whole. */
  readonly words: number;
}

export interface OwnTilesInput<Group extends string> {
  /** `smallPlayRects`: the same rect twice where the hero is a side of the table (`apart`). */
  readonly allies: Rect;
  readonly rest: Rect;
  readonly apart: boolean;
  /** The closed groups. */
  readonly groups: readonly Held<Group>[];
  readonly ally: Group;
  /** The groups whose row may take the tiles, the best first. */
  readonly hosts: readonly Group[];
  readonly heading: number;
  /** How many tiles there are, and how many with each set of form cards on one. */
  readonly tiles: number;
  readonly folded: number;
  /** A screen with the height for it has them as small cards in a column beside the hero. */
  readonly column: boolean;
  /** The row one of the player's own groups is fanned out in. */
  readonly opened: Rect | null;
}

export interface OwnTiles<Group extends string> extends SmallPlayLie<Group> {
  /** As many as `tiles`, or as `folded`. */
  readonly tiles: readonly Rect[];
  /** Sort's place, and the heading before it. */
  readonly sort: ReturnType<typeof sortPlace<Group>>;
  /** What the tiles leave of their place. */
  readonly room: Rect;
  /** What the group that is fanned out has of its row. */
  readonly opened: Rect | null;
}

interface Block {
  readonly tiles: readonly Rect[];
  readonly room: Rect;
}

/** `count` tiles at the left end of `area`, from `top` under its upper edge, over each other in `rows`. */
function fromLeft(area: Rect, count: number, width: number, rows = 1, top = 0): Block | null {
  const height = Math.min(TALLEST, Math.floor((area.height - top - GAP * (rows - 1)) / rows));
  if (height < CRAMPED.height) return null;
  const taken = Math.ceil(count / rows) * (width + GAP);
  return {
    tiles: Array.from({ length: count }, (_unused, index) => ({
      x: area.x + Math.floor(index / rows) * (width + GAP),
      y: area.y + top + (index % rows) * (height + GAP),
      width,
      height,
    })),
    room: { ...area, x: area.x + taken, width: area.width - taken },
  };
}

/** The widths to try for tiles of `height`: from a whole card's, or its name's, down to the least; or those under it. */
function widthsFor(height: number, cramped: boolean): readonly number[] {
  const whole = Math.max(WIDTH.words, Math.min(WIDTH.most, Math.round(height * CARD_ASPECT)));
  const [from, to, step] = cramped
    ? [WIDTH.least - CRAMPED.step, CRAMPED.width, CRAMPED.step]
    : [whole, WIDTH.least, WIDTH.step];
  const widths: number[] = [];
  for (let width = from; width > to; width -= step) widths.push(width);
  return [...widths, to];
}

/** Every way to lay `count` tiles, the first the one to have where two leave the groups the same. */
function* ways<Group extends string>(
  input: OwnTilesInput<Group>,
  count: number,
  cramped: boolean,
): Generator<OwnTiles<Group>> {
  const { allies, rest, apart, groups, ally, heading, opened } = input;
  const lay = (first: Rect, under: Rect): SmallPlayLie<Group> => smallPlayLie(first, under, groups, ally, heading);
  const laid = (lie: SmallPlayLie<Group>, block: Block): OwnTiles<Group> => ({
    ...lie,
    ...block,
    sort: sortPlace(lie.places),
    opened,
  });
  /** At the left end of a whole place, the groups in the rest of it. */
  function* beside(area: Rect, rows: number): Generator<OwnTiles<Group>> {
    // One row of them lies as the cards do, under the line of headings.
    const top = rows === 1 && groups.length > 0 && !headingBeside(area) ? heading : 0;
    for (const width of widthsFor((area.height - top) / rows, cramped)) {
      const block = fromLeft(area, count, width, rows, top);
      if (!block || block.room.width < (groups.length > 0 ? GROUPS_LEAST : 0)) continue;
      const { room } = block;
      yield laid(apart ? lay(room, room) : area === rest ? lay(allies, room) : lay(room, rest), block);
    }
  }
  /** In a row of their own at the foot of the allies' place, the groups over it. */
  function* under(): Generator<OwnTiles<Group>> {
    const shares = OWN_ROW[groups.length > 0 ? "shares" : "alone"];
    const heights = shares.map((share) => Math.max(OWN_ROW.least, Math.round(allies.height * share)));
    for (const height of cramped ? [36, 32, CRAMPED.height] : heights) {
      const block = ownRow(allies, count, Math.min(TALLEST, height), heading);
      if (block) yield laid(lay(block.room, apart ? block.room : rest), block);
    }
  }
  const rows = Array.from({ length: count }, (_unused, index) => index + 1);

  if (apart) yield* atHeadOfRow(input, count, cramped);
  else for (const each of [...rows].reverse()) yield* beside(allies, each);
  yield* under();
  for (const each of rows) yield* beside(rest, each);
  // In the row of the group that is fanned out: its cards fan to any width.
  if (opened)
    for (const width of widthsFor(opened.height - heading, cramped)) {
      const block = fromLeft(opened, count, width, 1, heading);
      if (block && block.room.width >= opened.width / 2)
        yield { ...laid(lay(allies, rest), { tiles: block.tiles, room: rest }), opened: block.room };
    }
}

/** At the head of one group's row in a hero's own column, its cards after them under their heading. */
function* atHeadOfRow<Group extends string>(
  { allies, rest, groups, ally, hosts, heading, opened }: OwnTilesInput<Group>,
  count: number,
  cramped: boolean,
): Generator<OwnTiles<Group>> {
  // Each group in a row of its own, then some of them sharing one.
  for (const shares of [false, true]) {
    const lie = smallPlayLie(allies, rest, groups, ally, heading, shares);
    const sort = sortPlace(lie.places);
    for (const group of hosts) {
      const host = lie.places.find((place) => place.group === group);
      if (!host) continue;
      const top = headingBeside(host.rect) ? 0 : heading;
      for (const width of widthsFor(host.rect.height - top, cramped)) {
        const block = fromLeft(host.rect, count, width, 1, top);
        if (!block || block.room.width < GROUPS_LEAST) continue;
        const { x } = block.room;
        const before = sort ? sort.heading.x + sort.heading.width - x : 0;
        yield {
          ...lie,
          ...block,
          places: lie.places.map((place): GearPlace<Group> =>
            place === host ? { ...place, rect: block.room } : place,
          ),
          // Sort stays at the end of the row, and the heading ends before it.
          sort:
            sort?.group !== group
              ? sort
              : before < COUNT_LEAST
                ? null
                : { ...sort, heading: { ...sort.heading, x, width: before } },
          opened,
        };
      }
    }
  }
}

/** A row over the foot of `area`, each tile as wide as it has room for. */
function ownRow(area: Rect, count: number, height: number, heading: number): Block | null {
  const room = { ...area, height: area.height - height - GAP };
  const width = Math.min(WIDTH.most, Math.floor((area.width + GAP) / count) - GAP);
  if (room.height < LOWEST_GROUP + heading || width < WIDTH.least) return null;
  const block = fromLeft({ ...area, y: area.y + area.height - height, height }, count, width);
  return block && { ...block, room };
}

/** How a closed group is seen: its cards side by side, stacked, as specks, or its heading alone. */
function seen<Group extends string>(
  { group, count }: Held<Group>,
  { places }: SmallPlayLie<Group>,
  ally: Group,
): 0 | 1 | 2 | 3 {
  const place = places.find((each) => each.group === group);
  if (!place) return 0;
  const { mode } = closedPlayLie(place, count, group === ally);
  return mode === "small" ? 1 : mode === "stack" ? 2 : 3;
}

/**
 * What a way is worth, the first number that differs deciding: the allies' health is read; a finger finds each tile;
 * the groups are seen (`seen`, summed: one that opens is worth another that folds, and as much as Sort or the first
 * heading's words), the allies before the others; every heading keeps its words; each form card has a tile of its own; in
 * a hero's own column with cards, a tile has the width for a deck's name (on a mat they rather stand beside the hero).
 */
function scoreOf<Group extends string>(
  { apart, groups, ally, tiles }: OwnTilesInput<Group>,
  laid: OwnTiles<Group>,
): readonly number[] {
  const allies = groups.find(({ group }) => group === ally);
  const read = !allies || seen({ ...allies, count: Math.min(allies.count, ALLIES_KEPT) }, laid, ally) > 1;
  const { width, height } = laid.tiles[0]!;
  const below = laid.tiles.some((tile) => tile.y !== laid.tiles[0]!.y);
  const named = laid.places.map(({ group, rect }) => {
    const over = laid.sort?.group === group ? laid.sort.heading : rect;
    // Read upward, a heading has its cards' height for its words whatever the width.
    return headingBeside(rect) || over.width >= groups.find((each) => each.group === group)!.words;
  });
  return [
    read ? 1 : 0,
    width >= WIDTH.least && height >= (below ? WIDTH.least : LOWEST_GROUP) ? 1 : 0,
    groups.reduce((total, each) => total + seen(each, laid, ally), (named[0] ? 1 : 0) + (laid.sort ? 1 : 0)),
    allies ? seen(allies, laid, ally) : 0,
    named.filter(Boolean).length + (laid.sort ? 1 : 0),
    laid.tiles.length === tiles ? 1 : 0,
    !apart || groups.length === 0 || width >= WIDTH.words ? 1 : 0,
  ];
}

const better = (one: readonly number[], other: readonly number[]): boolean => {
  const at = one.findIndex((value, index) => value !== other[index]);
  return at >= 0 && one[at]! > other[at]!;
};

/** Null with no tiles to lay. */
export function ownTiles<Group extends string>(input: OwnTilesInput<Group>): OwnTiles<Group> | null {
  const { allies, rest, apart, groups, ally, heading, opened } = input;
  if (input.tiles === 0) return null;
  if (input.column && !apart) {
    const { cards, rest: beside } = ownColumn(allies, input.tiles);
    const lie = smallPlayLie(beside, rest, groups, ally, heading);
    return { ...lie, tiles: cards, sort: sortPlace(lie.places), room: rest, opened };
  }
  let best: { readonly laid: OwnTiles<Group>; readonly score: readonly number[] } | null = null;
  // Narrower tiles than a finger finds only where the allies could not be read otherwise.
  for (const cramped of [false, true]) {
    if (best?.score[0] === 1) break;
    for (const count of new Set([input.tiles, input.folded]))
      for (const laid of ways(input, count, cramped)) {
        const score = scoreOf(input, laid);
        if (!best || better(score, best.score)) best = { laid, score };
      }
  }
  return best!.laid;
}
