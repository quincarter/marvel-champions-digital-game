/**
 * Issue #1314: with Work-Life Balance (61030) in play, Jessica Jones changed to alter-ego form and the game discarded
 * a card for her. The card reads "As an additional cost to change form, you must discard 1 card from your hand": which
 * card is the player's choice (RRG 1.8 "Cost", p. 13), so changing form opens the same hand picker a discard cost on an
 * ability does. This replays the reporter's game to the turn they changed form and checks the picker.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  applyCommand,
  applyCommands,
  cardOf,
  getPlayer,
  legalActions,
  type Command,
  type GameState,
  type LegalAction,
  type PlayerId,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { beginDiscardChoice, discardChoiceView, toggleDiscardChoice } from "./discard-choice-model.js";

const replay = JSON.parse(readFileSync(new URL("./fixtures/issue-1314-replay.json", import.meta.url), "utf8")) as {
  readonly config: Parameters<EngineSessionCore["start"]>[0];
  readonly commands: readonly { readonly command: Command }[];
};

const P1 = "p1" as PlayerId;
const WORK_LIFE_BALANCE = "61030";

/** The reporter's game just before they changed to alter-ego form, Work-Life Balance in play. */
async function beforeTheChange(): Promise<GameState> {
  const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
  await core.start(replay.config);
  let state = core.save().initialState;
  for (const { command } of replay.commands.slice(0, -1)) {
    const result = applyCommands(state, [command], POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  return state;
}

function changeFormEntry(state: GameState): LegalAction {
  const legal = legalActions(state, P1, POOL_DEPS);
  if (legal.kind !== "turn") throw new Error(`expected a turn, got ${legal.kind}`);
  const entry = legal.legal.find((candidate) => candidate.action.kind === "changeForm");
  if (!entry) throw new Error("expected a change of form to be legal");
  // The board opens the discard picker only when the change asks no payment first (`#aim` in board/controller.ts).
  expect(entry.needsPayment).toBe(false);
  return entry;
}

describe("issue #1314: Work-Life Balance's discard to change form is the player's pick", () => {
  test("changing form opens the hand picker, one card, every hand card offered", async () => {
    const state = await beforeTheChange();
    const hand = getPlayer(state, P1)!.hand;
    expect(hand.length).toBeGreaterThan(1);
    const choice = beginDiscardChoice(state, P1, changeFormEntry(state), POOL_DEPS)!;
    expect(choice).not.toBeNull();
    expect(cardOf(state, choice.source)?.id).toBe(WORK_LIFE_BALANCE);
    expect(choice.min).toBe(1);
    expect(choice.max).toBe(1);
    expect([...choice.candidates].sort()).toEqual([...hand].sort());
  });

  test("the card the player picks is the one discarded, whichever it is", async () => {
    const state = await beforeTheChange();
    const entry = changeFormEntry(state);
    const placeholder = entry.example.type === "changeForm" ? entry.example.costChoices?.discard?.[0] : undefined;
    expect(placeholder).toBeDefined();
    const choice = beginDiscardChoice(state, P1, entry, POOL_DEPS)!;
    const pick = choice.candidates.find((id) => id !== placeholder)!;
    expect(discardChoiceView(state, choice, POOL_DEPS).command).toBeNull();
    const view = discardChoiceView(state, toggleDiscardChoice(choice, pick), POOL_DEPS);
    expect(view.command).toMatchObject({ type: "changeForm", costChoices: { discard: [pick] } });
    const result = applyCommand(state, view.command!, POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    const after = getPlayer(result.state, P1)!;
    expect(after.identity.form).toBe("alterEgo");
    expect(after.discard).toContain(pick);
    expect(after.hand).not.toContain(pick);
    expect(after.hand).toContain(placeholder);
  });
});
