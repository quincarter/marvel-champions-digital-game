import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { startRetaliateOrderGame } from "./dev-retaliate-order-game.js";
import { SessionStore } from "./session-store.js";

describe("the retaliate-order dev game", () => {
  test("stops on the order of the three retaliates Gang-Up's attacks left waiting", async () => {
    const store = new SessionStore(new LocalEngineHost());
    const finish = await startRetaliateOrderGame(store);
    expect(store.state.game?.pendingChoice).toBeNull();
    await finish();
    const choice = store.state.game!.pendingChoice!;
    expect(choice.prompt.kind === "orderKeywords" && choice.prompt.retaliates?.map(({ attack }) => attack)).toEqual([
      1, 2, 3,
    ]);
    expect([choice.minSelections, choice.ordered]).toEqual([3, true]);
  }, 120_000);
});
