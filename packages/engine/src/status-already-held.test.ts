/**
 * Issue #1224: "When a tough status card would be given to Doctor Doom while he already has a tough status card, deal 1
 * damage to each friendly character in play instead." (Reflection Spell, community pack `ff-doctor-doom-dh`).
 * `EventPattern.alreadyHasStatus` on `statusBeingGiven`: heard only while the character holds a card of the type, and
 * the one pattern that hears a give the character has no room for.
 *
 * Sources: RRG 1.8 "Status Cards" (p. 41: "A character cannot have more than one status card of each type at a time";
 * steady allows a second stunned and a second confused), "Alteration Effect" (p. 7, "Already": the give is still
 * attempted), "Interrupt" (p. 25), "Replacement Effect" (p. 37).
 */

import type { KeywordInstance } from "@mc/content";
import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance } from "./query.js";
import type { EffectSpec, StatusName, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubEvent, stubMinion, stubVillain } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1 } from "./testing/wave3.js";
import type { TriggerEvent } from "./trigger-events.js";

const villain: TargetRef = { kind: "villain" };
const friendly: TargetRef = { kind: "each", query: { categories: ["character"], not: { controller: "encounter" } } };
const give = (status: StatusName): EffectSpec => ({ kind: "giveStatus", target: villain, status });
const instead = (...effects: readonly EffectSpec[]): EffectSpec => ({ kind: "replaceTriggeringEvent", with: effects });

// Reflection Spell's shape, on the villain itself: "… would be given to [him] while he already has a tough status
// card, deal 1 damage to each friendly character in play instead."
const REFLECTION = stubAbility("reflection.forced-interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    would: true,
    on: { on: "statusBeingGiven", selfIs: "target", eventIs: { status: "tough" }, alreadyHasStatus: true },
  },
  effects: [instead({ kind: "dealDamage", target: friendly, amount: { kind: "const", value: 1 } })],
});
// A plain "would gain a tough status card" on the same villain, with no "already": counts each give it hears.
const PLAIN_WATCH = stubAbility("plain.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "statusBeingGiven", selfIs: "target" } },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "seen", amount: { kind: "const", value: 1 } },
  ],
});
// "… would be given a stunned status card while it already has one, place 1 counter here" (steady: room for two).
const STEADY_WATCH = stubAbility("steady.forced-interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "statusBeingGiven", selfIs: "target", eventIs: { status: "stunned" }, alreadyHasStatus: true },
  },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "again", amount: { kind: "const", value: 1 } },
  ],
});

const stage = { hp: flat(20), atk: 2, sch: 1 };
const keyword = (name: KeywordInstance["name"]) => ({ name }) as KeywordInstance;
const DOOM = stubVillain({ id: "doom", stages: [{ ...stage, abilities: [REFLECTION.ref] }] });
const WATCHED = stubVillain({ id: "watched", stages: [{ ...stage, abilities: [PLAIN_WATCH.ref] }] });
const STEADY = stubVillain({
  id: "steady",
  stages: [{ ...stage, keywords: [keyword("steady")], abilities: [STEADY_WATCH.ref] }],
});

// Both listeners on one villain: a plain one and Reflection Spell.
const BOTH = stubVillain({ id: "both", stages: [{ ...stage, abilities: [PLAIN_WATCH.ref, REFLECTION.ref] }] });
// A villain whose own "would gain a stunned card" interrupt stuns each minion first, and a non-steady minion with a
// plain listener and an "already has a stunned card" one.
const STUN_MINIONS = stubAbility("stun-minions.forced-interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "statusBeingGiven", selfIs: "target", eventIs: { status: "stunned" } },
  },
  effects: [{ kind: "giveStatus", target: { kind: "each", query: { categories: ["minion"] } }, status: "stunned" }],
});
const STUNNER = stubVillain({ id: "stunner", stages: [{ ...stage, abilities: [STUN_MINIONS.ref] }] });
const LACKEY = stubMinion({
  id: "lackey",
  atk: 0,
  sch: 0,
  hp: 3,
  boostIcons: 0,
  abilities: [PLAIN_WATCH.ref, STEADY_WATCH.ref],
});

const event = (id: string, effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
const TOUGHEN = event("toughen", [give("tough")]);
const STUN = event("stun", [give("stunned")]);
// "Give the villain a tough status card. Then, place 1 counter on it." (RRG 1.8 "'Then'", p. 44.)
const after: EffectSpec = {
  kind: "addCounters",
  target: villain,
  counterType: "after",
  amount: { kind: "const", value: 1 },
};
const TOUGHEN_THEN = event("toughen-then", [give("tough"), { kind: "then", effects: [after] }]);
const STUN_THEN = event("stun-then", [give("stunned"), { kind: "then", effects: [after] }]);
// "Stun each enemy." One effect: the villain's card first, the minion's waiting behind it.
const STUN_ENEMIES = event("stun-enemies", [
  { kind: "giveStatus", target: { kind: "each", query: { categories: ["villain", "minion"] } }, status: "stunned" },
]);
const EVENTS = [TOUGHEN, STUN, TOUGHEN_THEN, STUN_THEN, STUN_ENEMIES];

const deps: EngineDeps = depsOf(REFLECTION, PLAIN_WATCH, STEADY_WATCH, STUN_MINIONS, ...EVENTS.map((e) => e.ability));

function start(villainCard: ReturnType<typeof stubVillain>): GameState {
  const state = gameAtFirstTurn({
    deps,
    villain: villainCard,
    cards: [LACKEY, ...EVENTS.map((e) => e.card)],
    encounter: [LACKEY.id],
    deck: EVENTS.flatMap((e) => copiesOf(e.card.id, 4)),
  });
  return { ...state, players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })) };
}

const run = (state: GameState, ...commands: readonly Command[]) =>
  runCommandsPicking(state, deps, defaultPick, ...commands);
function play(state: GameState, card: { readonly card: { readonly id: string } }) {
  const given = giveCard(state, P1, card.card.id);
  return run(given.state, {
    type: "playCard",
    playerId: P1,
    cardInstanceId: given.id,
    payment: [],
    attachToInstanceId: null,
  });
}

const villainId = (state: GameState): InstanceId => state.villains[0]!.instanceId;
const heroId = (state: GameState): InstanceId => state.players[0]!.identity.instanceId;
const statuses = (state: GameState, id: InstanceId) => mustInstance(state, id).statuses;
const damage = (state: GameState, id: InstanceId) => mustInstance(state, id).damage;
const counters = (state: GameState, id: InstanceId, type: string) => mustInstance(state, id).counters[type] ?? 0;
const beingGiven = (events: readonly GameEvent[], phase: "initiated" | "resolved" | "cancelled") =>
  events.flatMap((e): readonly TriggerEvent[] =>
    e.type === "triggerEvent" && e.phase === phase && e.event.kind === "statusBeingGiven" ? [e.event] : [],
  );
const given = (events: readonly GameEvent[]) => events.filter((e) => e.type === "statusGiven");

function expectReplays(result: ReturnType<typeof run>): void {
  const replayed = replay(result.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(result.session.state);
}

describe("#1224 statusBeingGiven alreadyHasStatus: a status card given to a character that already has one", () => {
  it("with no tough card, Doom is given one: it is placed and nothing else happens", () => {
    const result = play(start(DOOM), TOUGHEN);
    expect(statuses(result.state, villainId(result.state)).tough).toBe(1);
    expect(damage(result.state, heroId(result.state))).toBe(0);
    expect(beingGiven(result.events, "initiated")).toEqual([]);
    expect(given(result.events)).toHaveLength(1);
    expectReplays(result);
  });

  it("with a tough card, a second give is replaced: each friendly character takes 1, Doom keeps one card", () => {
    const first = play(start(DOOM), TOUGHEN);
    const id = villainId(first.state);
    const result = play(first.state, TOUGHEN);
    expect(statuses(result.state, id).tough).toBe(1);
    expect(damage(result.state, heroId(result.state))).toBe(1);
    expect(damage(result.state, id)).toBe(0);
    expect(beingGiven(result.events, "initiated")).toMatchObject([{ instanceId: id, status: "tough", noRoom: true }]);
    expect(beingGiven(result.events, "cancelled")).toHaveLength(1);
    expect(given(result.events)).toEqual([]);
    expect(result.state.stack).toEqual([]);
    expectReplays(result);
  });

  it("a pattern without alreadyHasStatus still never hears a give the character has no room for", () => {
    const first = play(start(WATCHED), TOUGHEN);
    const id = villainId(first.state);
    expect(counters(first.state, id, "seen")).toBe(1);
    const result = play(first.state, TOUGHEN);
    expect(statuses(result.state, id).tough).toBe(1);
    expect(counters(result.state, id, "seen")).toBe(1);
    expect(beingGiven(result.events, "initiated")).toEqual([]);
    expectReplays(result);
  });

  it("steady: the second stunned card (room left) and a third (none) are both heard; the first is not", () => {
    const base = start(STEADY);
    const id = villainId(base);
    const one = play(base, STUN);
    expect(counters(one.state, id, "again")).toBe(0);
    const two = play(one.state, STUN);
    expect(statuses(two.state, id).stunned).toBe(2);
    expect(counters(two.state, id, "again")).toBe(1);
    // Not replaced: a card with no room is still not placed once the interrupt has resolved.
    const three = play(two.state, STUN);
    expect(statuses(three.state, id).stunned).toBe(2);
    expect(counters(three.state, id, "again")).toBe(2);
    // Announced, then found nothing to place: it did not happen, so it is not logged resolved and nothing responds.
    expect(beingGiven(three.events, "initiated")).toHaveLength(1);
    expect(beingGiven(three.events, "resolved")).toEqual([]);
    expect(given(three.events)).toEqual([]);
    expectReplays(three);
  });

  it("a 'then' after a give Reflection Spell replaces is skipped; after a give that lands it resolves", () => {
    const fresh = play(start(DOOM), TOUGHEN_THEN);
    const id = villainId(fresh.state);
    expect(statuses(fresh.state, id).tough).toBe(1);
    expect(counters(fresh.state, id, "after")).toBe(1);
    const result = play(fresh.state, TOUGHEN_THEN);
    expect(statuses(result.state, id).tough).toBe(1);
    expect(damage(result.state, heroId(result.state))).toBe(1);
    expect(counters(result.state, id, "after")).toBe(1);
    expectReplays(result);
  });

  it("a 'then' after a no-room give that is heard but not replaced is skipped (steady third stun)", () => {
    const two = play(play(start(STEADY), STUN).state, STUN);
    const id = villainId(two.state);
    expect(statuses(two.state, id).stunned).toBe(2);
    const result = play(two.state, STUN_THEN);
    expect(statuses(result.state, id).stunned).toBe(2);
    expect(counters(result.state, id, "again")).toBe(2);
    expect(counters(result.state, id, "after")).toBe(0);
    expectReplays(result);
  });

  it("a villain with a plain listener and Reflection Spell, already tough: only Reflection Spell hears the second", () => {
    const first = play(start(BOTH), TOUGHEN);
    const id = villainId(first.state);
    expect(statuses(first.state, id).tough).toBe(1);
    expect(counters(first.state, id, "seen")).toBe(1);
    const result = play(first.state, TOUGHEN);
    expect(statuses(result.state, id).tough).toBe(1);
    expect(counters(result.state, id, "seen")).toBe(1);
    expect(damage(result.state, heroId(result.state))).toBe(1);
    expect(beingGiven(result.events, "cancelled")).toMatchObject([{ instanceId: id, noRoom: true }]);
    expectReplays(result);
  });

  it("a waiting give that loses its room before its window: marked there, heard by 'already has' alone", () => {
    const engaged = minionEngagedWith(start(STUNNER), LACKEY.id);
    const result = play(engaged.state, STUN_ENEMIES);
    const id = villainId(result.state);
    // The villain's interrupt stunned the minion first (its plain listener heard that give, which landed).
    expect(statuses(result.state, id).stunned).toBe(1);
    expect(statuses(result.state, engaged.id).stunned).toBe(1);
    expect(counters(result.state, engaged.id, "seen")).toBe(1);
    // The effect's own card for the minion then had no room as its window opened: only the "already has" one heard it.
    expect(counters(result.state, engaged.id, "again")).toBe(1);
    const minionGives = beingGiven(result.events, "initiated").filter(
      (e) => e.kind === "statusBeingGiven" && e.instanceId === engaged.id,
    );
    // The villain's interrupt's give first, with room; then the effect's own card, given by the played event (not the
    // villain), announced with room behind the villain's and marked only as its window opened.
    expect(minionGives).toMatchObject([{ sourceInstanceId: id }, { noRoom: true }]);
    expect(minionGives[0]).not.toHaveProperty("noRoom");
    expect(minionGives[1]).not.toMatchObject({ sourceInstanceId: id });
    expectReplays(result);
  });
});
