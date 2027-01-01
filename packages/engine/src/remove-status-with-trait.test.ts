/**
 * The Buff and Debuff traits of the status cards (issue #1827 §5.5, Core 2 preview; `statuses.ts`): `EffectSpec
 * removeStatusWithTrait`, `ValueSpec statusTraitCount`, `TargetQuery.hasStatusTrait`, and `RuleSpec statusCounter` for
 * a pack's own status kept as counters. Tough and empowered are Buffs; stunned, confused and weakened are Debuffs.
 *
 * Synthetic cards. The villain holds what each test gives it.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance } from "./query.js";
import { matchesQuery, resolveValue } from "./select.js";
import type { EffectSpec, StatusTrait, TargetRef } from "./spec.js";
import { type GameState, NO_STATUSES, type StatusCounts } from "./state.js";
import { STATUS_RULES } from "./statuses.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubMinion, stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, playerCardIntoPlay } from "./testing/wave3.js";

const FOE: TargetRef = { kind: "villain" };
const EACH_ENEMY: TargetRef = { kind: "each", query: { categories: ["enemy"] } };
/** Threat on the main scheme for each card discarded, so `<bind>.amount` shows, 0 included. */
const counted = (effect: Extract<EffectSpec, { kind: "removeStatusWithTrait" }>): AbilityDefinition => ({
  trigger: { kind: "action" },
  effects: [
    { ...effect, bind: "gone" },
    { kind: "placeThreat", target: { kind: "mainScheme" }, amount: { kind: "var", name: "gone.amount" } },
  ],
});
const cleanse = (id: string, effect: Extract<EffectSpec, { kind: "removeStatusWithTrait" }>) => {
  const ability = stubAbility(`${id}.action`, counted(effect));
  return { ability, card: stubEvent({ id, cost: 0, abilities: [ability.ref] }) };
};
const ONE = cleanse("one", { kind: "removeStatusWithTrait", target: FOE, trait: "debuff" });
const EVERY = cleanse("every", { kind: "removeStatusWithTrait", target: FOE, trait: "debuff", each: true });
const FROM_EACH = cleanse("from-each", { kind: "removeStatusWithTrait", target: EACH_ENEMY, trait: "debuff" });
const BUFF = cleanse("buff", { kind: "removeStatusWithTrait", target: FOE, trait: "buff" });
const EVENTS = [ONE, EVERY, FROM_EACH, BUFF];

/** "Exposed is a Debuff status": what a pack's identity would carry. */
const EXPOSED_RULE = stubAbility("exposed.rule", {
  trigger: { kind: "constant", rules: [{ kind: "statusCounter", counterType: "exposed", trait: "debuff" }] },
  effects: [],
});
const SCANNER = stubSupport({ id: "scanner", cost: 0, abilities: [EXPOSED_RULE.ref] });
const THUG = stubMinion({ id: "thug", atk: 0, sch: 0, hp: 5, boostIcons: 0 });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const VILLAIN = stubVillain({ id: "foe", stages: [{ hp: flat(20), atk: 2, sch: 1, keywords: [{ name: "steady" }] }] });
const deps = depsOf(EXPOSED_RULE, ...EVENTS.map((e) => e.ability));

interface Table {
  readonly state: GameState;
  readonly villain: InstanceId;
  readonly thug: InstanceId;
}
const holding = (
  state: GameState,
  id: InstanceId,
  statuses: Partial<StatusCounts>,
  counters: Readonly<Record<string, number>> = {},
): GameState => ({
  ...state,
  instances: {
    ...state.instances,
    [id]: { ...mustInstance(state, id), statuses: { ...NO_STATUSES, ...statuses }, counters },
  },
});
function table(scanner = false): Table {
  let state = gameAtFirstTurn({
    deps,
    villain: VILLAIN,
    cards: [SCANNER, THUG, BLANK, ...EVENTS.map((e) => e.card)],
    deck: [SCANNER.id, ...EVENTS.map((e) => e.card.id)],
    encounter: [THUG.id, ...copiesOf(BLANK.id, 30)],
  });
  if (scanner) state = playerCardIntoPlay(state, SCANNER.id).state;
  const thug = minionEngagedWith(state, THUG.id);
  return { state: thug.state, villain: state.villains[0]!.instanceId, thug: thug.id };
}
/** Plays the event, answering each "which status" with the label in `picks`; the log replays to the same state. */
function play(state: GameState, { card }: (typeof EVENTS)[number], picks: readonly string[] = []) {
  const asked: { readonly by: string; readonly labels: readonly string[] }[] = [];
  const shown: InstanceId[][] = [];
  const given = giveCard(state, P1, card.id);
  const driven = driveSession(
    startSession(given.state),
    deps,
    [{ type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null }],
    (s) => {
      const choice = s.pendingChoice;
      if (choice?.prompt.kind !== "chooseOption") return defaultPick(s);
      const wanted = picks[asked.length];
      asked.push({ by: choice.playerId, labels: choice.options.map((o) => o.label) });
      shown.push(choice.options.flatMap((o) => (o.ref.kind === "card" ? [o.ref.instanceId] : [])));
      return [choice.options.find((o) => o.label === wanted)!.optionId];
    },
  );
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  const after = driven.session.state;
  const threat = (s: GameState) => mustInstance(s, s.mainScheme.instanceId).threat;
  return { state: after, asked, shown, counted: threat(after) - threat(state) };
}
const statusesOn = (state: GameState, id: InstanceId) => mustInstance(state, id).statuses;

it("every status has its trait", () => {
  const traits = Object.fromEntries(Object.entries(STATUS_RULES).map(([status, { trait }]) => [status, trait]));
  expect(traits).toEqual({
    stunned: "debuff",
    confused: "debuff",
    weakened: "debuff",
    tough: "buff",
    empowered: "buff",
  });
});

describe("removeStatusWithTrait", () => {
  it("one kind held: one card of it goes, nobody asked, and the other trait stays", () => {
    const t = table();
    const on = holding(t.state, t.villain, { stunned: 2, tough: 1 });
    const after = play(on, ONE);
    expect(after.asked).toEqual([]);
    expect(statusesOn(after.state, t.villain)).toMatchObject({ stunned: 1, tough: 1 });
    expect(after.counted).toBe(1);
    const buff = play(on, BUFF);
    expect(statusesOn(buff.state, t.villain)).toMatchObject({ stunned: 2, tough: 0 });
  });

  it("several kinds held: the controller picks one", () => {
    const t = table();
    const after = play(holding(t.state, t.villain, { stunned: 1, confused: 1, weakened: 1 }), ONE, ["Weakened"]);
    expect(after.asked).toEqual([{ by: P1, labels: ["Confused", "Stunned", "Weakened"] }]);
    expect(statusesOn(after.state, t.villain)).toMatchObject({ stunned: 1, confused: 1, weakened: 0 });
    expect(after.counted).toBe(1);
  });

  it("none held: nothing happens and the count reads 0", () => {
    const t = table();
    const after = play(holding(t.state, t.villain, { tough: 1 }), ONE);
    expect(after.asked).toEqual([]);
    expect(statusesOn(after.state, t.villain)).toMatchObject({ tough: 1 });
    expect(after.counted).toBe(0);
  });

  it("each: every card with the trait, a pack's own status included", () => {
    const t = table(true);
    const after = play(holding(t.state, t.villain, { stunned: 2, weakened: 1, tough: 1 }, { exposed: 2 }), EVERY);
    expect(after.asked).toEqual([]);
    expect(statusesOn(after.state, t.villain)).toMatchObject({ stunned: 0, weakened: 0, tough: 1 });
    expect(mustInstance(after.state, t.villain).counters.exposed ?? 0).toBe(0);
    expect(after.counted).toBe(5);
  });

  it("several targets: one from each, asked only for the one holding several", () => {
    const t = table();
    const on = holding(holding(t.state, t.villain, { stunned: 1, confused: 1 }), t.thug, { weakened: 1 });
    const after = play(on, FROM_EACH, ["Stunned"]);
    expect(after.asked).toHaveLength(1);
    expect(statusesOn(after.state, t.villain)).toMatchObject({ stunned: 0, confused: 1 });
    expect(statusesOn(after.state, t.thug)).toMatchObject({ weakened: 0 });
    expect(after.counted).toBe(2);
  });
});

describe("whose status a question is about", () => {
  it("each option names the character, one question for each holding several kinds", () => {
    const t = table();
    const several = { stunned: 1, confused: 1 };
    const on = holding(holding(t.state, t.villain, several), t.thug, several);
    const after = play(on, FROM_EACH, ["Stunned", "Confused"]);
    expect(after.shown).toEqual([
      [t.villain, t.villain],
      [t.thug, t.thug],
    ]);
    expect(statusesOn(after.state, t.villain)).toMatchObject({ stunned: 0, confused: 1 });
    expect(statusesOn(after.state, t.thug)).toMatchObject({ stunned: 1, confused: 0 });
  });
});

describe("a pack's own status, kept as counters (`statusCounter`)", () => {
  it("is offered by its name beside the status cards, one counter being one card", () => {
    const t = table(true);
    const after = play(holding(t.state, t.villain, { stunned: 1 }, { exposed: 2 }), ONE, ["Exposed"]);
    expect(after.asked).toEqual([{ by: P1, labels: ["Stunned", "Exposed"] }]);
    expect(mustInstance(after.state, t.villain).counters.exposed).toBe(1);
    expect(statusesOn(after.state, t.villain)).toMatchObject({ stunned: 1 });
    expect(after.counted).toBe(1);
  });

  it("is only a counter while no rule in play gives it a trait", () => {
    const t = table();
    const after = play(holding(t.state, t.villain, {}, { exposed: 2 }), EVERY);
    expect(mustInstance(after.state, t.villain).counters.exposed).toBe(2);
    expect(after.counted).toBe(0);
  });
});

describe("hasStatusTrait and statusTraitCount", () => {
  const context = {
    selfInstanceId: null,
    controllerId: P1,
    event: null,
    bindings: {},
    vars: {},
    deps,
  };
  const read = (state: GameState, id: InstanceId, trait: StatusTrait) => ({
    has: matchesQuery(state, id, { hasStatusTrait: trait }, context),
    different: resolveValue(state, { kind: "statusTraitCount", of: FOE, trait }, context, deps),
    cards: resolveValue(state, { kind: "statusTraitCount", of: FOE, trait, cards: true }, context, deps),
  });

  it("two stunned cards are one different Debuff and two Debuff cards; a pack's status is one more", () => {
    const t = table(true);
    const on = holding(t.state, t.villain, { stunned: 2, weakened: 1, tough: 1 }, { exposed: 3 });
    expect(read(on, t.villain, "debuff")).toEqual({ has: true, different: 3, cards: 6 });
    expect(read(on, t.villain, "buff")).toEqual({ has: true, different: 1, cards: 1 });
    expect(read(t.state, t.villain, "debuff")).toEqual({ has: false, different: 0, cards: 0 });
  });
});
