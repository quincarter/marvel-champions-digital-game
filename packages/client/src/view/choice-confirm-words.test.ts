import { beforeAll, describe, expect, test } from "vitest";
import type { ChoiceOption, GameState, PendingChoice } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startNowhereIsSafeGame } from "../store/dev-nowhere-is-safe-game.js";
import { SessionStore } from "../store/session-store.js";
import { confirmWordsOf, knownActionWords } from "./choice-confirm-words.js";
import { decisionLabel } from "./villain-walkthrough.js";

describe("the docked Confirm's words on Nowhere is Safe", () => {
  let state: GameState;
  let choice: PendingChoice;
  const name = (option: ChoiceOption): string => option.label;
  beforeAll(async () => {
    const store = new SessionStore(new LocalEngineHost());
    await (
      await startNowhereIsSafeGame(store)
    )();
    state = store.state.game!;
    choice = state.pendingChoice!;
  }, 120_000);

  test("says what is missing, and that the pick is discarded", () => {
    expect(confirmWordsOf(state, choice, [], name, POOL_DEPS)).toBe("Pick 1 card to discard");
  });

  test("names the card it will discard once picked", () => {
    const foggy = choice.options.find((option) => option.label === "Foggy Nelson")!;
    expect(confirmWordsOf(state, choice, [foggy.optionId], name, POOL_DEPS)).toBe("Discard Foggy Nelson");
  });

  test("gives the line that asks the same words", () => {
    expect(knownActionWords(state, choice, POOL_DEPS)).toBe("Pick 1 card to discard");
    expect(knownActionWords(state, { ...choice, minSelections: 0 }, POOL_DEPS)).toBeNull();
  });

  test("a solo player is not told they pick as first player", () => {
    expect(choice.authority).toBe("firstPlayerTargets");
    expect(decisionLabel(choice, state, choice.playerId)).toBe("Your decision");
  });
});
