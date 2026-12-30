import { describe, expect, it } from "vitest";
import { cannotTakeDamage } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { boardModel } from "./board-model.js";
import { inspectModel } from "./inspect-model.js";
import { changed, putIntoPlay, startOf } from "./real-state.testing.js";

const villainIn = (state: Parameters<typeof boardModel>[0]) =>
  boardModel(state, state.players[0]!.playerId, POOL_DEPS).villain!;

describe("a character no damage can reach", () => {
  it("is said of Kingpin while his side says so, and of no one who can be hurt", async () => {
    expect(villainIn(await startOf("kingpin")).unhurtable).toBe(true);
    expect(villainIn(await startOf("rhino")).unhurtable).toBeUndefined();
  }, 60_000);

  it("is spelled out when the card is inspected, for a bar with room only for the shield", async () => {
    const noteOn = async (scenario: Parameters<typeof startOf>[0]): Promise<string | null | undefined> => {
      const state = await startOf(scenario);
      const seat = state.players[0]!.playerId;
      return inspectModel(state, villainIn(state).instanceId, null, seat, POOL_DEPS).unhurtableNote;
    };
    expect(await noteOn("kingpin")).toBe("Can't be hurt");
    expect(await noteOn("rhino")).toBeNull();
  }, 60_000);

  it("is said under North American Sea Wall and The Red House", async () => {
    const rhino = await startOf("rhino");
    for (const code of ["45177", "04139"]) {
      expect(villainIn(putIntoPlay(rhino, code).state).unhurtable, code).toBe(true);
    }
  }, 60_000);

  it("is said of Ultron's third stage only while a Drone is in play", async () => {
    const start = await startOf("ultron");
    // His setup has each player put a Drone into play.
    const state = { ...start, villains: start.villains.map((villain) => ({ ...villain, stageIndex: 2 })) };
    expect(villainIn(start).unhurtable).toBeUndefined();
    expect(villainIn(state).unhurtable).toBe(true);
    const drones = boardModel(state, state.players[0]!.playerId, POOL_DEPS).minions.map((minion) => minion.instanceId);
    expect(drones.length).toBeGreaterThan(0);
    const gone = (ids: readonly (typeof drones)[number][]) => ids.filter((id) => !drones.includes(id));
    const without = {
      ...state,
      villainArea: gone(state.villainArea),
      players: state.players.map((player) => ({ ...player, playArea: gone(player.playArea) })),
    };
    expect(villainIn(without).unhurtable).toBeUndefined();
  }, 60_000);

  it("is said of M.O.D.O.K. under Hostage Situation", async () => {
    const start = await startOf("modok");
    expect(villainIn(start).unhurtable).toBeUndefined();
    expect(villainIn(putIntoPlay(start, "50121").state).unhurtable).toBe(true);
  }, 60_000);

  it("is not said under Abjuration, which prevents damage and is removed by attacking him", async () => {
    const rhino = await startOf("rhino");
    const villain = villainIn(rhino).instanceId;
    const placed = putIntoPlay(rhino, "21082");
    const state = changed(changed(placed.state, placed.id, { attachedTo: villain }), villain, {
      attachments: [placed.id],
    });
    expect(villainIn(state).unhurtable).toBeUndefined();
  }, 60_000);

  it("is not said for a block with an exception: Defeat the Hydra lets Hercules through", async () => {
    const start = await startOf("rhino");
    const minion = putIntoPlay(start, "01101");
    const labor = putIntoPlay(minion.state, "59002");
    const state = changed(changed(labor.state, labor.id, { attachedTo: minion.id }), minion.id, {
      attachments: [labor.id],
      engagedWith: start.players[0]!.playerId,
    });
    // The block is real, from an ordinary source.
    expect(cannotTakeDamage(state, POOL_DEPS, minion.id, [])).toBe(true);
    const model = boardModel(state, state.players[0]!.playerId, POOL_DEPS);
    expect(model.minions.find((each) => each.instanceId === minion.id)!.unhurtable).toBeUndefined();
  }, 60_000);
});
