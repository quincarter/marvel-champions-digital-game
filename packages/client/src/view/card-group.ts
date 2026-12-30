/**
 * How a group of cards lies in the place it has on a table of whole cards (minions, side schemes, allies, upgrades,
 * supports, what is attached to one card). At rest every card lies whole while it is large enough to read; past that
 * the group is a stack, a large front card with a strip of each other one; and where even the strips have no room, small
 * tiles. Opened, it is a fan as large as its place allows. Pure geometry, for any layout and any screen: what fits
 * follows from the room alone. Rules: MC-digital-design, `table-layouts/crowded-areas.md`.
 */

import { CARD_ASPECT, rectsOverlap, type Rect } from "./layout.js";
import { isTallRow } from "./low-table.js";
import { everyTile, FAN_ROOM, MOST_WIDE, openFan } from "./stack-fan.js";
import { playPlaces } from "./tile-rows.js";

/** How a card is drawn: the whole printed card, a cut of its picture, or a strip just wide enough for its numbers. */
export type CardLook = "whole" | "tile" | "strip";

export interface GroupCard {
  /** Its place in the group. */
  readonly index: number;
  readonly rect: Rect;
  /** The part no other card covers. */
  readonly shown: Rect;
  readonly look: CardLook;
  readonly front: boolean;
  /** Degrees it leans, about its own middle. */
  readonly angle: number;
  /** The whole card it stands for: a strip is the edge of one lying under its neighbor. Cards move by these. */
  readonly card: Rect;
}

export type GroupMode = "whole" | "tiles" | "stack" | "small" | "fan";

export interface GroupLie {
  readonly mode: GroupMode;
  /** In the group's own order. */
  readonly cards: readonly GroupCard[];
}

export interface GroupShape {
  readonly count: number;
  /** Which card is in front. */
  readonly front: number;
  /** A card's width for its height. */
  readonly aspect: number;
  /** Every card carries a number that must stay in sight. */
  readonly numbered: boolean;
  /** The narrowest a whole card is read at. */
  readonly readable: number;
  readonly opened: boolean;
  /** The player asked for a stack even where whole cards fit. */
  readonly stacked?: boolean;
  /** Opened, its cards lie whole in a row from this share of a fan's height. Left out: `ROW_SHARE`. */
  readonly rowShare?: number | undefined;
  /** Its closed stack has a front card as wide as the strips leave (`broadStack`). */
  readonly broad?: boolean;
}

export const GROUP_GAP = 6;
/** The height of a group's heading. */
export const GROUP_HEADING = 18;
/** The width of a heading read upward beside its cards, and what lies between them. */
export const HEADING_BESIDE = 26;
const PAST_HEADING = HEADING_BESIDE + 4;
/** With less height than this under it, a heading is read beside its cards. */
const LEAST_UNDER_HEADING = 40;

/** Whether a small table's closed group in `area` has its heading beside its cards, for want of height. */
export const headingBeside = (area: Pick<Rect, "height">): boolean => area.height < GROUP_HEADING + LEAST_UNDER_HEADING;

/** The width that heading takes from a group in `area`: none where it stands over the cards. */
export const headingWidth = (area: Pick<Rect, "height">): number => (headingBeside(area) ? PAST_HEADING : 0);

/** The room `area` leaves a group's cards: under its heading, or past one `beside` them. */
export const cardsPlace = (area: Rect, beside = false): Rect =>
  beside
    ? { ...area, x: area.x + PAST_HEADING, width: area.width - PAST_HEADING }
    : { ...area, y: area.y + GROUP_HEADING, height: area.height - GROUP_HEADING };
/** The narrowest an even tile is, with a number on it and without; and how wide it is for its height at the least. */
const TILE_LEAST = { numbered: 78, plain: 70 } as const;
const TILE_SHAPE = 0.62;
/** A tile grows no wider than this for its height. */
const TILE_WIDEST = 1.9;
/** The lowest a tile in a second row is. */
const TILE_LOWEST = 72;
/** How wide a strip is, and the least the front card is left. */
const STRIP = {
  numbered: { least: 42, most: 58, front: 78 },
  plain: { least: 14, most: 30, front: 62 },
} as const;
/** The least of its own width a front card keeps before the group gives up on a stack. */
const FRONT_SHARE = 0.62;
/** How far a strip goes on under the card that covers it, and how much lower at its top and foot it stands. */
const LAP = 12;
const STEP_IN = 3;

const within = (value: number, count: number): number => Math.max(0, Math.min(count - 1, value));

const flat = (index: number, rect: Rect, look: CardLook): GroupCard => ({
  index,
  rect,
  shown: rect,
  look,
  front: true,
  angle: 0,
  card: rect,
});

/** `count` slots of one size from the left, in rows of `columns`. */
const slots = (area: Rect, count: number, columns: number, width: number, height: number, look: CardLook) =>
  Array.from({ length: count }, (_unused, index) =>
    flat(
      index,
      {
        x: area.x + (index % columns) * (width + GROUP_GAP),
        y: area.y + Math.floor(index / columns) * (height + GROUP_GAP),
        width,
        height,
      },
      look,
    ),
  );

/** Whole cards side by side in the one or two rows that draw them larger; null once too narrow to read. */
function wholeRows(area: Rect, { count, aspect, readable }: GroupShape): GroupLie | null {
  let best = { width: 0, columns: 1 };
  for (const rows of [1, 2]) {
    const columns = Math.ceil(count / rows);
    const width = Math.floor(
      Math.min(
        ((area.height - GROUP_GAP * (rows - 1)) / rows) * aspect,
        (area.width - GROUP_GAP * (columns - 1)) / columns,
      ),
    );
    if (width > best.width) best = { width, columns };
  }
  const { width, columns } = best;
  if (width < readable) return null;
  return { mode: "whole", cards: slots(area, count, columns, width, Math.floor(width / aspect), "whole") };
}

/**
 * Tiles of one size, for a place whose shape no whole card fits; null once they would be slivers. Cards printed sideways
 * may take two rows of them.
 */
function evenTiles(area: Rect, { count, numbered, aspect }: GroupShape): GroupLie | null {
  const least = numbered ? TILE_LEAST.numbered : TILE_LEAST.plain;
  for (const rows of aspect > 1 ? [1, 2] : [1]) {
    const columns = Math.ceil(count / rows);
    const height = Math.floor((area.height - GROUP_GAP * (rows - 1)) / rows);
    const even = (area.width - GROUP_GAP * (columns - 1)) / columns;
    if (even < least || even < height * TILE_SHAPE || (rows > 1 && height < TILE_LOWEST)) continue;
    const width = Math.floor(Math.min(even, Math.max(height * TILE_WIDEST, 120)));
    return { mode: "tiles", cards: slots(area, count, columns, width, height, "tile") };
  }
  return null;
}

/** The front card, and a strip of each other one in the group's order; null with no room for every strip. */
function stack(place: Rect, { count, front, aspect, numbered, readable }: GroupShape): GroupLie | null {
  let area = place;
  const strip = numbered ? STRIP.numbered : STRIP.plain;
  let own = Math.floor(area.height * aspect);
  const face = Math.max(strip.front, Math.min(own, area.width) * FRONT_SHARE);
  if (count < 2 || area.width - strip.least * (count - 1) < face) return null;
  const at = within(front, count);
  const each = Math.floor(Math.max(strip.least, Math.min(strip.most, (area.width - own) / (count - 1))));
  const frontWidth = Math.min(own, area.width - each * (count - 1));
  const whole = frontWidth >= Math.min(readable, 100);
  // A front card with less than its full width keeps its shape, and the strips are as tall as it is.
  if (whole && frontWidth < own - 1) {
    own = frontWidth;
    area = { ...area, height: Math.floor(own / aspect) };
  }
  let x = area.x;
  const cards = Array.from({ length: count }, (_unused, index): GroupCard => {
    const left = x;
    if (index === at) {
      x += frontWidth;
      return flat(index, { ...area, x: left, width: frontWidth }, whole ? "whole" : "tile");
    }
    x += each;
    const before = index < at;
    const shown: Rect = { x: left, y: area.y + STEP_IN, width: each, height: area.height - STEP_IN * 2 };
    return {
      index,
      rect: { ...shown, x: before ? left : left - LAP, width: each + LAP },
      shown,
      look: "strip",
      front: false,
      angle: 0,
      card: { ...area, x: before ? left : left + each - own, width: own },
    };
  });
  return { mode: "stack", cards };
}

/** Every card as a tile, however small, in the rows that keep them biggest. */
const small = (area: Rect, { count }: GroupShape): GroupLie => ({
  mode: "small",
  cards: everyTile(area, count).map((rect, index) => flat(index, rect, "tile")),
});

/** A fan is not worth covering cards for once they would lie whole in a row at this share of its height. */
const ROW_SHARE = 0.66;

function openRow(area: Rect, { count, aspect, readable, rowShare = ROW_SHARE }: GroupShape): GroupLie | null {
  const width = Math.floor((area.width - GROUP_GAP * (count - 1)) / count);
  const full = area.height * aspect;
  if (width >= full || width < Math.max(readable, full * rowShare)) return null;
  return { mode: "whole", cards: slots(area, count, count, width, Math.floor(width / aspect), "whole") };
}

/** The fan, moved so that a front card past the edge of a place it runs out of is in view. */
function fan(area: Rect, { count, front, aspect, numbered }: GroupShape): GroupLie {
  const { cards, over } = openFan(area, count, front, aspect, !numbered);
  const ahead = cards[within(front, count)]!.rect;
  const scroll = Math.max(0, Math.min(over, ahead.x + ahead.width / 2 - area.x - area.width / 2));
  const moved = (rect: Rect): Rect => ({ ...rect, x: rect.x - scroll });
  const seen = (rect: Rect): Rect => {
    const x = Math.max(area.x, rect.x);
    return { ...rect, x, width: Math.max(0, Math.min(area.x + area.width, rect.x + rect.width) - x) };
  };
  return {
    mode: "fan",
    cards: cards.map(({ index, rect, shown, angle, front: inFront }) => ({
      index,
      rect: moved(rect),
      shown: seen(moved(shown)),
      look: "whole",
      // Side by side none covers another, so each is as good as in front.
      front: inFront || shown.width >= rect.width - 1,
      angle,
      card: moved(rect),
    })),
  };
}

/** A fan's whole cards narrower than this say nothing: a row that low has its cards as picture tiles instead. */
const FAN_READ = 40;
/** How wide such a tile is for its height, one with numbers beside its name wider, and the narrowest one that runs past the row is. */
const FAN_TILE = { shape: 1.8, numbered: 2.8, least: 74 } as const;

const fanTileWidth = (height: number, numbered: boolean): number =>
  Math.max(FAN_TILE.least, Math.floor(height * (numbered ? FAN_TILE.numbered : FAN_TILE.shape)));

/** The opened group of a row too low for whole cards: tiles as tall as the row, moved so that the front one is in view. */
function tileFan(area: Rect, { count, front, numbered }: GroupShape): GroupLie {
  const share = Math.floor((area.width - GROUP_GAP * (count - 1)) / count);
  const most = fanTileWidth(area.height, numbered);
  // Cards with a number all stay in sight; the others run past the row and are swiped along.
  const width = Math.min(most, numbered ? share : Math.max(share, FAN_TILE.least));
  const total = width * count + GROUP_GAP * (count - 1);
  const over = Math.max(0, total - area.width);
  const ahead = within(front, count) * (width + GROUP_GAP) + width / 2;
  const scroll = Math.max(0, Math.min(over, ahead - area.width / 2));
  const x = over > 0 ? area.x - scroll : area.x + (area.width - total) / 2;
  const cards = slots({ ...area, x }, count, count, width, area.height, "tile").map((card): GroupCard => {
    const left = Math.max(area.x, card.rect.x);
    const right = Math.min(area.x + area.width, card.rect.x + width);
    return { ...card, shown: { ...card.rect, x: left, width: Math.max(0, right - left) } };
  });
  return { mode: "fan", cards };
}

/** Where `shape.count` cards lie in `area`, under the group's heading. */
export function layGroup(area: Rect, shape: GroupShape): GroupLie {
  if (shape.count < 1) return { mode: "whole", cards: [] };
  if (shape.opened) {
    const lie = openRow(area, shape) ?? fan(area, shape);
    return lie.cards[0]!.rect.width < FAN_READ && shape.aspect < 1 ? tileFan(area, shape) : lie;
  }
  if (shape.stacked) {
    const lie = shape.broad ? broadStack(area, shape) : stack(area, shape);
    if (lie) return lie;
  }
  return wholeRows(area, shape) ?? evenTiles(area, shape) ?? stack(area, shape) ?? small(area, shape);
}

/** A group laid as the player chose (`view/minion-layout.ts`). */
export const lieOfRects = ({ whole, slots: at }: { whole: boolean; slots: readonly Rect[] }): GroupLie => ({
  mode: whole ? "whole" : "tiles",
  cards: at.map((rect, index) => flat(index, rect, whole ? "whole" : "tile")),
});

/** From the first card of a group to the last, as they are seen. */
export function groupSpan({ cards }: GroupLie): { readonly left: number; readonly right: number } {
  return {
    left: Math.min(...cards.map(({ shown }) => shown.x)),
    right: Math.max(...cards.map(({ shown }) => shown.x + shown.width)),
  };
}

/** The group against the right end of `area`, in its own order. One that fills the area or scrolls in it stays. */
export function groupAtEnd(lie: GroupLie, area: Rect): GroupLie {
  if (lie.cards.length === 0) return lie;
  const right = area.x + area.width;
  const dx = right - groupSpan(lie).right;
  if (dx <= 0 || lie.cards.some(({ rect }) => rect.x < area.x - 1 || rect.x + rect.width > right + 1)) return lie;
  const moved = (rect: Rect): Rect => ({ ...rect, x: rect.x + dx });
  return {
    ...lie,
    cards: lie.cards.map((each) => ({
      ...each,
      rect: moved(each.rect),
      shown: moved(each.shown),
      card: moved(each.card),
    })),
  };
}

/**
 * The heading of a group at the right end of `area`: over its cards, which start at `left`, and further to the left where
 * their width does not hold the `wanted` words.
 */
export function headingAtEnd(area: Rect, left: number, wanted: number): Rect {
  const right = area.x + area.width;
  const x = Math.max(area.x, Math.min(left, right - wanted));
  return { ...area, x, width: right - x };
}

/** The order to draw a group in: the cards farthest from the front one first. */
export function drawOrder(cards: readonly GroupCard[], front: number): readonly GroupCard[] {
  return [...cards].sort((a, b) => Math.abs(b.index - front) - Math.abs(a.index - front) || a.index - b.index);
}

/** The most of the row a minion keeps for itself: more attachments than the rest has room for overlap or scroll. */
const HOST_SHARE = 0.4;

/**
 * One minion in a small table's opened `row` with its attachments fanned out beside it, the two together in the middle:
 * a whole card, or in a row too low for one a tile. `attached` has the heading's height over its cards.
 */
export function hostOutPlaces(
  row: Rect,
  attachments: number,
): { readonly host: Rect; readonly attached: Rect; readonly look: "whole" | "tile" } {
  const y = row.y + GROUP_HEADING;
  const height = row.height - GROUP_HEADING;
  const beside = GROUP_GAP * attachments;
  const share = Math.max(row.width * HOST_SHARE, (row.width - beside) / (attachments + 1));
  const whole = Math.floor(Math.min(height * CARD_ASPECT, share));
  const look = Math.min(whole, (height - FAN_ROOM) * CARD_ASPECT) < FAN_READ ? "tile" : "whole";
  const width = look === "whole" ? whole : Math.floor(Math.min(fanTileWidth(height, true), share));
  const tall = look === "whole" ? Math.floor(whole / CARD_ASPECT) : height;
  const each = look === "whole" ? whole : fanTileWidth(height, false);
  // A fan of one card keeps it from filling its place, so that place is wider than the card.
  const wanted = Math.max(each * attachments + beside - GROUP_GAP, look === "whole" ? Math.ceil(each / MOST_WIDE) : 0);
  const room = Math.min(wanted, row.width - width - GROUP_GAP);
  const x = row.x + Math.floor((row.width - width - GROUP_GAP - room) / 2);
  return {
    host: { x, y: y + Math.floor((height - tall) / 2), width, height: tall },
    attached: { ...row, x: x + width + GROUP_GAP, width: room },
    look,
  };
}

/** The share of the minions' place that one of them takes with its `attachments` fanned out beside it. */
const ownerShare = (attachments: number): number => Math.min(0.72, 0.48 + 0.1 * attachments);
/** A place narrower than this has the two under one another. */
const SIDE_BY_SIDE = 330;
const BESIDE_GAP = 20;

/** The minions' place while one of them is out with its attachments: its own part, and what the `others` keep. */
export function besideOwner(
  area: Rect,
  attachments: number,
  others: number,
): { readonly own: Rect; readonly rest: Rect | null } {
  if (others === 0) return { own: area, rest: null };
  if (area.width <= SIDE_BY_SIDE) {
    const height = Math.round(area.height * 0.6);
    return {
      own: { ...area, height: height - GROUP_GAP },
      rest: { ...area, y: area.y + height, height: area.height - height },
    };
  }
  const width = Math.round(area.width * ownerShare(attachments));
  return {
    own: { ...area, width: width - BESIDE_GAP },
    rest: { ...area, x: area.x + width, width: area.width - width },
  };
}

/** The most of its own part that minion's card takes, how much lower it stands than a row, and the gap after it. */
const HOST_CARD = { share: 0.48, lower: 12, gap: 10 } as const;

/** A minion that is out in its `own` part: its card, and the room its attachments fan out in. */
export function hostBeside(own: Rect): { readonly card: Rect; readonly fan: Rect } {
  const cards = cardsPlace(own);
  const width = Math.min((cards.height - HOST_CARD.lower) * CARD_ASPECT, own.width * HOST_CARD.share);
  const x = own.x + width + HOST_CARD.gap;
  return {
    card: { x: own.x, y: cards.y + HOST_CARD.lower / 2, width, height: width / CARD_ASPECT },
    fan: { ...own, x, width: own.x + own.width - x },
  };
}

export const SCHEME_ASPECT = 1.43;
/** The main scheme's share of a low row too narrow to halve. */
const LOW_MAIN_SHARE = 0.36;
/** A place this wide has the side schemes beside the main one, not under it. */
const SCHEMES_BESIDE = 500;

/** The main schemes and the place of the side schemes, under them or, where there is the width, beside them. */
export function schemesPlaces(
  area: Rect,
  {
    mains,
    sides,
    sidesOpen,
    small,
    low = false,
  }: { mains: number; sides: number; sidesOpen: boolean; small: boolean; low?: boolean },
): { readonly mains: readonly Rect[]; readonly sides: Rect | null } {
  const landscape = SCHEME_ASPECT;
  if (sides > 0 && !sidesOpen && (low || area.width >= SCHEMES_BESIDE)) {
    // Narrower than that the side schemes need the larger part, so their strips keep their threat.
    const share = area.width >= SCHEMES_BESIDE ? 0.5 : LOW_MAIN_SHARE;
    const width = Math.round(Math.min((area.width - GROUP_GAP * 2) * share, area.height * landscape));
    const height = Math.round(Math.min(width / landscape, (area.height - GROUP_GAP * (mains - 1)) / mains));
    const x = area.x + width + GROUP_GAP * 2;
    return {
      mains: Array.from({ length: mains }, (_unused, index) => ({
        x: area.x,
        y: area.y + index * (height + GROUP_GAP),
        width,
        height,
      })),
      sides: { ...area, x, width: area.x + area.width - x },
    };
  }
  const width = (area.width - GROUP_GAP * (mains - 1)) / mains;
  const most = sides === 0 ? area.height : area.height * (small ? 0.36 : 0.5);
  const height = Math.round(sidesOpen ? MAIN_BAR : Math.min(most, width / landscape));
  const card = sidesOpen ? width : Math.min(width, height * landscape);
  const y = area.y + height + (sidesOpen ? GROUP_GAP + 2 : GROUP_GAP);
  return {
    mains: Array.from({ length: mains }, (_unused, index) => ({
      x: Math.round(area.x + index * (width + GROUP_GAP)),
      y: area.y,
      width: Math.round(card),
      height,
    })),
    sides: sides === 0 ? null : { ...area, y, height: area.y + area.height - y },
  };
}
/** The main scheme over its opened side schemes: a bar with its name and its threat. */
export const MAIN_BAR = 58;

/** One group of the player's cards in play, and its place. */
export interface GearPlace<Group> {
  readonly group: Group;
  readonly rect: Rect;
  /** The narrowest tile of this group that lies side by side here, where rows were shared to keep all in sight. */
  readonly least?: number;
  /** Its heading has the room for Sort at its end, whatever lies after it in the row. */
  readonly sorts?: boolean;
}

const GEAR_GAP = 9;
/** The opened group's share of the play area beside the others. */
const GEAR_OPEN = 0.66;

/**
 * The player's groups in two rows at rest, allies and supports over upgrades. The opened one takes most of the width
 * and the height of both rows, and the others stack beside it.
 */
export function gearPlaces<Group extends string>(
  area: Rect,
  groups: readonly { readonly group: Group; readonly count: number }[],
  opened: Group | null,
  first: readonly Group[],
  /** The first group lies whole while the others of its row keep room to stack: its cards' least width. */
  whole?: number,
): readonly GearPlace<Group>[] {
  const open = groups.find(({ group }) => group === opened);
  if (open) {
    const rest = groups.filter((each) => each !== open);
    const width = rest.length > 0 ? Math.round(area.width * GEAR_OPEN) : area.width;
    const height = (area.height - GEAR_GAP * (rest.length - 1)) / Math.max(1, rest.length);
    return [
      { group: open.group, rect: { ...area, width: rest.length > 0 ? width - BESIDE_GAP : width } },
      ...rest.map(({ group }, index) => ({
        group,
        rect: { x: area.x + width, y: area.y + index * (height + GEAR_GAP), width: area.width - width, height },
      })),
    ];
  }
  const rows = [
    groups.filter(({ group }) => first.includes(group)),
    groups.filter(({ group }) => !first.includes(group)),
  ].filter((row) => row.length > 0);
  const height = (area.height - GEAR_GAP * (rows.length - 1)) / Math.max(1, rows.length);
  return rows.flatMap((row, at) => {
    // Each as wide as its cards ask for, and its heading.
    const weight = row.reduce((total, { count }) => total + count + 0.6, 0);
    const across = area.width - GEAR_GAP * (row.length - 1);
    const widths = row.map(({ count }) => (across * (count + 0.6)) / weight);
    const granted = whole === undefined || row[0]!.group !== first[0] ? null : grantWhole(row, widths, height, whole);
    let x = area.x;
    return row.map(({ group, count }, index) => {
      const width = granted?.[index] ?? (across * (count + 0.6)) / weight;
      const rect: Rect = { x, y: area.y + at * (height + GEAR_GAP), width, height };
      x += width + GEAR_GAP;
      return { group, rect };
    });
  });
}

/** What a stack needs at the least, its heading beside it. */
const stackLeast = (count: number): number => PAST_HEADING + STRIP.plain.front + STRIP.plain.least * (count - 1);

/**
 * The row's widths with its first group wide enough to lie whole, the rest sharing what is left; null where it already
 * is, where the row is too low for that, or where the rest could not even stack.
 */
function grantWhole(
  row: readonly { readonly count: number }[],
  widths: readonly number[],
  height: number,
  card: number,
): readonly number[] | null {
  const [lead, ...rest] = row;
  if (!lead || rest.length === 0 || height * CARD_ASPECT < card) return null;
  const wanted = PAST_HEADING + lead.count * card + GROUP_GAP * (lead.count - 1);
  const more = wanted - widths[0]!;
  if (more <= 0) return null;
  const others = widths.slice(1).reduce((total, width) => total + width, 0);
  const shrunk = widths.slice(1).map((width) => width - (more * width) / others);
  if (shrunk.some((width, index) => width < stackLeast(rest[index]!.count))) return null;
  return [wanted, ...shrunk];
}

/** The strips of a small table's stack, and what its front card is left at the least (`broadStack`). */
const BROAD = {
  numbered: { least: 24, most: 58, share: 0.55, front: 62 },
  plain: { least: 8, most: 26, share: 0.5, front: 26 },
  /** More allies than that holds: as narrow as a health is still read. */
  tight: { least: 20, most: 24, share: 1, front: 42 },
} as const;

/** The least width whose stack of `count` numbered cards has a front card and strips that all read (`broadStack`). */
export const numberedStackLeast = (count: number): number => BROAD.numbered.front + BROAD.numbered.least * (count - 1);

/**
 * A stack whose front card takes all the strips leave, as a tile of its picture: how a phone's groups lie closed, its
 * columns being far wider than a card of their height. Null where there is no strip for every card.
 */
export function broadStack(area: Rect, shape: GroupShape): GroupLie | null {
  const { numbered } = shape;
  return (
    broadStackOf(area, shape, numbered ? "numbered" : "plain") ?? (numbered ? broadStackOf(area, shape, "tight") : null)
  );
}

function broadStackOf(area: Rect, { count, front }: GroupShape, kind: keyof typeof BROAD): GroupLie | null {
  if (count < 2) return null;
  const { least, most, share, front: leastFront } = BROAD[kind];
  const strips = Math.min(area.width * share, area.width - leastFront);
  const each = Math.floor(Math.max(least, Math.min(most, strips / (count - 1))));
  const wide = Math.floor(area.width - each * (count - 1));
  if (wide < leastFront) return null;
  const at = within(front, count);
  let x = area.x;
  const cards = Array.from({ length: count }, (_unused, index): GroupCard => {
    const left = x;
    if (index === at) {
      x += wide;
      return flat(index, { ...area, x: left, width: wide }, "tile");
    }
    x += each;
    const before = index < at;
    const shown: Rect = { x: left, y: area.y + STEP_IN, width: each, height: area.height - STEP_IN * 2 };
    return {
      index,
      rect: { ...shown, x: before ? left : left - LAP, width: each + LAP },
      shown,
      look: "strip",
      front: false,
      angle: 0,
      card: { ...area, x: before ? left : left + each - wide, width: wide },
    };
  });
  return { mode: "stack", cards };
}

/** How narrow a small table's cards stand side by side before they fold into a stack. */
export const SIDE_BY_SIDE_LEAST = { ally: 50, plain: 84 } as const;
const WHOLE_LEAST = 96;
/** A tile grows no wider than this for its height on a small table. */
const BROAD_TILE = 1.7;

/**
 * One of the player's groups closed on a small table: whole cards where they can be read, else tiles side by side, else
 * a broad stack, and small tiles where not even that has room.
 */
export function smallTableLie(area: Rect, shape: GroupShape, least?: number): GroupLie {
  const { count, aspect, numbered } = shape;
  const each = Math.floor((area.width - GROUP_GAP * (count - 1)) / count);
  const card = Math.floor(Math.min(each, area.height * aspect));
  if (card >= WHOLE_LEAST)
    return { mode: "whole", cards: slots(area, count, count, card, Math.floor(card / aspect), "whole") };
  if (each >= (least ?? (numbered ? SIDE_BY_SIDE_LEAST.ally : SIDE_BY_SIDE_LEAST.plain)) || count === 1) {
    const width = Math.floor(Math.min(each, Math.max(area.height * BROAD_TILE, 60)));
    return { mode: "tiles", cards: slots(area, count, count, width, area.height, "tile") };
  }
  return broadStack(area, shape) ?? small(area, shape);
}

/** The narrowest one of the player's cards is read at. */
export const PLAY_READ = 76;

/** How one of the player's groups lies closed at its place on a small table, its heading included in the place. */
export function closedPlayLie(
  { rect, least }: Pick<GearPlace<unknown>, "rect" | "least">,
  count: number,
  numbered: boolean,
  front = 0,
): GroupLie {
  const shape = { count, front, aspect: CARD_ASPECT, numbered, readable: PLAY_READ, opened: false };
  return smallTableLie(cardsPlace(rect, headingBeside(rect)), shape, least);
}

/** Whether a closed group of `count` allies says each one's health in `area`, its heading included. */
export const alliesRead = (area: Rect, count: number): boolean =>
  closedPlayLie({ rect: area }, count, true).mode !== "small";

/** What a small table's ally row weighs beside each other group in one column. */
const ALLY_ROWS = 2.1;
const ALLY_MOST = 0.5;
const ALLY_HEAD = 0.56;

/**
 * The player's closed groups on a small table: the allies in `allies` and the rest in `rest`, one under another or side
 * by side as the place's shape allows. With the two the same place (a column), the allies head it.
 */
export function smallGearPlaces<Group extends string>(
  allies: Rect,
  rest: Rect,
  groups: readonly { readonly group: Group; readonly count: number }[],
  ally: Group,
  heading: number,
): readonly GearPlace<Group>[] {
  const column = allies === rest;
  const own = column ? undefined : groups.find(({ group }) => group === ally);
  const others = groups.filter((each) => each !== own);
  const head = own ? [{ group: own.group, rect: allies }] : [];
  if (others.length === 0) return head;
  const tall = rest.height >= others.length * (heading + 34) + GEAR_GAP * (others.length - 1);
  const weight = (group: Group): number => (group === ally ? ALLY_ROWS : 1);
  if (tall && (column || rest.height > rest.width * 0.8)) {
    const sum = others.reduce((total, { group }) => total + weight(group), 0);
    const room = rest.height - GEAR_GAP * (others.length - 1) - heading * others.length;
    let y = rest.y;
    return [
      ...head,
      ...others.map(({ group }) => {
        const height = Math.floor((room * weight(group)) / sum) + heading;
        const rect = { x: rest.x, y, width: rest.width, height };
        y += height + GEAR_GAP;
        return { group, rect };
      }),
    ];
  }
  // A column too low for every group under one another: the allies across it, and the rest side by side under them.
  const allyHead = others.find((each) => each.group === ally);
  if (column && allyHead && others.length > 2 && rest.height >= 2 * (heading + 26) + GEAR_GAP) {
    const height = Math.floor((rest.height - GEAR_GAP) * ALLY_HEAD);
    const under = { ...rest, y: rest.y + height + GEAR_GAP, height: rest.height - height - GEAR_GAP };
    const beside = smallGearPlaces(
      under,
      under,
      others.filter((each) => each !== allyHead),
      ally,
      heading,
    );
    return [...head, { group: allyHead.group, rect: { ...rest, height } }, ...beside];
  }
  const room = rest.width - GEAR_GAP * (others.length - 1);
  // The allies first take what stands them side by side, up to their share; the rest divide by what each asks for.
  const asks = (count: number): number => Math.min(count, 3) + 0.6;
  const allyGroup = others.find((each) => each.group === ally);
  const lead = allyGroup
    ? Math.min(Math.floor(room * ALLY_MOST), allyGroup.count * (SIDE_BY_SIDE_LEAST.ally + GROUP_GAP) - GROUP_GAP)
    : 0;
  // Too narrow there for the allies' numbers: rows across the column, low as they are, keep every one of them in sight.
  const rows = others.length * LOWEST_GROUP + GEAR_GAP * (others.length - 1);
  const squashed = (count: number): boolean => !alliesRead({ ...rest, width: lead }, count);
  if (column && allyGroup && others.length > 1 && rest.height >= rows && squashed(allyGroup.count)) {
    // Theirs takes the height to spare: its front card says its attack over its health.
    let y = rest.y;
    return others.map(({ group }) => {
      const rect = { ...rest, y, height: LOWEST_GROUP + (group === ally ? rest.height - rows : 0) };
      y += rect.height + GEAR_GAP;
      return { group, rect };
    });
  }
  const sum = others.reduce((total, each) => total + (each === allyGroup ? 0 : asks(each.count)), 0);
  let x = rest.x;
  return [
    ...head,
    ...others.map(({ group, count }) => {
      const width = allyGroup?.group === group ? (sum ? lead : room) : Math.floor(((room - lead) * asks(count)) / sum);
      const rect = { x, y: rest.y, width, height: rest.height };
      x += width + GEAR_GAP;
      return { group, rect };
    }),
  ];
}

/** A closed group lower than this draws no cards, only its heading; an opened row never presses the allies or the
 * enemies lower. */
export const LOWEST_GROUP = 30;
const PLAY_GAP = 6;

/** Where the player's closed groups lie on a small table: the allies in `allies`, the rest in `rest`. */
export function smallPlayRects(
  playArea: Rect,
  me: Rect | null,
  piles: Rect | null,
  opened: Rect | null,
): { readonly allies: Rect; readonly rest: Rect; readonly apart: boolean } {
  // A hero who is a whole side of the table leaves the area to the cards, one column over the piles.
  const apart = me !== null && !rectsOverlap(playArea, me);
  if (apart) {
    const held = piles !== null && rectsOverlap(playArea, piles);
    const beside = held && piles.x > playArea.x + 1;
    const right = beside ? piles.x - PLAY_GAP : playArea.x + playArea.width;
    const foot = held && !beside ? piles.y - PLAY_GAP : playArea.y + playArea.height;
    const column = { ...playArea, width: right - playArea.x, height: foot - playArea.y };
    return { allies: column, rest: column, apart };
  }
  const places = playPlaces(playArea, me, piles);
  let { rest } = places;
  // The opened row lies across this area: what is under the hero starts under the row.
  if (opened && me && rectsOverlap(opened, playArea) && opened.y >= me.y + me.height - 2) {
    const y = opened.y + opened.height + PLAY_GAP;
    rest = { ...rest, y, height: Math.max(0, rest.y + rest.height - y) };
  }
  return { allies: places.allies, rest, apart };
}

/** A heading may be drawn this low where that is all there is under your allies. */
const LEAST_HEADING = 15;
const LEAST_HEADING_GAP = 4;

/** The least height of a column that holds your allies' cards and a line of headings under them. */
export const LEAST_COLUMN = LOWEST_GROUP + LEAST_HEADING_GAP + LEAST_HEADING;

/** The height a finger needs of a heading. */
const HEADING_REACH = 30;

/** Where a heading over its cards is pressed: a finger's reach upward, as far as the group over it. */
export const headingOverPress = (heading: Rect): Rect => {
  const up = Math.min(HEADING_REACH - heading.height, GEAR_GAP);
  return { ...heading, y: heading.y - up, height: heading.height + up };
};

/** Where a heading alone in its line is pressed: up to the cards over it and down to what lies under. */
export const headingPress = (area: Rect): Rect => ({
  ...area,
  y: area.y - LEAST_HEADING_GAP,
  height: Math.min(GROUP_HEADING, area.height) + LEAST_HEADING_GAP + PLAY_GAP,
});

/** Whether headings have a line that is not on the allies' cards: under them, or one they are high enough to give up. */
export const headingsFit = (allies: Rect, rest: Rect): boolean =>
  rest.height >= LEAST_HEADING || allies.height - GROUP_HEADING - GEAR_GAP >= LOWEST_GROUP;

export interface SmallPlayLie<Group extends string> {
  /** The groups with room for their cards. */
  readonly places: readonly GearPlace<Group>[];
  /** Those without, as headings in one line, so each can still be opened. */
  readonly headings: readonly GearPlace<Group>[];
}

/**
 * A column with neither the width for the allies' numbers beside another group nor the height for a row each: the
 * allies keep their cards, and the others are headings in a line under them. Null where the groups need not give up their cards.
 */
function crampedColumn<Group extends string>(
  column: Rect,
  groups: readonly { readonly group: Group; readonly count: number }[],
  ally: Group,
  heading: number,
): SmallPlayLie<Group> | null {
  const allies = groups.find(({ group }) => group === ally);
  const others = groups.filter((each) => each !== allies);
  if (!allies || others.length === 0 || column.height < LOWEST_GROUP) return null;
  const rows = groups.length * LOWEST_GROUP + GEAR_GAP * (groups.length - 1);
  if (column.height >= rows) return null;
  const all = smallGearPlaces(column, column, groups, ally, heading);
  if (alliesRead(all.find(({ group }) => group === ally)!.rect, allies.count)) return null;
  // Lower still, the line and the gap over it are the least that can be read and pressed.
  const roomy = column.height - heading - GEAR_GAP >= LOWEST_GROUP;
  const line = roomy ? heading : LEAST_HEADING;
  const over = column.height - line - (roomy ? GEAR_GAP : LEAST_HEADING_GAP);
  if (over < LOWEST_GROUP) return null;
  const each = Math.floor((column.width - GEAR_GAP * (others.length - 1)) / others.length);
  return {
    places: [{ group: ally, rect: { ...column, height: over } }],
    headings: others.map(({ group }, index) => ({
      group,
      rect: {
        x: column.x + index * (each + GEAR_GAP),
        y: column.y + column.height - line,
        width: each,
        height: line,
      },
    })),
  };
}

/**
 * The least a tile is wide and tall where rows are shared, and the width of a heading over a group there: with room
 * for its "N ready", or for its name alone over a single card, which shows that itself.
 */
const SEEN = { tile: 56, heading: 120, headingOfOne: 84 } as const;
/** What a shared row with your allies weighs in height beside a row without them. */
const SHARED_ALLY_ROW = 1.5;

/** The Sort button at the end of a heading's line: its width, the gap before it, and the narrowest group that has it. */
const SORT = { width: 44, gap: 4, from: 130 } as const;

/** Sort at the right end of the first row, and the group whose heading ends before it; null with no width for it. */
export function sortPlace<Group>(
  places: readonly GearPlace<Group>[],
): { readonly group: Group; readonly chip: Rect; readonly heading: Rect } | null {
  const row = places.filter(({ rect }) => rect.y === places[0]!.rect.y && !headingBeside(rect));
  const last =
    row.find(({ sorts }) => sorts) ??
    row.filter(({ rect }) => rect.width >= SORT.from).sort((a, b) => b.rect.x - a.rect.x)[0];
  if (!last) return null;
  const { x, y, width } = last.rect;
  const chip = { x: x + width - SORT.width, y, width: SORT.width, height: GROUP_HEADING };
  return { group: last.group, chip, heading: { ...chip, x, width: width - SORT.width - SORT.gap } };
}

type Held<Group> = { readonly group: Group; readonly count: number };

/** A group's smallest card as it lies closed (nothing once one is folded), its shorter side, and whether its cards are whole. */
function seenSize<Group>(place: GearPlace<Group>, groups: readonly Held<Group>[], ally: Group) {
  const { count } = groups.find(({ group }) => group === place.group)!;
  const { mode, cards } = closedPlayLie(place, count, place.group === ally);
  const seen = mode === "whole" || mode === "tiles";
  const least = (side: "width" | "height"): number => (seen ? Math.min(...cards.map(({ rect }) => rect[side])) : 0);
  const [width, height] = [least("width"), least("height")];
  return { width, height, size: Math.min(width, height), whole: mode === "whole" };
}

/** `groups` cut into rows of neighbors, in every way. */
const cuts = <T>(groups: readonly T[]): T[][][] =>
  groups.length < 2
    ? [[[...groups]]]
    : cuts(groups.slice(1)).flatMap((rows) => [
        [[groups[0]!], ...rows],
        [[groups[0]!, ...rows[0]!], ...rows.slice(1)],
      ]);

/**
 * Each row of `rows` down `area`, its groups as wide as their cards at one width, with room for Sort at the end of the
 * first where it goes there (`sorts`); null where that is too narrow.
 */
function sharedRows<Group>(
  area: Rect,
  rows: readonly (readonly Held<Group>[])[],
  ally: Group,
  heading: number,
  sorts: boolean,
): readonly GearPlace<Group>[] | null {
  const weights = rows.map((row) => (row.some(({ group }) => group === ally) ? SHARED_ALLY_ROW : 1));
  const room = area.height - GEAR_GAP * (rows.length - 1) - heading * rows.length;
  const sum = weights.reduce((total, weight) => total + weight, 0);
  let y = area.y;
  const places: GearPlace<Group>[] = [];
  for (const [at, row] of rows.entries()) {
    const height = Math.floor((room * weights[at]!) / sum) + heading;
    const cards = row.reduce((total, { count }) => total + count, 0);
    const across = area.width - GEAR_GAP * (row.length - 1);
    const inside = row.reduce((total, { count }) => total + GROUP_GAP * (count - 1), 0);
    const each = Math.floor((across - inside) / cards);
    if (each < SEEN.tile || height - heading < SEEN.tile) return null;
    const widths = row.map(({ count }, index) => {
      const sort = sorts && at === 0 && index === row.length - 1 ? SORT.width + SORT.gap : 0;
      return Math.max((count > 1 ? SEEN.heading : SEEN.headingOfOne) + sort, count * each + GROUP_GAP * (count - 1));
    });
    const spare = across - widths.reduce((total, width) => total + width, 0);
    if (spare < 0) return null;
    let x = area.x;
    for (const [index, { group, count }] of row.entries()) {
      const width = widths[index]! + Math.floor((spare * count) / cards);
      places.push({ group, rect: { x, y, width, height }, least: SEEN.tile });
      x += width + GEAR_GAP;
    }
    y += height + GEAR_GAP;
  }
  return places;
}

/**
 * The groups' rows shared among them, where that keeps every card in sight and draws the smallest of them larger than
 * `usual` does; else `usual`. A group that lay whole stays whole, and your allies are neither narrower nor lower unless
 * they become whole cards. Allies with a place of their own keep it.
 */
function largerTogether<Group>(
  usual: readonly GearPlace<Group>[],
  allies: Rect,
  rest: Rect,
  groups: readonly Held<Group>[],
  ally: Group,
  heading: number,
): readonly GearPlace<Group>[] {
  const shared = allies === rest ? groups : groups.filter(({ group }) => group !== ally);
  if (shared.length < 2) return usual;
  // Tiles as narrow as a shared row's lie side by side in the usual places too, where they are as tall. Allies already
  // lie narrower than that.
  const places = usual.map((place) =>
    place.group !== ally && cardsPlace(place.rect).height >= SEEN.tile ? { ...place, least: SEEN.tile } : place,
  );
  const kept = places.filter(({ group }) => !shared.some((each) => each.group === group));
  const sizesOf = (laid: readonly GearPlace<Group>[]) =>
    new Map(laid.filter((place) => !kept.includes(place)).map((place) => [place.group, seenSize(place, groups, ally)]));
  type Sizes = ReturnType<typeof sizesOf>;
  const leastOf = (sizes: Sizes): number => Math.min(...[...sizes.values()].map(({ size }) => size));
  const before = sizesOf(places);
  const noWorse = (sizes: Sizes): boolean =>
    [...before].every(([group, was]) => {
      const now = sizes.get(group)!;
      if (was.whole && !now.whole) return false;
      if (group !== ally || (now.whole && !was.whole)) return true;
      return now.width >= was.width && now.height >= was.height;
    });
  let best: { readonly least: number; readonly places: readonly GearPlace<Group>[] } = {
    least: leastOf(before),
    places,
  };
  for (const rows of cuts(shared)) {
    const laid = sharedRows(rest, rows, ally, heading, kept.length === 0);
    if (!laid) continue;
    const sizes = sizesOf(laid);
    if (!noWorse(sizes)) continue;
    const least = leastOf(sizes);
    if (least > best.least) best = { least, places: [...kept, ...laid] };
  }
  return best.places;
}

/** The narrowest tiles of a tall row (`isTallRow`), and of a group whose cards lie in a stack there. */
const TALL = { ally: 56, plain: 50, stack: 88, leastStack: 72 } as const;
/** The width of a heading that says how many are ready too. */
const HEADING_READY = { ally: 108, plain: 122 } as const;
/** An ally's share of what a tall row has to spare, beside another card's. */
const TALL_ALLY = 3;

/**
 * Every group side by side in one row of tall tiles. Your allies always stay out; the largest of the others fold into
 * stacks until the rest fit. Null where not even that does.
 */
function tallRow<Group extends string>(
  area: Rect,
  groups: readonly Held<Group>[],
  ally: Group,
  /** Sort lies in this row. */
  sorts: boolean,
): readonly GearPlace<Group>[] | null {
  const room = area.width - GEAR_GAP * (groups.length - 1);
  const across = (count: number, each: number): number => count * each + GROUP_GAP * (count - 1);
  const isAlly = ({ group }: Held<Group>): boolean => group === ally;
  const folds = groups.filter((each) => !isAlly(each) && each.count > 1).sort((a, b) => b.count - a.count);
  // Over the allies, which are the widest, where there are several of them.
  const lead = groups.findIndex((each) => isAlly(each) && each.count > 1);
  const sorter = sorts ? (lead >= 0 ? lead : groups.length - 1) : -1;
  /** How wide `at` is for Sort over it, which comes before every other wish. */
  const sortFor = (least: number, at: number): number => (at === sorter ? Math.max(least, SORT.from) : least);
  const readyFor = (each: Held<Group>, at: number): number =>
    HEADING_READY[isAlly(each) ? "ally" : "plain"] + (at === sorter ? SORT.width + SORT.gap : 0);
  const steps = [...folds.keys(), folds.length].map((folded) => ({ folded, stack: TALL.stack as number }));
  for (const { folded, stack } of [...steps, { folded: folds.length, stack: TALL.leastStack }]) {
    const stacks = folds.slice(0, folded);
    const out = (each: Held<Group>): boolean => !stacks.includes(each);
    const widthsWith = (stackWidth: number): readonly number[] =>
      groups.map((each) =>
        out(each) ? Math.max(across(each.count, isAlly(each) ? TALL.ally : TALL.plain), SEEN.tile) : stackWidth,
      );
    const cards = widthsWith(stack);
    if (room < sumOf(cards)) continue;
    const sorted = [stack, TALL.leastStack].map((each) => widthsWith(each).map(sortFor));
    const least = sorted.find((widths) => sumOf(widths) <= room) ?? cards;
    const spare = room - sumOf(least);
    // First to the headings that would lose their words, then to the cards.
    const wants = groups.map((each, at) => Math.max(0, readyFor(each, at) - least[at]!));
    let left = spare;
    const given = wants.map((want) => {
      if (want > left) return 0;
      left -= want;
      return want;
    });
    const weights = groups.map((each) => (out(each) ? each.count : 1) * (isAlly(each) ? TALL_ALLY : 1));
    let x = area.x;
    return groups.map((each, at) => {
      const width = Math.floor(least[at]! + given[at]! + (left * weights[at]!) / sumOf(weights));
      const rect = { ...area, x, width };
      x += width + GEAR_GAP;
      const sortsHere = at === sorter && width >= SORT.from;
      return {
        group: each.group,
        rect,
        ...(out(each) ? { least: TALL.plain } : {}),
        ...(sortsHere ? { sorts: true } : {}),
      };
    });
  }
  return null;
}

const sumOf = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/**
 * `smallGearPlaces`, its groups sharing rows where that draws their cards larger, and with a heading for every group the
 * place has no height for.
 */
export function smallPlayLie<Group extends string>(
  allies: Rect,
  rest: Rect,
  groups: readonly { readonly group: Group; readonly count: number }[],
  ally: Group,
  heading: number,
  {
    shares = true,
    lowTable = false,
  }: {
    /** False where a deck's tile goes at the head of a row: a group that shares one is too narrow to give it the width. */
    readonly shares?: boolean;
    /** `BoardLayout.lowTable`: the groups lie in one row of tall tiles where that holds them. */
    readonly lowTable?: boolean;
  } = {},
): SmallPlayLie<Group> {
  const cramped = allies === rest ? crampedColumn(rest, groups, ally, heading) : null;
  if (cramped) return cramped;
  if (lowTable && shares && isTallRow(rest)) {
    const own = allies === rest ? undefined : groups.find(({ group }) => group === ally);
    const row = tallRow(
      rest,
      groups.filter((each) => each !== own),
      ally,
      !own,
    );
    if (row) return { places: [...(own ? [{ group: own.group, rect: allies }] : []), ...row], headings: [] };
  }
  const usual = smallGearPlaces(allies, rest, groups, ally, heading);
  const all = shares ? largerTogether(usual, allies, rest, groups, ally, heading) : usual;
  const low = all.filter(({ rect }) => rect.height < LOWEST_GROUP);
  if (low.length === 0) return { places: all, headings: [] };
  let places = all.filter(({ rect }) => rect.height >= LOWEST_GROUP);
  // Under the cards' own place where it is free and high enough; else at the foot of the first group, which gives it up.
  const free = rest.height >= LEAST_HEADING && !places.some(({ rect }) => rectsOverlap(rect, rest));
  const base = free ? rest : places.length === 0 ? allies : places[0]!.rect;
  let line: Rect = { ...base, height: free ? Math.min(heading, rest.height) : heading };
  if (!free && places.length > 0) {
    const room = (rect: Rect): number => rect.height - heading - GEAR_GAP;
    const host = places.findIndex(({ rect }) => room(rect) >= LOWEST_GROUP);
    if (host >= 0) {
      const { rect } = places[host]!;
      line = { ...rect, y: rect.y + room(rect) + GEAR_GAP, height: heading };
      places = places.map((each, at) => (at === host ? { ...each, rect: { ...rect, height: room(rect) } } : each));
    } else {
      // No group can give up a line: the last that is not your allies gives up its cards.
      const last = [...places].reverse().find(({ group }) => group !== ally);
      if (last) {
        line = { ...last.rect, height: heading };
        places = places.filter((each) => each !== last);
        low.push(last);
      }
    }
  }
  const width = Math.floor((line.width - GEAR_GAP * (low.length - 1)) / low.length);
  const headings = low.map(({ group }, index) => ({
    group,
    rect: { ...line, x: line.x + index * (width + GEAR_GAP), width },
  }));
  return { places, headings };
}

/** What a press on a small or covered card of a group does: `reads` it, as one in sight is read, or fans the group out. */
export function groupPress(
  mode: GroupMode,
  { opened, inSight, tilesFan }: { readonly opened: boolean; readonly inSight: boolean; readonly tilesFan: boolean },
): { readonly inSight: boolean; readonly reads: boolean } {
  // Every card in sight: a press reads the one it is on, and nothing is folded away.
  const seen = inSight && !opened && (mode === "whole" || mode === "tiles");
  return { inSight: seen, reads: seen && !(tilesFan && mode === "tiles") };
}
