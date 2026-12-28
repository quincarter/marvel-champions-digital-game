import { describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { boardModel } from "./board-model.js";
import { changed, startOf } from "./real-state.testing.js";
import { schemeInDanger } from "./scheme-danger.js";

describe("Danger on a real board", () => {
  it("counts each player and the acceleration token in what step one will place", async () => {
    const start = await startOf("rhino", 2);
    const accelerated = { ...start, mainScheme: { ...start.mainScheme, accelerationTokens: 1 } };
    const main = (threat: number) => {
      const state = changed(accelerated, accelerated.mainScheme.instanceId, { threat });
      return boardModel(state, state.players[0]!.playerId, POOL_DEPS).mainScheme;
    };
    // The Break-In!: 1 per player, and 1 for the token.
    expect(main(0).perRound!.total).toBe(3);
    const target = main(0).target!;
    expect(schemeInDanger(main(target - 3))).toBe(true);
    expect(schemeInDanger(main(target - 4))).toBe(false);
  }, 60_000);
});
