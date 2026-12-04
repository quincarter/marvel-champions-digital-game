/**
 * #1172: counter costs read off the cost's own picks, and counter costs of any type. Synthetic cards shaped like the
 * community packs' Radiate ("Remove all flame counters from X enemies → … for each flame counter removed this way") and
 * Energy Surge ("Remove a counter from a [[Tech]] upgrade →"). Each effect places counters on the ability's own card,
 * so what the cost bound can be read.
 *
 * Sources: RRG 1.8 "Initiating Abilities" (p. 24): the cost is determined (step 3) before it is paid (step 5); "Cost"
 * (p. 13): paid in full or not at all; "Cost" (p. 14): "any number" needs at least one; "Uses" (p. 46).
 */

import { trait } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { PendingChoice } from "./choices.js";
import { anyCounterCostChoice } from "./actions.js";
import type { Command, CostChoices, CostSelection } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustInstance } from "./query.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubMinion, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { defaultPick, TREACHERY } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const TECH = trait("Tech");
const mark = (counterType: string, name: string): EffectSpec => ({
  kind: "addCounters",
  target: { kind: "self" },
  counterType,
  amount: { kind: "var", name },
});
const one: EffectSpec = {
  kind: "addCounters",
  target: { kind: "self" },
  counterType: "mark",
  amount: { kind: "const", value: 1 },
};
const FLAMED: TargetRef = { kind: "slot", slot: "flamed" };
const radiateCost = {
  chooseTargets: { slot: "flamed", query: { categories: ["minion" as const] }, min: 1, bind: "n" },
  spendCounters: { counterType: "flame", amount: 1, all: true, target: FLAMED, bind: "x" },
};

/** "Remove all flame counters from X enemies → place a mark counter here for each removed, a picked counter per enemy". */
const RADIATE = stubAbility(
  "radiate.action",
  def({ trigger: { kind: "action" }, cost: radiateCost, effects: [mark("mark", "x"), mark("picked", "n")] }),
);
/** The same with `hasCounter` in the query (the DSL validator asks for it): only enemies holding one are candidates. */
const RADIATE_HELD = stubAbility(
  "radiate-held.action",
  def({
    trigger: { kind: "action" },
    cost: {
      ...radiateCost,
      chooseTargets: { ...radiateCost.chooseTargets, query: { categories: ["minion"], hasCounter: "flame" } },
    },
    effects: [mark("mark", "x")],
  }),
);
/** The same on "when you recover", so a window asks which enemies. */
const RADIATE_RECOVERY = stubAbility(
  "radiate-recovery.interrupt",
  def({
    trigger: { kind: "interrupt", forced: false, on: { on: "basicRecovery", playerIs: "controller" } },
    cost: radiateCost,
    effects: [mark("mark", "x")],
  }),
);
/** "Remove a counter from a [[Tech]] upgrade → place a mark counter here". */
const SURGE = stubAbility(
  "surge.action",
  def({
    trigger: { kind: "action" },
    cost: {
      chooseTarget: { slot: "tech", query: { categories: ["upgrade"], controller: "you", trait: TECH } },
      spendCounters: { counterType: "any", amount: 1, target: { kind: "slot", slot: "tech" } },
    },
    effects: [one],
  }),
);
/** "When you recover, remove a counter from Armor → place a mark counter here": a window asks which type. */
const SURGE_RECOVERY = stubAbility(
  "surge-recovery.interrupt",
  def({
    trigger: { kind: "interrupt", forced: false, on: { on: "basicRecovery", playerIs: "controller" } },
    cost: {
      spendCounters: {
        counterType: "any",
        amount: 1,
        target: { kind: "each", query: { categories: ["upgrade"], controller: "you", trait: TECH } },
      },
    },
    effects: [one],
  }),
);
/** "Remove up to 3 charge counters from a chosen upgrade → place that many mark counters here". */
const SIPHON = stubAbility(
  "siphon.action",
  def({
    trigger: { kind: "action" },
    cost: {
      chooseTarget: { slot: "tech", query: { categories: ["upgrade"], controller: "you" } },
      spendCounters: {
        counterType: "charge",
        amount: 3,
        upTo: true,
        target: { kind: "slot", slot: "tech" },
        bind: "x",
      },
    },
    effects: [mark("mark", "x")],
  }),
);

const RADIATE_CARD = stubSupport({ id: "radiate", cost: 0, abilities: [RADIATE.ref, RADIATE_HELD.ref] });
const RADIATE_RECOVERY_CARD = stubSupport({ id: "radiate-recovery", cost: 0, abilities: [RADIATE_RECOVERY.ref] });
const SURGE_CARD = stubSupport({ id: "surge", cost: 0, abilities: [SURGE.ref] });
const SIPHON_CARD = stubSupport({ id: "siphon", cost: 0, abilities: [SIPHON.ref] });
const SURGE_RECOVERY_CARD = stubSupport({ id: "surge-recovery", cost: 0, abilities: [SURGE_RECOVERY.ref] });
const ARMOR = stubUpgrade({
  id: "armor",
  cost: 0,
  traits: [TECH],
  keywords: [{ name: "uses", count: 3, counterType: "charge" }],
});
const GOON = stubMinion({ id: "goon", atk: 1, sch: 1, hp: 5, boostIcons: 0 });
const BRUTE = stubMinion({ id: "brute", atk: 1, sch: 1, hp: 6, boostIcons: 0 });
const PLAYER_CARDS = [RADIATE_CARD, RADIATE_RECOVERY_CARD, SURGE_CARD, SIPHON_CARD, SURGE_RECOVERY_CARD, ARMOR];
const deps: EngineDeps = depsOf(RADIATE, RADIATE_HELD, RADIATE_RECOVERY, SURGE, SIPHON, SURGE_RECOVERY);

type Patch = Partial<Pick<ReturnType<typeof mustInstance>, "counters" | "damage">>;
const patched = (state: GameState, id: InstanceId, patch: Patch): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...patch } },
});

/** P1 with `cards` in play and the goon and the brute engaged, holding `flames` flame counters each. */
function table(cards: readonly (typeof PLAYER_CARDS)[number][], flames: readonly [number, number] = [2, 3]) {
  let state = gameAtFirstTurn({
    cards: [...PLAYER_CARDS, GOON, BRUTE],
    deps,
    encounter: [...copiesOf(TREACHERY.id, 25), GOON.id, BRUTE.id],
    deck: PLAYER_CARDS.map((card) => card.id),
  });
  const ids: InstanceId[] = [];
  for (const card of cards) {
    const placed = playerCardIntoPlay(state, card.id);
    state = placed.state;
    ids.push(placed.id);
  }
  const goon = minionEngagedWith(state, GOON.id);
  const brute = minionEngagedWith(goon.state, BRUTE.id);
  state = brute.state;
  if (flames[0] > 0) state = patched(state, goon.id, { counters: { flame: flames[0] } });
  if (flames[1] > 0) state = patched(state, brute.id, { counters: { flame: flames[1] } });
  return { state, ids, goon: goon.id, brute: brute.id, hero: state.players[0]!.identity.instanceId };
}

const use = (
  card: InstanceId,
  abilityId: string,
  costChoices?: CostChoices,
  counters?: number | CostSelection,
): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: abilityId as never,
  payment: [],
  ...(costChoices ? { costChoices } : {}),
  ...(counters === undefined ? {} : { costSelection: typeof counters === "number" ? { counters } : counters }),
});

function run(state: GameState, commands: readonly Command[], pick = defaultPick) {
  const driven = driveSession(startSession(state), deps, commands, pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return driven.session.state;
}

const count = (state: GameState, id: InstanceId, type: string) => mustInstance(state, id).counters[type] ?? 0;
const offered = (state: GameState, card: InstanceId) => {
  const legal = legalActions(state, P1, deps);
  if (legal.kind !== "turn") throw new Error(`not P1's turn: ${legal.kind}`);
  return legal.legal.find((a) => a.action.kind === "useAbility" && a.action.instanceId === card);
};

describe("chooseTargets + removeAllCounters over the slot: 'remove all flame counters from X enemies →'", () => {
  it("both enemies chosen: every flame counter goes, the total and the number chosen are bound", () => {
    const t = table([RADIATE_CARD]);
    const [card] = t.ids as [InstanceId];
    const state = run(t.state, [use(card, RADIATE.ref.id, { flamed: [t.goon, t.brute] })]);
    expect(count(state, t.goon, "flame")).toBe(0);
    expect(count(state, t.brute, "flame")).toBe(0);
    expect(count(state, card, "mark")).toBe(5);
    expect(count(state, card, "picked")).toBe(2);
  });

  it("one chosen: only its counters go", () => {
    const t = table([RADIATE_CARD]);
    const [card] = t.ids as [InstanceId];
    const state = run(t.state, [use(card, RADIATE.ref.id, { flamed: [t.brute] })]);
    expect(count(state, t.goon, "flame")).toBe(2);
    expect(count(state, t.brute, "flame")).toBe(0);
    expect(count(state, card, "mark")).toBe(3);
  });

  it("each enemy named must hold a counter: one with none pays nothing (RRG 1.8 'Cost', p. 13)", () => {
    const t = table([RADIATE_CARD], [0, 3]);
    const [card] = t.ids as [InstanceId];
    expect(applyCommand(t.state, use(card, RADIATE.ref.id, { flamed: [t.goon] }), deps).ok).toBe(false);
    expect(applyCommand(t.state, use(card, RADIATE.ref.id, { flamed: [t.goon, t.brute] }), deps).ok).toBe(false);
    const state = run(t.state, [use(card, RADIATE.ref.id, { flamed: [t.brute] })]);
    expect(count(state, card, "mark")).toBe(3);
    // The legal action's example names only the enemy holding one.
    const entry = offered(t.state, card);
    expect(entry?.example.type === "useAbility" && entry.example.costChoices).toEqual({ flamed: [t.brute] });
  });

  it("with hasCounter in the query, an enemy holding none is no candidate, and the legal example picks one that does", () => {
    const t = table([RADIATE_CARD], [0, 3]);
    const [card] = t.ids as [InstanceId];
    const legal = legalActions(t.state, P1, deps);
    if (legal.kind !== "turn") throw new Error("expected a turn");
    const entry = legal.legal.find((a) => a.action.kind === "useAbility" && a.action.abilityId === RADIATE_HELD.ref.id);
    expect(entry?.example.type === "useAbility" && entry.example.costChoices).toEqual({ flamed: [t.brute] });
    const refused = applyCommand(t.state, use(card, RADIATE_HELD.ref.id, { flamed: [t.goon, t.brute] }), deps);
    expect(refused.ok).toBe(false);
  });

  it("not offered while no enemy holds a flame counter", () => {
    const t = table([RADIATE_CARD], [0, 0]);
    const [card] = t.ids as [InstanceId];
    expect(offered(t.state, card)).toBeUndefined();
  });

  it("a timing window asks which enemies (chooseCostCards, mode choose)", () => {
    const t = table([RADIATE_RECOVERY_CARD]);
    const [card] = t.ids as [InstanceId];
    const asked: PendingChoice[] = [];
    const pick = (current: GameState): readonly string[] => {
      const choice = current.pendingChoice;
      if (choice?.prompt.kind === "chooseTriggers") return choice.options.map((o) => o.optionId);
      if (choice?.prompt.kind === "chooseCostCards") {
        asked.push(choice);
        return [t.goon];
      }
      return defaultPick(current);
    };
    const state = run(patched(t.state, t.hero, { damage: 4 }), [{ type: "basicRecover", playerId: P1 }], pick);
    expect(
      asked.map((c) => [c.prompt.kind === "chooseCostCards" && c.prompt.mode, c.options.map((o) => o.optionId)]),
    ).toEqual([["choose", [t.goon, t.brute]]]);
    expect(count(state, t.goon, "flame")).toBe(0);
    expect(count(state, t.brute, "flame")).toBe(3);
    expect(count(state, card, "mark")).toBe(2);
  });

  it("the window offers only enemies holding a flame counter; with one left, it is not asked", () => {
    const t = table([RADIATE_RECOVERY_CARD], [0, 3]);
    const [card] = t.ids as [InstanceId];
    const asked: PendingChoice[] = [];
    const pick = (current: GameState): readonly string[] => {
      const choice = current.pendingChoice;
      if (choice?.prompt.kind === "chooseTriggers") return choice.options.map((o) => o.optionId);
      if (choice?.prompt.kind === "chooseCostCards") asked.push(choice);
      return defaultPick(current);
    };
    const state = run(patched(t.state, t.hero, { damage: 4 }), [{ type: "basicRecover", playerId: P1 }], pick);
    expect(asked).toEqual([]);
    expect(count(state, t.brute, "flame")).toBe(0);
    expect(count(state, card, "mark")).toBe(3);
  });
});

describe("a counter of any type from a chosen card: 'remove a counter from a [[Tech]] upgrade →'", () => {
  it("takes one of whatever type the upgrade stores", () => {
    const t = table([SURGE_CARD, ARMOR]);
    const [card, armor] = t.ids as [InstanceId, InstanceId];
    const start = patched(t.state, armor, { counters: { charge: 2 } });
    expect(offered(start, card)).toBeDefined();
    const state = run(start, [use(card, SURGE.ref.id, { tech: [armor] })]);
    expect(count(state, armor, "charge")).toBe(1);
    expect(count(state, card, "mark")).toBe(1);
  });

  it("an upgrade with no counter cannot pay, so the action is not offered", () => {
    const t = table([SURGE_CARD, ARMOR]);
    const [card] = t.ids as [InstanceId, InstanceId];
    expect(offered(t.state, card)).toBeUndefined();
  });

  it("a Uses upgrade whose last counter goes is discarded (RRG 1.8 'Uses', p. 46)", () => {
    const t = table([SURGE_CARD, ARMOR]);
    const [card, armor] = t.ids as [InstanceId, InstanceId];
    const state = run(patched(t.state, armor, { counters: { charge: 1 } }), [
      use(card, SURGE.ref.id, { tech: [armor] }),
    ]);
    expect(state.instances[armor] === undefined || !state.players[0]!.playArea.includes(armor)).toBe(true);
    expect(count(state, card, "mark")).toBe(1);
  });
});

describe("Energy Surge on a Uses upgrade holding its last Uses counter and an all-purpose one: the payer picks the type", () => {
  /** Armor (Uses 3 charge) down to 1 charge counter, with 1 all-purpose counter placed on it. */
  const mixed = (cards: readonly (typeof PLAYER_CARDS)[number][]) => {
    const t = table(cards);
    const armor = t.ids[t.ids.length - 1]!;
    return { ...t, armor, start: patched(t.state, armor, { counters: { charge: 1, allPurpose: 1 } }) };
  };
  const inPlay = (state: GameState, id: InstanceId) => state.players[0]!.playArea.includes(id);

  it("the choice is the engine's to report: one counter, from Armor, of either type", () => {
    const t = mixed([SURGE_CARD, ARMOR]);
    const choice = anyCounterCostChoice(t.start, deps, t.ids[0]!, P1, SURGE.definition.cost, { tech: [t.armor] });
    expect(choice).toEqual({ instanceId: t.armor, amount: 1, byType: { charge: 1, allPurpose: 1 } });
  });

  it("the all-purpose counter: Armor keeps its last charge counter and stays in play", () => {
    const t = mixed([SURGE_CARD, ARMOR]);
    const [card] = t.ids as [InstanceId];
    const state = run(t.start, [use(card, SURGE.ref.id, { tech: [t.armor] }, { counterTypes: { allPurpose: 1 } })]);
    expect(inPlay(state, t.armor)).toBe(true);
    expect(mustInstance(state, t.armor).counters).toMatchObject({ charge: 1 });
    expect(count(state, t.armor, "allPurpose")).toBe(0);
    expect(count(state, card, "mark")).toBe(1);
  });

  it("the charge counter: Armor's last Uses counter goes and it is discarded (RRG 1.8 'Uses', p. 46)", () => {
    const t = mixed([SURGE_CARD, ARMOR]);
    const [card] = t.ids as [InstanceId];
    const state = run(t.start, [use(card, SURGE.ref.id, { tech: [t.armor] }, { counterTypes: { charge: 1 } })]);
    expect(inPlay(state, t.armor)).toBe(false);
    expect(count(state, card, "mark")).toBe(1);
  });

  it("a pick of the wrong size, or of a type Armor does not hold, is refused", () => {
    const t = mixed([SURGE_CARD, ARMOR]);
    const [card] = t.ids as [InstanceId];
    for (const counterTypes of [{ charge: 1, allPurpose: 1 }, { charge: 2 }, { energy: 1 }, {}]) {
      const result = applyCommand(t.start, use(card, SURGE.ref.id, { tech: [t.armor] }, { counterTypes }), deps);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("invalid_choice");
    }
  });

  it("with one type on the card there is no choice, and a pick is not needed", () => {
    const t = mixed([SURGE_CARD, ARMOR]);
    const start = patched(t.start, t.armor, { counters: { charge: 2 } });
    expect(anyCounterCostChoice(start, deps, t.ids[0]!, P1, SURGE.definition.cost, { tech: [t.armor] })).toBeNull();
  });

  for (const [picked, staysInPlay] of [
    ["allPurpose", true],
    ["charge", false],
  ] as const) {
    it(`a timing window asks which (chooseCounters): ${picked} ${staysInPlay ? "keeps Armor" : "discards Armor"}`, () => {
      const t = mixed([SURGE_RECOVERY_CARD, ARMOR]);
      const [card] = t.ids as [InstanceId];
      const asked: PendingChoice[] = [];
      const pick = (current: GameState): readonly string[] => {
        const choice = current.pendingChoice;
        if (choice?.prompt.kind === "chooseTriggers") return choice.options.map((o) => o.optionId);
        if (choice?.prompt.kind === "chooseCounters") {
          asked.push(choice);
          return [`${picked}#1`];
        }
        return defaultPick(current);
      };
      const state = run(patched(t.start, t.hero, { damage: 4 }), [{ type: "basicRecover", playerId: P1 }], pick);
      expect(asked.map((c) => [c.prompt, c.options.map((o) => o.optionId)])).toEqual([
        [
          {
            kind: "chooseCounters",
            instanceId: t.armor,
            amount: 1,
            reason: "remove",
            byType: { charge: 1, allPurpose: 1 },
          },
          ["charge#1", "allPurpose#1"],
        ],
      ]);
      expect(inPlay(state, t.armor)).toBe(staysInPlay);
      expect(count(state, card, "mark")).toBe(1);
    });
  }
});

describe("an 'up to' counter cost read from a chosen card", () => {
  it("takes the count named, from the chosen card, and the legal action offers the range", () => {
    const t = table([SIPHON_CARD, ARMOR]);
    const [card, armor] = t.ids as [InstanceId, InstanceId];
    const start = patched(t.state, armor, { counters: { charge: 3 } });
    expect(offered(start, card)?.costCounters).toEqual({ min: 1, max: 3 });
    const state = run(start, [use(card, SIPHON.ref.id, { tech: [armor] }, 2)]);
    expect(count(state, armor, "charge")).toBe(1);
    expect(count(state, card, "mark")).toBe(2);
  });
});
