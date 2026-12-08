import {
  applyCommand,
  lossCountdowns,
  type Command,
  type GameEvent,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { lossCalloutHovers, lossCalloutsFrom, reconcileLossCallout } from "./loss-callout.js";

/**
 * Issue #1343, driven through real commands rather than staged moves: an enemy defeats an ally in Project Wideawake,
 * Operation Zero Tolerance tucks it facedown, and the callout names the ally (it was seen face up on the way).
 */

function run(state: GameState, command: Command, events: GameEvent[]): GameState {
  const result = applyCommand(state, command, POOL_DEPS);
  if (!result.ok) throw new Error(`${command.type} rejected: ${result.error.message}`);
  events.push(...result.events);
  return result.state;
}

/** Answers every prompt, the defender prompt with `defender`, everything else with its first options. */
function settle(state: GameState, events: GameEvent[], defender?: InstanceId): GameState {
  let current = state;
  for (let guard = 0; guard < 200 && current.pendingChoice; guard++) {
    const choice = current.pendingChoice;
    const pick =
      defender !== undefined && choice.prompt.kind === "declareDefender"
        ? choice.options.filter((option) => option.optionId === defender).map((option) => option.optionId)
        : [];
    const selected = pick.length > 0 ? pick : choice.options.slice(0, choice.minSelections).map((o) => o.optionId);
    current = run(
      current,
      { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: selected },
      events,
    );
  }
  return current;
}

describe("loss callout from a real defeat under Operation Zero Tolerance (32104)", () => {
  test("names the defeated ally, counts against the live pile, and hovers it by card id", async () => {
    const core = new EngineSessionCore();
    const result = await core.start({
      scenarioId: "project-wideawake",
      difficulty: "standard",
      players: [{ starterDeckId: "core-black-panther-protection" }],
      seed: 3,
    });
    let state = settle({ ...result.snapshot.state, cardPool: result.cardPool } as GameState, []);
    const me = state.players[0]!.playerId;
    state = settle(run(state, { type: "changeForm", playerId: me }, []), []); // to hero, so the villain attacks
    // A Captive ally the scenario sets aside, put in play damaged so the villain's attack defeats it.
    const ally = state.encounterSetAside.find((id) => state.instances[id]!.cardId === "32090")!;
    state = {
      ...state,
      encounterSetAside: state.encounterSetAside.filter((id) => id !== ally),
      players: state.players.map((seat) =>
        seat.playerId === me ? { ...seat, playArea: [...seat.playArea, ally] } : seat,
      ),
      instances: {
        ...state.instances,
        [ally]: { ...state.instances[ally]!, faceup: true, controllerId: me, damage: 2 },
      },
    };
    const events: GameEvent[] = [];
    state = settle(run(state, { type: "endTurn", playerId: me }, events), events, ally);

    const countdowns = lossCountdowns(state, POOL_DEPS);
    const callout = lossCalloutsFrom(events, countdowns).find((c) => c.moved.some((m) => m.instanceId === ally));
    expect(callout).toBeDefined();
    expect(callout!.moved.find((m) => m.instanceId === ally)).toMatchObject({ cardId: "32090", seen: true });
    expect(state.instances[ally]!.faceup).toBe(false);
    expect(reconcileLossCallout(callout!, countdowns)).toMatchObject({ current: 1, threshold: 4, left: 3 });

    const rects = callout!.moved.map((_, i) => ({ x: i * 20, y: 0, width: 10, height: 10 }));
    const hovers = lossCalloutHovers(callout!, rects, [], (id) => state.instances[id]!.faceup);
    expect(hovers.hits).toEqual([]);
    expect([...hovers.plain.values()].map((entry) => entry.cardId)).toContain("32090");
  }, 60_000);
});
