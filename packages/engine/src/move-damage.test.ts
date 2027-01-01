/**
 * `EffectSpec moveDamage`: move 1 damage from one character to another (one of the things That Shouldn't Be There,
 * community pack `gwenpool-ptt`, can move; #1827), not an attack.
 *
 * RRG 1.8 "Move" (p. 30): "If damage is moved off a character, the moved damage is considered to be healed from that
 * character", "If damage is moved to a character, the moved damage is considered to be dealt to that character", "When
 * an element moves, it cannot move to its same (current) placement", and "If there is no valid source or destination
 * for a move, the move cannot be made." So each half keeps its own rules, and a move with one end missing does neither.
 *
 * "Triggering Condition" (p. 45) and "Response" (p. 38): one move is one occurrence that heals and deals damage, so the
 * responses to both halves share one window, after both (rulings Dec 8, 2023, 126; Jan 11, 2024, 137).
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, RuleSpec } from "./abilities.js";
import type { Command, Payment } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { getInstance, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility, type StubAbility } from "./testing/abilities.js";
import { driveSession, runCommandsPicking } from "./testing/drive.js";
import { stubAlly, stubEvent, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCard, TREACHERY } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";
import { choiceExclusions } from "./why-not.js";

const n = (value: number) => ({ kind: "const", value }) as const;
const you = { kind: "controller" } as const;
const HERO: TargetRef = { kind: "identityOf", player: you };
const VILLAIN: TargetRef = { kind: "villain" };
const SELF: TargetRef = { kind: "self" };
const slot = (name: string): TargetRef => ({ kind: "slot", slot: name });
const pickCharacter = (name: string): EffectSpec => ({
  kind: "chooseTarget",
  slot: name,
  chooser: you,
  query: { categories: ["character"] },
});
const move = (from: TargetRef, to: TargetRef, amount?: number): EffectSpec => ({
  kind: "moveDamage",
  moveDamageFrom: from,
  target: to,
  ...(amount !== undefined ? { amount: n(amount) } : {}),
  bind: "moved",
});
/** `amount` of the var, as counters on the ability's own card, so a test can read it. */
const note = (counterType: string, name: string): EffectSpec => ({
  kind: "addCounters",
  target: SELF,
  counterType,
  amount: { kind: "var", name },
});
const ability = (id: string, trigger: AbilityDefinition["trigger"], effects: readonly EffectSpec[]): StubAbility =>
  stubAbility(id, { trigger, effects });
const card = (id: string, effects: readonly EffectSpec[]) => {
  const use = ability(`${id}.action`, { kind: "action" }, effects);
  return { use, card: stubSupport({ id, cost: 0, abilities: [use.ref] }) };
};
const rule = (id: string, ...rules: RuleSpec[]) => {
  const constant = ability(`${id}.constant`, { kind: "constant", rules }, []);
  return { use: constant, card: stubSupport({ id, cost: 0, abilities: [constant.ref] }) };
};

/** "Move 2 damage from your identity to the villain." */
const GIVE = card("give", [move(HERO, VILLAIN, 2), note("moved", "moved.amount"), note("taken", "moved.dealt.amount")]);
/** "Move all damage from your identity to the villain." */
const DUMP = card("dump", [move(HERO, VILLAIN)]);
/** "Move 1 damage from one character to another." */
const SWITCH = card("switch", [pickCharacter("from"), pickCharacter("to"), move(slot("from"), slot("to"), 1)]);
/** "Move 2 damage from your identity to the villain. Draw 1 card." */
const GIVE_AND_DRAW = card("givedraw", [move(HERO, VILLAIN, 2), { kind: "draw", player: you, amount: n(1) }]);
const NO_HEAL = rule("noheal", { kind: "cannotBeHealed", target: { categories: ["identity"] } });
const NO_DAMAGE = rule("nodamage", { kind: "cannotTakeDamage", target: { categories: ["villain"] } });
/**
 * "Forced Response: After a character is healed / dealt damage, place 1 counter here", one each, to see what is heard.
 */
const HEAR_HEAL = ability(
  "ear.heal",
  { kind: "response", forced: true, on: { on: "healDamage", playerIs: "controller" } },
  [{ kind: "addCounters", target: SELF, counterType: "heals", amount: n(1) }],
);
const HEAR_DAMAGE = ability("ear.damage", { kind: "response", forced: true, on: { on: "dealDamage" } }, [
  { kind: "addCounters", target: SELF, counterType: "hits", amount: n(1) },
]);
/** "Response: After a character is healed, place 1 counter here for each damage on the villain", optional. */
const SEE_VILLAIN = ability(
  "seer.heal",
  { kind: "response", forced: false, on: { on: "healDamage", playerIs: "controller" } },
  [{ kind: "addCounters", target: SELF, counterType: "seen", amount: { kind: "damage", of: VILLAIN } }],
);
const SEER = stubSupport({ id: "seer", cost: 0, abilities: [SEE_VILLAIN.ref] });
/** "Forced Interrupt: When a character would be healed", then `effect`. */
const whenHealed = (id: string, effect: EffectSpec) => {
  const use = ability(`${id}.interrupt`, { kind: "interrupt", forced: true, on: { on: "healDamage" } }, [effect]);
  return { use, card: stubSupport({ id, cost: 0, abilities: [use.ref] }) };
};
const MORE = whenHealed("more", { kind: "increaseAmount", amount: n(2) });
const STOP = whenHealed("stop", { kind: "cancelTriggeringEvent" });
/** "Forced Interrupt: When a character would be healed, heal 1 damage from your identity. (Limit once per round.)" */
const DRAIN = (() => {
  const use = stubAbility("drain.interrupt", {
    trigger: { kind: "interrupt", forced: true, on: { on: "healDamage" } },
    limit: { count: 1, period: "round" },
    effects: [{ kind: "heal", target: HERO, amount: n(1) }],
  });
  return { use, card: stubSupport({ id: "drain", cost: 0, abilities: [use.ref] }) };
})();
const LEAVE = whenHealed("leave", {
  kind: "discardFromPlay",
  target: { kind: "each", query: { categories: ["ally"] } },
});
const EAR = stubSupport({ id: "ear", cost: 0, abilities: [HEAR_HEAL.ref, HEAR_DAMAGE.ref] });
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 2 });

const PARTNER = stubAlly({ id: "partner", cost: 0, atk: 1, thw: 1, hp: 2 });

const draw: EffectSpec = { kind: "draw", player: you, amount: n(1) };
/** "Draw 1 card. Move 2 damage from your identity to the villain. Then, place 1 counter here." */
const THEN = card("then", [
  draw,
  move(HERO, VILLAIN, 2),
  { kind: "then", effects: [{ kind: "addCounters", target: SELF, counterType: "then", amount: n(1) }] },
]);
/** "Move 2 damage from your identity to an ally. Then, place 1 counter here." */
const TO_ALLY = card("toally", [
  { kind: "chooseTarget", slot: "to", chooser: you, query: { categories: ["ally"] } },
  move(HERO, slot("to"), 2),
  { kind: "then", effects: [{ kind: "addCounters", target: SELF, counterType: "then", amount: n(1) }] },
]);
/** "Move 1 damage from one friendly character to another": the destination is chosen first. */
const friendly = (name: string): EffectSpec => ({
  kind: "chooseTarget",
  slot: name,
  chooser: you,
  query: { categories: ["identity", "ally"] },
});
const SHARE = card("share", [friendly("to"), friendly("from"), move(slot("from"), slot("to"), 1)]);
const SHARE_FROM = card("sharefrom", [friendly("from"), friendly("to"), move(slot("from"), slot("to"), 1)]);
/** "Choose one: move 1 damage from one friendly character to another, or draw 1 card." */
const OPTION = card("option", [
  {
    kind: "chooseOne",
    chooser: you,
    options: [
      { label: "Move", effects: [friendly("from"), friendly("to"), move(slot("from"), slot("to"), 1)] },
      { label: "Draw", effects: [draw] },
    ],
  },
]);
/** "Choose one: move 1 damage from your identity to an ally, or to the villain", both options using slot "to". */
const SAME_SLOT = card("sameslot", [
  {
    kind: "chooseOne",
    chooser: you,
    options: (["ally", "villain"] as const).map((category) => ({
      label: category,
      effects: [
        friendly("from"),
        { kind: "chooseTarget", slot: "to", chooser: you, query: { categories: [category] } } as EffectSpec,
        move(slot("from"), slot("to"), 1),
      ],
    })),
  },
]);
/** "Move 1 damage from a friendly character to an enemy", written twice with the same slots. */
const enemyTo: EffectSpec = { kind: "chooseTarget", slot: "to", chooser: you, query: { categories: ["villain"] } };
const TWICE = card("twice", [
  friendly("from"),
  { kind: "chooseTarget", slot: "to", chooser: you, query: { categories: ["ally"] } },
  move(slot("from"), slot("to"), 1),
  friendly("from"),
  enemyTo,
  move(slot("from"), slot("to"), 1),
]);
/** "Choose the villain. Deal 2 damage to your identity. Move 2 damage from it to that enemy." */
const HURT_FIRST = card("hurtfirst", [
  enemyTo,
  { kind: "dealDamage", target: HERO, amount: n(2) },
  move(HERO, slot("to"), 2),
]);
/** "Choose an ally. Deal 1 damage to each ally. Move 1 damage from that ally to the villain." */
const HURT_SOURCE = card("hurtsource", [
  { kind: "chooseTarget", slot: "from", chooser: you, query: { categories: ["ally"] } },
  { kind: "dealDamage", target: { kind: "each", query: { categories: ["ally"] } }, amount: n(1) },
  move(slot("from"), VILLAIN, 1),
]);
/** "Choose the villain. Assign 2 damage among your identity. Move 2 damage from it to that enemy." */
const ASSIGN_FIRST = card("assignfirst", [
  enemyTo,
  { kind: "assignDamage", amount: n(2), among: { categories: ["identity"] }, chooser: you },
  move(HERO, slot("to"), 2),
]);
/** "Take 1 damage → move 1 damage from your identity to the villain", as a cost and as leading cost effects. */
const costed = (id: string, more: Partial<AbilityDefinition>, effects: readonly EffectSpec[]) => {
  const use = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects, ...more });
  return { use, card: stubSupport({ id, cost: 0, abilities: [use.ref] }) };
};
const PAID_IN_DAMAGE = costed("paidindamage", { cost: { damageSelf: 1 } }, [move(HERO, VILLAIN, 1)]);
const PAID_BY_EFFECT = costed("paidbyeffect", { costEffects: 1 }, [
  { kind: "dealDamage", target: HERO, amount: n(1) },
  move(HERO, VILLAIN, 1),
]);
/** "Exhaust this card → move 1 damage from your identity to the villain." */
const PAID_BY_EXHAUST = costed("paidbyexhaust", { cost: { exhaustSelf: true } }, [move(HERO, VILLAIN, 1)]);
/** "Spend 1 resource → move 1 damage from your identity to the villain", and an event that costs 1 to do the same. */
const PAID_IN_RESOURCES = costed("paidinresources", { cost: { resources: 1 } }, [move(HERO, VILLAIN, 1)]);
const costing = (id: string, cost: number) => {
  const use = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects: [move(HERO, VILLAIN, 1)] });
  return { use, card: stubEvent({ id, cost, abilities: [use.ref] }) };
};
const COSTS_ONE = costing("costsone", 1);
const COSTS_NOTHING = costing("costsnothing", 0);
/** "Resource: Take 1 damage → generate a [wild] resource" (the shape of Grim Resolve, 43010). */
const GRIM = (() => {
  const use = stubAbility("grim.resource", {
    trigger: { kind: "resource" },
    cost: { damageSelf: 1 },
    generates: 1,
    effects: [],
  });
  return { use, card: stubSupport({ id: "grim", cost: 0, abilities: [use.ref] }) };
})();
/** "Exhaust an ally → move 1 damage from that ally to the villain." */
const exhaustAlly = {
  cost: { exhaustCards: { slot: "a", query: { categories: ["ally"], controller: "you" }, min: 1, max: 1 } },
} as const;
const EXHAUST_ALLY = costed("exhaustally", exhaustAlly, [move(slot("a"), VILLAIN, 1)]);
const EXHAUST_AND_DRAW = costed("exhaustanddraw", exhaustAlly, [move(slot("a"), VILLAIN, 1), draw]);
/** "Exhaust an ally → choose one: move 1 damage from that ally to the villain, or draw 1 card." */
const EXHAUST_OR_DRAW = costed("exhaustordraw", exhaustAlly, [
  {
    kind: "chooseOne",
    chooser: you,
    options: [
      { label: "Move", effects: [move(slot("a"), VILLAIN, 1)] },
      { label: "Draw", effects: [draw] },
    ],
  },
]);
/** "Response: After your identity is healed, exhaust an ally → move 1 damage from that ally to your identity." */
const healed = {
  trigger: { kind: "response", forced: false, on: { on: "healDamage", playerIs: "controller" } },
} as const;
const EVENT_TARGET: TargetRef = { kind: "eventTarget" };
const EXHAUST_AFTER = costed("exhaustafter", { ...exhaustAlly, ...healed }, [move(slot("a"), EVENT_TARGET, 1)]);
/** The same, with "If your identity was healed, draw 1 card" after it. */
const EXHAUST_AFTER_IF = costed("exhaustafterif", { ...exhaustAlly, ...healed }, [
  move(slot("a"), EVENT_TARGET, 1),
  { kind: "if", condition: { kind: "eventKindIs", event: "healDamage" }, then: [draw] },
]);
/** "Response: After you attack, exhaust an ally → if that attack used ATK, move 1 damage from that ally to the villain." */
const attacked = {
  trigger: { kind: "response", forced: false, on: { on: "attack", playerIs: "controller" } },
} as const;
const EXHAUST_AFTER_ATTACK = costed("exhaustafterattack", { ...exhaustAlly, ...attacked }, [
  { kind: "if", condition: { kind: "attackUsedAtk" }, then: [move(slot("a"), VILLAIN, 1)] },
]);
/** "Choose a friendly character. If a support is in play, move 1 damage from it to the villain." */
const SHARE_IF = card("shareif", [
  friendly("from"),
  {
    kind: "if",
    condition: { kind: "exists", query: { categories: ["support"] } },
    then: [move(slot("from"), VILLAIN, 1)],
  },
]);
/** "Move 2 damage from your identity to the villain", twice, then what the second one reports. */
const GIVE_TWICE = card("givetwice", [
  move(HERO, VILLAIN, 2),
  move(HERO, VILLAIN, 2),
  note("made", "moved.made"),
  note("moved", "moved.amount"),
  note("taken", "moved.dealt.amount"),
]);
const GIVE_TWICE_ONLY = card("givetwiceonly", [move(HERO, VILLAIN, 1), move(HERO, VILLAIN, 1)]);
/** "Choose the villain. Play a card from your hand. Move 1 damage from your identity to that enemy." */
const PLAY_FIRST = card("playfirst", [enemyTo, { kind: "playFromHand", player: you }, move(HERO, slot("to"), 1)]);
/** "Choose your identity. Put an ally from your discard pile into play. Move 1 damage from the first to an ally." */
const ARRIVAL = card("arrival", [
  { kind: "chooseTarget", slot: "from", chooser: you, query: { categories: ["identity"] } },
  {
    kind: "chooseCards",
    slot: "ally",
    chooser: you,
    from: { kind: "zone", zone: "discard", player: you, filter: { categories: ["ally"] } },
    min: 1,
    max: 1,
  },
  { kind: "putIntoPlay", card: slot("ally"), controller: you },
  { kind: "chooseTarget", slot: "to", chooser: you, query: { categories: ["ally"] } },
  move(slot("from"), slot("to"), 1),
]);
/** "(attack): Move 1 damage from your identity to the villain / an enemy": the move as an attack's damage. */
const attackMove = (from: TargetRef, to: TargetRef): EffectSpec => ({
  kind: "attack",
  target: to,
  amount: n(1),
  moveDamageFrom: from,
});
const attackCard = (id: string, effects: readonly EffectSpec[]) => {
  const use = stubAbility(`${id}.action`, { trigger: { kind: "action" }, label: ["attack"], effects });
  return { use, card: stubSupport({ id, cost: 0, abilities: [use.ref] }) };
};
const ATTACK_FIXED = attackCard("attackfixed", [attackMove(HERO, VILLAIN)]);
const ATTACK_CHOSEN = attackCard("attackchosen", [enemyTo, attackMove(HERO, slot("to"))]);
const ATTACK_TWICE = attackCard("attacktwice", [attackMove(HERO, VILLAIN), attackMove(HERO, VILLAIN)]);
/** The source is chosen: "(attack): Move 1 damage from a friendly character to the villain." */
const ATTACK_FROM = attackCard("attackfrom", [friendly("from"), attackMove(slot("from"), VILLAIN)]);
/** "Move 1 damage from your identity to a minion" that names its minion instead of choosing it. */
const NOBODY = card("nobody", [move(HERO, { kind: "each", query: { categories: ["minion"] } }, 1)]);

const SUPPORTS = [
  GIVE,
  DUMP,
  SWITCH,
  GIVE_AND_DRAW,
  NO_HEAL,
  NO_DAMAGE,
  MORE,
  STOP,
  LEAVE,
  THEN,
  TO_ALLY,
  SHARE,
  SHARE_FROM,
  OPTION,
  NOBODY,
  SAME_SLOT,
  TWICE,
  HURT_FIRST,
  HURT_SOURCE,
  ASSIGN_FIRST,
  ATTACK_FIXED,
  ATTACK_CHOSEN,
  ATTACK_FROM,
  ATTACK_TWICE,
  PAID_IN_DAMAGE,
  PAID_BY_EFFECT,
  PAID_BY_EXHAUST,
  PAID_IN_RESOURCES,
  COSTS_ONE,
  COSTS_NOTHING,
  GRIM,
  DRAIN,
  EXHAUST_ALLY,
  EXHAUST_AND_DRAW,
  EXHAUST_OR_DRAW,
  EXHAUST_AFTER,
  EXHAUST_AFTER_IF,
  EXHAUST_AFTER_ATTACK,
  SHARE_IF,
  GIVE_TWICE,
  GIVE_TWICE_ONLY,
  PLAY_FIRST,
  ARRIVAL,
];
const CARDS = [...SUPPORTS.map((entry) => entry.card), EAR, SEER, BUDDY, PARTNER];
const deps = depsOf(...SUPPORTS.map((entry) => entry.use), HEAR_HEAL, HEAR_DAMAGE, SEE_VILLAIN);

const change = (state: GameState, id: InstanceId, patch: object): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...patch } },
});
const hero = (state: GameState) => mustPlayer(state, P1).identity.instanceId;
const villain = (state: GameState) => state.villains[0]!.instanceId;
const damage = (state: GameState, id: InstanceId) => mustInstance(state, id).damage;

/** P1's first turn, their identity holding `damaged`, with these cards in play; `ids` in the same order. */
function table(damaged: number, ...cards: readonly { readonly id: (typeof EAR)["id"] }[]) {
  let state = gameAtFirstTurn({
    cards: CARDS,
    deps,
    deck: CARDS.map((entry) => entry.id),
    encounter: copiesOf(TREACHERY.id, 30),
  });
  const ids = cards.map((entry) => {
    const placed = playerCardIntoPlay(state, entry.id);
    state = placed.state;
    return placed.id;
  });
  return { state: change(state, hero(state), { damage: damaged }), ids };
}
const using = (id: InstanceId, use: StubAbility): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: id,
  abilityId: use.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
  payment: [],
});
/** Uses the ability, and checks the log replays to the same state: the wait between the halves is in the state. */
function run(state: GameState, id: InstanceId, use: StubAbility) {
  const driven = driveSession(startSession(state), deps, [using(id, use)]);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}
function offered(state: GameState, id: InstanceId): boolean {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error("not P1's turn");
  return actions.legal.some((a) => a.action.kind === "useAbility" && a.action.instanceId === id);
}

describe("moveDamage: healed off one character, dealt to the other", () => {
  it("moves the amount, each half heard once, the heal credited to the player using the card", () => {
    const { state, ids } = table(5, GIVE.card, EAR);
    const after = run(state, ids[0]!, GIVE.use);
    expect([damage(after.state, hero(state)), damage(after.state, villain(state))]).toEqual([3, 2]);
    expect(mustInstance(after.state, ids[1]!).counters).toMatchObject({ heals: 1, hits: 1 });
    expect(
      after.events.flatMap((e) => (e.type === "damageHealed" || e.type === "damageDealt" ? [e.type] : [])),
    ).toEqual(["damageHealed", "damageDealt"]);
    // Read back through `bind`.
    expect(mustInstance(after.state, ids[0]!).counters).toMatchObject({ moved: 2, taken: 2 });
  });

  it("a move that is not made reports 0, whatever an earlier one with the same bind moved", () => {
    const { state, ids } = table(2, GIVE_TWICE.card);
    const after = run(state, ids[0]!, GIVE_TWICE.use).state;
    expect([damage(after, hero(after)), damage(after, villain(after))]).toEqual([0, 2]);
    const { counters } = mustInstance(after, ids[0]!);
    expect([counters["made"] ?? 0, counters["moved"] ?? 0, counters["taken"] ?? 0]).toEqual([0, 0, 0]);
  });

  it("moves no more than the damage there, and all of it with no amount", () => {
    const one = table(1, GIVE.card);
    const capped = run(one.state, one.ids[0]!, GIVE.use).state;
    expect([damage(capped, hero(capped)), damage(capped, villain(capped))]).toEqual([0, 1]);
    const all = table(7, DUMP.card);
    const dumped = run(all.state, all.ids[0]!, DUMP.use).state;
    expect([damage(dumped, hero(dumped)), damage(dumped, villain(dumped))]).toEqual([0, 7]);
  });

  it("a tough status card on the target is discarded for the damage, which is healed off the source all the same", () => {
    const { state, ids } = table(5, GIVE.card);
    const tough = change(state, villain(state), {
      statuses: { ...mustInstance(state, villain(state)).statuses, tough: 1 },
    });
    const after = run(tough, ids[0]!, GIVE.use).state;
    expect([damage(after, hero(after)), damage(after, villain(after))]).toEqual([3, 0]);
    expect(mustInstance(after, villain(after)).statuses.tough).toBe(0);
    expect(mustInstance(after, ids[0]!).counters).toMatchObject({ moved: 2 });
    expect(mustInstance(after, ids[0]!).counters["taken"] ?? 0).toBe(0);
  });

  it("the moved damage can defeat the character it reaches", () => {
    const { state, ids } = table(1, SWITCH.card, BUDDY);
    const hurt = change(state, ids[1]!, { damage: 1 });
    const answers = [hero(hurt), ids[1]!];
    const after = runCommandsPicking(
      hurt,
      deps,
      (s) => (s.pendingChoice?.prompt.kind === "chooseTarget" ? [answers.shift()!] : defaultPick(s)),
      using(ids[0]!, SWITCH.use),
    ).state;
    expect(damage(after, hero(after))).toBe(0);
    expect(mustPlayer(after, P1).discard).toContain(ids[1]!);
    expect(getInstance(after, ids[1]!)?.damage ?? 0).toBe(0);
  });
});

describe("moveDamage: one occurrence, one response window after both halves", () => {
  it("a response to the heal finds the damage already on the villain, and shares the window of the damage's", () => {
    const { state, ids } = table(5, GIVE.card, SEER, EAR);
    let windows = 0;
    const after = runCommandsPicking(
      state,
      deps,
      (s) => {
        const options = (s.pendingChoice?.options ?? []).filter((o) => o.optionId.includes("seer.heal"));
        if (options.length === 0) return defaultPick(s);
        windows += 1;
        return [options[0]!.optionId];
      },
      using(ids[0]!, GIVE.use),
    );
    expect(mustInstance(after.state, ids[1]!).counters).toMatchObject({ seen: 2 });
    expect(mustInstance(after.state, ids[2]!).counters).toMatchObject({ heals: 1, hits: 1 });
    expect(windows).toBe(1);
    // Every opening (forced and optional tiers) lists both halves.
    const opened = after.events.flatMap((e) =>
      e.type === "windowOpened" && e.timing === "response"
        ? [[...(e.alsoEvents ?? []), e.event].map((condition) => condition.kind)]
        : [],
    );
    expect(opened.length).toBeGreaterThan(0);
    for (const conditions of opened) expect(conditions).toEqual(["healDamage", "dealDamage"]);
  });

  it("the destination leaves play during the heal: the heal stands, no damage is dealt, and a 'then' is skipped", () => {
    const { state, ids } = table(5, TO_ALLY.card, LEAVE.card, BUDDY);
    const after = run(state, ids[0]!, TO_ALLY.use);
    expect(mustPlayer(after.state, P1).discard).toContain(ids[2]!);
    expect(damage(after.state, hero(after.state))).toBe(3);
    expect(after.events.some((e) => e.type === "damageDealt")).toBe(false);
    expect(mustInstance(after.state, ids[0]!).counters["then"] ?? 0).toBe(0);
  });

  it("an increased heal heals more, and moves no more than the effect asked", () => {
    const { state, ids } = table(5, GIVE.card, MORE.card);
    const after = run(state, ids[0]!, GIVE.use).state;
    expect([damage(after, hero(after)), damage(after, villain(after))]).toEqual([1, 2]);
    expect(mustInstance(after, ids[0]!).counters).toMatchObject({ moved: 2, taken: 2 });
  });
});

describe("moveDamage before a 'then' (RRG 1.8 p. 44)", () => {
  const thens = (damaged: number, ...others: readonly { readonly id: (typeof EAR)["id"] }[]) => {
    const { state, ids } = table(damaged, THEN.card, ...others);
    const { state: after, events } = run(state, ids[0]!, THEN.use);
    return {
      then: mustInstance(after, ids[0]!).counters["then"] ?? 0,
      causes: events.flatMap((e) => (e.type === "preThenUnresolved" ? [e.cause] : [])),
      damage: [damage(after, hero(after)), damage(after, villain(after))],
    };
  };
  it("the move made in full: it resolves", () => {
    expect(thens(3)).toEqual({ then: 1, causes: [], damage: [1, 2] });
  });
  it.each([
    ["no damage to move", 0, [], [0, 0]],
    ["less there than the text moves", 1, [], [0, 1]],
    ["a source that cannot be healed", 3, [NO_HEAL.card], [3, 0]],
    ["a target that cannot take damage", 3, [NO_DAMAGE.card], [3, 0]],
    ["the heal cancelled", 3, [STOP.card], [3, 0]],
    ["the heal left with less to take", 2, [DRAIN.card], [0, 1]],
  ] as const)("%s: it is skipped", (_why, damaged, others, left) => {
    expect(thens(damaged, ...others)).toEqual({ then: 0, causes: ["moveNotCompleted"], damage: left });
  });
});

describe("moveDamage with no valid source or destination is not made", () => {
  const refused = (state: GameState, id: InstanceId, use: StubAbility) => {
    expect(offered(state, id)).toBe(false);
    const result = applyCommand(state, using(id, use), deps);
    expect(result.ok ? null : result.error.code).toBe("no_valid_target");
  };

  it("no damage on the source, a source that cannot be healed, a target that cannot take damage: not offered", () => {
    const control = table(3, GIVE.card);
    expect(offered(control.state, control.ids[0]!)).toBe(true);
    const unhurt = table(0, GIVE.card);
    refused(unhurt.state, unhurt.ids[0]!, GIVE.use);
    const unhealable = table(3, GIVE.card, NO_HEAL.card);
    refused(unhealable.state, unhealable.ids[0]!, GIVE.use);
    const immune = table(3, GIVE.card, NO_DAMAGE.card);
    refused(immune.state, immune.ids[0]!, GIVE.use);
  });

  it("beside another effect the ability resolves, and neither half of the move happens", () => {
    for (const bar of [NO_HEAL, NO_DAMAGE]) {
      const { state, ids } = table(3, GIVE_AND_DRAW.card, bar.card);
      const hand = mustPlayer(state, P1).hand.length;
      const after = run(state, ids[0]!, GIVE_AND_DRAW.use).state;
      expect([damage(after, hero(after)), damage(after, villain(after))]).toEqual([3, 0]);
      expect(mustPlayer(after, P1).hand).toHaveLength(hand + 1);
    }
  });

  it("'from one character to another' offers only damaged characters, then only other ones", () => {
    const { state, ids } = table(2, SWITCH.card, BUDDY);
    const opened = applyCommand(state, using(ids[0]!, SWITCH.use), deps);
    if (!opened.ok) throw new Error(opened.error.message);
    const first = opened.state.pendingChoice!;
    expect(first.options.map((o) => o.optionId)).toEqual([hero(state)]);
    const next = applyCommand(
      opened.state,
      { type: "resolveChoice", playerId: P1, choiceId: first.choiceId, selectedOptionIds: [hero(state)] },
      deps,
    );
    if (!next.ok) throw new Error(next.error.message);
    expect(next.state.pendingChoice!.options.map((o) => o.optionId).sort()).toEqual([ids[1]!, villain(state)].sort());
  });

  it("only one friendly character, damaged: it is its own only partner, so neither order of choosing is offered", () => {
    for (const shared of [SHARE, SHARE_FROM]) {
      const alone = table(2, shared.card);
      refused(alone.state, alone.ids[0]!, shared.use);
      const two = table(2, shared.card, BUDDY);
      expect(offered(two.state, two.ids[0]!)).toBe(true);
    }
  });

  it("choosing the destination first offers only a character with another to take the damage from", () => {
    const { state, ids } = table(2, SHARE.card, BUDDY);
    const opened = applyCommand(state, using(ids[0]!, SHARE.use), deps);
    if (!opened.ok) throw new Error(opened.error.message);
    expect(opened.state.pendingChoice!.options.map((o) => o.optionId)).toEqual([ids[1]!]);
  });

  it("a 'choose one' option with no pair is not available", () => {
    const { state, ids } = table(2, OPTION.card);
    const alone = run(state, ids[0]!, OPTION.use);
    expect(alone.events).toContainEqual(expect.objectContaining({ type: "optionChosen", label: "Draw" }));
    expect(damage(alone.state, hero(alone.state))).toBe(2);
  });

  it("a fixed end that names nobody in play: not offered", () => {
    const { state, ids } = table(2, NOBODY.card);
    refused(state, ids[0]!, NOBODY.use);
  });

  it("two options using one slot name are each judged by their own choice", () => {
    const { state, ids } = table(2, SAME_SLOT.card);
    expect(offered(state, ids[0]!)).toBe(true);
    const after = run(state, ids[0]!, SAME_SLOT.use);
    expect(after.events).toContainEqual(expect.objectContaining({ type: "optionChosen", label: "villain" }));
    expect([damage(after.state, hero(after.state)), damage(after.state, villain(after.state))]).toEqual([1, 1]);
  });

  it("a slot chosen again is judged by its new choice, not by what it held", () => {
    // The first move takes the identity's only damage to the ally, so the second can only come from the ally.
    const { state, ids } = table(1, TWICE.card, BUDDY);
    const after = run(state, ids[0]!, TWICE.use).state;
    expect([hero(after), ids[1]!, villain(after)].map((id) => damage(after, id))).toEqual([0, 0, 1]);
  });

  it("an effect before the move that damages its source: the source is offered undamaged, and the move made", () => {
    const { state, ids } = table(0, HURT_SOURCE.card, BUDDY);
    const after = run(state, ids[0]!, HURT_SOURCE.use).state;
    expect([damage(after, ids[1]!), damage(after, villain(after))]).toEqual([0, 1]);
  });

  it("assigned damage counts as an effect that may damage the source", () => {
    const { state, ids } = table(0, ASSIGN_FIRST.card);
    const after = run(state, ids[0]!, ASSIGN_FIRST.use).state;
    expect([damage(after, hero(after)), damage(after, villain(after))]).toEqual([0, 2]);
  });

  it("a cost that damages the source: the move is offered with an undamaged source, and made once it is paid", () => {
    for (const shape of [PAID_IN_DAMAGE, PAID_BY_EFFECT]) {
      const { state, ids } = table(0, shape.card);
      expect(offered(state, ids[0]!)).toBe(true);
      const after = run(state, ids[0]!, shape.use).state;
      expect([damage(after, hero(after)), damage(after, villain(after))]).toEqual([0, 1]);
    }
    // A cost that changes no damage leaves the move as impossible as it is now (RRG 1.8 "Cost", p. 13).
    const { state, ids } = table(0, PAID_BY_EXHAUST.card);
    refused(state, ids[0]!, PAID_BY_EXHAUST.use);
  });

  it("a cost in resources, the played card's own included, leaves the move open: what pays may damage the source", () => {
    const { state, ids } = table(0, PAID_IN_RESOURCES.card, GRIM.card);
    expect(offered(state, ids[0]!)).toBe(true);
    const pay: Command = {
      ...(using(ids[0]!, PAID_IN_RESOURCES.use) as Extract<Command, { type: "useAbility" }>),
      payment: [{ ability: { instanceId: ids[1]!, abilityId: GRIM.use.ref.id } } as unknown as Payment],
    };
    const after = driveSession(startSession(state), deps, [pay]).session.state;
    expect([damage(after, hero(after)), damage(after, villain(after))]).toEqual([0, 1]);
    const playable = (event: { readonly card: { readonly id: (typeof EAR)["id"] } }) => {
      const given = giveCard(table(0).state, P1, event.card.id);
      const actions = legalActions(given.state, P1, deps);
      if (actions.kind !== "turn") throw new Error("not P1's turn");
      return actions.legal.some((a) => a.action.kind === "playCard" && a.action.instanceId === given.id);
    };
    expect([playable(COSTS_ONE), playable(COSTS_NOTHING)]).toEqual([true, false]);
  });

  it("a cost's pick takes only who can pay it, and of those only who the move can be made from", () => {
    const { state, ids } = table(2, EXHAUST_ALLY.card, BUDDY, PARTNER);
    const spent = change(state, ids[1]!, { damage: 1, exhausted: true });
    refused(spent, ids[0]!, EXHAUST_ALLY.use);
    const ready = change(state, ids[1]!, { damage: 1 });
    const picking = (ally: InstanceId): Command =>
      ({ ...using(ids[0]!, EXHAUST_ALLY.use), costChoices: { a: [ally] } }) as Command;
    expect(applyCommand(ready, picking(ids[2]!), deps).ok).toBe(false);
    expect(applyCommand(ready, picking(ids[1]!), deps).ok).toBe(true);
    // With something else it can do, the ability can be paid for with an ally the damage cannot leave.
    for (const shape of [EXHAUST_AND_DRAW, EXHAUST_OR_DRAW]) {
      const other = table(2, shape.card, BUDDY, PARTNER);
      const paying = { ...using(other.ids[0]!, shape.use), costChoices: { a: [other.ids[2]!] } } as Command;
      expect(applyCommand(change(other.state, other.ids[1]!, { damage: 1 }), paying, deps).ok).toBe(true);
      expect(offered(change(other.state, other.ids[1]!, { damage: 1, exhausted: true }), other.ids[0]!)).toBe(true);
    }
  });

  it("a response's cost leaves out an ally the damage cannot leave, its other end being read from the event", () => {
    const paying = (shape: typeof EXHAUST_AFTER, trigger?: (state: GameState) => Command) => {
      const { state, ids } = table(2, GIVE.card, shape.card, BUDDY, PARTNER);
      const allies = ids.slice(2);
      let asked: readonly InstanceId[] = [];
      const pick = (at: GameState) => {
        const { prompt, options } = at.pendingChoice!;
        const all = options.map((option) => option.optionId);
        if (prompt.kind === "chooseCostCards") asked = allies.filter((id) => all.some((option) => option.includes(id)));
        return prompt.kind === "chooseTriggers" ? all : defaultPick(at);
      };
      const damagedAlly = change(state, allies[0]!, { damage: 1 });
      const players = state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } }));
      const hurt = { ...damagedAlly, players };
      const after = runCommandsPicking(hurt, deps, pick, trigger?.(hurt) ?? using(ids[0]!, GIVE.use)).state;
      return { asked: asked.length, exhausted: allies.map((id) => mustInstance(after, id).exhausted) };
    };
    // One ally can pay, so nobody is asked which.
    expect(paying(EXHAUST_AFTER)).toEqual({ asked: 0, exhausted: [true, false] });
    expect(paying(EXHAUST_AFTER_IF).asked).toBe(2);
    // A condition that reads the event is not known either, so the move inside it is judged.
    const attack = (state: GameState): Command => ({
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: hero(state),
      targetInstanceId: villain(state),
    });
    expect(paying(EXHAUST_AFTER_ATTACK, attack)).toEqual({ asked: 0, exhausted: [true, false] });
  });

  it("a source picked as the cost is judged by who can be picked", () => {
    const { state, ids } = table(2, EXHAUST_ALLY.card, BUDDY);
    refused(state, ids[0]!, EXHAUST_ALLY.use);
    expect(offered(change(state, ids[1]!, { damage: 1 }), ids[0]!)).toBe(true);
  });

  it("a character left out of the choice says why", () => {
    const reasons = (
      damaged: number,
      use: (typeof SUPPORTS)[number],
      ...others: { readonly id: (typeof EAR)["id"] }[]
    ) => {
      const { state, ids } = table(damaged, use.card, ...others);
      const hurt = others.includes(BUDDY) ? change(state, ids[ids.length - 1]!, { damage: 1 }) : state;
      const opened = applyCommand(hurt, using(ids[0]!, use.use), deps);
      if (!opened.ok) throw new Error(opened.error.message);
      return choiceExclusions(opened.state, deps).find((left) => left.instanceId === hero(state))?.reason;
    };
    expect(reasons(0, SHARE_FROM, BUDDY)).toBe("notDamaged");
    expect(reasons(2, SHARE_FROM, NO_HEAL.card, BUDDY)).toBe("cannotMoveDamage");
    // The move inside a branch too.
    expect(reasons(0, SHARE_IF, BUDDY)).toBe("notDamaged");
    // Control: a damaged identity that can be healed is offered, so nothing is said of it.
    expect(reasons(2, SHARE_FROM, BUDDY)).toBeUndefined();
  });

  it("two moves in a row from an undamaged source: neither can be made, so the ability is not offered", () => {
    for (const shape of [GIVE_TWICE_ONLY, ATTACK_TWICE]) {
      const unhurt = table(0, shape.card);
      refused(unhurt.state, unhurt.ids[0]!, shape.use);
      const hurt = table(2, shape.card);
      expect(offered(hurt.state, hurt.ids[0]!)).toBe(true);
    }
  });

  it("an effect that may play another card, or bring the other end into play, leaves the choice before it open", () => {
    const first = table(0, PLAY_FIRST.card);
    const played = run(first.state, first.ids[0]!, PLAY_FIRST.use);
    expect(played.events).toContainEqual(
      expect.objectContaining({ type: "targetChosen", slot: "to", instanceIds: [villain(first.state)] }),
    );
    const { state, ids } = table(2, ARRIVAL.card);
    const player = mustPlayer(state, P1);
    const ally = [...player.deck, ...player.hand].find((id) => mustInstance(state, id).cardId === BUDDY.id)!;
    const discarded = {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        deck: p.deck.filter((id) => id !== ally),
        hand: p.hand.filter((id) => id !== ally),
        discard: [ally],
      })),
    };
    const after = run(discarded, ids[0]!, ARRIVAL.use).state;
    expect([damage(after, hero(after)), damage(after, ally)]).toEqual([1, 1]);
  });

  it("an '(attack)' that only moves damage is offered as moveDamage is: with a source to move it from", () => {
    for (const shape of [ATTACK_FIXED, ATTACK_CHOSEN, ATTACK_FROM]) {
      const hurt = table(1, shape.card);
      expect(offered(hurt.state, hurt.ids[0]!)).toBe(true);
      const unhurt = table(0, shape.card);
      refused(unhurt.state, unhurt.ids[0]!, shape.use);
      const unhealable = table(1, shape.card, NO_HEAL.card);
      refused(unhealable.state, unhealable.ids[0]!, shape.use);
      // A stunned hero's attempt discards the stunned card, whatever there is to move (RRG 1.8 "Stun", p. 41).
      const stunned = change(unhurt.state, hero(unhurt.state), {
        statuses: { ...mustInstance(unhurt.state, hero(unhurt.state)).statuses, stunned: 1 },
      });
      expect(offered(stunned, unhurt.ids[0]!)).toBe(true);
    }
  });

  it("an '(attack)' whose source is chosen offers only a character the damage can leave", () => {
    const { state, ids } = table(1, ATTACK_FROM.card, BUDDY);
    const opened = applyCommand(state, using(ids[0]!, ATTACK_FROM.use), deps);
    if (!opened.ok) throw new Error(opened.error.message);
    expect(opened.state.pendingChoice?.options.map((o) => o.optionId)).toEqual([hero(state)]);
  });

  it("an effect before the move that damages its source: the destination is still offered, and the move made", () => {
    const { state, ids } = table(0, HURT_FIRST.card);
    const after = run(state, ids[0]!, HURT_FIRST.use).state;
    expect([damage(after, hero(after)), damage(after, villain(after))]).toEqual([0, 2]);
  });
});
