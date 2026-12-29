import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { startOneOfEffects, startResponse, startSchemePick } from "./dev-asked-box-game.js";
import { SessionStore } from "./session-store.js";

describe("the asked box dev games", () => {
  test.each([
    ["one of several effects", startOneOfEffects, "chooseOption"],
    ["a Response", startResponse, "chooseTriggers"],
    ["a scheme", startSchemePick, "chooseTarget"],
  ] as const)(
    "reaches %s",
    async (_name, start, prompt) => {
      for (const seats of [1, 2]) {
        const store = new SessionStore(new LocalEngineHost());
        await start(store, seats);
        const choice = store.state.game!.pendingChoice!;
        expect(choice.prompt.kind).toBe(prompt);
        expect(choice.options.length).toBeGreaterThan(0);
        if (prompt === "chooseTarget") expect(choice.options.length).toBeGreaterThan(1);
      }
    },
    120_000,
  );
});
