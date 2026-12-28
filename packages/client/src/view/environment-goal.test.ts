import { describe, expect, it } from "vitest";
import { getInstance, type GameState, type InstanceId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { boardModel } from "./board-model.js";
import { environmentGoalOf } from "./environment-goal.js";

/** The starting state of a solo game of `scenarioId`, setup choices answered with their first options. */
async function startOf(scenarioId: string): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId,
    difficulty: "standard",
    players: [{ starterDeckId: "spectrum-leadership" }],
    seed: 3,
  });
  for (let step = 0; step < 10 && store.state.legal?.actions.kind === "choice"; step += 1) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  return store.state.game!;
}

const environment = (state: GameState, code: string): InstanceId =>
  state.villainArea.find((id) => getInstance(state, id)?.cardId === code)!;

const holding = (state: GameState, id: InstanceId, counters: Record<string, number>): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...state.instances[id]!, counters } },
});

describe("what an environment counts toward", () => {
  it("the Bell Tower waits for 3 chimes per player, from none", async () => {
    const state = await startOf("venom");
    const tower = environment(state, "27077a");
    expect(environmentGoalOf(state, tower, POOL_DEPS)).toEqual({ name: "chime", count: 0, max: 3 });
    expect(environmentGoalOf(holding(state, tower, { chime: 2 }), tower, POOL_DEPS)!.count).toBe(2);
  }, 60_000);

  it("a Holding Cell counts down the locks it entered play with", async () => {
    const state = await startOf("modok");
    // One of the four cells, drawn at random.
    const cell = state.villainArea.find((id) => /^5010[5-8]a$/.test(getInstance(state, id)!.cardId))!;
    expect(environmentGoalOf(holding(state, cell, { lock: 1 }), cell, POOL_DEPS)).toEqual({
      name: "lock",
      count: 1,
      max: 2,
    });
  }, 60_000);

  it("Public Support waits for the support that flips Kingpin", async () => {
    const state = await startOf("kingpin");
    const support = environment(state, "60163a");
    expect(environmentGoalOf(state, support, POOL_DEPS)).toEqual({ name: "support", count: 0, max: 4 });
  }, 60_000);

  it("Avengers Tower breaks at its damage, and the board's panel carries the goal", async () => {
    const state = await startOf("tower-defense");
    const [tower] = boardModel(state, state.players[0]!.playerId, POOL_DEPS).environments;
    expect(tower!.goal).toEqual({ name: "damage", count: tower!.damage, max: 9 });
  }, 60_000);
});
