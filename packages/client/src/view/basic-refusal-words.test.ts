import { cardOf } from "@mc/engine";
import { expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { nextTurn } from "../store/dev-game-steps.js";
import { PLAY_AREA_FULL_CONFIG, playAreaFullState, withEnemies } from "../store/dev-play-area-full-game.js";
import { SessionStore } from "../store/session-store.js";
import { guardedBy } from "./attack-bar.js";
import { thwartRefusalWording } from "./thwart-bar.js";

it("names the cards that keep a target from a basic attack or thwart", async () => {
  const store = new SessionStore(new DevStateHost(withEnemies(await playAreaFullState()), POOL_DEPS));
  await store.start(PLAY_AREA_FULL_CONFIG);
  await nextTurn(store);
  const game = store.state.game!;
  const ally = game.players[0]!.playArea.find((id) => cardOf(game, id)?.type === "ally")!;
  const named = (name: string) =>
    Object.values(game.instances).find((each) => each.faceup && cardOf(game, each.instanceId)?.name === name)!;
  const guard = named("Hydra Mercenary");
  const engagedWith = game.players[0]!.playerId;
  const guarded = { ...game, instances: { ...game.instances, [guard.instanceId]: { ...guard, engagedWith } } };
  expect(guardedBy(guarded, POOL_DEPS, ally, game.activeVillainId)).toBe("Hydra Mercenary has Guard");
  expect(guardedBy(game, POOL_DEPS, ally, game.activeVillainId)).toBeNull();
  expect(guardedBy(guarded, POOL_DEPS, ally, named("Sandman").instanceId)).toBeNull();
  const scheme = game.mainScheme.instanceId;
  expect(thwartRefusalWording(game, POOL_DEPS, ally, scheme)).toBe("Crisis icon: Crowd Control");
  const open = {
    ...game,
    instances: Object.fromEntries(
      Object.entries(game.instances).filter(([id]) => id !== named("Crowd Control").instanceId),
    ),
  };
  expect(thwartRefusalWording(open as typeof game, POOL_DEPS, ally, scheme)).toBe("No threat to remove");
});
