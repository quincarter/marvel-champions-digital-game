/**
 * #1172: costs with a chosen or variable size. Synthetic cards shaped like the community packs' Twice the Genius
 * ("Deal X damage to a character you control →"), Powerhouse's Franklin Richards ("When you recover, reduce your REC by
 * X → shuffle X Powerhouse cards …") and Forceful ("Discard any number of tough status cards from characters you control
 * → 3 damage for each"). Each effect places counters on the ability's own card, so what the cost bound can be read.
 *
 * Sources: RRG 1.8 "Non-Numerical Variable" (p. 30: "For costs involving the letter X, the value of X is defined by card
 * ability or player choice"); "Initiating Abilities" (p. 24: the cost is determined, step 3, before it is paid, step 5);
 * "Cost" (p. 13: paid in full or not at all; p. 14: "any number" needs at least one, and dealing damage as a cost is paid
 * even if prevented); "Lasting Effects" (p. 26).
 */

import type { AbilityId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, AbilityDefinition, ChosenXCost, EngineDeps } from "./abilities.js";
import type { PendingChoice } from "./choices.js";
import type { Command, CostChoices } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { chosenXCeiling, chosenXFault, chosenXRange, payableChosenX, X_LIST_CAP } from "./chosen-size-cost.js";
import { characterProfile, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const x = { kind: "var", name: "x" } as const;
const mark = (amount: typeof x): EffectSpec => ({
  kind: "addCounters",
  target: { kind: "self" },
  counterType: "mark",
  amount,
});
const chooseX = (max: number, min = 1): AbilityCost => ({ chooseX: { min, max, bind: "x" } });
const yourCharacters: TargetQuery = { categories: ["identity", "ally"], controller: "you" };

/** "Deal X damage to a character you control → place X mark counters here" (Twice the Genius's shape). */
const GENIUS = stubAbility(
  "genius.action",
  def({
    trigger: { kind: "action" },
    cost: { ...chooseX(3), damageCards: { slot: "damaged", query: yourCharacters, min: 1, max: 1, amount: x } },
    effects: [mark(x)],
  }),
);
/** The same with `dealDamage.choose`, whose pick may be any player's character. */
const GENIUS_ANY = stubAbility(
  "genius-any.action",
  def({
    trigger: { kind: "action" },
    cost: {
      ...chooseX(3),
      dealDamage: {
        target: { kind: "slot", slot: "damaged" },
        amount: x,
        choose: { slot: "damaged", query: yourCharacters },
      },
    },
    effects: [mark(x)],
  }),
);
/** "When you recover, reduce your REC by X → place X mark counters here" (Franklin Richards's shape). */
const FRANKLIN = stubAbility(
  "franklin.interrupt",
  def({
    trigger: { kind: "interrupt", forced: false, on: { on: "basicRecovery", playerIs: "controller" } },
    cost: { ...chooseX(5), reduceStat: { stat: "rec", amount: x } },
    effects: [mark(x)],
  }),
);
/** The same reduction on an action, which answers no event: never payable. */
const FRANKLIN_ACTION = stubAbility(
  "franklin.action",
  def({ trigger: { kind: "action" }, cost: { reduceStat: { stat: "rec", amount: 1 } }, effects: [mark(x)] }),
);
/** "Discard any number of tough status cards from characters you control → place 1 mark counter here for each". */
const FORCEFUL = stubAbility(
  "forceful.action",
  def({
    trigger: { kind: "action" },
    cost: { discardStatuses: { slot: "toughened", query: yourCharacters, status: "tough", min: 1, bind: "x" } },
    effects: [mark(x)],
  }),
);

/** The same cost on "when you recover", so a window asks the picks (`askCostPick`). */
const FORCEFUL_RECOVERY = stubAbility(
  "forceful-recovery.interrupt",
  def({
    trigger: { kind: "interrupt", forced: false, on: { on: "basicRecovery", playerIs: "controller" } },
    cost: { discardStatuses: { slot: "toughened", query: yourCharacters, status: "tough", min: 1, bind: "x" } },
    effects: [mark(x)],
  }),
);

/** Colossus's kit: his identity may hold any number of tough status cards. */
const UNLIMITED_TOUGH = stubAbility(
  "unlimited-tough.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [
        {
          kind: "statusLimit",
          target: { categories: ["identity"], controller: "you" },
          status: "tough",
          max: "unlimited",
        },
      ],
    },
    effects: [],
  }),
);

const GENIUS_CARD = stubSupport({ id: "genius", cost: 0, abilities: [GENIUS.ref] });
const GENIUS_ANY_CARD = stubSupport({ id: "genius-any", cost: 0, abilities: [GENIUS_ANY.ref] });
const FRANKLIN_CARD = stubSupport({ id: "franklin", cost: 0, abilities: [FRANKLIN.ref] });
const FRANKLIN_ACTION_CARD = stubSupport({ id: "franklin-action", cost: 0, abilities: [FRANKLIN_ACTION.ref] });
const FORCEFUL_CARD = stubSupport({ id: "forceful", cost: 0, abilities: [FORCEFUL.ref] });
const FORCEFUL_RECOVERY_CARD = stubSupport({ id: "forceful-recovery", cost: 0, abilities: [FORCEFUL_RECOVERY.ref] });
const COLOSSUS_KIT = stubSupport({ id: "colossus-kit", cost: 0, abilities: [UNLIMITED_TOUGH.ref] });
const PAL = stubAlly({ id: "pal", cost: 0, atk: 1, thw: 1, hp: 5 });
const CARDS = [
  GENIUS_CARD,
  GENIUS_ANY_CARD,
  FRANKLIN_CARD,
  FRANKLIN_ACTION_CARD,
  FORCEFUL_CARD,
  FORCEFUL_RECOVERY_CARD,
  COLOSSUS_KIT,
  PAL,
];
const deps: EngineDeps = depsOf(
  GENIUS,
  GENIUS_ANY,
  FRANKLIN,
  FRANKLIN_ACTION,
  FORCEFUL,
  FORCEFUL_RECOVERY,
  UNLIMITED_TOUGH,
);

type Patch = Partial<Pick<ReturnType<typeof mustInstance>, "damage" | "exhausted" | "statuses">>;
const patched = (state: GameState, id: InstanceId, patch: Patch): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...patch } },
});
const tough = { stunned: 0, confused: 0, tough: 1 } as const;

/** P1 (the stub hero, alter-ego, REC 3) with `cards` in play, in order. */
function table(...cards: readonly { readonly id: (typeof PAL)["id"] }[]) {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: [...CARDS.map((card) => card.id), PAL.id] });
  const ids: InstanceId[] = [];
  for (const card of cards) {
    const placed = playerCardIntoPlay(state, card.id);
    state = placed.state;
    ids.push(placed.id);
  }
  return { state, ids, hero: mustPlayer(state, P1).identity.instanceId };
}

const use = (card: InstanceId, abilityId: AbilityId, costChoices?: CostChoices, xValue?: number): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId,
  payment: [],
  ...(costChoices ? { costChoices } : {}),
  ...(xValue !== undefined ? { costSelection: { x: xValue } } : {}),
});

/** Drives `commands`, answering X prompts from `xs` and taking every offered trigger; checks the log replays. */
function run(state: GameState, commands: readonly Command[], xs: readonly number[] = [], asked: PendingChoice[] = []) {
  const queue = [...xs];
  const pick = (current: GameState): readonly string[] => {
    const choice = current.pendingChoice;
    if (!choice) return [];
    if (choice.prompt.kind === "chooseTriggers") return choice.options.map((o) => o.optionId);
    if (choice.prompt.kind === "chooseNumber") {
      asked.push(choice);
      const next = queue.shift();
      if (next === undefined) throw new Error("an unexpected X prompt");
      return [String(next)];
    }
    return defaultPick(current);
  };
  const driven = driveSession(startSession(state), deps, commands, pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

const marks = (state: GameState, id: InstanceId) => mustInstance(state, id).counters.mark ?? 0;
const legalUse = (state: GameState, card: InstanceId) =>
  (() => {
    const legal = legalActions(state, P1, deps);
    if (legal.kind !== "turn") throw new Error(`not P1's turn: ${legal.kind}`);
    return {
      legal: legal.legal.find((a) => a.action.kind === "useAbility" && a.action.instanceId === card),
      illegal: legal.illegal.find((a) => a.action.kind === "useAbility" && a.action.instanceId === card),
    };
  })();

describe("chooseX with damageCards / dealDamage: 'deal X damage to a character you control →'", () => {
  it("the named X is dealt to the pick and bound for the effects", () => {
    const t = table(GENIUS_CARD, PAL);
    const [genius, pal] = t.ids as [InstanceId, InstanceId];
    const { state } = run(t.state, [use(genius, GENIUS.ref.id, { damaged: [pal] }, 2)]);
    expect(mustInstance(state, pal).damage).toBe(2);
    expect(marks(state, genius)).toBe(2);
  });

  it("dealDamage.choose takes the value too", () => {
    const t = table(GENIUS_ANY_CARD, PAL);
    const [genius, pal] = t.ids as [InstanceId, InstanceId];
    const { state } = run(t.state, [use(genius, GENIUS_ANY.ref.id, { damaged: [pal] }, 3)]);
    expect(mustInstance(state, pal).damage).toBe(3);
    expect(marks(state, genius)).toBe(3);
  });

  it("no X named: the smallest X, and legalActions lists every X that can be paid", () => {
    const t = table(GENIUS_CARD, PAL);
    const [genius, pal] = t.ids as [InstanceId, InstanceId];
    expect(legalUse(t.state, genius).legal?.costX).toEqual([1, 2, 3]);
    const { state } = run(t.state, [use(genius, GENIUS.ref.id, { damaged: [pal] })]);
    expect(mustInstance(state, pal).damage).toBe(1);
    expect(marks(state, genius)).toBe(1);
  });

  it("an X outside the range is refused and nothing is paid", () => {
    const t = table(GENIUS_CARD, PAL);
    const [genius, pal] = t.ids as [InstanceId, InstanceId];
    for (const bad of [0, 4, 1.5]) {
      expect(applyCommand(t.state, use(genius, GENIUS.ref.id, { damaged: [pal] }, bad), deps).ok).toBe(false);
    }
  });
});

describe("reduceStat: 'when you recover, reduce your REC by X →'", () => {
  const recover: Command = { type: "basicRecover", playerId: P1 };

  it("asks X among the payable values (REC 3: 1 to 3), heals REC - X and binds X; the reduction ends with it", () => {
    const t = table(FRANKLIN_CARD);
    const [franklin] = t.ids as [InstanceId];
    const asked: PendingChoice[] = [];
    const { state, events } = run(patched(t.state, t.hero, { damage: 8 }), [recover], [2], asked);
    expect(asked.map((c) => c.options.map((o) => o.optionId))).toEqual([["1", "2", "3"]]);
    expect(events.flatMap((e) => (e.type === "damageHealed" ? [e.amount] : []))).toEqual([1]);
    expect(mustInstance(state, t.hero).damage).toBe(7);
    expect(marks(state, franklin)).toBe(2);
    expect(state.lastingEffects).toHaveLength(0);
    expect(characterProfile(state, t.hero, deps)?.rec).toBe(3);
  });

  it("X = REC heals nothing", () => {
    const t = table(FRANKLIN_CARD);
    const [franklin] = t.ids as [InstanceId];
    const { state } = run(patched(t.state, t.hero, { damage: 8 }), [recover], [3]);
    expect(mustInstance(state, t.hero).damage).toBe(8);
    expect(marks(state, franklin)).toBe(3);
  });

  it("not payable with no event to last for: an action with it is never offered", () => {
    const t = table(FRANKLIN_ACTION_CARD);
    const [card] = t.ids as [InstanceId];
    expect(legalUse(t.state, card).legal).toBeUndefined();
    expect(applyCommand(t.state, use(card, FRANKLIN_ACTION.ref.id), deps).ok).toBe(false);
  });
});

describe("discardStatuses: 'discard any number of tough status cards from characters you control →'", () => {
  function toughened() {
    const t = table(FORCEFUL_CARD, PAL, PAL, COLOSSUS_KIT);
    const [forceful, pal, bare] = t.ids as [InstanceId, InstanceId, InstanceId];
    const state = patched(patched(t.state, t.hero, { statuses: tough }), pal, { statuses: tough });
    return { state, forceful, pal, bare, hero: t.hero };
  }

  it("the picked cards each lose one, and the count is bound", () => {
    const t = toughened();
    const { state, events } = run(t.state, [use(t.forceful, FORCEFUL.ref.id, { toughened: [t.hero, t.pal] })]);
    expect(mustInstance(state, t.hero).statuses.tough).toBe(0);
    expect(mustInstance(state, t.pal).statuses.tough).toBe(0);
    expect(marks(state, t.forceful)).toBe(2);
    const removed = events.flatMap((e) => (e.type === "statusRemoved" ? [[e.instanceId, e.reason]] : []));
    expect(removed).toEqual([
      [t.hero, "cost"],
      [t.pal, "cost"],
    ]);
  });

  it("a subset: only the picked one is discarded", () => {
    const t = toughened();
    const { state } = run(t.state, [use(t.forceful, FORCEFUL.ref.id, { toughened: [t.pal] })]);
    expect(mustInstance(state, t.hero).statuses.tough).toBe(1);
    expect(mustInstance(state, t.pal).statuses.tough).toBe(0);
    expect(marks(state, t.forceful)).toBe(1);
  });

  it("a card holding none, or no pick at all, is refused", () => {
    const t = toughened();
    expect(applyCommand(t.state, use(t.forceful, FORCEFUL.ref.id, { toughened: [t.bare] }), deps).ok).toBe(false);
    expect(applyCommand(t.state, use(t.forceful, FORCEFUL.ref.id, { toughened: [] }), deps).ok).toBe(false);
  });

  // The coordinator's reading of "discard any number of tough status cards": the count is of status cards, so a
  // character holding several (Colossus) can give up more than one; each pick is one card.
  it("a character holding two tough cards can give up both, and the total is bound", () => {
    const t = toughened();
    const state = patched(t.state, t.hero, { statuses: { ...tough, tough: 2 } });
    const both = run(state, [use(t.forceful, FORCEFUL.ref.id, { toughened: [t.hero, t.hero, t.pal] })]);
    expect(mustInstance(both.state, t.hero).statuses.tough).toBe(0);
    expect(mustInstance(both.state, t.pal).statuses.tough).toBe(0);
    expect(marks(both.state, t.forceful)).toBe(3);
    const one = run(state, [use(t.forceful, FORCEFUL.ref.id, { toughened: [t.hero] })]);
    expect(mustInstance(one.state, t.hero).statuses.tough).toBe(1);
    expect(marks(one.state, t.forceful)).toBe(1);
    const thrice = use(t.forceful, FORCEFUL.ref.id, { toughened: [t.hero, t.hero, t.hero] });
    expect(applyCommand(state, thrice, deps).ok).toBe(false);
  });

  it("a window offers each tough card on its own: two from the hero, one from the ally", () => {
    const t = table(FORCEFUL_RECOVERY_CARD, PAL, COLOSSUS_KIT);
    const [card, pal] = t.ids as [InstanceId, InstanceId];
    let state = patched(t.state, t.hero, { statuses: { ...tough, tough: 2 }, damage: 4 });
    state = patched(state, pal, { statuses: tough });
    const asked: PendingChoice[] = [];
    const pick = (current: GameState): readonly string[] => {
      const choice = current.pendingChoice;
      if (choice?.prompt.kind === "chooseTriggers") return choice.options.map((o) => o.optionId);
      if (choice?.prompt.kind === "chooseCostCards") {
        asked.push(choice);
        return [`${t.hero}#2`, t.hero];
      }
      return defaultPick(current);
    };
    const driven = driveSession(startSession(state), deps, [{ type: "basicRecover", playerId: P1 }], pick);
    expect(asked.map((c) => c.options.map((o) => o.optionId))).toEqual([[t.hero, `${t.hero}#2`, pal]]);
    expect(asked[0]!.maxSelections).toBe(3);
    expect(mustInstance(driven.session.state, t.hero).statuses.tough).toBe(0);
    expect(mustInstance(driven.session.state, pal).statuses.tough).toBe(1);
    expect(marks(driven.session.state, card)).toBe(2);
    const replayed = replay(driven.session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(driven.session.state);
  });

  it("not offered while no character you control holds one", () => {
    const t = table(FORCEFUL_CARD, PAL);
    const [forceful] = t.ids as [InstanceId];
    expect(legalUse(t.state, forceful).legal).toBeUndefined();
    expect(legalUse(t.state, forceful).illegal).toBeDefined();
  });
});

describe("payableChosenX: the range scanned up to what the cost or the table could pay", () => {
  const t = table(GENIUS_CARD, PAL);
  const [genius, pal] = t.ids as [InstanceId, InstanceId];
  const ranged =
    (min: ChosenXCost["min"]) =>
    (max: ChosenXCost["max"]): AbilityCost => ({ chooseX: { min, max, bind: "x" } });
  /** The payable X values, and how many times `plans` was asked (the scan's real size). */
  const scan = (cost: AbilityCost, plans: (x: number) => boolean, state: GameState = t.state) => {
    let calls = 0;
    const payable = payableChosenX(state, deps, genius, P1, cost, null, (n) => (calls++, plans(n)));
    return { payable, calls };
  };
  const ceiling = chosenXCeiling(t.state);
  const cards = Object.keys(t.state.instances).length;

  it("offers a payable X past 40 in a wide range, and only the payable ones", () => {
    expect(ceiling).toBeGreaterThanOrEqual(60);
    expect(scan(ranged(0)(60), (n) => n === 55 || n === 60).payable).toEqual([55, 60]);
  });

  it("a printed range of 0 to 1e9 asks only up to the table's ceiling, with the payable X values", () => {
    expect(scan(ranged(0)(1e9), (n) => n >= 1 && n <= 3)).toEqual({ payable: [1, 2, 3], calls: ceiling + 1 });
    // A least X already past the ceiling: only that X is asked.
    expect(scan(ranged(1e9)(1e9 + 1e6), () => true)).toEqual({ payable: [1e9], calls: 1 });
  });

  it("a printed Infinity, NaN, 2.5 or unsafe bound is refused: no X, and a named X is refused", () => {
    for (const bad of [Infinity, NaN, 1e300, Number.MAX_SAFE_INTEGER + 2, 2.5]) {
      const cost = ranged(0)(bad);
      expect(scan(cost, () => true)).toEqual({ payable: [], calls: 0 });
      expect(chosenXRange(t.state, deps, genius, P1, cost.chooseX!, null)).toBeNull();
      expect(chosenXFault(t.state, deps, genius, P1, cost.chooseX!, { x: 1 }, null)?.code).toBe("invalid_choice");
    }
    expect(scan(ranged(NaN)(5), () => true)).toEqual({ payable: [], calls: 0 });
  });

  // A `const` ValueSpec stands in for a computed bound (a stat, a count): the engine reads it like any other value.
  it("a computed max of Infinity or 1e15 is clamped and listed up to the table; NaN gives no X", () => {
    for (const value of [Infinity, 1e15]) {
      const cost = ranged(1)({ kind: "const", value });
      expect(chosenXRange(t.state, deps, genius, P1, cost.chooseX!, null)).toEqual({
        min: 1,
        max: Math.min(value, Number.MAX_SAFE_INTEGER),
      });
      expect(scan(cost, (n) => n <= 4)).toEqual({ payable: [1, 2, 3, 4], calls: ceiling });
      const all = scan(cost, () => true);
      expect(all.payable).toHaveLength(ceiling);
      expect(all.payable.at(-1)).toBe(ceiling);
    }
    expect(scan(ranged(1)({ kind: "const", value: NaN }), () => true)).toEqual({ payable: [], calls: 0 });
  });

  it("many counters on the table raise the ceiling: a payable X past 10 per card is listed", () => {
    const heaped = patched(t.state, pal, {});
    const piled: GameState = {
      ...heaped,
      instances: { ...heaped.instances, [pal]: { ...mustInstance(heaped, pal), counters: { mark: 500 } } },
    };
    const raised = chosenXCeiling(piled);
    expect(raised).toBeGreaterThanOrEqual(10 * cards + 500);
    expect(raised).toBeLessThan(X_LIST_CAP);
    const target = 10 * cards + 400;
    expect(scan(ranged(0)({ kind: "const", value: Infinity }), (n) => n === target, piled)).toEqual({
      payable: [target],
      calls: raised + 1,
    });
  });

  it("an absurd counter count (1e12) leaves the scan at X_LIST_CAP", () => {
    const piled: GameState = {
      ...t.state,
      instances: { ...t.state.instances, [pal]: { ...mustInstance(t.state, pal), counters: { mark: 1e12 } } },
    };
    expect(chosenXCeiling(piled)).toBe(X_LIST_CAP);
    expect(scan(ranged(0)(1e9), () => true, piled).calls).toBe(X_LIST_CAP);
  });

  it("'reduce your REC by X' stops at the REC held (3), however wide the range", () => {
    const cost: AbilityCost = { ...ranged(0)(1e9), reduceStat: { stat: "rec", amount: x } };
    expect(scan(cost, () => true)).toEqual({ payable: [0, 1, 2, 3], calls: 4 });
  });

  it("legalActions over 'deal X damage' with an open computed max lists up to the ceiling; a named X past it is paid", () => {
    const wide = stubAbility(
      "genius.action",
      def({
        trigger: { kind: "action" },
        cost: {
          chooseX: { min: 1, max: { kind: "const", value: Infinity }, bind: "x" },
          damageCards: { slot: "damaged", query: yourCharacters, min: 1, max: 1, amount: x },
        },
        effects: [mark(x)],
      }),
    );
    const wideDeps: EngineDeps = { ...deps, abilities: { ...deps.abilities, [GENIUS.ref.id]: wide.definition } };
    const legal = legalActions(t.state, P1, wideDeps);
    if (legal.kind !== "turn") throw new Error(`not P1's turn: ${legal.kind}`);
    const offered = legal.legal.find((a) => a.action.kind === "useAbility" && a.action.instanceId === genius)?.costX;
    expect(offered).toEqual(Array.from({ length: ceiling }, (_, n) => n + 1));
    const named = applyCommand(t.state, use(genius, GENIUS.ref.id, { damaged: [pal] }, ceiling + 5), wideDeps);
    expect(named.ok).toBe(true);
  });
});
