import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { startNowhereIsSafeGame } from "./dev-nowhere-is-safe-game.js";
import { SessionStore } from "./session-store.js";

describe("the Nowhere is Safe dev game", () => {
  test("ends the turn onto the discard pick between Foggy Nelson and Karen Page, in the villain phase", async () => {
    const store = new SessionStore(new LocalEngineHost());
    const endTurn = await startNowhereIsSafeGame(store);
    await endTurn();
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    expect(game.step.phase).toBe("villain");
    const choice = game.pendingChoice!;
    expect(choice.prompt.kind).toBe("chooseTarget");
    expect(choice.authority).toBe("firstPlayerTargets");
    const codes = choice.options.map((o) => (o.ref.kind === "card" ? game.instances[o.ref.instanceId]!.cardId : null));
    expect(codes.sort()).toEqual(["60013", "60014"]);
  }, 120_000);
});
