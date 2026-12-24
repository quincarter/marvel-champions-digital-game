/** Which villain on the table a chip's card is (issue #1679), so it opens at the stage the game has reached. */
import { cardOf, getInstance, type GameState, type InstanceId } from "@mc/engine";
import type { AnyCard } from "@mc/content";

/**
 * The villain in play that `card` names: its own printing first, else one that goes by the same name, the active
 * villain ahead of the others. Null for any other card, and for a villain that is defeated, facedown or tucked out of
 * play.
 */
export function villainInPlay(game: GameState, card: AnyCard): InstanceId | null {
  if (card.type !== "villain") return null;
  const tucked = new Set(Object.values(game.instances).flatMap((instance) => instance.tucked));
  const inPlay = game.villains
    .filter(
      (villain) =>
        // The engine's own reading of "in play" (`cardsInPlay`): a defeated villain stays while its When Defeated
        // abilities resolve (RRG 1.8 p. 48).
        (!villain.defeated || villain.defeatedInPlay || villain.leavesAfterWhenDefeated) &&
        !tucked.has(villain.instanceId) &&
        getInstance(game, villain.instanceId)?.faceup !== false,
    )
    .sort((a, b) => Number(b.instanceId === game.activeVillainId) - Number(a.instanceId === game.activeVillainId));
  const found =
    inPlay.find((villain) => villain.cardId === card.id) ??
    inPlay.find((villain) => cardOf(game, villain.instanceId)?.name === card.name);
  return found?.instanceId ?? null;
}
