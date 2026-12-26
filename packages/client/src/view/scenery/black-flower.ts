/**
 * The Black Flower on the table (#1682): each player's Creeping Corruption (65072a, an upgrade they control) as a
 * flower with a petal open per corruption counter, in full bloom once the card has flipped to its OVERPOWERING face,
 * whose own counters count from none again. It reads the game and never feeds back into it. Pure;
 * `scenes/board/scenery/black-flower-mount.ts` draws it.
 */
import { cardsInPlay, type GameState, type InstanceId, type PlayerId } from "@mc/engine";

export const CORRUPTION_CARD = "65072a";
const CORRUPTION_COUNTER = "corruption";
/** Five counters flip the card, and five more on its other face defeat the hero. */
export const PETALS = 5;

export interface Bloom {
  readonly playerId: PlayerId;
  readonly instanceId: InstanceId;
  /** The counters on the card now. */
  readonly counters: number;
  /** The card shows its OVERPOWERING face. */
  readonly bloomed: boolean;
  /** Petals standing open: the counters, or all of them in bloom. */
  readonly open: number;
}

/** One bloom for each Creeping Corruption in play, in seat order. */
export function blackFlowerView(game: GameState): readonly Bloom[] {
  const blooms = cardsInPlay(game).flatMap((instanceId) => {
    const instance = game.instances[instanceId];
    if (!instance || (instance.cardId as string) !== CORRUPTION_CARD || instance.controllerId === null) return [];
    const counters = instance.counters[CORRUPTION_COUNTER] ?? 0;
    const bloomed = instance.flipped;
    const open = bloomed ? PETALS : Math.min(PETALS, counters);
    return [{ playerId: instance.controllerId, instanceId, counters, bloomed, open }];
  });
  const seat = (id: PlayerId): number => game.players.findIndex((player) => player.playerId === id);
  return blooms.sort((a, b) => seat(a.playerId) - seat(b.playerId));
}

export interface BloomChange {
  /** Petals that just opened (positive) or closed (negative). */
  readonly petals: number;
  /** The card just turned over. */
  readonly bloomed: boolean;
}

/** What changed for one flower since it was last drawn, or null when it stands as it did. */
export function bloomChange(before: Bloom | undefined, now: Bloom): BloomChange | null {
  if (!before) return null;
  const change = { petals: now.open - before.open, bloomed: now.bloomed && !before.bloomed };
  return change.petals !== 0 || change.bloomed ? change : null;
}
