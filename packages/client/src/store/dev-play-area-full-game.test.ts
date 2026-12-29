import { cardOf } from "@mc/engine";
import { expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { boardModel } from "../view/board-model.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { nextTurn } from "./dev-game-steps.js";
import { PLAY_AREA_FULL_CONFIG, playAreaFullState, TWENTY_FIVE, withEnemies } from "./dev-play-area-full-game.js";
import { SessionStore } from "./session-store.js";

it("reaches the player's turn with 30 cards in play: allies, supports and every Iron Man upgrade", async () => {
  const store = new SessionStore(new DevStateHost(await playAreaFullState(), POOL_DEPS));
  await store.start(PLAY_AREA_FULL_CONFIG);
  await nextTurn(store);
  const { game, legal } = store.state;
  const types = game!.players[0]!.playArea.map((id) => cardOf(game!, id)!.type);
  const count = (type: string) => types.filter((at) => at === type).length;
  expect([count("ally"), count("support"), count("upgrade")]).toEqual([4, 10, 16]);
  expect(legal?.actions?.kind).toBe("turn");
});

it("lays the table of 25: four allies, seven supports and fourteen upgrades", async () => {
  const game = await playAreaFullState(TWENTY_FIVE);
  const types = game.players[0]!.playArea.map((id) => cardOf(game, id)!.type);
  const count = (type: string) => types.filter((at) => at === type).length;
  expect([types.length, count("ally"), count("support"), count("upgrade")]).toEqual([25, 4, 7, 14]);
});

it("puts four engaged minions and three side schemes against the full table", async () => {
  const store = new SessionStore(new DevStateHost(withEnemies(await playAreaFullState()), POOL_DEPS));
  await store.start(PLAY_AREA_FULL_CONFIG);
  await nextTurn(store);
  const game = store.state.game!;
  const model = boardModel(game, game.players[0]!.playerId, POOL_DEPS);
  expect(model.minions).toHaveLength(4);
  expect(model.sideSchemes).toHaveLength(3);
  expect(model.myPlayArea).toHaveLength(30);
});
