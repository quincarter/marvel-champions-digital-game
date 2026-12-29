/**
 * A hero's second deck (Ninja, Invocation) where your cards are one column over the piles: a tile at the head of a
 * group's row, as large as the cards in it, rather than a row of its own that takes their height. Pure layout.
 */
import type { GearPlace } from "./card-group.js";
import { CARD_ASPECT, type Rect } from "./layout.js";

const GAP = 6;
/** The deck's name over its pile (`drawSeparateDecks`). */
const NAME = 14;
/** The lowest and narrowest pile that is still drawn and read; and the most of its row the tiles take. */
const LEAST = { height: 30, width: 34, share: 0.5 } as const;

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
): DeckTilePlaces<Group> | null {
  const boxes = decks.reduce((sum, deck) => sum + (deck.hasDiscard ? 2 : 1), 0);
  if (boxes === 0) return null;
  for (const group of order) {
    const host = places.find((place) => place.group === group)?.rect;
    if (!host) continue;
    const high = host.height - heading;
    const most = Math.floor((host.width * LEAST.share - GAP * (boxes - 1)) / boxes);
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
    const laid = places.map((place) => (place.group === group ? { ...place, rect: narrowed } : place));
    return { places: laid, tiles };
  }
  return null;
}
