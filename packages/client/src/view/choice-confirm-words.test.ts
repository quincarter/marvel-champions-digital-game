import { beforeAll, describe, expect, test } from "vitest";
import type { ChoiceOption, GameState, PendingChoice } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startNowhereIsSafeGame } from "../store/dev-nowhere-is-safe-game.js";
import { SessionStore } from "../store/session-store.js";
import {
  confirmWordsOf,
  divideWordsOf,
  knownActionWords,
  orderPlayersLine,
  orderWordsOf,
  pickWordsOf,
  sampleAnswers,
} from "./choice-confirm-words.js";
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

test("every card on offer is tried before the words promise a discard", () => {
  expect(sampleAnswers(["a", "b", "c", "d", "e"], 2)).toEqual([
    ["a", "b"],
    ["c", "d"],
    ["d", "e"],
  ]);
  expect(sampleAnswers(["a", "b"], 1)).toEqual([["a"], ["b"]]);
});

describe("the words for ordering the players", () => {
  const options = ["Iron Man", "Spider-Man"].map((label, index) => ({
    optionId: `p${index}`,
    label,
    ref: { kind: "player", playerId: `p${index}` },
  }));
  const choice = {
    prompt: { kind: "orderPlayers", reason: "forEachPlayer" },
    options,
    minSelections: 2,
    maxSelections: 2,
    ordered: true,
  } as unknown as PendingChoice;
  const words = (picked: string[]): string =>
    confirmWordsOf({} as GameState, choice, picked, (option) => option.label, POOL_DEPS);

  test("counts down what is missing, then says the order", () => {
    expect(words([])).toBe("Pick 2 players in order");
    expect(words(["p1"])).toBe("Pick 1 more");
    expect(words(["p1", "p0"])).toBe("Spider-Man, then Iron Man");
  });

  test("keeps four names short", () => {
    expect(orderWordsOf(["Iron Man", "Spider-Man", "Captain Marvel", "She-Hulk"])).toBe(
      "Iron Man, then Spider-Man, +2",
    );
  });

  test("says whose effect they are being ordered for", () => {
    expect(orderPlayersLine(choice, "Assault on NORAD")).toBe(
      "Each player resolves Assault on NORAD in the order you pick",
    );
  });
});

describe("the words for dividing points", () => {
  const options = [1, 2, 3].map((point) => ({
    optionId: `c1#${point}`,
    label: "Hydra Soldier",
    ref: { kind: "card", instanceId: "c1" },
  }));
  const asked = (prompt: object): PendingChoice =>
    ({ prompt, options, minSelections: 3, maxSelections: 3 }) as unknown as PendingChoice;

  test.each([
    ["a divide", { kind: "divide", what: "damage", amount: 3 }, "Assign 3 damage", "Assign 3 damage"],
    ["indirect damage", { kind: "assignIndirectDamage", amount: 3, caps: {} }, "Assign 3 damage", "Assign 3 damage"],
    ["a divided removal", { kind: "divide", what: "threat", amount: 3 }, "Remove 3 threat", "Remove 3 threat"],
  ])("%s is assigned, never picked as cards", (_name, prompt, words, done) => {
    const choice = asked(prompt);
    const say = (picked: string[]): string =>
      confirmWordsOf({} as GameState, choice, picked, (option) => option.label, POOL_DEPS);
    expect(say([])).toBe(words);
    expect(say(["c1#1"])).toBe("2 left to place");
    expect(say(["c1#1", "c1#2", "c1#3"])).toBe(done);
  });
});

describe("the noun a pick is counted in", () => {
  const options = (kind: string): ChoiceOption[] =>
    ["a", "b"].map((id) => ({ optionId: id, label: id, ref: { kind, playerId: id, instanceId: id } }) as never);

  test("is cards, players or options by what is offered", () => {
    expect(["card", "player", "none", "ability"].map((kind) => pickWordsOf(options(kind), 2))).toEqual([
      "Pick 2 cards",
      "Pick 2 players",
      "Pick 2 options",
      "Pick 2 options",
    ]);
  });
});

describe("divideWordsOf with a minimum", () => {
  const threat = (minSelections: number) => ({
    prompt: { kind: "divide" as const, what: "threat" as const, amount: 5 },
    minSelections,
  });

  it("never says what is left once Confirm can be pressed", () => {
    expect(divideWordsOf(threat(1), 0)).toBe("Remove up to 5 threat");
    expect(divideWordsOf(threat(1), 2)).toBe("Remove 2 threat");
    expect(divideWordsOf(threat(5), 2)).toBe("3 left to place");
    expect(divideWordsOf(threat(3), 1)).toBe("2 left to place");
  });
});
