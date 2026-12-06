/**
 * The `?screen=board&fixture=peril` dev jump (`scenes/boot-dev-jump.ts`): a real two-seat Brotherhood of Badoon game
 * (Groot and Rocket) stopped in round one's villain phase on Blind Side's "Choose one", a Peril treachery, so the
 * decision is the revealing seat's alone (`PendingChoice.soleDecider`) and the other seat's hand is face down when
 * viewed (#1237). `dev-peril-game.test.ts` proves it.
 *
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state
 * edit: Blind Side heads the encounter deck, and every seat ends its turn.
 */
import type { SessionConfig } from "../engine/host.js";
import { ids } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

/** Blind Side (GMW 145): "Peril. When Revealed: Choose one: ...". */
export const PERIL_CARD = "16145";

export const PERIL_CONFIG: SessionConfig = {
  scenarioId: "brotherhood-of-badoon",
  difficulty: "standard",
  players: [{ starterDeckId: "groot-protection" }, { starterDeckId: "rocket-raccoon-aggression" }],
  seed: 5,
  stack: { encounter: ids(PERIL_CARD) },
};

/** Whether the game waits on a decision marked Peril. */
export function perilReached(store: SessionStore): boolean {
  return store.state.game?.pendingChoice?.soleDecider === true;
}

/** Starts the game and plays it to the Peril decision (`playToPeril`). */
export async function startPerilGame(store: SessionStore): Promise<void> {
  await store.start(PERIL_CONFIG);
  await playToPeril(store);
}

/**
 * Ends every seat's turn, answering anything on the way with the fewest picks, until the villain phase stops on the
 * Peril decision. The game is left there, unanswered. The dev jump runs it once the Board is up, so the villain phase
 * replays on the table as in play.
 */
export async function playToPeril(store: SessionStore): Promise<void> {
  for (let step = 0; step < 60; step++) {
    const game = store.state.game;
    const actions = store.state.legal?.actions;
    if (!game || game.outcome || !actions || perilReached(store)) return;
    if (actions.kind === "choice") {
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
      continue;
    }
    if (actions.kind !== "turn") return;
    const end = actions.legal.find((entry) => entry.action.kind === "endTurn");
    if (!end) return;
    await store.dispatch(end.example);
  }
}
