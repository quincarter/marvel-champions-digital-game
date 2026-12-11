import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { characterPanel } from "./board-model.js";
import { consequentialMarks, retaliateBadge } from "./combat-badges.js";

describe("combat badges", () => {
  test("Retaliate is worded short for a card and long for a panel, and absent at 0", () => {
    expect(retaliateBadge({ retaliate: 1 }, true)).toBe("R1");
    expect(retaliateBadge({ retaliate: 2 }, false)).toBe("Retaliate 2");
    expect(retaliateBadge({}, true)).toBeNull();
    expect(retaliateBadge({ retaliate: 0 }, false)).toBeNull();
  });

  test("a consequential marker is drawn for each stat above 0 and never for a 0", () => {
    expect(consequentialMarks({})).toEqual([]);
    expect(consequentialMarks({ consequential: { attack: 1, thwart: 0 } })).toEqual([{ stat: "ATK", value: 1 }]);
    expect(consequentialMarks({ consequential: { attack: 2, thwart: 1 } })).toEqual([
      { stat: "ATK", value: 2 },
      { stat: "THW", value: 1 },
    ]);
  });

  test("the panel carries the engine's Retaliate total (Hurricane grants 1 to every character); no ally data on a hero", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "sabretooth",
      difficulty: "standard",
      players: [{ starterDeckId: "storm-leadership" }],
      seed: 1,
    });
    for (let guard = 0; guard < 12 && store.state.legal?.actions.kind === "choice"; guard++) {
      const { choice } = store.state.legal.actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
    }
    const game = store.state.game!;
    const mine = characterPanel(game, game.players[0]!.identity.instanceId, POOL_DEPS);
    expect(mine.retaliate).toBeGreaterThanOrEqual(1);
    expect(mine.consequential).toBeUndefined();
    const villain = characterPanel(game, game.villains[0]!.instanceId, POOL_DEPS);
    expect(villain.retaliate).toBeGreaterThanOrEqual(1);
  });
});
