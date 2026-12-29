import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { startOneOfEffects, startResponse, startSchemePick } from "./dev-asked-box-game.js";
import { SessionStore } from "./session-store.js";

// What each game asks with one seat is proven by the box's own tests (`view/asked-box.test.ts`).
describe("the asked box dev games with two heroes", () => {
  test.each([
    ["one of several effects", startOneOfEffects, "chooseOption"],
    ["a Response", startResponse, "chooseTriggers"],
    ["a scheme", startSchemePick, "chooseTarget"],
  ] as const)(
    "reaches %s",
    async (_name, start, prompt) => {
      const store = new SessionStore(new LocalEngineHost());
      await start(store, 2);
      const choice = store.state.game!.pendingChoice!;
      expect(choice.prompt.kind).toBe(prompt);
      expect(choice.options.length).toBeGreaterThan(prompt === "chooseTarget" ? 1 : 0);
    },
    120_000,
  );
});
