/**
 * A Response's or Interrupt's long count, from the engine's question to its answer on the decision sheet. No printed
 * card asks for more than a few this way yet, so Gambit's Throw de Card (37001a) is given a bigger cost.
 */
import { expect, test } from "vitest";
import { applyCommand, type AbilityCost, type Command, type EngineDeps, type GameState } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { MECHANIC_TRYIT_CONFIGS } from "../guide/mechanic-tryit-config.js";
import { promptTitleOf } from "./choice-source.js";
import { pressReportControl, reportAnswerOf, reportControlsOf, reportNumberEntryOf } from "./report-fact-entry.js";

const THROW_DE_CARD = "37001a.throw-de-card";

/** Gambit with 30 charge counters plays an attack event and uses Throw de Card, which costs `cost`. */
async function asked(cost: AbilityCost) {
  const abilities = POOL_DEPS.abilities;
  const throwDeCard = { ...abilities[THROW_DE_CARD]!, cost };
  const deps: EngineDeps = { ...POOL_DEPS, abilities: { ...abilities, [THROW_DE_CARD]: throwDeCard } };
  const started = await new EngineSessionCore().start(MECHANIC_TRYIT_CONFIGS.gambit.config);
  let state: GameState = { ...started.snapshot.state, cardPool: started.cardPool };
  const run = (command: Command): void => {
    const result = applyCommand(state, command, deps);
    if (!result.ok) throw new Error(`${result.error.code} ${result.error.message}`);
    state = result.state;
  };
  const answer = (selectedOptionIds: readonly string[]): void => {
    const { playerId, choiceId } = state.pendingChoice!;
    run({ type: "resolveChoice", playerId, choiceId, selectedOptionIds });
  };
  while (state.pendingChoice)
    answer(state.pendingChoice.options.slice(0, state.pendingChoice.minSelections).map((o) => o.optionId));
  const { playerId, identity, hand } = state.players[0]!;
  run({ type: "changeForm", playerId });
  const gambit = state.instances[identity.instanceId]!;
  state = {
    ...state,
    instances: {
      ...state.instances,
      [identity.instanceId]: { ...gambit, counters: { ...gambit.counters, charge: 30 } },
    },
  };
  const inHand = (code: string) => hand.find((id) => state.instances[id]!.cardId === code)!;
  run({
    type: "playCard",
    playerId,
    cardInstanceId: inHand("37006"),
    payment: [{ fromHand: inHand("37010") }, { fromHand: inHand("37022") }],
    attachToInstanceId: null,
  });
  while (state.pendingChoice?.prompt.kind === "chooseTriggers")
    answer(state.pendingChoice.options.map((o) => o.optionId));
  const choice = state.pendingChoice!;
  return {
    choice,
    entry: reportNumberEntryOf(choice)!,
    title: promptTitleOf(choice.prompt, deps, choice, state),
    answer,
    charge: () => state.instances[identity.instanceId]!.counters["charge"] ?? 0,
  };
}

test("up to 30 counters: a stepper from 1 to 30, and the engine takes the number set on it", async () => {
  const sheet = await asked({ spendCounters: { counterType: "charge", amount: 30, upTo: true, bind: "removed" } });
  expect(sheet.choice.prompt.kind).toBe("chooseCostCounters");
  expect(sheet.title).toBe("Remove how many charge counters?");
  const most = sheet.charge();
  expect(sheet.entry).toMatchObject({ min: 1, max: 30 });
  sheet.answer(reportAnswerOf(sheet.entry, pressReportControl(sheet.entry, 1, "set:20")));
  expect(sheet.charge()).toBe(most - 20);
});

test("an X up to 20: a stepper titled Choose X, and the engine takes it", async () => {
  const sheet = await asked({ chooseX: { min: 1, max: 20, bind: "removed" } });
  expect(sheet.choice.prompt.kind).toBe("chooseNumber");
  expect(sheet.title).toBe("Choose X");
  expect(sheet.entry).toMatchObject({ min: 1, max: 20 });
  sheet.answer(reportAnswerOf(sheet.entry, pressReportControl(sheet.entry, 1, reportControlsOf(sheet.entry).at(-1)!)));
});
