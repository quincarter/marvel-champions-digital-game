/**
 * The tough note on a REAL prompt (#1135 item 6): the engine sends a card's target pick with `abilityId: null` on the
 * prompt, so the asking ability is read off the stack, not the prompt. Seven Rings of Raggadorr, Doctor Strange's
 * Invocation, opened through the engine with an already-tough character.
 */
import { cardId } from "@mc/content";
import { applyCommand, createGame, type GameState, type InstanceId } from "@mc/engine";
import { wave1Scenario } from "@mc/cards";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { optionCounterNotesOf } from "./choice-tile-notes.js";

function ok(state: GameState, command: Parameters<typeof applyCommand>[1]): GameState {
  const result = applyCommand(state, command, POOL_DEPS);
  if (!result.ok) throw new Error(`${command.type}: ${result.error.message}`);
  return result.state;
}

function settle(state: GameState): GameState {
  let current = state;
  for (let guard = 0; current.pendingChoice && guard < 300; guard++) {
    const choice = current.pendingChoice;
    const picked =
      choice.prompt.kind === "declareDefender"
        ? ["decline"]
        : choice.options.slice(0, choice.minSelections).map((o) => o.optionId);
    current = ok(current, {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: picked,
    });
  }
  return current;
}

describe("Seven Rings of Raggadorr, a real prompt", () => {
  test("says Already tough on the character that has a tough status, and only on it", () => {
    const created = createGame(
      wave1Scenario("rhino", { players: [{ starterDeckId: "drs-protection" }], seed: 2001 }),
      POOL_DEPS,
    );
    if (!created.ok) throw new Error(created.error.message);
    let state = settle(created.state);
    state = ok(state, { type: "changeForm", playerId: state.players[0]!.playerId });
    const player = state.players[0]!;
    const identity = player.identity.instanceId;
    const piles = player.separateDecks["Invocation"]!;
    const rings = [...piles.deck, ...piles.discard].find((id) => state.instances[id]?.cardId === cardId("09034"))!;
    state = {
      ...state,
      players: state.players.map((p) =>
        p.playerId === player.playerId
          ? {
              ...p,
              separateDecks: {
                ...p.separateDecks,
                Invocation: {
                  ...piles,
                  deck: [rings, ...piles.deck.filter((id) => id !== rings)],
                  discard: piles.discard.filter((id) => id !== rings),
                },
              },
            }
          : p,
      ),
      instances: {
        ...state.instances,
        [identity]: { ...state.instances[identity]!, statuses: { ...state.instances[identity]!.statuses, tough: 1 } },
      },
    };
    const hand: readonly InstanceId[] = player.hand.slice(0, 1);
    state = ok(state, {
      type: "useAbility",
      playerId: player.playerId,
      cardInstanceId: identity,
      abilityId: "09001a.spell-mastery" as never,
      payment: hand.map((id) => ({ fromHand: id })),
      costChoices: { invocation: [rings] },
    });
    const choice = state.pendingChoice!;
    expect(choice.prompt.kind).toBe("chooseTarget");
    const notes = optionCounterNotesOf(state, choice, POOL_DEPS);
    expect(notes.get(`${identity}`)).toBe("Already tough");
    expect(notes.size).toBe(choice.options.filter((o) => o.optionId === identity).length);
  });
});
