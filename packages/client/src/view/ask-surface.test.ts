import { describe, expect, test } from "vitest";
import type { ChoicePrompt, ChoiceRef, GameState, PendingChoice } from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import { codeOf } from "../store/dev-game-steps.js";
import { startDeadpoolQaGame } from "../store/dev-qa-deadpool-game.js";
import { SessionStore } from "../store/session-store.js";
import { ticTacToeGridOf } from "./tic-tac-toe-grid.js";
import { askSurfaceOf, type AskFacts, type AskSurface } from "./ask-surface.js";

const state = { stack: [], instances: {} } as unknown as GameState;

const asking = (prompt: object, ref: object = { kind: "none" }, more: object = {}): PendingChoice =>
  ({
    prompt: prompt as ChoicePrompt,
    options: [
      { optionId: "a", label: "A", ref: ref as ChoiceRef },
      { optionId: "b", label: "B", ref: ref as ChoiceRef },
    ],
    minSelections: 1,
    maxSelections: 1,
    ...more,
  }) as unknown as PendingChoice;

const effects = asking({ kind: "chooseOption" });
const abilities = asking({ kind: "chooseTriggers", timing: "response" }, { kind: "ability" });
const order = asking({ kind: "orderTriggers", timing: "response" }, { kind: "ability" });
const pick = asking({ kind: "chooseTarget" }, { kind: "card" });

const loose: Omit<AskFacts, "choice"> = {
  state,
  looseTable: true,
  replay: false,
  canPeek: true,
  host: false,
  guided: false,
  instruction: false,
  lookAtGate: false,
  logCovers: false,
  local: false,
  hand: false,
  found: false,
  inPlay: false,
  smallRoom: false,
  wideRoom: true,
  payment: false,
};

describe("where a decision is asked", () => {
  test.each<[string, PendingChoice, Partial<AskFacts>, AskSurface]>([
    ["one of several effects", effects, {}, "box"],
    ["an ability to use or pass", abilities, {}, "box"],
    ["the order of triggers", order, {}, "box"],
    ["the order of players", asking({ kind: "orderPlayers" }, { kind: "player" }), {}, "sheet"],
    ["the order of keywords", asking({ kind: "orderKeywords" }), {}, "box"],
    ["a number", asking({ kind: "chooseNumber", min: 0, max: 1 }), {}, "box"],
    ["a yes or no", asking({ kind: "reportFact", answer: "yesNo" }), {}, "box"],
    [
      "a decision of the enemy team",
      asking({ kind: "chooseOption" }, { kind: "none" }, { authority: "enemyTeam" }),
      {},
      "sheet",
    ],
    ["the minutes of a break", asking({ kind: "reportFact", fact: "minutesAway", answer: "wholeNumber" }), {}, "sheet"],
    ["a spend of resources", asking({ kind: "spendResources" }), {}, "sheet"],
    ["a question the classic table asks", effects, { looseTable: false, wideRoom: false }, "sheet"],
    ["a question in a replay", effects, { replay: true }, "sheet"],
    ["a sheet that cannot step aside", effects, { canPeek: false }, "sheet"],
    ["a docked villain phase", effects, { host: true }, "sheet"],
    ["a guided step", effects, { guided: true }, "sheet"],
    ["cards behind a tap to show them", effects, { lookAtGate: true }, "sheet"],
    [
      "found cards, facedown until they are turned over",
      pick,
      { lookAtGate: true, found: true, hand: true, smallRoom: true },
      "hand",
    ],
    ["a log over the whole table", effects, { logCovers: true }, "sheet"],
    ["the Board's own cost question", effects, { local: true }, "sheet"],
    ["a setup instruction's own pick of effects", effects, { instruction: true }, "box"],
    ["a setup instruction's pick of cards", pick, { instruction: true, inPlay: true }, "sheet"],
    ["a card in play on a wide table", pick, { inPlay: true }, "table"],
    ["a payment at a wide table", pick, { hand: true, payment: true }, "hand"],
    ["cards of the hand at a wide table, which are held large or not at all", pick, { hand: true }, "sheet"],
    ["a card in play on a phone", pick, { inPlay: true, smallRoom: true, wideRoom: false }, "table"],
    ["a card in play with no room", pick, { inPlay: true, wideRoom: false }, "sheet"],
    ["a card of the hand on a phone", pick, { hand: true, smallRoom: true }, "hand"],
    ["a card of the hand on a wide table", pick, { hand: true }, "sheet"],
  ])("%s", (_name, choice, more, surface) => {
    expect(askSurfaceOf({ ...loose, ...more, choice })).toBe(surface);
  });

  test("a game of tic-tac-toe is played on its own grid, on the sheet", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startDeadpoolQaGame(store, "ticTacToe");
    const act = async (type: string): Promise<void> => {
      const actions = store.state.legal!.actions;
      if (actions.kind !== "turn") throw new Error("not a turn");
      const entry = actions.legal.find((candidate) => {
        const command = candidate.example as unknown as { type: string; cardInstanceId?: string };
        return command.type === type && codeOf(store.state.game!, command.cardInstanceId!) === "44057";
      })!;
      expect(await store.dispatch(entry.example)).toBe(true);
    };
    await act("playCard");
    await act("useAbility");
    const game = store.state.game!;
    const choice = game.pendingChoice!;
    expect(ticTacToeGridOf(game, choice)).not.toBeNull();
    expect(askSurfaceOf({ ...loose, state: game, choice })).toBe("sheet");
  }, 120_000);
});
