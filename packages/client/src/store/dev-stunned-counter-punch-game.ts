/**
 * The `?screen=board&fixture=stunned-counter-punch` dev jump (`scenes/boot-dev-jump.ts`, issue #1591): a solo Black
 * Panther (Protection) game against Rhino with Counter-Punch (01077) in hand and the hero stunned (state surgery), played
 * to the response window after Black Panther defends Rhino's attack and opened there on a `DevStateHost`. Picking
 * Counter-Punch warns that the stunned card cancels it. `dev-stunned-counter-punch-game.test.ts` proves it.
 */
import { applyCommand, legalActions, type GameState } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { SessionConfig } from "../engine/host.js";
import { appSession, useDevHost } from "../session.js";
import { ids } from "./dev-game-steps.js";

export const COUNTER_PUNCH = "01077";

export const STUNNED_COUNTER_PUNCH_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-black-panther-protection" }],
  seed: 5,
  stack: { players: { 0: ids(COUNTER_PUNCH) } },
};

/** The response window offering Counter-Punch is open. */
export function counterPunchWindowReached(game: GameState): boolean {
  const choice = game.pendingChoice;
  return (
    choice?.prompt.kind === "chooseTriggers" &&
    choice.options.some(
      (option) => option.ref.kind === "ability" && game.instances[option.ref.instanceId]?.cardId === COUNTER_PUNCH,
    )
  );
}

/** `game` with the first seat's identity stunned. */
function stunned(game: GameState): GameState {
  const hero = game.players[0]!.identity.instanceId;
  const identity = game.instances[hero]!;
  return {
    ...game,
    instances: { ...game.instances, [hero]: { ...identity, statuses: { ...identity.statuses, stunned: 1 } } },
  };
}

/**
 * From `game` (hero form, the player's turn): the hero stunned, then the turn ended and every choice answered with its
 * fewest picks, except that Black Panther defends, until Counter-Punch's window opens. Played with the engine's own
 * commands on the stunned state; null if the window never opens.
 */
export function playToCounterPunchWindow(game: GameState): GameState | null {
  let state = stunned(game);
  const seat = state.players[0]!.playerId;
  const end = legalActions(state, seat, POOL_DEPS);
  const endTurn = end.kind === "turn" ? end.legal.find((entry) => entry.action.kind === "endTurn") : undefined;
  if (!endTurn) return null;
  const first = applyCommand(state, endTurn.example, POOL_DEPS);
  if (!first.ok) return null;
  state = first.state;
  const hero = state.players[0]!.identity.instanceId;
  for (let step = 0; step < 40; step++) {
    if (counterPunchWindowReached(state)) return state;
    const choice = state.pendingChoice;
    if (!choice || state.outcome) return null;
    const defend =
      choice.prompt.kind === "declareDefender"
        ? choice.options.find((option) => option.ref.kind === "card" && option.ref.instanceId === hero)
        : undefined;
    const keep = (option: (typeof choice.options)[number]) =>
      !(option.ref.kind === "card" && state.instances[option.ref.instanceId]?.cardId === COUNTER_PUNCH);
    const picks = defend
      ? [defend]
      : choice.prompt.kind === "discardDownToHandSize"
        ? choice.options.filter(keep).slice(0, choice.minSelections)
        : choice.options.slice(0, choice.minSelections);
    const result = applyCommand(
      state,
      {
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: picks.map((o) => o.optionId),
      },
      POOL_DEPS,
    );
    if (!result.ok) return null;
    state = result.state;
  }
  return null;
}

/**
 * Starts the game in hero form, plays it to Counter-Punch's window with the hero stunned, and puts that state on a
 * `DevStateHost`, so the board opens on the window.
 */
export async function startStunnedCounterPunchGame(): Promise<void> {
  const store = appSession().store;
  await store.start(STUNNED_COUNTER_PUNCH_CONFIG);
  // Setup's own choices (the mulligan, Foresight's search) with their fewest picks.
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
  }
  const legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  const game = store.state.game;
  const window = game ? playToCounterPunchWindow(game) : null;
  if (!window) throw new Error("the Counter-Punch window never opened");
  useDevHost(new DevStateHost(window, POOL_DEPS));
  await appSession().store.start(STUNNED_COUNTER_PUNCH_CONFIG);
}
