/** Real starting states for the board's view tests, with cards put into play by hand. */

import { getInstance, type GameState, type InstanceId } from "@mc/engine";
import { POOL_CARDS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";

/** The starting state of `scenarioId`, setup choices answered with their first options. */
export async function startOf(scenarioId: string, seats = 1): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  const decks = ["spectrum-leadership", "core-spider-man-justice", "core-she-hulk-aggression"].slice(0, seats);
  await store.start({
    scenarioId,
    difficulty: "standard",
    players: decks.map((starterDeckId) => ({ starterDeckId })),
    seed: 3,
  });
  for (let step = 0; step < 20 && store.state.legal?.actions.kind === "choice"; step += 1) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  return store.state.game!;
}

/** Puts a card from the pool into play in the villain area, on a spare encounter card's instance. */
export function putIntoPlay(state: GameState, code: string): { readonly state: GameState; readonly id: InstanceId } {
  const deckId = state.encounterDeckOrder[0]!;
  const deck = state.encounterDecks[deckId]!;
  const id = deck.deck.at(-1)!;
  const card = POOL_CARDS.find((each) => each.id === code)!;
  return {
    id,
    state: {
      ...state,
      cardPool: { ...state.cardPool, [code]: card },
      encounterDecks: { ...state.encounterDecks, [deckId]: { ...deck, deck: deck.deck.slice(0, -1) } },
      villainArea: [...state.villainArea, id],
      instances: { ...state.instances, [id]: { ...getInstance(state, id)!, cardId: card.id, faceup: true } },
    },
  };
}

export const inPlay = (state: GameState, code: string): InstanceId =>
  state.villainArea.find((id) => getInstance(state, id)?.cardId === code)!;

export const changed = (state: GameState, id: InstanceId, over: object): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...state.instances[id]!, ...over } },
});
