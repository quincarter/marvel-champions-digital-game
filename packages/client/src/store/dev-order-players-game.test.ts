import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { startOrderPlayersGame } from "./dev-order-players-game.js";
import { SessionStore } from "./session-store.js";

describe("the order-players dev game", () => {
  test.each([2, 4])(
    "stops on ordering %i players for Assault on NORAD",
    async (heroes) => {
      const store = new SessionStore(new LocalEngineHost());
      await (
        await startOrderPlayersGame(store, heroes)
      )();
      const choice = store.state.game!.pendingChoice!;
      expect(choice.prompt).toMatchObject({ kind: "orderPlayers", reason: "forEachPlayer" });
      expect(choice.options.map((option) => option.ref.kind)).toEqual(Array(heroes).fill("player"));
      expect([choice.minSelections, choice.ordered]).toEqual([heroes, true]);
    },
    120_000,
  );
});
