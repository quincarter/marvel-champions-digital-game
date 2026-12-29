/**
 * A hero's second deck (Ninja, Invocation) where your cards are one column over the piles: a tile at the head of a
 * group's row, as large as the cards in it, rather than a row of its own that takes their height. Pure layout.
 */
import { closedPlayLie, smallPlayLie, type GearPlace, type SmallPlayLie } from "./card-group.js";
import { CARD_ASPECT, type Rect } from "./layout.js";

const GAP = 6;
/** The deck's name over its pile (`drawSeparateDecks`). */
const NAME = 14;
/** The lowest and narrowest pile that is still drawn and read; and the most of its row the tiles take. */
const LEAST = { height: 30, width: 34, share: 0.5 } as const;
/** What a heading keeps of its row for its name; and what Sort takes of the first row's. */
const HEADING = { words: 72, sort: 48 } as const;

export interface DeckTilePlaces<Group extends string> {
  /** The groups' places, the host's narrowed. */
  readonly places: readonly GearPlace<Group>[];
  /** One for each deck, name and piles, as `drawSeparateDecks` takes it. */
  readonly tiles: readonly Rect[];
}

/**
 * The decks' tiles at the left of the first group in `order` with the height and width for them, its cards under its
 * heading (`heading` high). Null where none has: the caller keeps the decks a place of their own.
 */
export function deckTilePlaces<Group extends string>(
  places: readonly GearPlace<Group>[],
  order: readonly Group[],
  decks: readonly { readonly hasDiscard: boolean }[],
  heading: number,
  fits: (host: GearPlace<Group>, left: Rect) => boolean = () => true,
): DeckTilePlaces<Group> | null {
  const boxes = decks.reduce((sum, deck) => sum + (deck.hasDiscard ? 2 : 1), 0);
  if (boxes === 0) return null;
  for (const group of order) {
    const host = places.find((place) => place.group === group)?.rect;
    if (!host) continue;
    const high = host.height - heading;
    const name = HEADING.words + (host.y === places[0]!.rect.y ? HEADING.sort : 0);
    const taken = Math.min(host.width * LEAST.share, host.width - name - GAP);
    const most = Math.floor((taken - GAP * (boxes - 1)) / boxes);
    const width = Math.min(Math.floor(high * CARD_ASPECT), most);
    if (high < LEAST.height || width < LEAST.width) continue;
    let x = host.x;
    const tiles = decks.map((deck): Rect => {
      const wide = deck.hasDiscard ? width * 2 + GAP : width;
      const tile = { x, y: host.y + heading - NAME, width: wide, height: high + NAME };
      x += wide + GAP;
      return tile;
    });
    const narrowed = { ...host, x, width: host.x + host.width - x };
    if (!fits({ group, rect: host }, narrowed)) continue;
    const laid = places.map((place) => (place.group === group ? { ...place, rect: narrowed } : place));
    return { places: laid, tiles };
  }
  return null;
}

/** `deckTilePlaces` with the groups as they lie without the tiles, which is what Sort's place goes by. */
export interface DeckTilesInColumn<Group extends string> extends DeckTilePlaces<Group> {
  readonly whole: SmallPlayLie<Group>;
}

/**
 * The decks' tiles among the closed `groups` of the hero's one `column`. Null where a tile would fold a card that lies
 * open without it, or where the groups lie side by side and the one to share its place has no row of its own.
 */
export function deckTilesInColumn<Group extends string>(
  column: Rect,
  groups: readonly { readonly group: Group; readonly count: number }[],
  ally: Group,
  order: readonly Group[],
  decks: readonly { readonly hasDiscard: boolean }[],
  heading: number,
): DeckTilesInColumn<Group> | null {
  const whole = smallPlayLie(column, column, groups, ally, heading, false);
  /** How well a group is seen in `rect`: every card open, some folded behind the front one, all of them specks. */
  const seen = (group: Group, rect: Rect): number => {
    const { count } = groups.find((each) => each.group === group)!;
    const { mode } = closedPlayLie({ rect }, count, group === ally);
    return mode === "small" ? 0 : mode === "whole" || mode === "tiles" ? 2 : 1;
  };
  const laid = deckTilePlaces(
    whole.places,
    order,
    decks,
    heading,
    ({ group, rect }, left) => rect.width === column.width && seen(group, left) >= seen(group, rect),
  );
  return laid && { ...laid, whole };
}
