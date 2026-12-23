/**
 * What a card with several faces was called when a line's event happened (issue #1655, after #1006 section 1.2).
 *
 * The log is written from the state after a whole command, where an identity has already changed form and a main scheme
 * has already advanced: the 7 damage Silver Surfer dealt read "from Norrin Radd", and the last threat off The Missing
 * Milano read as threat off Lost in the Museum. The first later change in the same command says what the card was
 * before it. Null when nothing later changed it, so its name now is its name then.
 */
import { cardOf, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { heroFaceNameAt } from "./hero-names.js";

export function faceNameThen(
  state: GameState,
  id: InstanceId,
  events: readonly GameEvent[],
  at: number,
): string | null {
  const card = cardOf(state, id);
  if (card?.type === "hero_identity") {
    const seat = state.players.find((player) => player.identity.instanceId === id);
    if (!seat) return null;
    for (let i = at + 1; i < events.length; i++) {
      const later = events[i]!;
      if (later.type !== "formChanged" || later.playerId !== seat.playerId) continue;
      // `fromHeroFormIndex`: null for a change from alter-ego. Without it the only other face is the other form.
      const from = later.fromHeroFormIndex !== undefined ? later.fromHeroFormIndex : later.to === "hero" ? null : 0;
      return from === null ? card.alterEgo.faceName : heroFaceNameAt(card, from);
    }
    return null;
  }
  if (card?.type === "main_scheme") {
    for (let i = at + 1; i < events.length; i++) {
      const later = events[i]!;
      if (later.type !== "mainSchemeAdvanced") continue;
      if ((later.schemeInstanceId ?? state.mainScheme.instanceId) !== id) continue;
      // The first stage prints the card's own name, so the data gives it none.
      const stage = card.stages[later.fromStageIndex ?? later.stageIndex - 1];
      return stage ? (stage.name ?? card.name) : null;
    }
  }
  return null;
}
