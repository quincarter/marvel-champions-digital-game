/**
 * The cell door (#1682, The Rise of Red Skull): which captive allies a move freed, from whose cell, by which hero, and
 * how far the door has swung. Flavor only: it reads the game. Pure; `scenes/board/scenery/cell-door-mount.ts` draws it.
 */
import { locateCard, type GameEvent, type GameState, type InstanceId, type PlayerId } from "@mc/engine";

/** Captured by Hydra: its ally goes to the hand of the player who defeated it (MC10's card text). */
const CAPTURED = "04107";
/** The side schemes that hold allies facedown beneath them: Captured by Hydra and Hydra Prison. */
export const CELL_SCHEMES: readonly string[] = [CAPTURED, "04122"];

export interface FreedAlly {
  readonly instanceId: InstanceId;
  readonly schemeId: InstanceId;
  /** Whose hand the ally went to: what decides whether this device may see its face. */
  readonly handOf: PlayerId;
  /** Who defeated the scheme; null when the game does not say. */
  readonly freedBy: PlayerId | null;
}

/** The player whose thwart or card took `schemeId`'s last threat, from the game's events. */
function defeaterOf(
  before: GameState,
  after: GameState,
  schemeId: InstanceId,
  events: readonly GameEvent[],
): PlayerId | null {
  for (let at = events.length - 1; at >= 0; at--) {
    const event = events[at]!;
    if (event.type !== "threatRemoved" || event.schemeInstanceId !== schemeId) continue;
    const source = event.viaInstanceId ?? event.sourceInstanceId;
    // The source as it stood when it acted: an event card has left play by now.
    const instance = source ? (before.instances[source] ?? after.instances[source]) : undefined;
    const player = instance?.controllerId ?? instance?.ownerId ?? null;
    return event.noPlayer || !after.players.some((seat) => seat.playerId === player) ? null : player;
  }
  return null;
}

/** The allies that were beneath a cell scheme in `before` and are in a player's hand in `after`, oldest first. */
export function freedAllies(before: GameState, after: GameState, log: () => readonly GameEvent[]): FreedAlly[] {
  // Read once, and only where a scheme's defeat has to be traced: every command asks.
  let events: readonly GameEvent[] | null = null;
  return Object.values(before.instances).flatMap((scheme) => {
    if (!CELL_SCHEMES.includes(scheme.cardId) || scheme.tucked.length === 0) return [];
    const schemeId = scheme.instanceId;
    const held = after.instances[schemeId]?.tucked ?? [];
    return scheme.tucked.flatMap((instanceId) => {
      if (held.includes(instanceId)) return [];
      const zone = locateCard(after, instanceId);
      if (zone?.kind !== "hand") return [];
      const freedBy =
        scheme.cardId === CAPTURED ? zone.playerId : defeaterOf(before, after, schemeId, (events ??= log()));
      return [{ instanceId, schemeId, handOf: zone.playerId, freedBy }];
    });
  });
}

/**
 * The card the door may show, picture and hover popover both, or null for a card back.
 *
 * A rescued ally goes from facedown to a hand with no reveal (04107, 04122), and players need not disclose their hand
 * (RRG v1.8 'Table Talk', p. 42; #887).
 */
export function doorCard<Id extends string>(
  cardId: Id | undefined,
  handOf: PlayerId,
  seesHand: (playerId: PlayerId) => boolean,
): Id | null {
  return cardId !== undefined && seesHand(handOf) ? cardId : null;
}

/** How long one door takes, and its parts; standing open under reduced motion. */
export const DOOR_MS = 2500;
export const STILL_DOOR_MS = 2600;
/** Shut for a beat, then it swings and stands, and the whole thing fades at the end. */
const SHUT_MS = 200;
const SWING_MS = 560;
const FADE_MS = 200;

/** The door `elapsed` into its turn: how far it has swung (0 shut, 1 open) and how strong it all is drawn. */
export function doorFrame(elapsed: number, reduced: boolean): { readonly open: number; readonly alpha: number } {
  if (reduced) return { open: 1, alpha: 1 };
  const swung = Math.min(1, Math.max(0, elapsed - SHUT_MS) / SWING_MS);
  const faded = Math.min(1, Math.max(0, elapsed - (DOOR_MS - FADE_MS)) / FADE_MS);
  return { open: 1 - (1 - swung) ** 3, alpha: 1 - faded };
}
