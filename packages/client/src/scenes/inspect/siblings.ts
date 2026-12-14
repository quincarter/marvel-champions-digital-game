/**
 * The hand the card view steps through, kept live (#1498). Opened on a hand card, the sheet steps the hand; the hand can
 * change while it is open (a card discarded in the villain phase, a draw), and the "Card 2 of 6" stepper and the swipe
 * must follow it rather than a copy taken at the opening.
 */
import type { GameState, InstanceId, PlayerId } from "@mc/engine";

/** The player whose hand `siblings` is, card for card, or null when the list is something else (a pile, tucked cards). */
export function handOwnerOf(game: GameState | null, siblings: readonly InstanceId[]): PlayerId | null {
  if (!game || siblings.length === 0) return null;
  const owner = game.players.find(
    (player) => player.hand.length === siblings.length && siblings.every((id) => player.hand.includes(id)),
  );
  return owner?.playerId ?? null;
}

/** That player's hand as it is now (empty once they are gone). */
export function liveHandOf(game: GameState | null, owner: PlayerId): readonly InstanceId[] {
  return game?.players.find((player) => player.playerId === owner)?.hand ?? [];
}
