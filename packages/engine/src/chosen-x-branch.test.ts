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
import { COUNTED_PICK_TRIAL_CAP, countedPickTrials, payableCostX } from "./actions.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetQuery, TargetRef } from "./spec.js";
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
const allies: TargetQuery = { categories: ["ally"], controller: "you" };
const recovers = (cost: AbilityCost) => ({
  trigger: { kind: "interrupt", forced: false, on: { on: "basicRecovery", playerIs: "controller" } },
  cost,
  effects: [mark],
});
/** X from 2: the written `min: 1` of the pick is not what it is sized at. */
const COUNTED_FROM_2_COST: AbilityCost = {
  chooseX: { min: 2, max: 3, bind: "x" },
  chooseTargets: { slot: "chosen", query: allies, min: 1, count: x },
};
const COUNTED_FROM_2 = stubAbility("counted2.interrupt", def(recovers(COUNTED_FROM_2_COST) as AbilityDefinition));
const COUNTED_FROM_2_ACTION = stubAbility(
  "counted2.action",
  def({ trigger: { kind: "action" }, cost: COUNTED_FROM_2_COST, effects: [mark] }),
);
/** "Choose X, then choose X allies; remove a charge counter from the chosen one →": X = 1 only, on a charged ally. */
const COUNTED_CHARGE_COST: AbilityCost = {
  chooseX: { min: 1, max: 2, bind: "x" },
  chooseTargets: { slot: "chosen", query: allies, min: 1, count: x },
  spendCounters: { counterType: "charge", amount: 1, target: { kind: "slot", slot: "chosen" } },
};
const COUNTED_CHARGE = stubAbility("charge.interrupt", def(recovers(COUNTED_CHARGE_COST) as AbilityDefinition));
const COUNTED_CHARGE_ACTION = stubAbility(
  "charge.action",
  def({ trigger: { kind: "action" }, cost: COUNTED_CHARGE_COST, effects: [mark] }),
);
/** The same with "and discard a card from your hand", on a response. */
const COUNTED_CHARGE_DISCARD = stubAbility(
  "charge-discard.interrupt",
  def(recovers({ ...COUNTED_CHARGE_COST, discardFromHand: { min: 1, max: 1 } }) as AbilityDefinition),
);
/** "… remove all charge counters from them →": each chosen ally must hold one. */
const COUNTED_ALL_CHARGE_ACTION = stubAbility(
  "all-charge.action",
  def({
    trigger: { kind: "action" },
    cost: {
      ...COUNTED_CHARGE_COST,
      spendCounters: { counterType: "charge", amount: 1, all: true, target: { kind: "slot", slot: "chosen" } },
    },
    effects: [mark],
  }),
);
/** "Exhaust an ally you control, choose X, then choose X allies you control →": another pick before the counted one. */
const EXHAUST_THEN_COUNTED = stubAbility(
  "exhaust-counted.interrupt",
  def(
    recovers({
      exhaustCards: { slot: "exhausted", query: allies, min: 1, max: 1 },
      ...COUNTED_COST,
    }) as AbilityDefinition,
  ),
);
/** "Either exhaust this card, or choose X and deal X damage to a character you control →" on a response. */
const X_BRANCH_RESPONSE = stubAbility(
  "x-branch.interrupt",
  def(recovers({ either: [exhaustThis, damageX(1, 3)] }) as AbilityDefinition),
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
const COUNTED_FROM_2_CARD = card("counted2", COUNTED_FROM_2);
const COUNTED_FROM_2_ACTION_CARD = card("counted2-action", COUNTED_FROM_2_ACTION);
const COUNTED_CHARGE_CARD = card("charge", COUNTED_CHARGE);
const COUNTED_CHARGE_ACTION_CARD = card("charge-action", COUNTED_CHARGE_ACTION);
const COUNTED_CHARGE_DISCARD_CARD = card("charge-discard", COUNTED_CHARGE_DISCARD);
const COUNTED_ALL_CHARGE_ACTION_CARD = card("all-charge-action", COUNTED_ALL_CHARGE_ACTION);
const EXHAUST_THEN_COUNTED_CARD = card("exhaust-counted", EXHAUST_THEN_COUNTED);
const X_BRANCH_RESPONSE_CARD = card("x-branch", X_BRANCH_RESPONSE);
const PAL = stubAlly({ id: "pal", cost: 0, atk: 1, thw: 1, hp: 5 });
const CARDS = [
  X_SECOND_CARD,
  X_FIRST_CARD,
  TWO_X_CARD,
  COUNTED_CARD,
  COUNTED_ACTION_CARD,
  COUNTED_FROM_2_CARD,
  COUNTED_FROM_2_ACTION_CARD,
  COUNTED_CHARGE_CARD,
  COUNTED_CHARGE_ACTION_CARD,
  COUNTED_ALL_CHARGE_ACTION_CARD,
  COUNTED_CHARGE_DISCARD_CARD,
  EXHAUST_THEN_COUNTED_CARD,
  X_BRANCH_RESPONSE_CARD,
  PAL,
];
const deps: EngineDeps = depsOf(
  X_SECOND,
  X_FIRST,
  TWO_X,
  COUNTED,
  COUNTED_ACTION,
  COUNTED_FROM_2,
  COUNTED_FROM_2_ACTION,
  COUNTED_CHARGE,
  COUNTED_CHARGE_ACTION,
  COUNTED_ALL_CHARGE_ACTION,
  COUNTED_CHARGE_DISCARD,
  EXHAUST_THEN_COUNTED,
  X_BRANCH_RESPONSE,
);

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
const charged = (state: GameState, ...ids: readonly InstanceId[]): GameState => ({
  ...state,
  instances: {
    ...state.instances,
    ...Object.fromEntries(ids.map((id) => [id, { ...mustInstance(state, id), counters: { charge: 1 } }])),
  },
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
  answers: {
    readonly xs?: readonly number[];
    readonly picks?: (choice: PendingChoice) => readonly string[];
    readonly option?: string;
  } = {},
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
    if (choice.prompt.kind === "chooseOption" && answers.option !== undefined) {
      asked.push(choice);
      return [answers.option];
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

describe("a counted pick whose X starts above its written min (review of PR #1204, blocker)", () => {
  it("a turn action is listed with X from 2 and three allies, and pays X = 2 by default", () => {
    const t = table(COUNTED_FROM_2_ACTION_CARD, PAL, PAL, PAL);
    const [id, a, b] = t.ids as [InstanceId, InstanceId, InstanceId];
    const legal = legalUse(t.state, id);
    expect(legal?.costX).toEqual([2, 3]);
    const example = legal?.example;
    expect(example?.type === "useAbility" && example.costChoices?.chosen).toEqual([a, b]);
    const state = run(t.state, [example!]);
    expect(marks(state, id)).toBe(2);
  });

  it("a response opens with X from 2 and three allies: X asked among 2 and 3; X = 2 asks a pick of two", () => {
    const t = table(COUNTED_FROM_2_CARD, PAL, PAL, PAL);
    const [id] = t.ids as [InstanceId];
    const asked: PendingChoice[] = [];
    const state = run(
      hurt(t),
      [{ type: "basicRecover", playerId: P1 }],
      { xs: [2], picks: (choice) => choice.options.slice(1).map((o) => o.optionId) },
      asked,
    );
    expect(asked.map((choice) => choice.prompt.kind)).toEqual(["chooseNumber", "chooseCostCards"]);
    expect(asked[0]!.options.map((o) => o.optionId)).toEqual(["2", "3"]);
    expect(asked[1]!.maxSelections).toBe(2);
    expect(marks(state, id)).toBe(2);
  });

  it("one payable X (2, with two allies) is taken without asking, and the forced pick of both is paid", () => {
    const t = table(COUNTED_FROM_2_CARD, PAL, PAL);
    const [id] = t.ids as [InstanceId];
    const asked: PendingChoice[] = [];
    const state = run(hurt(t), [{ type: "basicRecover", playerId: P1 }], {}, asked);
    expect(asked).toEqual([]);
    expect(marks(state, id)).toBe(2);
  });
});

describe("a counted pick with a part that reads the picked cards (review of PR #1204)", () => {
  it("'remove a charge counter from the chosen one': X = 1 is listed though the first ally holds none", () => {
    const t = table(COUNTED_CHARGE_ACTION_CARD, PAL, PAL, PAL);
    const [id, , , c] = t.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const state = charged(t.state, c);
    const legal = legalUse(state, id);
    expect(legal?.costX).toEqual([1]);
    expect(legal?.example.type === "useAbility" && legal.example.costChoices?.chosen).toEqual([c]);
  });

  it("'remove all charge counters from them': the second and third allies hold one, X = 1 and 2 are listed", () => {
    const t = table(COUNTED_ALL_CHARGE_ACTION_CARD, PAL, PAL, PAL);
    const [id, , b, c] = t.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    expect(legalUse(charged(t.state, b, c), id)?.costX).toEqual([1, 2]);
  });

  it("in a window: the lone X (1) is recorded, the pick is asked, and the charged ally pays", () => {
    const t = table(COUNTED_CHARGE_CARD, PAL, PAL, PAL);
    const [id, , , c] = t.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const asked: PendingChoice[] = [];
    const state = run(
      hurt({ state: charged(t.state, c), hero: t.hero }),
      [{ type: "basicRecover", playerId: P1 }],
      { picks: () => [c] },
      asked,
    );
    expect(asked.map((choice) => [choice.prompt.kind, choice.maxSelections])).toEqual([["chooseCostCards", 1]]);
    expect(mustInstance(state, c).counters.charge ?? 0).toBe(0);
    expect(marks(state, id)).toBe(1);
  });
});

describe("a counted pick judged with the rest of the cost's default choices (review of PR #1204)", () => {
  it("with a hand discard too, the response is offered: X = 1, the charged ally, then the discard", () => {
    const t = table(COUNTED_CHARGE_DISCARD_CARD, PAL, PAL, PAL);
    const [id, , , c] = t.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const start = hurt({ state: charged(t.state, c), hero: t.hero });
    const handBefore = mustPlayer(start, P1).hand.length;
    expect(handBefore).toBeGreaterThan(0);
    const asked: PendingChoice[] = [];
    const picks = (choice: PendingChoice): readonly string[] =>
      choice.prompt.kind === "chooseCostCards" && choice.prompt.slot === "chosen" ? [c] : [choice.options[0]!.optionId];
    const state = run(start, [{ type: "basicRecover", playerId: P1 }], { picks }, asked);
    expect(
      asked.map((choice) => (choice.prompt.kind === "chooseCostCards" ? choice.prompt.slot : choice.prompt.kind)),
    ).toEqual(["chosen", "discard"]);
    expect(mustInstance(state, c).counters.charge ?? 0).toBe(0);
    expect(mustPlayer(state, P1).hand.length).toBe(handBefore - 1);
    expect(marks(state, id)).toBe(1);
  });

  it("no payable X (no ally holds a charge counter): the action is not listed and the response is not offered", () => {
    const action = table(COUNTED_CHARGE_ACTION_CARD, PAL, PAL, PAL);
    expect(legalUse(action.state, action.ids[0]!)).toBeUndefined();
    const response = table(COUNTED_CHARGE_CARD, PAL, PAL, PAL);
    const asked: PendingChoice[] = [];
    const state = run(hurt(response), [{ type: "basicRecover", playerId: P1 }], {}, asked);
    expect(asked).toEqual([]);
    expect(marks(state, response.ids[0]!)).toBe(0);
  });
});

describe("the trial pick cap (COUNTED_PICK_TRIAL_CAP, 256; review of PR #1204)", () => {
  // "Choose 3 allies with a combined THW greater than 8 →" (X fixed at 3): only the three THW 3 allies, played last,
  // pay, so in play-area order the one payable pick is the last of C(n, 3). The trials rank a combined pick highest
  // first, so it is the first one tried whatever the cap.
  const THREE_COST: AbilityCost = {
    chooseX: { min: 3, max: 3, bind: "x" },
    chooseTargets: {
      slot: "chosen",
      query: allies,
      min: 1,
      count: x,
      combined: { stat: "thw", moreThan: { kind: "const", value: 8 } },
    },
  };
  const THREE = stubAbility("three.action", def({ trigger: { kind: "action" }, cost: THREE_COST, effects: [mark] }));
  const THREE_RESPONSE = stubAbility("three.interrupt", def(recovers(THREE_COST) as AbilityDefinition));
  const THREE_CARD = card("three", THREE);
  // Thirteen allies in play: the response's card raises the ally limit so none is discarded first.
  const ROOMY = stubAbility(
    "roomy.constant",
    def({ trigger: { kind: "constant", rules: [{ kind: "allyLimit", amount: 10 }] }, effects: [] }),
  );
  const THREE_RESPONSE_CARD = stubSupport({
    id: "three-response",
    cost: 0,
    abilities: [THREE_RESPONSE.ref, ROOMY.ref],
  });
  const lows = Array.from({ length: 10 }, (_, i) => stubAlly({ id: `low-${i}`, cost: 0, atk: 1, thw: 1, hp: 3 }));
  const highs = Array.from({ length: 3 }, (_, i) => stubAlly({ id: `high-${i}`, cost: 0, atk: 1, thw: 3, hp: 3 }));
  const capDeps: EngineDeps = depsOf(THREE, THREE_RESPONSE, ROOMY);

  function capTable(lowCount: number, source = THREE_CARD) {
    const cards = [source, ...lows.slice(0, lowCount), ...highs];
    let state = gameAtFirstTurn({ cards, deps: capDeps, deck: cards.map((c) => c.id) });
    const ids: InstanceId[] = [];
    for (const c of cards) {
      const placed = playerCardIntoPlay(state, c.id);
      state = placed.state;
      ids.push(placed.id);
    }
    const hero = mustPlayer(state, P1).identity.instanceId;
    return { state, source: ids[0]!, highIds: ids.slice(-3), hero };
  }
  const listed = (state: GameState, source: InstanceId) => {
    const legal = legalActions(state, P1, capDeps);
    if (legal.kind !== "turn") throw new Error(`not P1's turn: ${legal.kind}`);
    return legal.legal.find((a) => a.action.kind === "useAbility" && a.action.instanceId === source);
  };

  it("12 allies (220 picks of 3): the last pick is found, and X = 3 is listed", () => {
    const t = capTable(9);
    const legal = listed(t.state, t.source);
    expect(legal?.costX).toEqual([3]);
    expect(legal?.example.type === "useAbility" && legal.example.costChoices?.chosen).toEqual(t.highIds);
  });

  it("13 allies (286 picks of 3, past the cap in play-area order): the action and X = 3 are offered, and pay", () => {
    const t = capTable(10);
    const legal = listed(t.state, t.source);
    expect(legal?.costX).toEqual([3]);
    expect(legal?.example.type === "useAbility" && legal.example.costChoices?.chosen).toEqual(t.highIds);
    const command = use(t.source, THREE.ref.id, { chosen: t.highIds }, { x: 3 });
    expect(applyCommand(t.state, command, capDeps).ok).toBe(true);
    const driven = driveSession(startSession(t.state), capDeps, [command], defaultPick);
    expect(marks(driven.session.state, t.source)).toBe(3);
  });

  it("13 allies on a response: the window offers it, records the lone X (3) and asks the pick of three", () => {
    const t = capTable(10, THREE_RESPONSE_CARD);
    const asked: PendingChoice[] = [];
    const pick = (current: GameState): readonly string[] => {
      const choice = current.pendingChoice;
      if (!choice) return [];
      if (choice.prompt.kind === "chooseTriggers") return choice.options.map((o) => o.optionId);
      if (choice.prompt.kind === "chooseNumber") throw new Error("an unexpected X prompt");
      if (choice.prompt.kind === "chooseCostCards") {
        asked.push(choice);
        return t.highIds;
      }
      return defaultPick(current);
    };
    const start = patched(t.state, t.hero, { damage: 4 });
    const driven = driveSession(startSession(start), capDeps, [{ type: "basicRecover", playerId: P1 }], pick);
    expect(asked.map((choice) => [choice.options.length, choice.maxSelections])).toEqual([[13, 3]]);
    expect(marks(driven.session.state, t.source)).toBe(3);
  });
});

describe("the example's default pick does not fix the pick for every X (review of PR #1204)", () => {
  // "Choose X, then choose an ally you control; remove X charge counters from it →": the pick is one card at every X.
  const onePick = (id: string, target: TargetRef) =>
    stubAbility(
      id,
      def({
        trigger: { kind: "action" },
        cost: {
          chooseX: { min: 1, max: 3, bind: "x" },
          chooseTargets: { slot: "chosen", query: allies, min: 1, count: { kind: "const", value: 1 } },
          spendCounters: { counterType: "charge", amount: x, target },
        },
        effects: [mark],
      }),
    );
  const ONE_PICK = onePick("one-pick.action", { kind: "slot", slot: "chosen" });
  // The same with the holder read through a query: "each ally in the chosen slot".
  const ONE_PICK_IN_SLOT = onePick("one-pick-in-slot.action", { kind: "each", query: { ...allies, inSlot: "chosen" } });
  const ONE_PICK_CARD = card("one-pick", ONE_PICK);
  const ONE_PICK_IN_SLOT_CARD = card("one-pick-in-slot", ONE_PICK_IN_SLOT);
  const oneDeps: EngineDeps = depsOf(ONE_PICK, ONE_PICK_IN_SLOT);

  it.each([
    ["a slot ref", ONE_PICK_CARD, ONE_PICK],
    ["an inSlot query", ONE_PICK_IN_SLOT_CARD, ONE_PICK_IN_SLOT],
  ])(
    "ally A holds 1 charge counter, ally B 3, holder read by %s: X = 1, 2, 3 listed; X = 3 on B pays",
    (_, source_, ability) => {
      const cards = [source_, PAL, PAL];
      let state = gameAtFirstTurn({ cards, deps: oneDeps, deck: [source_.id, PAL.id, PAL.id] });
      const ids: InstanceId[] = [];
      for (const c of cards) {
        const placed = playerCardIntoPlay(state, c.id);
        state = placed.state;
        ids.push(placed.id);
      }
      const [source, a, b] = ids as [InstanceId, InstanceId, InstanceId];
      const withCharge = (s: GameState, id: InstanceId, charge: number): GameState => ({
        ...s,
        instances: { ...s.instances, [id]: { ...mustInstance(s, id), counters: { charge } } },
      });
      state = withCharge(withCharge(state, a, 1), b, 3);
      const legal = legalActions(state, P1, oneDeps);
      if (legal.kind !== "turn") throw new Error(`not P1's turn: ${legal.kind}`);
      const entry = legal.legal.find((l) => l.action.kind === "useAbility" && l.action.instanceId === source);
      // The example's own pick is the least X's: A, with X = 1.
      expect(entry?.example.type === "useAbility" && entry.example.costChoices?.chosen).toEqual([a]);
      expect(entry?.costX).toEqual([1, 2, 3]);
      const command = use(source, ability.ref.id, { chosen: [b] }, { x: 3 });
      const driven = driveSession(startSession(state), oneDeps, [command], defaultPick);
      expect(mustInstance(driven.session.state, b).counters.charge ?? 0).toBe(0);
      expect(marks(driven.session.state, source)).toBe(3);
      expect(applyCommand(state, use(source, ability.ref.id, { chosen: [a] }, { x: 2 }), oneDeps).ok).toBe(false);
    },
  );
});

describe("a counted pick the trials cannot narrow: the cap is reached (review of PR #1204)", () => {
  // "Choose 3 allies; remove 1 charge counter from the [Low] one among them →" (a board-given amount, so no candidate is
  // ruled out before picking): only a pick holding exactly one Low ally, and that one charged, pays. The one charged
  // Low ally is the last of ten played before three others, so the first payable pick is past C(13, 3)'s 256th.
  const low = "LOW" as never;
  const COST: AbilityCost = {
    chooseX: { min: 3, max: 3, bind: "x" },
    chooseTargets: { slot: "chosen", query: allies, min: 1, count: x },
    spendCounters: {
      counterType: "charge",
      amount: { kind: "const", value: 1 },
      target: { kind: "each", query: { ...allies, trait: low, inSlot: "chosen" } },
    },
  };
  const ABILITY = stubAbility("unnarrowed.action", def({ trigger: { kind: "action" }, cost: COST, effects: [mark] }));
  const SOURCE = card("unnarrowed", ABILITY);
  const lows = Array.from({ length: 10 }, (_, i) =>
    stubAlly({ id: `trait-low-${i}`, traits: [low], cost: 0, atk: 1, thw: 1, hp: 3 }),
  );
  const others = Array.from({ length: 3 }, (_, i) => stubAlly({ id: `other-${i}`, cost: 0, atk: 1, thw: 1, hp: 3 }));
  const capDeps = depsOf(ABILITY);

  it("countedPickTrials stops at the cap with picks left (returns true), and payableCostX lists that X", () => {
    const cards = [SOURCE, ...lows, ...others];
    let state = gameAtFirstTurn({ cards, deps: capDeps, deck: cards.map((c) => c.id) });
    const ids: InstanceId[] = [];
    for (const c of cards) {
      const placed = playerCardIntoPlay(state, c.id);
      state = placed.state;
      ids.push(placed.id);
    }
    const source = ids[0]!;
    const lastLow = ids[10]!;
    state = {
      ...state,
      instances: { ...state.instances, [lastLow]: { ...mustInstance(state, lastLow), counters: { charge: 1 } } },
    };
    const trials = countedPickTrials(state, capDeps, source, P1, COST, {}, { x: 3 });
    let yielded = 0;
    let next = trials.next();
    for (; !next.done; next = trials.next()) yielded++;
    expect(yielded).toBe(COUNTED_PICK_TRIAL_CAP);
    expect(next).toEqual({ done: true, value: true });
    // Unresolved, so listed: the player picks, and a command naming a payable pick pays.
    expect(payableCostX(state, capDeps, source, P1, COST, {})).toEqual([3]);
    const command = use(source, ABILITY.ref.id, { chosen: [lastLow, ids[11]!, ids[12]!] }, { x: 3 });
    expect(applyCommand(state, command, capDeps).ok).toBe(true);
  });
});

describe("window prompt order for X costs (review of PR #1204)", () => {
  it("another pick, then X, then the pick X counts, which leaves out the card already picked", () => {
    const t = table(EXHAUST_THEN_COUNTED_CARD, PAL, PAL, PAL);
    const [id] = t.ids as [InstanceId];
    const asked: PendingChoice[] = [];
    const picks = (choice: PendingChoice): readonly string[] => [choice.options[0]!.optionId];
    const state = run(hurt(t), [{ type: "basicRecover", playerId: P1 }], { xs: [1], picks }, asked);
    expect(
      asked.map((choice) => (choice.prompt.kind === "chooseCostCards" ? choice.prompt.slot : choice.prompt.kind)),
    ).toEqual(["exhausted", "chooseNumber", "chosen"]);
    const exhaustedAlly = asked[0]!.options[0]!.optionId as InstanceId;
    expect(asked[0]!.options).toHaveLength(3);
    // Two allies left for the counted pick: X is 1 or 2, and the pick of one is asked among the two.
    expect(asked[1]!.options.map((o) => o.optionId)).toEqual(["1", "2"]);
    expect(asked[2]!.options.map((o) => o.optionId)).not.toContain(exhaustedAlly);
    expect(asked[2]!.options).toHaveLength(2);
    expect(asked[2]!.maxSelections).toBe(1);
    expect(mustInstance(state, exhaustedAlly).exhausted).toBe(true);
    expect(marks(state, id)).toBe(1);
  });

  it("an X inside an either branch: branch, then its damage pick, then its X", () => {
    const t = table(X_BRANCH_RESPONSE_CARD, PAL);
    const [id, pal] = t.ids as [InstanceId, InstanceId];
    const asked: PendingChoice[] = [];
    const state = run(
      hurt(t),
      [{ type: "basicRecover", playerId: P1 }],
      { option: "1", xs: [2], picks: () => [pal] },
      asked,
    );
    expect(asked.map((choice) => choice.prompt.kind)).toEqual(["chooseOption", "chooseCostCards", "chooseNumber"]);
    expect(asked[2]!.options.map((o) => o.optionId)).toEqual(["1", "2", "3"]);
    expect(mustInstance(state, pal).damage).toBe(2);
    expect(mustInstance(state, id).exhausted).toBe(false);
    expect(marks(state, id)).toBe(2);
  });
});
