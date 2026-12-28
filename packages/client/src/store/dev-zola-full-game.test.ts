import { expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { boardModel } from "../view/board-model.js";
import { nextTurn } from "./dev-game-steps.js";
import { zolaFullConfig, zolaFullState } from "./dev-zola-full-game.js";
import { SessionStore } from "./session-store.js";

it("lays the late Zola game: every group crowded, two minions with something attached", async () => {
  const store = new SessionStore(new DevStateHost(await zolaFullState(), POOL_DEPS));
  await store.start(zolaFullConfig(1));
  await nextTurn(store);
  const game = store.state.game!;
  const model = boardModel(game, game.players[0]!.playerId, POOL_DEPS);
  expect(model.sideSchemes).toHaveLength(4);
  expect(model.minions.map((minion) => minion.attachments.length).sort()).toEqual([0, 0, 0, 0, 1, 2]);
  const kinds = model.myPlayArea.map((panel) => panel.cardType);
  const count = (kind: string) => kinds.filter((each) => each === kind).length;
  expect([count("ally"), count("upgrade"), count("support")]).toEqual([3, 7, 5]);
});
