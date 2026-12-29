/**
 * Where a hero's own cards (`own-cards.ts`: form cards, second decks) lie on a small table: tiles in the row of the
 * player's upgrades and supports, at its left end, never a block that takes the cards' height. Pure geometry.
 */
import {
  alliesRead,
  closedPlayLie,
  headingBeside,
  LOWEST_GROUP,
  smallPlayLie,
  type GearPlace,
  type SmallPlayLie,
} from "./card-group.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { ownColumn } from "./own-cards.js";

const GAP = 6;
/** A tile's width: with the gap beside it the least is a finger's 44. */
const WIDTH = { least: 38, most: 72 } as const;
/** The least of one under an open group, where the cards beside it are short of width too. */
const CRAMPED = { width: 22, height: 28 } as const;
const TALLEST = 112;
/** What a group keeps of a row it shares with the tiles: one card's tile, a few, or its name and Sort in the first row. */
const KEPT = { one: 56, more: 90, first: 120 } as const;
/** What the groups keep of a row whose left end the tiles take. */
const GROUPS_LEAST = 113;
/** A row of tiles of their own, in a column whose groups have no row to share: more of it where nothing is in play. */
const OWN_ROW = { share: 0.3, alone: 0.5, least: 44 } as const;
/** The most allies the rest of a place is kept readable for. */
const ALLIES_KEPT = 4;

type Held<Group> = { readonly group: Group; readonly count: number };

export interface OwnTilesInput<Group extends string> {
  /** `smallPlayRects`: the same rect twice where the hero is a side of the table (`apart`). */
  readonly allies: Rect;
  readonly rest: Rect;
  readonly apart: boolean;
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
}

export interface OwnTiles<Group extends string> extends SmallPlayLie<Group> {
  /** As many as `tiles`, or as `folded`. */
  readonly tiles: readonly Rect[];
  /** The groups as they lie without the tiles, which is what Sort's place goes by. */
  readonly whole: readonly GearPlace<Group>[];
  /** What the tiles leave of their place. */
  readonly room: Rect;
}

/** `count` tiles from the left end of `area`, whose cards start under a heading; null where that leaves less than `keep`. */
function fromLeft(area: Rect, count: number, keep: number, heading: number) {
  const top = headingBeside(area) ? 0 : heading;
  const height = Math.min(TALLEST, area.height - top);
  const room = Math.floor((area.width - keep - GAP * count) / count);
  const width = Math.min(room, Math.max(WIDTH.least, Math.min(WIDTH.most, Math.round(height * CARD_ASPECT))));
  if (width < WIDTH.least || height < LOWEST_GROUP) return null;
  const taken = count * (width + GAP);
  return {
    tiles: Array.from({ length: count }, (_unused, index) => ({
      x: area.x + index * (width + GAP),
      y: area.y + top,
      width,
      height,
    })),
    rest: { ...area, x: area.x + taken, width: area.width - taken },
  };
}

/** Null with no tiles to lay, or where an open group leaves them no place: they are back once it is closed. */
export function ownTiles<Group extends string>(input: OwnTilesInput<Group>): OwnTiles<Group> | null {
  const { allies, rest, apart, groups, ally, hosts, heading } = input;
  if (input.tiles === 0) return null;
  const lay = (first: Rect, under: Rect): SmallPlayLie<Group> => smallPlayLie(first, under, groups, ally, heading);
  const same = (lie: SmallPlayLie<Group>, tiles: readonly Rect[], room: Rect): OwnTiles<Group> => ({
    ...lie,
    tiles,
    whole: lie.places,
    room,
  });

  if (input.column && !apart) {
    const { cards, rest: beside } = ownColumn(allies, input.tiles);
    return same(lay(beside, rest), cards, rest);
  }

  /** At the head of a group's row, its cards under their heading. */
  const inRow = (count: number): OwnTiles<Group> | null => {
    // Each group keeps a row of its own: one that shares a row is too narrow to give the tiles its left end.
    const lie = smallPlayLie(allies, rest, groups, ally, heading, false);
    for (const group of hosts) {
      const host = lie.places.find((place) => place.group === group);
      if (!host) continue;
      const held = groups.find((each) => each.group === group)!.count;
      // In a low place the groups lie side by side, each too narrow to share its own part.
      if (host.rect.width < rest.width) continue;
      const first = host.rect.y === lie.places[0]!.rect.y;
      const keep = first ? KEPT.first : held === 1 ? KEPT.one : KEPT.more;
      const laid = fromLeft(host.rect, count, keep, heading);
      if (!laid) continue;
      // Many cards need the width: the row is not shared where that hides a card or leaves them specks.
      const seen = (rect: Rect): number => {
        const { mode } = closedPlayLie({ rect }, held, group === ally);
        return mode === "small" ? 0 : mode === "whole" || mode === "tiles" ? 2 : 1;
      };
      if (seen(laid.rest) < seen(host.rect)) continue;
      const places = lie.places.map((place) => (place === host ? { ...place, rect: laid.rest } : place));
      return { ...lie, places, tiles: laid.tiles, whole: lie.places, room: laid.rest };
    }
    return null;
  };
  /** A row of their own under the allies, where no group has one to share. */
  const ownRow = (count: number): OwnTiles<Group> | null => {
    const share = groups.length > 0 ? OWN_ROW.share : OWN_ROW.alone;
    const height = Math.min(TALLEST, Math.max(OWN_ROW.least, Math.round(rest.height * share)));
    const over = { ...rest, height: rest.height - height - GAP };
    if (over.height < LOWEST_GROUP + heading) return null;
    const row = { ...rest, y: rest.y + rest.height - height, height };
    const laid = fromLeft(row, count, -GAP, 0);
    return laid && same(lay(over, over), laid.tiles, over);
  };
  /** Down the left end of a whole place, the groups in the rest of it. */
  const beside = (area: Rect, count: number, keep: number): OwnTiles<Group> | null => {
    const laid = fromLeft(area, count, keep, groups.length > 0 ? heading : 0);
    if (!laid) return null;
    const lie = apart ? lay(laid.rest, laid.rest) : area === rest ? lay(allies, laid.rest) : lay(laid.rest, rest);
    return same(lie, laid.tiles, laid.rest);
  };

  const count = groups.find(({ group }) => group === ally)?.count ?? 0;
  const read = ({ places }: SmallPlayLie<Group>): boolean => {
    const place = places.find(({ group }) => group === ally);
    return place !== undefined && alliesRead(place.rect, Math.min(count, ALLIES_KEPT));
  };
  // Allies that could not be read without the tiles are not kept from them.
  const keepsAllies = (laid: OwnTiles<Group>): boolean => count === 0 || read(laid) || !read(lay(allies, rest));
  const others = groups.some(({ group }) => group !== ally) ? GROUPS_LEAST : 0;

  for (const each of new Set([input.tiles, input.folded])) {
    const ways = apart
      ? [() => inRow(each), () => ownRow(each), () => beside(rest, each, groups.length > 0 ? KEPT.one : 0)]
      : [() => beside(rest, each, others), () => beside(allies, each, count > 0 ? KEPT.one : 0)];
    for (const way of ways) {
      const laid = way();
      if (laid && keepsAllies(laid)) return laid;
    }
  }
  // Under an open group there may be no such place: then they stand over each other at the left end, no wider than
  // leaves the allies readable.
  const area = apart ? rest : allies;
  const rows = Math.min(input.folded, Math.max(1, Math.floor((area.height + GAP) / (CRAMPED.height + GAP))));
  const height = Math.min(TALLEST, Math.floor((area.height - GAP * (rows - 1)) / rows));
  const across = Math.ceil(input.folded / rows);
  const narrow = (width: number): OwnTiles<Group> => {
    const taken = across * (width + GAP);
    const room = { ...area, x: area.x + taken, width: area.width - taken };
    const tiles = Array.from({ length: input.folded }, (_unused, index) => ({
      x: area.x + Math.floor(index / rows) * (width + GAP),
      y: area.y + (index % rows) * (height + GAP),
      width,
      height,
    }));
    return same(apart ? lay(room, room) : lay(room, rest), tiles, room);
  };
  let width: number = WIDTH.least;
  while (width > CRAMPED.width && !keepsAllies(narrow(width))) width -= 1;
  const laid = narrow(width);
  return apart || keepsAllies(laid) ? laid : null;
}
