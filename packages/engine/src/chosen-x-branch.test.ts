/**
 * Review of PR #1204: a cost's X (`AbilityCost.chooseX`) written inside an either/or branch, and a pick its X counts.
 *
 * 1. "Either exhaust this card, or choose X and deal X damage to a character you control →": `legalActions` lists each
 *    payable branch's X values (`LegalAction.costXByBranch`), and a command paying that branch with an X pays it.
 * 2. "Choose X, then choose X characters you control →" on a response: the window asks X before the pick, and the pick
 *    takes exactly X cards.
 *
 * Sources: RRG 1.8 "Non-Numerical Variable" (p. 30: X in a cost is defined by player choice); "Initiating Abilities"
 * (p. 24: the cost is determined, step 3, before it is paid, step 5); "Choose (Option)" (p. 12: no option whose cost
 * cannot be paid); "Cost" (p. 13: paid in full or not at all).
 */

import type { AbilityId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, AbilityDefinition, EngineDeps } from "./abilities.js";
import type { PendingChoice } from "./choices.js";
import type { Command, CostChoices, CostSelection } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const x = { kind: "var", name: "x" } as const;
const mark: EffectSpec = { kind: "addCounters", target: { kind: "self" }, counterType: "mark", amount: x };
const yourCharacters: TargetQuery = { categories: ["identity", "ally"], controller: "you" };
const exhaustThis: AbilityCost = { exhaustSelf: true };
const damageX = (min: number, max: number): AbilityCost => ({
  chooseX: { min, max, bind: "x" },
  damageCards: { slot: "damaged", query: yourCharacters, min: 1, max: 1, amount: x },
});

const action = (id: string, either: readonly AbilityCost[]) =>
  stubAbility(id, def({ trigger: { kind: "action" }, cost: { either }, effects: [mark] }));

/** Exhaust this card first, X second. */
const X_SECOND = action("x-second.action", [exhaustThis, damageX(1, 3)]);
/** X first, exhaust this card second. */
const X_FIRST = action("x-first.action", [damageX(1, 3), exhaustThis]);
/** Two branches, each its own X range: 1-2 with the card ready, 2-4 with it exhausted. */
const TWO_X = action("two-x.action", [damageX(1, 2), { ...damageX(2, 4), exhaustSelf: true }]);
/** "Choose X, then choose X allies you control →". */
const COUNTED_COST: AbilityCost = {
  chooseX: { min: 1, max: 3, bind: "x" },
  chooseTargets: { slot: "chosen", query: { categories: ["ally"], controller: "you" }, min: 1, count: x },
};
/** "When you recover, choose X, then choose X allies you control → place X mark counters here." */
const COUNTED = stubAbility(
  "counted.interrupt",
  def({
    trigger: { kind: "interrupt", forced: false, on: { on: "basicRecovery", playerIs: "controller" } },
    cost: COUNTED_COST,
    effects: [mark],
  }),
);
/** The same cost on an action. */
const COUNTED_ACTION = stubAbility(
  "counted.action",
  def({ trigger: { kind: "action" }, cost: COUNTED_COST, effects: [mark] }),
);

const card = (id: string, ability: { readonly ref: { readonly id: AbilityId } }) =>
  stubSupport({ id, cost: 0, abilities: [ability.ref] });
const X_SECOND_CARD = card("x-second", X_SECOND);
const X_FIRST_CARD = card("x-first", X_FIRST);
const TWO_X_CARD = card("two-x", TWO_X);
const COUNTED_CARD = card("counted", COUNTED);
const COUNTED_ACTION_CARD = card("counted-action", COUNTED_ACTION);
const PAL = stubAlly({ id: "pal", cost: 0, atk: 1, thw: 1, hp: 5 });
const CARDS = [X_SECOND_CARD, X_FIRST_CARD, TWO_X_CARD, COUNTED_CARD, COUNTED_ACTION_CARD, PAL];
const deps: EngineDeps = depsOf(X_SECOND, X_FIRST, TWO_X, COUNTED, COUNTED_ACTION);

function table(...cards: readonly { readonly id: (typeof PAL)["id"] }[]) {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: [...CARDS.map((c) => c.id), PAL.id, PAL.id, PAL.id] });
  const ids: InstanceId[] = [];
  for (const c of cards) {
    const placed = playerCardIntoPlay(state, c.id);
    state = placed.state;
    ids.push(placed.id);
  }
  return { state, ids, hero: mustPlayer(state, P1).identity.instanceId };
}

type Patch = Partial<Pick<ReturnType<typeof mustInstance>, "damage" | "exhausted">>;
const patched = (state: GameState, id: InstanceId, patch: Patch): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...patch } },
});
const exhausted = (state: GameState, id: InstanceId): GameState => patched(state, id, { exhausted: true });
/** The hero hurt, so it can recover. */
const hurt = (t: { readonly state: GameState; readonly hero: InstanceId }): GameState =>
  patched(t.state, t.hero, { damage: 4 });

const use = (
  id: InstanceId,
  abilityId: AbilityId,
  costChoices: CostChoices,
  costSelection: CostSelection,
): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: id,
  abilityId,
  payment: [],
  costChoices,
  costSelection,
});

const legalUse = (state: GameState, id: InstanceId) => {
  const legal = legalActions(state, P1, deps);
  if (legal.kind !== "turn") throw new Error(`not P1's turn: ${legal.kind}`);
  return legal.legal.find((a) => a.action.kind === "useAbility" && a.action.instanceId === id);
};

/** Drives `commands`, answering X prompts from `xs` and cost picks with `picks`; checks the log replays. */
function run(
  state: GameState,
  commands: readonly Command[],
  answers: { readonly xs?: readonly number[]; readonly picks?: (choice: PendingChoice) => readonly string[] } = {},
  asked: PendingChoice[] = [],
) {
  const xs = [...(answers.xs ?? [])];
  const pick = (current: GameState): readonly string[] => {
    const choice = current.pendingChoice;
    if (!choice) return [];
    if (choice.prompt.kind === "chooseTriggers") return choice.options.map((o) => o.optionId);
    if (choice.prompt.kind === "chooseNumber") {
      asked.push(choice);
      const next = xs.shift();
      if (next === undefined) throw new Error("an unexpected X prompt");
      return [String(next)];
    }
    if (choice.prompt.kind === "chooseCostCards") {
      asked.push(choice);
      if (!answers.picks) throw new Error("an unexpected cost pick");
      return answers.picks(choice);
    }
    return defaultPick(current);
  };
  const driven = driveSession(startSession(state), deps, commands, pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return driven.session.state;
}

const marks = (state: GameState, id: InstanceId) => mustInstance(state, id).counters.mark ?? 0;

describe("a chooseX inside an either/or branch (review of PR #1204)", () => {
  it("X in the second branch: costXByBranch lists it there, and the first branch has none", () => {
    const t = table(X_SECOND_CARD, PAL);
    const [id] = t.ids as [InstanceId];
    const legal = legalUse(t.state, id);
    expect(legal?.costBranches).toEqual([0, 1]);
    expect(legal?.costXByBranch).toEqual([undefined, [1, 2, 3]]);
    // No X of the cost's own: costX stays absent, as for any cost without one.
    expect(legal?.costX).toBeUndefined();
  });

  it("X in the first branch: listed there, and the second branch has none", () => {
    const t = table(X_FIRST_CARD, PAL);
    const [id] = t.ids as [InstanceId];
    expect(legalUse(t.state, id)?.costXByBranch).toEqual([[1, 2, 3], undefined]);
  });

  it("branches with different X ranges each list their own", () => {
    const t = table(TWO_X_CARD, PAL);
    const [id] = t.ids as [InstanceId];
    expect(legalUse(t.state, id)?.costXByBranch).toEqual([
      [1, 2],
      [2, 3, 4],
    ]);
  });

  it("a branch that cannot be paid lists no X (card exhausted: only the X branch is offered)", () => {
    const t = table(X_SECOND_CARD, PAL);
    const [id] = t.ids as [InstanceId];
    const legal = legalUse(exhausted(t.state, id), id);
    expect(legal?.costBranches).toEqual([1]);
    expect(legal?.costXByBranch).toEqual([undefined, [1, 2, 3]]);
  });

  it("a command paying the X branch with X = 3 resolves with X = 3", () => {
    const t = table(X_SECOND_CARD, PAL);
    const [id, pal] = t.ids as [InstanceId, InstanceId];
    const state = run(t.state, [use(id, X_SECOND.ref.id, { damaged: [pal] }, { branch: 1, x: 3 })]);
    expect(mustInstance(state, pal).damage).toBe(3);
    expect(marks(state, id)).toBe(3);
    expect(mustInstance(state, id).exhausted).toBe(false);
  });

  it("the X branch with no X named pays its smallest X; an X outside the branch's range is refused", () => {
    const t = table(TWO_X_CARD, PAL);
    const [id, pal] = t.ids as [InstanceId, InstanceId];
    const state = run(t.state, [use(id, TWO_X.ref.id, { damaged: [pal] }, { branch: 1 })]);
    expect(mustInstance(state, pal).damage).toBe(2);
    expect(marks(state, id)).toBe(2);
    expect(applyCommand(t.state, use(id, TWO_X.ref.id, { damaged: [pal] }, { branch: 0, x: 3 }), deps).ok).toBe(false);
    expect(applyCommand(t.state, use(id, TWO_X.ref.id, { damaged: [pal] }, { branch: 1, x: 1 }), deps).ok).toBe(false);
  });
});

describe("a pick the cost's X counts: 'choose X, then choose X allies you control →' (review of PR #1204)", () => {
  it("a window asks X first, then a pick of exactly X: X = 2 with three allies picks two", () => {
    const t = table(COUNTED_CARD, PAL, PAL, PAL);
    const [id, a, b, c] = t.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const asked: PendingChoice[] = [];
    const state = run(
      hurt(t),
      [{ type: "basicRecover", playerId: P1 }],
      { xs: [2], picks: (choice) => choice.options.slice(0, choice.maxSelections).map((o) => o.optionId) },
      asked,
    );
    expect(asked.map((choice) => choice.prompt.kind)).toEqual(["chooseNumber", "chooseCostCards"]);
    expect(asked[0]!.options.map((o) => o.optionId)).toEqual(["1", "2", "3"]);
    expect(asked[1]!.options.map((o) => o.optionId)).toEqual([a, b, c]);
    expect(asked[1]!.maxSelections).toBe(2);
    expect(marks(state, id)).toBe(2);
  });

  it("picking fewer than X backs out: nothing is paid", () => {
    const t = table(COUNTED_CARD, PAL, PAL, PAL);
    const [id, a] = t.ids as [InstanceId, InstanceId];
    const state = run(hurt(t), [{ type: "basicRecover", playerId: P1 }], { xs: [2], picks: () => [a] });
    expect(marks(state, id)).toBe(0);
  });

  it("legalActions lists every X some pick of that size can pay, and a command naming X and its picks pays it", () => {
    const t = table(COUNTED_ACTION_CARD, PAL, PAL, PAL);
    const [id, a, b, c] = t.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    expect(legalUse(t.state, id)?.costX).toEqual([1, 2, 3]);
    const state = run(t.state, [use(id, COUNTED_ACTION.ref.id, { chosen: [a, b, c] }, { x: 3 })]);
    expect(marks(state, id)).toBe(3);
    expect(applyCommand(t.state, use(id, COUNTED_ACTION.ref.id, { chosen: [a, b] }, { x: 3 }), deps).ok).toBe(false);
  });
});
