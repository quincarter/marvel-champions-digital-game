/**
 * The `?screen=board&fixture=order-players&heroes=N` dev jump: N heroes against Ultron on Assault on NORAD (2B), ready
 * to reveal its Forced Response's "order the players" in the next villain phase, for the docked decision's player tiles.
 * Played forward through the store with the engine's example commands, never a state edit.
 */
import type { SessionConfig } from "../engine/host.js";
import type { SessionStore } from "./session-store.js";

const DECKS = [
  "core-iron-man-aggression",
  "core-spider-man-justice",
  "core-captain-marvel-leadership",
  "core-she-hulk-aggression",
];

export const orderPlayersConfig = (heroes: number): SessionConfig => ({
  scenarioId: "ultron",
  difficulty: "standard",
  players: DECKS.slice(0, heroes).map((starterDeckId) => ({ starterDeckId })),
  seed: 1,
});

/** Answers the pending choice with the first options it allows, or ends the turn. False when neither is on offer. */
async function step(store: SessionStore): Promise<boolean> {
  const actions = store.state.legal?.actions;
  if (actions?.kind === "choice") {
    const { choice } = actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
    return true;
  }
  const end = actions?.kind === "turn" ? actions.legal.find((entry) => entry.action.kind === "endTurn") : undefined;
  if (!end) return false;
  await store.dispatch(end.example);
  return true;
}

/** Passes turns until the main scheme is at stage 2; the returned function ends the round, up to the ordering. */
export async function startOrderPlayersGame(store: SessionStore, heroes: number): Promise<() => Promise<void>> {
  await store.start(orderPlayersConfig(heroes));
  const atStageTwo = (): boolean =>
    store.state.game?.mainScheme.stageIndex === 1 && store.state.legal?.actions.kind === "turn";
  for (let count = 0; count < 200 && !atStageTwo(); count++) if (!(await step(store))) break;
  return async () => {
    for (let count = 0; count < 60; count++) {
      if (store.state.game?.pendingChoice?.prompt.kind === "orderPlayers" || !(await step(store))) return;
    }
  };
}
