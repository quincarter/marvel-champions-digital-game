/**
 * The "<hero> is stunned" warning on a trigger window's pick (#1591), against a real Core Set game: a stunned Black
 * Panther defends Rhino's attack with Counter-Punch (01077) in hand, and the engine's own `chooseTriggers` window
 * offers it. The warning names it, and the engine then cancels it whole once it is paid for (RRG 1.8 "Labeled
 * Ability", p. 26).
 */
import { describe, expect, test } from "vitest";
import { applyCommand, getPlayer, type Command, type GameState, type PendingChoice, type PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { statusCancelWarningOf } from "./status-cancel-warning.js";

const COUNTER_PUNCH = "01077";

async function declareDefender(): Promise<{ state: GameState; viewer: PlayerId }> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-black-panther-protection" }],
    seed: 5,
  });
  const viewer = store.state.game!.players[0]!.playerId;
  let changedForm = false;
  for (let step = 0; step < 40; step++) {
    const legal = store.state.legal;
    if (!legal) break;
    if (legal.actions.kind === "choice") {
      const { choice } = legal.actions;
      if (choice.prompt.kind === "declareDefender") return { state: store.state.game!, viewer };
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
      continue;
    }
    if (legal.actions.kind !== "turn") break;
    if (!changedForm) {
      changedForm = true;
      const toHero = legal.actions.legal.find((entry) => entry.action.kind === "changeForm");
      if (toHero) {
        await store.dispatch(toHero.example);
        continue;
      }
    }
    const end = legal.actions.legal.find((entry) => entry.action.kind === "endTurn");
    if (!end) break;
    await store.dispatch(end.example);
  }
  throw new Error("never reached a declareDefender choice");
}

/** Counter-Punch moved into the hand and the identity stunned (state surgery). */
function stunnedWithCounterPunch(state: GameState, viewer: PlayerId): GameState {
  const seat = getPlayer(state, viewer)!;
  const card = [...seat.hand, ...seat.deck, ...seat.discard].find(
    (id) => state.instances[id]?.cardId === COUNTER_PUNCH,
  );
  if (!card) throw new Error("no Counter-Punch");
  const hero = seat.identity.instanceId;
  const identity = state.instances[hero]!;
  return {
    ...state,
    players: state.players.map((p) =>
      p.playerId === viewer
        ? {
            ...p,
            hand: [...p.hand.filter((id) => id !== card), card],
            deck: p.deck.filter((id) => id !== card),
            discard: p.discard.filter((id) => id !== card),
          }
        : p,
    ),
    instances: { ...state.instances, [hero]: { ...identity, statuses: { ...identity.statuses, stunned: 1 } } },
  };
}

const answer = (choice: PendingChoice, ids: readonly string[]): Command =>
  ({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: ids }) as Command;

function apply(state: GameState, command: Command): GameState {
  const result = applyCommand(state, command, POOL_DEPS);
  if (!result.ok) throw new Error(`refused: ${JSON.stringify(result)}`);
  return result.state;
}

/** Answers choices with their fewest picks until `stop` matches the open choice. */
function until(state: GameState, stop: (choice: PendingChoice, state: GameState) => boolean): GameState {
  for (let step = 0; step < 20; step++) {
    const choice = state.pendingChoice;
    if (!choice) break;
    if (stop(choice, state)) return state;
    state = apply(
      state,
      answer(
        choice,
        choice.options.slice(0, choice.minSelections).map((o) => o.optionId),
      ),
    );
  }
  throw new Error("never reached the choice");
}

const offersCounterPunch = (state: GameState, choice: PendingChoice): string | null =>
  choice.prompt.kind !== "chooseTriggers"
    ? null
    : (choice.options.find(
        (option) => option.ref.kind === "ability" && state.instances[option.ref.instanceId]?.cardId === COUNTER_PUNCH,
      )?.optionId ?? null);

describe("a stunned hero's Counter-Punch in the defend window (#1591)", () => {
  test("is warned before the pick, and the engine cancels it whole and spends the stunned card", async () => {
    const { state: start, viewer } = await declareDefender();
    const state = stunnedWithCounterPunch(start, viewer);
    const hero = getPlayer(state, viewer)!.identity.instanceId;
    const declare = state.pendingChoice!;
    const defend = declare.options.find((o) => o.ref.kind === "card" && o.ref.instanceId === hero)!;
    const window = until(
      apply(state, answer(declare, [defend.optionId])),
      (choice, at) => offersCounterPunch(at, choice) !== null,
    );
    const choice = window.pendingChoice!;
    const pick = offersCounterPunch(window, choice)!;

    const warning = statusCancelWarningOf(window, POOL_DEPS, answer(choice, [pick]));
    expect(warning?.status).toBe("stunned");
    expect(warning?.cardName).toBe("Counter-Punch");
    expect(statusCancelWarningOf(window, POOL_DEPS, answer(choice, []))).toBeNull();

    // The engine agrees: picked and paid for, Counter-Punch deals Rhino nothing and the stunned card goes.
    const villain = window.activeVillainId;
    const damageBefore = window.instances[villain]!.damage;
    let after = apply(window, answer(choice, [pick]));
    for (let step = 0; step < 20 && after.pendingChoice; step++) {
      const open = after.pendingChoice;
      if (offersCounterPunch(after, open) !== null) break;
      after = apply(
        after,
        answer(
          open,
          open.options.slice(0, open.minSelections).map((o) => o.optionId),
        ),
      );
    }
    expect(after.instances[hero]!.statuses.stunned).toBe(0);
    expect(after.instances[villain]!.damage).toBe(damageBefore);
  }, 120_000);
});
