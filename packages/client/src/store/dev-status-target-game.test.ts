import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { optionStatusesOf } from "../view/choice-tile-notes.js";
import { sandmanOf, shockerOf, startStatusTargetGame } from "./dev-status-target-game.js";
import { SessionStore } from "./session-store.js";

describe("the status-target dev game (issue #1243)", () => {
  test("stops on Repulsor Blast's enemy pick with a tough Sandman, a stunned Shocker and Rhino", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startStatusTargetGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    const actions = store.state.legal?.actions;
    expect(actions?.kind).toBe("choice");
    const choice = (actions as Extract<typeof actions, { kind: "choice" }>)!.choice;
    const rhino = game.villains[0]!.instanceId;
    const sandman = sandmanOf(game)!;
    const shocker = shockerOf(game)!;
    const optionOf = (id: string) =>
      choice.options.find((option) => "instanceId" in option.ref && option.ref.instanceId === id)!.optionId;
    const statuses = optionStatusesOf(game, choice);
    expect(statuses.get(optionOf(sandman))).toEqual([{ status: "tough", count: 1 }]);
    expect(statuses.get(optionOf(shocker))).toEqual([{ status: "stunned", count: 1 }]);
    expect(statuses.has(optionOf(rhino))).toBe(false);
  }, 120_000);
});
