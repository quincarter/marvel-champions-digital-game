import { describe, expect, it } from "vitest";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { seedPickRun } from "../campaign/dev-fixtures.js";
import { CampaignService } from "../campaign/campaign-service.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import {
  assaultOnNoradState,
  commanderConfig,
  manifoldConfig,
  playManifold,
  norConfig,
  playToOrder,
  useCommander,
} from "./dev-player-pick-game.js";
import { SessionStore } from "./session-store.js";

const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));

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

  it("stops Manifold on his Response, with the pick of a player behind it", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start(manifoldConfig());
    await playManifold(store);
    const offered = store.state.game!.pendingChoice!;
    expect(offered.prompt.kind).not.toBe("choosePlayer");
    await store.resolveChoice(offered.options.slice(0, 1).map((o) => o.optionId));
    expect(store.state.game?.pendingChoice?.prompt.kind).toBe("choosePlayer");
    expect(store.state.game?.pendingChoice?.options).toHaveLength(2);
  });

  it.each([2, 4])("stops Commander on a choice among %i players", async (seats) => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start(commanderConfig(seats));
    await useCommander(store);
    expect(store.state.game?.pendingChoice?.prompt.kind).toBe("choosePlayer");
    expect(store.state.game?.pendingChoice?.options).toHaveLength(seats);
    expect(store.state.game?.pendingChoice?.maxSelections).toBe(1);
  });

  it("starts a campaign battle whose first player can ask for a player with Commander", async () => {
    const service = new CampaignService({
      storage: new MemoryCampaignStorage(),
      campaignDeps: { pool: cardPool },
      engineDeps: POOL_DEPS,
    });
    const store = new SessionStore(new LocalEngineHost());
    await store.start(service.launchConfig(await seedPickRun(service)));
    expect(store.state.config?.campaign?.campaignId).toBe("trors");
    await useCommander(store);
    expect(store.state.game?.pendingChoice?.prompt.kind).toBe("choosePlayer");
    expect(store.state.game?.pendingChoice?.options).toHaveLength(2);
  });
});
