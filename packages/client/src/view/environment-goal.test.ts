import { describe, expect, it } from "vitest";
import { getInstance } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { boardModel } from "./board-model.js";
import { environmentGoalOf } from "./environment-goal.js";
import { changed, inPlay, putIntoPlay, startOf } from "./real-state.testing.js";

const goalOf = (state: Parameters<typeof environmentGoalOf>[0], id: Parameters<typeof environmentGoalOf>[1]) =>
  environmentGoalOf(state, id, POOL_DEPS);

describe("what an environment counts toward", () => {
  it("the quiet Bell Tower fills toward 3 chimes per player, and the ringing one runs down to none", async () => {
    const state = await startOf("venom");
    const tower = inPlay(state, "27077a");
    const quiet = changed(state, tower, { counters: { chime: 2 } });
    expect(goalOf(quiet, tower)).toEqual({ name: "chime", count: 2, max: 3, outcome: "flip" });
    const ringing = changed(quiet, tower, { flipped: true });
    expect(goalOf(ringing, tower)).toEqual({ name: "chime", count: 2, max: 3, down: true, outcome: "flip" });
  }, 60_000);

  it("Criminal Enterprise and State of Madness run down to none", async () => {
    const state = await startOf("risky-business");
    const card = inPlay(state, "02006a");
    const held = changed(state, card, { counters: { infamy: 1 } });
    expect(goalOf(held, card)).toEqual({ name: "infamy", count: 1, max: 2, down: true, outcome: "flip" });
    const madness = changed(state, card, { flipped: true, counters: { madness: 2 } });
    expect(goalOf(madness, card)).toEqual({ name: "madness", count: 2, max: 2, down: true, outcome: "flip" });
  }, 60_000);

  it("Alert Level flips on its Low side and loses the game on its High side", async () => {
    const { state, id } = putIntoPlay(await startOf("rhino"), "50090a");
    const low = changed(state, id, { threat: 3 });
    expect(goalOf(low, id)).toEqual({ name: "threat", count: 3, max: 4, outcome: "flip" });
    expect(goalOf(changed(low, id, { flipped: true }), id)).toEqual({
      name: "threat",
      count: 3,
      max: 4,
      outcome: "loss",
    });
  }, 60_000);

  it("Pursued by the Past says nothing of the flip, which turns on whose nemesis minion is in play", async () => {
    const { state, id } = putIntoPlay(await startOf("rhino"), "45075a");
    expect(goalOf(changed(state, id, { counters: { pursuit: 2 } }), id)).toEqual({
      name: "pursuit",
      count: 2,
      max: 4,
      outcome: null,
    });
  }, 60_000);

  it("a Holding Cell runs down the locks it entered play with", async () => {
    const state = await startOf("modok");
    // One of the four cells, drawn at random.
    const cell = state.villainArea.find((each) => /^5010[5-8]a$/.test(getInstance(state, each)!.cardId))!;
    expect(goalOf(changed(state, cell, { counters: { lock: 1 } }), cell)).toEqual({
      name: "lock",
      count: 1,
      max: 2,
      down: true,
      outcome: "flip",
    });
  }, 60_000);

  it("Public Support waits for the support that flips Kingpin", async () => {
    const state = await startOf("kingpin");
    const support = inPlay(state, "60163a");
    expect(goalOf(state, support)).toEqual({ name: "support", count: 0, max: 4, outcome: "flip" });
  }, 60_000);

  it("Avengers Tower flips at its damage, then loses the game at it, and the panel carries the goal", async () => {
    const state = await startOf("tower-defense");
    const [tower] = boardModel(state, state.players[0]!.playerId, POOL_DEPS).environments;
    expect(tower!.goal).toEqual({ name: "damage", count: tower!.damage, max: 9, outcome: "flip" });
    const damaged = changed(state, tower!.instanceId, { flipped: true });
    expect(goalOf(damaged, tower!.instanceId)!.outcome).toBe("loss");
  }, 60_000);
});
