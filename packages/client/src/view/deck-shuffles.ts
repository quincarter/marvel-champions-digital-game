/**
 * The piles a command shuffled, as a table of loose cards shows it (#1829): a deck searched on the table is seen
 * shuffled once its cards are back in it. Pure.
 */
import {
  playerCardOwnerOf,
  villainOf,
  type FrameId,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type PlayerId,
  type ZoneId,
} from "@mc/engine";
import { CARD_BACKS, type ArtSource } from "../art/art-source.js";
import { zoneKey } from "./travel.js";

export interface ShuffledPile {
  readonly zone: ZoneId;
  readonly back: ArtSource;
}

/** The effect that asked about cards over the table. */
export interface Asker {
  readonly frameId: FrameId | null;
}

/** The whole ability `choice` is asked in: one that asks each player in turn does so in effects inside its own. */
export function askerOf(state: GameState, { frameId }: Pick<PendingChoice, "frameId">): Asker {
  const { stack } = state;
  let at = stack.findIndex((frame) => frame.frameId === frameId);
  const asks = stack[at];
  if (asks?.kind !== "effects") return { frameId };
  for (let outer = stack[at + 1]; outer?.kind === "effects"; outer = stack[at + 1]) {
    if (outer.abilityId !== asks.abilityId || outer.selfInstanceId !== asks.selfInstanceId) break;
    at++;
  }
  return { frameId: stack[at]!.frameId };
}

/** The back of a card, by whose deck it belongs in. */
export const backOf = (state: GameState, id: InstanceId): ArtSource =>
  playerCardOwnerOf(state, id) === null ? CARD_BACKS.encounter : CARD_BACKS.player;

/** Where `events` leave the effect that asked: it is over, or the phase went on a step. -1 while it is not. */
const endOf = (events: readonly GameEvent[], { frameId }: Asker): number =>
  events.findIndex(
    (event) => event.type === "stepChanged" || (event.type === "framePopped" && event.frameId === frameId),
  );

/** The one still to follow after `events`: another question came up before its end. */
export const askerAfter = (events: readonly GameEvent[], asker: Asker | null): Asker | null =>
  asker !== null && asker.frameId !== null && endOf(events, asker) === -1 ? asker : null;

/**
 * The piles to show shuffled as a command lands. `own` are its events the table shows itself (`eventsBeforePhase`),
 * null where its cards do not move, as in the villain phase: there what the effect that `asked` over the table still
 * shuffles is part of the answer, and the phase tells the rest.
 */
export function shufflesShownOf(
  events: readonly GameEvent[],
  own: readonly GameEvent[] | null,
  state: GameState,
  seat: PlayerId | null,
  asked: Asker | null,
): readonly ShuffledPile[] {
  if (own) return shuffledPilesOf(own, state, seat);
  if (!asked) return [];
  const end = endOf(events, asked);
  return shuffledPilesOf(end === -1 ? events : events.slice(0, end), state, seat);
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
): readonly ShuffledPile[] {
  const piles = new Map<string, ShuffledPile>();
  for (const event of events) {
    // One card, or none, has no order to lose.
    if (event.type !== "deckShuffled" || event.order.length < 2) continue;
    const { zone } = event;
    if ("playerId" in zone && zone.playerId !== seat) continue;
    if (zone.kind === "encounterDeck" && zone.deckId !== encounterDeckShown(state, seat)) continue;
    piles.set(zoneKey(zone), { zone, back: backOf(state, event.order[0]!) });
  }
  return [...piles.values()];
}
