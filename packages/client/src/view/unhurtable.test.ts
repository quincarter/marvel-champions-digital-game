import { describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { boardModel } from "./board-model.js";

async function villainOf(scenarioId: string) {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId,
    difficulty: "standard",
    players: [{ starterDeckId: "spectrum-leadership" }],
    seed: 3,
  });
  for (let step = 0; step < 10 && store.state.legal?.actions.kind === "choice"; step += 1) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  const game = store.state.game!;
  return boardModel(game, game.players[0]!.playerId, POOL_DEPS).villain!;
}

describe("a character that cannot be dealt damage", () => {
  it("is said of Kingpin while his side says so, and of no one who can be hurt", async () => {
    expect((await villainOf("kingpin")).unhurtable).toBe(true);
    expect((await villainOf("rhino")).unhurtable).toBeUndefined();
  }, 60_000);
});
