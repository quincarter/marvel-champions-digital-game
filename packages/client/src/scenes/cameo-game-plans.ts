/**
 * The running game's planned Cameo allies (issue #1655), read from this device's saved decks once a game and before the
 * search opens: the setup screen asks as soon as the game is dealt, so the search draws in its final order. A game with
 * no Cameo reads nothing.
 */
import type { SealedGameState } from "@mc/engine";
import type { SessionConfig } from "../engine/host.js";
import { gameCardsById } from "../content/game-deps.js";
import { deckStorage } from "../session.js";
import { CAMEO_CARD_ID } from "../view/cameo.js";
import { CameoPlans, type CameoSeat } from "../view/cameo-plans.js";

let held: { readonly key: string; readonly plans: CameoPlans } | null = null;
const listeners = new Set<() => void>();

/** Which game this is: a state update may carry a new copy of the same config. */
const keyOf = (config: SessionConfig): string =>
  JSON.stringify([config.seed, config.scenarioId, config.players.map((player: CameoSeat) => player.deckId ?? null)]);

/**
 * The game's plans, reading them the first time Cameo is seen in it; null until then. "No Cameo" is not kept: in an
 * online room this device's copy of the game hides the cards it may not see, Cameo among them until it is drawn.
 */
export function cameoPlansOf(game: SealedGameState, config: SessionConfig): CameoPlans | null {
  const key = keyOf(config);
  if (held?.key === key) return held.plans;
  if (!Object.values(game.instances).some((instance) => instance.cardId === CAMEO_CARD_ID)) return null;
  const plans = new CameoPlans({
    read: (id) => deckStorage().get(id),
    cardsById: gameCardsById,
    arrived: () => listeners.forEach((listener) => listener()),
  });
  held = { key, plans };
  plans.load(config.players);
  return plans;
}

/** The table was left: a game continued later reads its decks again, whatever was edited, deleted or synced meanwhile. */
export function forgetCameoPlans(): void {
  held = null;
}

/** Hears a plan that arrives after the search is already up (a game resumed straight into it). Returns the release. */
export function onCameoPlan(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
