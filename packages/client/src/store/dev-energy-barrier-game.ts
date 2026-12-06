/**
 * The `?screen=villain-damage-interrupt&fixture=energy-barrier` dev jump (`scenes/boot-dev-jump.ts`, issue #1262): a
 * real Ms. Marvel game against Rhino with an Energy Barrier (05017) played on her first turn, stopped on its window for
 * the damage from Rhino's attack, so the window says how many reflection counters it holds. Played forward through the
 * store with `SessionConfig.stack` and the engine's own example commands, never a state edit.
 */
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids } from "./dev-game-steps.js";
import { damageInterruptReached } from "./dev-damage-interrupt-game.js";
import type { SessionStore } from "./session-store.js";

export const ENERGY_BARRIER = "05017";

export const ENERGY_BARRIER_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "msm-protection" }],
  seed: 5,
  stack: { players: { 0: ids(ENERGY_BARRIER) } },
};

/** Answers every open choice with its minimum (no defender; the end-of-turn discard from the far end). */
async function answerMinimums(store: SessionStore, stopAt: () => boolean): Promise<void> {
  for (let step = 0; step < 40; step++) {
    const game = store.state.game;
    const actions = store.state.legal?.actions;
    if (!game || game.outcome || actions?.kind !== "choice" || stopAt()) return;
    const { choice } = actions;
    const picks =
      choice.prompt.kind === "discardDownToHandSize"
        ? choice.options.slice(choice.options.length - choice.minSelections)
        : choice.options.slice(0, choice.minSelections);
    await store.resolveChoice(picks.map((o) => o.optionId));
  }
}

async function endTurn(store: SessionStore): Promise<void> {
  const turn = store.state.legal?.actions;
  const end = turn?.kind === "turn" ? turn.legal.find((entry) => entry.action.kind === "endTurn") : undefined;
  if (end) await store.dispatch(end.example);
}

const atDamageWindow = (store: SessionStore) => (): boolean =>
  store.state.game !== null && store.state.game !== undefined && damageInterruptReached(store.state.game);

/**
 * Starts the game, plays the Barriers it can pay for and changes to hero form; the returned function plays to the
 * attack's damage window. The board only collects the villain phase's beats while it is
 * mounted, so the dev jump calls it once the board is up.
 */
export async function startDevEnergyBarrierGame(store: SessionStore): Promise<() => Promise<void>> {
  await store.start(ENERGY_BARRIER_CONFIG);
  await answerMinimums(store, () => false);
  for (let played = 0; played < 3; played++) {
    const game = store.state.game;
    const legal = store.state.legal?.actions;
    const play =
      game && legal?.kind === "turn"
        ? legal.legal.find(
            (entry) => entry.action.kind === "playCard" && codeOf(game, entry.action.instanceId) === ENERGY_BARRIER,
          )
        : undefined;
    if (!play) break;
    await store.dispatch(play.example);
    await answerMinimums(store, () => false);
  }
  // Rhino attacks a hero, not an alter-ego.
  const legal = store.state.legal?.actions;
  const flip = legal?.kind === "turn" ? legal.legal.find((entry) => entry.action.kind === "changeForm") : undefined;
  if (flip) await store.dispatch(flip.example);
  await answerMinimums(store, () => false);
  return async () => {
    await endTurn(store);
    await answerMinimums(store, atDamageWindow(store));
  };
}
