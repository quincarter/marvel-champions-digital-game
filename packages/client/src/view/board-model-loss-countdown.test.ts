import { applyCommand, type Command, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { boardModel } from "./board-model.js";

/** Issue #1343: the scheme a pile of facedown cards loses the game on says the count it loses at. */

function run(state: GameState, command: Command): GameState {
  const result = applyCommand(state, command, POOL_DEPS);
  if (!result.ok) throw new Error(`${command.type} rejected: ${result.error.message}`);
  return result.state;
}

function settle(state: GameState): GameState {
  let current = state;
  for (let guard = 0; guard < 60 && current.pendingChoice; guard++) {
    const choice = current.pendingChoice;
    current = run(current, {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
    });
  }
  return current;
}

describe("Operation Zero Tolerance's tucked strip (32104)", () => {
  test("counts the facedown cards under it and says the players lose at 3 more than the players", async () => {
    const core = new EngineSessionCore();
    const result = await core.start({
      scenarioId: "project-wideawake",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 3,
    });
    const state = settle({ ...result.snapshot.state, cardPool: result.cardPool } as GameState);
    const me = state.players[0]!.playerId;
    const ozt = Object.keys(state.instances).find((id) => state.instances[id]!.cardId === "32104") as InstanceId;
    const [first, second] = state.players[0]!.deck.slice(0, 2) as [InstanceId, InstanceId];
    const tucked: GameState = {
      ...state,
      players: state.players.map((seat) => ({
        ...seat,
        deck: seat.deck.filter((id) => id !== first && id !== second),
      })),
      instances: {
        ...state.instances,
        [ozt]: { ...state.instances[ozt]!, tucked: [first, second] },
        [first]: { ...state.instances[first]!, faceup: false },
        [second]: { ...state.instances[second]!, faceup: false },
      },
    };
    const panel = boardModel(tucked, me, POOL_DEPS).sideSchemes.find((scheme) => scheme.instanceId === ozt)!;
    expect(panel.tuckedLabel).toBe("Under this scheme: 2, 2 facedown · lose at 4");
  }, 60_000);
});
