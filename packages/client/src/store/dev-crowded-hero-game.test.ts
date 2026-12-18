import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { crowdedHeroReached, startCrowdedHeroGame } from "./dev-crowded-hero-game.js";
import { SessionStore } from "./session-store.js";

describe("the crowded-hero dev game", () => {
  test("stops on Drax's turn stunned, exhausted, with vengeance counters and four upgrades", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startCrowdedHeroGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    expect(crowdedHeroReached(game)).toBe(true);
    expect(store.state.legal?.actions.kind).toBe("turn");
  }, 120_000);
});
