/**
 * The piles a command shuffled, as a table of loose cards shows it (#1829): a deck searched on the table is seen
 * shuffled once its cards are back in it. Pure.
 */
import {
  playerCardOwnerOf,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
  type ZoneId,
} from "@mc/engine";
import { CARD_BACKS, type ArtSource } from "../art/art-source.js";
import { zoneKey } from "./travel.js";

export interface ShuffledPile {
  readonly zone: ZoneId;
  readonly back: ArtSource;
}

/** The back of a card, by whose deck it belongs in. */
export const backOf = (state: GameState, id: InstanceId): ArtSource =>
  playerCardOwnerOf(state, id) === null ? CARD_BACKS.encounter : CARD_BACKS.player;

/**
 * Each pile `events` shuffled, once. A player's own deck is on the table only for the `seat` looking at it. `among`
 * keeps those piles alone: where the villain phase tells its steps one by one, only the deck just searched is shown here.
 */
export function shuffledPilesOf(
  events: readonly GameEvent[],
  state: GameState,
  seat: PlayerId | null,
  among: readonly ZoneId[] | null = null,
): readonly ShuffledPile[] {
  const kept = among && new Set(among.map(zoneKey));
  const piles = new Map<string, ShuffledPile>();
  for (const event of events) {
    // One card, or none, has no order to lose.
    if (event.type !== "deckShuffled" || event.order.length < 2) continue;
    const { zone } = event;
    if ("playerId" in zone && zone.playerId !== seat) continue;
    if (kept && !kept.has(zoneKey(zone))) continue;
    piles.set(zoneKey(zone), { zone, back: backOf(state, event.order[0]!) });
  }
  return [...piles.values()];
}
