import { beforeAll, describe, expect, it } from "vitest";
import type { InstanceId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { nextTurn } from "../store/dev-game-steps.js";
import { SessionStore } from "../store/session-store.js";
import { restingLayoutOptions } from "./board-layout-options.js";
import { boardModel, type BoardModel } from "./board-model.js";
import { splitCaptives } from "./loose-captives.js";
import { openGroupOf } from "./open-group.js";

describe("Hela's captive Odin", () => {
  let cardIdOf: (id: InstanceId) => string;
  /** Odin and one minion, as when all but one of her minions are defeated. */
  let table: BoardModel;
  beforeAll(async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "hela",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 3,
    });
    await nextTurn(store);
    const game = store.state.game!;
    cardIdOf = (id) => game.instances[id]!.cardId;
    const model = boardModel(game, game.players[0]!.playerId, POOL_DEPS);
    const odin = model.minions.find((panel) => cardIdOf(panel.instanceId) === "21139a")!;
    const minion = { ...odin, instanceId: "minion" as InstanceId, heldBy: null };
    table = { ...model, minions: [odin, minion] };
  });

  it("is told apart from the minions", () => {
    const split = splitCaptives(table);
    expect(split.captives!.map((panel) => cardIdOf(panel.instanceId))).toEqual(["21139a"]);
    expect(split.minions.map((panel) => panel.instanceId)).toEqual(["minion"]);
  });

  it("does not keep the minions opened out once only he is left", () => {
    const alone = splitCaptives({ ...table, minions: table.minions.filter((panel) => panel.heldBy) });
    expect(openGroupOf(alone, "enemies")).toBeNull();
  });

  it("is not counted among the minions the table is laid out for", () => {
    const options = restingLayoutOptions({
      model: splitCaptives(table),
      chromeExtra: 0,
      storyRow: 0,
      cardScale: 1,
    });
    expect(options.villainRow?.minions).toBe(1);
  });
});
