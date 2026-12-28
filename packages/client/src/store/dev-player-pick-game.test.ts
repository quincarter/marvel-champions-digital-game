import { describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import {
  assaultOnNoradState,
  commanderConfig,
  norConfig,
  playToOrder,
  useCommander,
} from "./dev-player-pick-game.js";
import { SessionStore } from "./session-store.js";

describe("the player pick dev games", () => {
  it.each([2, 4])("stops Assault on NORAD on the order of %i players", async (seats) => {
    const store = new SessionStore(new DevStateHost(await assaultOnNoradState(seats), POOL_DEPS));
    await store.start(norConfig(seats));
    await playToOrder(store);
    const { game } = store.state;
    expect(game?.step.phase).toBe("villain");
    expect(game?.pendingChoice?.prompt).toEqual({ kind: "orderPlayers", reason: "forEachPlayer" });
    expect(game?.pendingChoice?.options).toHaveLength(seats);
    expect(game?.pendingChoice?.ordered).toBe(true);
  });

  it.each([2, 4])("stops Commander on a choice among %i players", async (seats) => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start(commanderConfig(seats));
    await useCommander(store);
    expect(store.state.game?.pendingChoice?.prompt.kind).toBe("choosePlayer");
    expect(store.state.game?.pendingChoice?.options).toHaveLength(seats);
    expect(store.state.game?.pendingChoice?.maxSelections).toBe(1);
  });
});
