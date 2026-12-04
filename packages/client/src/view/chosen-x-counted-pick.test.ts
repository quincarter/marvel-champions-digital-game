/**
 * PR #1204 review (P1): an ability cost with a chosen X (`chooseX`) and a pick counted by it (`InPlayCostPick.count` =
 * var `x`: "Choose X, exhaust X allies you control →") is paid in the client. The in-play picker is sized by the X the
 * player already named (`CostSelection.x`), asks for exactly that many cards, holds Confirm to the count, and the play it
 * sends carries X and the picks. The ability is a support's Action built here as plain data, on the engine's own test
 * board (loaded with `import.meta.glob`, as `counted-pick-cost.test.ts` loads its builder).
 */

import { beforeAll, describe, expect, test } from "vitest";
import {
  legalActions,
  tryPayment,
  type AbilityDefinition,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalAction,
  type PlayerId,
} from "@mc/engine";
import { costChoicePromptFor, mergedCostSelection } from "./cost-choice-model.js";
import { beginInPlayCostChoice, costChoicesOf, inPlayCostChoiceView, toggleInPlayPick } from "./in-play-cost-choice.js";

const MODULES = import.meta.glob(["../../../engine/src/testing/{abilities,fixtures,wave3}.ts"]);

interface Board {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly support: InstanceId;
  readonly allies: readonly InstanceId[];
  readonly entry: LegalAction;
  readonly abilityId: string;
  /** The same cost written in the second branch of an either/or cost (branch 0 exhausts the card). */
  readonly eitherEntry: LegalAction;
  /** The same cost with X fixed at 1 (`chooseX {min:1,max:1}`): one payable X, so no X prompt opens. */
  readonly singleEntry: LegalAction;
  /** An outer `chooseX` plus an either/or: branch 0 exhausts the card, branch 1 picks X allies. */
  readonly outerEntry: LegalAction;
}

/** The engine test builders used, typed by the part read (a type import would pull the engine's source into this program). */
interface Stub {
  readonly ref: { readonly id: string };
}
interface AbilityKit {
  readonly stubAbility: (id: string, definition: AbilityDefinition) => Stub;
  readonly depsOf: (...abilities: Stub[]) => EngineDeps;
}
interface FixtureKit {
  readonly stubAlly: (spec: { id: string; cost: number; atk: number; thw: number; hp: number }) => { id: string };
  readonly stubSupport: (spec: { id: string; cost: number; abilities: Stub["ref"][] }) => { id: string };
}
interface GameKit {
  readonly gameAtFirstTurn: (options: { cards: object[]; deps: EngineDeps; deck: string[] }) => GameState;
  readonly playerCardIntoPlay: (state: GameState, card: string) => { state: GameState; id: InstanceId };
  readonly P1: PlayerId;
}

let board: Board;
beforeAll(async () => {
  const load = async <T>(name: string): Promise<T> => {
    const key = Object.keys(MODULES).find((k) => k.endsWith(`/${name}.ts`));
    if (!key) throw new Error(`no engine testing module ${name}`);
    return (await MODULES[key]!()) as T;
  };
  const { stubAbility, depsOf } = await load<AbilityKit>("abilities");
  const { stubAlly, stubSupport } = await load<FixtureKit>("fixtures");
  const { gameAtFirstTurn, playerCardIntoPlay, P1 } = await load<GameKit>("wave3");

  const ability = stubAbility("chosen-x.action", {
    trigger: { kind: "action" },
    cost: {
      chooseX: { min: 1, max: 3, bind: "x" },
      chooseTargets: {
        slot: "allies",
        query: { categories: ["ally"], controller: "you" },
        min: 1,
        count: { kind: "var", name: "x" },
      },
    },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "mark", amount: { kind: "var", name: "x" } },
    ],
  } satisfies AbilityDefinition);
  const support = stubSupport({ id: "chosen-x-support", cost: 0, abilities: [ability.ref] });
  const ally = stubAlly({ id: "chosen-x-ally", cost: 0, atk: 1, thw: 1, hp: 3 });
  const either = stubAbility("chosen-x.either", {
    trigger: { kind: "action" },
    cost: {
      either: [
        { exhaustSelf: true },
        {
          chooseX: { min: 1, max: 3, bind: "x" },
          chooseTargets: {
            slot: "allies",
            query: { categories: ["ally"], controller: "you" },
            min: 1,
            count: { kind: "var", name: "x" },
          },
        },
      ],
    },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "mark", amount: { kind: "const", value: 1 } },
    ],
  } satisfies AbilityDefinition);
  const support2 = stubSupport({ id: "chosen-x-either", cost: 0, abilities: [either.ref] });
  const single = stubAbility("chosen-x.single", {
    trigger: { kind: "action" },
    cost: {
      chooseX: { min: 1, max: 1, bind: "x" },
      chooseTargets: {
        slot: "allies",
        query: { categories: ["ally"], controller: "you" },
        min: 1,
        count: { kind: "var", name: "x" },
      },
    },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "mark", amount: { kind: "const", value: 1 } },
    ],
  } satisfies AbilityDefinition);
  const support3 = stubSupport({ id: "chosen-x-single", cost: 0, abilities: [single.ref] });
  const outer = stubAbility("chosen-x.outer", {
    trigger: { kind: "action" },
    cost: {
      chooseX: { min: 1, max: 3, bind: "x" },
      either: [
        { exhaustSelf: true },
        {
          chooseTargets: {
            slot: "allies",
            query: { categories: ["ally"], controller: "you" },
            min: 1,
            count: { kind: "var", name: "x" },
          },
        },
      ],
    },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "mark", amount: { kind: "var", name: "x" } },
    ],
  } satisfies AbilityDefinition);
  const support4 = stubSupport({ id: "chosen-x-outer", cost: 0, abilities: [outer.ref] });
  const deps = depsOf(ability, either, single, outer);
  let state = gameAtFirstTurn({
    cards: [support, support2, support3, support4, ally],
    deps,
    deck: [support.id, support2.id, support3.id, support4.id, ally.id, ally.id, ally.id, ally.id],
  });
  const placed = playerCardIntoPlay(state, support.id);
  state = placed.state;
  const placed2 = playerCardIntoPlay(state, support2.id);
  state = placed2.state;
  const placed3 = playerCardIntoPlay(state, support3.id);
  state = placed3.state;
  const placed4 = playerCardIntoPlay(state, support4.id);
  state = placed4.state;
  const allies: InstanceId[] = [];
  for (let i = 0; i < 4; i++) {
    const next = playerCardIntoPlay(state, ally.id);
    state = next.state;
    allies.push(next.id);
  }
  const legal = legalActions(state, P1, deps);
  if (legal.kind !== "turn") throw new Error("not a turn");
  const entry = legal.legal.find((e) => e.action.kind === "useAbility" && e.action.instanceId === placed.id);
  if (!entry) throw new Error("the Action is not listed");
  const eitherEntry = legal.legal.find((e) => e.action.kind === "useAbility" && e.action.instanceId === placed2.id);
  if (!eitherEntry) throw new Error("the either/or Action is not listed");
  const singleEntry = legal.legal.find((e) => e.action.kind === "useAbility" && e.action.instanceId === placed3.id);
  if (!singleEntry) throw new Error("the single-X Action is not listed");
  const outerEntry = legal.legal.find((e) => e.action.kind === "useAbility" && e.action.instanceId === placed4.id);
  if (!outerEntry) throw new Error("the outer-X Action is not listed");
  board = {
    state,
    deps,
    support: placed.id,
    allies,
    entry,
    abilityId: ability.ref.id,
    eitherEntry,
    singleEntry,
    outerEntry,
  };
});

describe("a chosen X sizes the in-play pick of a used ability", () => {
  test.each([2, 3])("at X=%i the picker asks for exactly that many allies, and the play carries X and them", (x) => {
    const { state, deps, entry, allies, support } = board;
    const choice = beginInPlayCostChoice(state, deps, entry, { x })!;
    expect(choice).not.toBeNull();
    expect(choice.slots.map(({ min, max, uncapped }) => ({ min, max, uncapped }))).toEqual([
      { min: x, max: x, uncapped: false },
    ]);
    const view = (picks: readonly InstanceId[]) =>
      inPlayCostChoiceView(
        state,
        deps,
        picks.reduce((c, id) => toggleInPlayPick(c, id), choice),
      );
    // Confirm waits for the count: one short of it, then exactly it, and a card past the cap is not taken.
    expect(view(allies.slice(0, x - 1)).canConfirm).toBe(false);
    expect(view(allies.slice(0, x - 1)).reason).toBe("Pick 1 more");
    expect(view(allies.slice(0, x)).canConfirm).toBe(true);
    expect(view(allies.slice(0, x + 1)).picked.size).toBe(x);

    const picks = allies.slice(0, x);
    const costChoices = costChoicesOf(picks.reduce((c, id) => toggleInPlayPick(c, id), choice));
    expect(costChoices).toEqual({ allies: picks });
    const attempt = tryPayment(state, "p1" as PlayerId, entry.action, [], { costSelection: { x }, costChoices }, deps);
    if (!attempt.ok) throw new Error(attempt.message);
    expect(attempt.command).toMatchObject({
      type: "useAbility",
      cardInstanceId: support,
      costSelection: { x },
      costChoices: { allies: picks },
    });
  });

  test("one payable X is never asked, so it is named for the picker: exactly X cards, Confirm waits for them", () => {
    const { state, deps, singleEntry, allies } = board;
    expect(singleEntry.costX).toEqual([1]);
    expect(costChoicePromptFor(state, deps, singleEntry)).toBeNull();
    const selection = mergedCostSelection(singleEntry);
    expect(selection).toEqual({ x: 1 });
    const choice = beginInPlayCostChoice(state, deps, singleEntry, selection)!;
    expect(choice.slots.map(({ min, max }) => ({ min, max }))).toEqual([{ min: 1, max: 1 }]);
    const after = (n: number) =>
      inPlayCostChoiceView(
        state,
        deps,
        allies.slice(0, n).reduce((c, id) => toggleInPlayPick(c, id), choice),
      );
    expect(after(0).canConfirm).toBe(false);
    expect(after(1).canConfirm).toBe(true);
    const costChoices = costChoicesOf(allies.slice(0, 1).reduce((c, id) => toggleInPlayPick(c, id), choice));
    const attempt = tryPayment(
      state,
      "p1" as PlayerId,
      singleEntry.action,
      [],
      { costSelection: selection!, costChoices },
      deps,
    );
    if (!attempt.ok) throw new Error(attempt.message);
    expect(attempt.command).toMatchObject({ costSelection: { x: 1 } });
  });
});

describe("an X written inside an either/or branch sizes the pick on that branch", () => {
  test("branch 1 with X=2: exactly two allies, and the play carries branch, X and the picks", () => {
    const { state, deps, eitherEntry, allies } = board;
    expect(eitherEntry.costXByBranch).toEqual([undefined, [1, 2, 3]]);
    // Branch 0 (exhaust this card) has no counted pick: nothing to ask.
    expect(beginInPlayCostChoice(state, deps, eitherEntry, { branch: 0 })).toBeNull();
    const choice = beginInPlayCostChoice(state, deps, eitherEntry, { branch: 1, x: 2 })!;
    expect(choice.slots.map(({ min, max }) => ({ min, max }))).toEqual([{ min: 2, max: 2 }]);
    const picks = allies.slice(0, 2);
    const costChoices = costChoicesOf(picks.reduce((c, id) => toggleInPlayPick(c, id), choice));
    const attempt = tryPayment(
      state,
      "p1" as PlayerId,
      eitherEntry.action,
      [],
      { costSelection: { branch: 1, x: 2 }, costChoices },
      deps,
    );
    if (!attempt.ok) throw new Error(attempt.message);
    expect(attempt.command).toMatchObject({ costSelection: { branch: 1, x: 2 }, costChoices: { allies: picks } });
  });
});

describe("an outer chooseX on an either/or cost", () => {
  test("the branch is asked first, then X, and nothing is implied before the branch", () => {
    const { state, deps, outerEntry, allies } = board;
    expect(outerEntry.costBranches).toEqual([0, 1]);
    expect(costChoicePromptFor(state, deps, outerEntry)?.kind).toBe("branch");
    expect(mergedCostSelection(outerEntry)).toBeUndefined();
    const xs = outerEntry.costXByBranch?.[1] ?? [];
    expect(costChoicePromptFor(state, deps, outerEntry, { branch: 1 })).toMatchObject({ selects: "x", values: xs });
    const choice = beginInPlayCostChoice(state, deps, outerEntry, { branch: 1, x: 2 })!;
    expect(choice.slots.map(({ min, max }) => ({ min, max }))).toEqual([{ min: 2, max: 2 }]);
    void allies;
  });
});
