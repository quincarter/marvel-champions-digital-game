/**
 * The piles a command shuffled, as a table of loose cards shows it (#1829): a deck searched on the table is seen
 * shuffled once its cards are back in it. Pure.
 */
import {
  playerCardOwnerOf,
  villainOf,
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

interface SearchedCard {
  readonly instanceId: InstanceId;
  readonly pile: ZoneId;
}

/** The back of a card, by whose deck it belongs in. */
export const backOf = (state: GameState, id: InstanceId): ArtSource =>
  playerCardOwnerOf(state, id) === null ? CARD_BACKS.encounter : CARD_BACKS.player;

/** What ends the answer to a question in the villain phase, unless it is about a card picked there: the phase tells the rest. */
const TOLD: ReadonlySet<GameEvent["type"]> = new Set([
  "stepChanged",
  "encounterCardDealt",
  "encounterCardRevealed",
  "enemyActivated",
  "boostCardDealt",
]);

/**
 * The piles to show shuffled as a command lands. `own` are its events the table shows itself (`eventsBeforePhase`), null
 * where its cards do not move; `searched` are the cards just asked about over the table, with their piles, whose shuffle
 * is part of the answer, in the villain phase too.
 */
export function shufflesShownOf(
  events: readonly GameEvent[],
  own: readonly GameEvent[] | null,
  state: GameState,
  seat: PlayerId | null,
  searched: readonly SearchedCard[] | null,
): readonly ShuffledPile[] {
  if (own) return shuffledPilesOf(own, state, seat);
  if (!searched) return [];
  const asked = new Set(searched.map(({ instanceId }) => instanceId));
  const ends = events.findIndex(
    (event) =>
      TOLD.has(event.type) &&
      !("instanceId" in event && event.instanceId !== null && asked.has(event.instanceId as InstanceId)),
  );
  const piles = searched.map(({ pile }) => pile);
  return shuffledPilesOf(ends === -1 ? events : events.slice(0, ends), state, seat, piles);
}

/** The encounter deck on the table: the active villain's, and with two teams the one `seat`'s own side faces. */
function encounterDeckShown(state: GameState, seat: PlayerId | null): string | undefined {
  const team = state.teams?.find(({ playerIds }) => seat !== null && playerIds.includes(seat));
  const leader = state.gameAreas.find(({ areaId }) => areaId === team?.areaId)?.activeVillainId;
  return villainOf(state, leader ?? state.activeVillainId)?.encounterDeckId;
}

/** Each pile `events` shuffled, once. A player's own deck is on the table only for the `seat` looking at it. */
function shuffledPilesOf(
  events: readonly GameEvent[],
  state: GameState,
  seat: PlayerId | null,
  among: readonly ZoneId[] | null = null,
): readonly ShuffledPile[] {
  // Those piles alone.
  const kept = among && new Set(among.map(zoneKey));
  const piles = new Map<string, ShuffledPile>();
  for (const event of events) {
    // One card, or none, has no order to lose.
    if (event.type !== "deckShuffled" || event.order.length < 2) continue;
    const { zone } = event;
    if ("playerId" in zone && zone.playerId !== seat) continue;
    if (zone.kind === "encounterDeck" && zone.deckId !== encounterDeckShown(state, seat)) continue;
    if (kept && !kept.has(zoneKey(zone))) continue;
    piles.set(zoneKey(zone), { zone, back: backOf(state, event.order[0]!) });
  }
  return [...piles.values()];
}
