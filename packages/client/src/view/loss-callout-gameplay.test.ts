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
    const before = lossCountdowns(state, POOL_DEPS);
    const events: GameEvent[] = [];
    state = settle(run(state, { type: "endTurn", playerId: me }, events), events, ally);

    const countdowns = lossCountdowns(state, POOL_DEPS);
    const callout = lossCalloutsFrom(events, before, countdowns).find((c) =>
      c.moved.some((m) => m.instanceId === ally),
    );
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

describe("loss callout from a real villain phase in Shadow Labyrinth (Shifting Corridors 65037)", () => {
  test("counts the passage counters down toward none as the villain activates", async () => {
    const core = new EngineSessionCore();
    const result = await core.start({
      scenarioId: "shadow-labyrinth",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 3,
    });
    let state = settle({ ...result.snapshot.state, cardPool: result.cardPool } as GameState, []);
    const me = state.players[0]!.playerId;
    state = settle(run(state, { type: "changeForm", playerId: me }, []), []); // to hero, so the villain attacks
    const before = lossCountdowns(state, POOL_DEPS);
    expect(before).toMatchObject([{ pile: { kind: "counters", counterType: "passage" }, direction: "down" }]);
    const events: GameEvent[] = [];
    state = settle(run(state, { type: "endTurn", playerId: me }, events), events);

    const [callout] = lossCalloutsFrom(events, before, lossCountdowns(state, POOL_DEPS));
    expect(callout).toMatchObject({ direction: "down", moved: [], threshold: 0 });
    expect(callout!.amount).toBeGreaterThan(0);
    expect(callout!.current).toBe(before[0]!.current - callout!.amount);
  }, 60_000);
});

describe("Mansion Attack's victory display countdown, read off the real stage scripts", () => {
  test("counts only main schemes in the victory display, up to 3", async () => {
    const core = new EngineSessionCore();
    const result = await core.start({
      scenarioId: "mansion-attack",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 3,
    });
    const state = settle({ ...result.snapshot.state, cardPool: result.cardPool } as GameState, []);
    const [countdown] = lossCountdowns(state, POOL_DEPS);
    expect(countdown).toMatchObject({ pile: { kind: "victoryDisplay" }, direction: "up", threshold: 3 });
    // A villain in the victory display is not a main scheme: it does not count.
    const villain = Object.keys(state.instances).find(
      (id) => state.cardPool[state.instances[id]!.cardId]?.type === "villain",
    ) as InstanceId | undefined;
    expect(villain).toBeDefined();
    const withVillain: GameState = { ...state, victoryDisplay: [...state.victoryDisplay, villain!] };
    expect(lossCountdowns(withVillain, POOL_DEPS)[0]).toMatchObject({
      current: countdown!.current,
      members: countdown!.members,
    });
  }, 60_000);
});
