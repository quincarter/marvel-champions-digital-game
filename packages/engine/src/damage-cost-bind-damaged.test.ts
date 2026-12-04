/**
 * `DamageCostPick.bindDamaged`: a "deal X damage to a character you control →" cost reports, to the ability's effects,
 * the characters that took its damage and how much they took (Twice the Genius, community pack `powerhouse-dh`: "If a
 * Genius was damaged this way, …").
 *
 * Sources: RRG 1.8 "Cost" (p. 14): dealing damage as a cost is paid even if some or all of it is prevented, so the
 * effects resolve either way and have to ask what was taken; "Initiating Abilities" (p. 24): costs are paid (step 5)
 * before the effects resolve, so the cost's damage, with its interrupts and responses, is over before the bind is read;
 * "Tough" (p. 44): a tough status card prevents the damage, so its character is not "damaged"; "Replacement Effect"
 * (p. 37) and "Prevent" (p. 35), with ruling #225 (Green Goblin, Aug 2024): a redirect replaces the cost's damage
 * event, so the picked character was not damaged; ruling November 14, 2024, #34 (Heroic Strike redirected to Bell
 * Tower): redirected damage is still the original effect's, so the character it reaches was "damaged this way".
 */

import type { AbilityId } from "@mc/content";
import { trait } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command, CostChoices } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubEvent, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const GENIUS_TRAIT = trait("Genius");
const def = (definition: AbilityDefinition) => definition;
const x = { kind: "var", name: "x" } as const;
const yourCharacters: TargetQuery = { categories: ["identity", "ally"], controller: "you" };
const counters = (counterType: string, amount: Extract<EffectSpec, { kind: "addCounters" }>["amount"]): EffectSpec => ({
  kind: "addCounters",
  target: { kind: "self" },
  counterType,
  amount,
});
/**
 * "Mark" counters for the damage taken; one "genius" counter if a Genius was damaged this way; one "hit" counter on each
 * character bound, so a test reads the instance ids the paid ability's frame held.
 */
const READ_HIT: EffectSpec[] = [
  counters("mark", { kind: "var", name: "hit.amount" }),
  {
    kind: "addCounters",
    target: { kind: "slot", slot: "hit" },
    counterType: "hit",
    amount: { kind: "const", value: 1 },
  },
  {
    kind: "if",
    condition: {
      kind: "refMatches",
      ref: { kind: "slot", slot: "hit" },
      query: { trait: GENIUS_TRAIT },
      anywhere: true,
    },
    then: [counters("genius", { kind: "const", value: 1 })],
  },
];

/** "Deal X damage to a character you control → …" (Twice the Genius's shape), with `bindDamaged`. */
const TWICE = stubAbility(
  "twice.action",
  def({
    trigger: { kind: "action" },
    cost: {
      chooseX: { min: 1, max: 3, bind: "x" },
      damageCards: { slot: "damaged", query: yourCharacters, min: 1, max: 1, amount: x, bindDamaged: "hit" },
    },
    effects: READ_HIT,
  }),
);
/** "Deal 1 damage to each of 2 characters you control → …": several picks, dealt as one damage group. */
const PAIR = stubAbility(
  "pair.action",
  def({
    trigger: { kind: "action" },
    cost: { damageCards: { slot: "damaged", query: yourCharacters, min: 2, max: 2, amount: 1, bindDamaged: "hit" } },
    effects: READ_HIT,
  }),
);
/** The same cost on an event card, whose `playCard` frame is the one paid for. */
const EVENT_TWICE = stubAbility(
  "event-twice.action",
  def({
    trigger: { kind: "action" },
    cost: { damageCards: { slot: "damaged", query: yourCharacters, min: 1, max: 1, amount: 2, bindDamaged: "hit" } },
    effects: [
      {
        kind: "if",
        condition: { kind: "refMatches", ref: { kind: "slot", slot: "hit" }, query: { trait: GENIUS_TRAIT } },
        then: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "var", name: "hit.amount" } }],
      },
    ],
  }),
);
/**
 * Brainstorm's redirect: "Forced Interrupt: When [this Genius] would take damage, deal that damage to your identity
 * instead." A replacement (RRG 1.8 "Replacement Effect", p. 37) dealt as the damage's own (`sourceFromEvent`).
 */
const REDIRECT = stubAbility(
  "redirect.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { trait: GENIUS_TRAIT } } },
    effects: [
      {
        kind: "replaceTriggeringEvent",
        with: [
          {
            kind: "dealDamage",
            target: { kind: "identityOf", player: { kind: "controller" } },
            amount: { kind: "eventAmount" },
            sourceFromEvent: true,
          },
        ],
      },
    ],
  }),
);

const DECOY = trait("Decoy");
/**
 * "Forced Interrupt: When a [Decoy] character would take damage, deal that damage to each Genius ally instead." (the
 * redirect the other way: onto a Genius)
 */
const TO_GENIUS = stubAbility(
  "to-genius.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { trait: DECOY } } },
    effects: [
      {
        kind: "replaceTriggeringEvent",
        with: [
          {
            kind: "dealDamage",
            target: { kind: "each", query: { categories: ["ally"], trait: GENIUS_TRAIT } },
            amount: { kind: "eventAmount" },
            sourceFromEvent: true,
          },
        ],
      },
    ],
  }),
);
/** "Deal 2 damage to a Genius you control, bound as `b`; put a "seen" counter on each character damaged this way." */
const BOMB = stubAbility(
  "bomb.action",
  def({
    trigger: { kind: "action" },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "each", query: { categories: ["ally"], trait: GENIUS_TRAIT, controller: "you" } },
        amount: { kind: "const", value: 2 },
        bind: "b",
      },
      {
        kind: "addCounters",
        target: { kind: "slot", slot: "b.damaged" },
        counterType: "seen",
        amount: { kind: "const", value: 1 },
      },
      counters("mark", { kind: "var", name: "b.amount" }),
    ],
  }),
);

/**
 * The same redirect onto a Genius, written inside an `if` in the replacement ("instead, if a Genius is in play, deal
 * that damage to each Genius ally"): the branch must still report as the replaced damage (`replacesReport` carried
 * into `if` branches).
 */
const TO_GENIUS_IF = stubAbility(
  "to-genius-if.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { trait: DECOY } } },
    effects: [
      {
        kind: "replaceTriggeringEvent",
        with: [
          {
            kind: "if",
            condition: {
              kind: "refMatches",
              ref: { kind: "each", query: { categories: ["ally"], trait: GENIUS_TRAIT } },
              query: { trait: GENIUS_TRAIT },
            },
            then: [
              {
                kind: "dealDamage",
                target: { kind: "each", query: { categories: ["ally"], trait: GENIUS_TRAIT } },
                amount: { kind: "eventAmount" },
                sourceFromEvent: true,
              },
            ],
          },
        ],
      },
    ],
  }),
);

const SHIELDED = trait("Shielded");
const SORE = trait("Sore");
/** "Forced Interrupt: when a [Shielded] character would take damage, prevent 1 of it." (partial prevention) */
const SHIELD = stubAbility(
  "shield.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { trait: SHIELDED } } },
    effects: [{ kind: "preventDamage", amount: { kind: "const", value: 1 } }],
  }),
);
/** "Forced Response: after a [Sore] character is dealt damage, deal 1 more damage to it. (Limit once per round.)" */
const ACHE = stubAbility(
  "ache.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "dealDamage", targetIs: { trait: SORE } } },
    limit: { count: 1, period: "round" },
    effects: [{ kind: "dealDamage", target: { kind: "eventTarget" }, amount: { kind: "const", value: 1 } }],
  }),
);
/** "Forced Response: after a [Doomed] character is dealt damage, deal 5 damage to it. (Limit once per round.)" */
const DOOMED = trait("Doomed");
const DOOM = stubAbility(
  "doom.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "dealDamage", targetIs: { trait: DOOMED } } },
    limit: { count: 1, period: "round" },
    effects: [{ kind: "dealDamage", target: { kind: "eventTarget" }, amount: { kind: "const", value: 5 } }],
  }),
);

const geniusAllies: TargetQuery = { categories: ["ally"], trait: GENIUS_TRAIT };
/** "Deal that damage to each Genius ally" as the redirected damage: `dealDamage(eventAmount(), each Genius ally)`. */
const toEachGenius = (bind?: string): EffectSpec => ({
  kind: "dealDamage",
  target: { kind: "each", query: geniusAllies },
  amount: { kind: "eventAmount" },
  sourceFromEvent: true,
  ...(bind !== undefined ? { bind } : {}),
});
/** A Decoy redirect onto each Genius ally, with the redirected damage written inside `wrap`. */
const decoyRedirect = (id: string, wrap: (deal: EffectSpec) => EffectSpec[]) =>
  stubAbility(
    id,
    def({
      trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { trait: DECOY } } },
      effects: [{ kind: "replaceTriggeringEvent", with: wrap(toEachGenius()) }],
    }),
  );
/** "Instead, choose one: deal that damage to each Genius ally, or to your identity." (the first option is taken) */
const TO_GENIUS_CHOICE = decoyRedirect("to-genius-choice.interrupt", (deal) => [
  {
    kind: "chooseOne",
    chooser: { kind: "controller" },
    options: [
      { label: "Each Genius ally", effects: [deal] },
      {
        label: "Your identity",
        effects: [{ ...deal, target: { kind: "identityOf", player: { kind: "controller" } } } as EffectSpec],
      },
    ],
  },
]);
/** The redirected damage as one printed sentence. */
const TO_GENIUS_SENTENCE = decoyRedirect("to-genius-sentence.interrupt", (deal) => [
  { kind: "sentence", effects: [deal] },
]);
/** The redirected damage after a "then". */
const TO_GENIUS_THEN = decoyRedirect("to-genius-then.interrupt", (deal) => [{ kind: "then", effects: [deal] }]);
/** "For each Genius ally, deal that damage to that ally instead." (a loop's pass) */
const TO_GENIUS_EACH = decoyRedirect("to-genius-each.interrupt", (deal) => [
  {
    kind: "forEachCard",
    cards: { kind: "each", query: geniusAllies },
    slot: "genius",
    effects: [{ ...deal, target: { kind: "slot", slot: "genius" } } as EffectSpec],
  },
]);
/** "Repeat this once": a `repeatTimes` pass. */
const TO_GENIUS_REPEAT = decoyRedirect("to-genius-repeat.interrupt", (deal) => [
  { kind: "repeatTimes", times: { kind: "const", value: 1 }, effects: [deal] },
]);
/**
 * The redirect binding its own result too ("deal that damage to each Genius ally instead; put a 'seen' counter on each
 * character damaged this way"): it reports to its own bind and to where the replaced damage would have.
 */
const TO_GENIUS_BIND = decoyRedirect("to-genius-bind.interrupt", () => [
  toEachGenius("r"),
  {
    kind: "addCounters",
    target: { kind: "slot", slot: "r.damaged" },
    counterType: "seen",
    amount: { kind: "const", value: 1 },
  },
  {
    kind: "addCounters",
    target: { kind: "slot", slot: "r.damaged" },
    counterType: "took",
    amount: { kind: "var", name: "r.amount" },
  },
]);

const TWICE_CARD = stubSupport({ id: "twice", cost: 0, abilities: [TWICE.ref] });
const PAIR_CARD = stubSupport({ id: "pair", cost: 0, abilities: [PAIR.ref] });
const EVENT_CARD = stubEvent({ id: "event-twice", cost: 0, abilities: [EVENT_TWICE.ref] });
const REDIRECT_CARD = stubSupport({ id: "redirect", cost: 0, abilities: [REDIRECT.ref] });
const TO_GENIUS_CARD = stubSupport({ id: "to-genius", cost: 0, abilities: [TO_GENIUS.ref] });
const TO_GENIUS_IF_CARD = stubSupport({ id: "to-genius-if", cost: 0, abilities: [TO_GENIUS_IF.ref] });
const TO_GENIUS_CHOICE_CARD = stubSupport({ id: "to-genius-choice", cost: 0, abilities: [TO_GENIUS_CHOICE.ref] });
const TO_GENIUS_SENTENCE_CARD = stubSupport({ id: "to-genius-sentence", cost: 0, abilities: [TO_GENIUS_SENTENCE.ref] });
const TO_GENIUS_THEN_CARD = stubSupport({ id: "to-genius-then", cost: 0, abilities: [TO_GENIUS_THEN.ref] });
const TO_GENIUS_EACH_CARD = stubSupport({ id: "to-genius-each", cost: 0, abilities: [TO_GENIUS_EACH.ref] });
const TO_GENIUS_REPEAT_CARD = stubSupport({ id: "to-genius-repeat", cost: 0, abilities: [TO_GENIUS_REPEAT.ref] });
const TO_GENIUS_BIND_CARD = stubSupport({ id: "to-genius-bind", cost: 0, abilities: [TO_GENIUS_BIND.ref] });
const BOMB_CARD = stubSupport({ id: "bomb", cost: 0, abilities: [BOMB.ref] });
const DECOY_ALLY = stubAlly({ id: "decoy", traits: [DECOY], cost: 0, atk: 1, thw: 1, hp: 5 });
const BRAINSTORM = stubAlly({ id: "brainstorm", traits: [GENIUS_TRAIT], cost: 0, atk: 1, thw: 1, hp: 5 });
const FRAIL_GENIUS = stubAlly({ id: "frail-genius", traits: [GENIUS_TRAIT], cost: 0, atk: 1, thw: 1, hp: 2 });
const SECOND_GENIUS = stubAlly({ id: "second-genius", traits: [GENIUS_TRAIT], cost: 0, atk: 1, thw: 1, hp: 6 });
const PAL = stubAlly({ id: "pal", cost: 0, atk: 1, thw: 1, hp: 5 });
const SHIELD_CARD = stubSupport({ id: "shield", cost: 0, abilities: [SHIELD.ref] });
const ACHE_CARD = stubSupport({ id: "ache", cost: 0, abilities: [ACHE.ref] });
const DOOM_CARD = stubSupport({ id: "doom", cost: 0, abilities: [DOOM.ref] });
const DOOMED_GENIUS = stubAlly({ id: "doomed-genius", traits: [GENIUS_TRAIT, DOOMED], cost: 0, atk: 1, thw: 1, hp: 4 });
const SHIELDED_GENIUS = stubAlly({
  id: "shielded-genius",
  traits: [GENIUS_TRAIT, SHIELDED],
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 5,
});
const SORE_GENIUS = stubAlly({ id: "sore-genius", traits: [GENIUS_TRAIT, SORE], cost: 0, atk: 1, thw: 1, hp: 5 });
const CARDS = [
  TWICE_CARD,
  PAIR_CARD,
  EVENT_CARD,
  REDIRECT_CARD,
  TO_GENIUS_CARD,
  TO_GENIUS_IF_CARD,
  TO_GENIUS_CHOICE_CARD,
  TO_GENIUS_SENTENCE_CARD,
  TO_GENIUS_THEN_CARD,
  TO_GENIUS_EACH_CARD,
  TO_GENIUS_REPEAT_CARD,
  TO_GENIUS_BIND_CARD,
  BOMB_CARD,
  DECOY_ALLY,
  SHIELD_CARD,
  ACHE_CARD,
  DOOM_CARD,
  BRAINSTORM,
  FRAIL_GENIUS,
  SHIELDED_GENIUS,
  SORE_GENIUS,
  DOOMED_GENIUS,
  SECOND_GENIUS,
  PAL,
];
const deps: EngineDeps = depsOf(
  TWICE,
  PAIR,
  EVENT_TWICE,
  REDIRECT,
  TO_GENIUS,
  TO_GENIUS_IF,
  TO_GENIUS_CHOICE,
  TO_GENIUS_SENTENCE,
  TO_GENIUS_THEN,
  TO_GENIUS_EACH,
  TO_GENIUS_REPEAT,
  TO_GENIUS_BIND,
  BOMB,
  SHIELD,
  ACHE,
  DOOM,
);

const tough = { stunned: 0, confused: 0, tough: 1 } as const;
const withTough = (state: GameState, id: InstanceId): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), statuses: tough } },
});

/** P1 with `cards` in play, in order. */
function table(...cards: readonly { readonly id: (typeof PAL)["id"] }[]) {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: [...CARDS.map((card) => card.id), PAL.id, PAL.id] });
  const ids: InstanceId[] = [];
  for (const card of cards) {
    const placed = playerCardIntoPlay(state, card.id);
    state = placed.state;
    ids.push(placed.id);
  }
  return { state, ids, hero: mustPlayer(state, P1).identity.instanceId };
}

const use = (card: InstanceId, abilityId: AbilityId, costChoices: CostChoices, xValue?: number): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId,
  payment: [],
  costChoices,
  ...(xValue !== undefined ? { costSelection: { x: xValue } } : {}),
});

/** Drives `commands`, taking every offered trigger, and checks the log replays to the same state. */
function run(state: GameState, commands: readonly Command[]) {
  const driven = driveSession(startSession(state), deps, commands, defaultPick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

const count = (state: GameState, id: InstanceId, counterType: string): number =>
  mustInstance(state, id).counters[counterType as "mark"] ?? 0;

describe("damageCards bindDamaged: who took the cost's damage, read by the effects", () => {
  it("a picked Genius takes it: she is bound, with the damage she took", () => {
    const t = table(TWICE_CARD, BRAINSTORM);
    const [twice, brainstorm] = t.ids as [InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [brainstorm] }, 2)]);
    expect(mustInstance(state, brainstorm).damage).toBe(2);
    expect(count(state, twice, "mark")).toBe(2);
    expect(count(state, twice, "genius")).toBe(1);
    expect(count(state, brainstorm, "hit")).toBe(1);
  });

  it("a tough status card prevents it: the cost is still paid, but she is not bound and 0 was taken", () => {
    const t = table(TWICE_CARD, BRAINSTORM);
    const [twice, brainstorm] = t.ids as [InstanceId, InstanceId];
    const { state, events } = run(withTough(t.state, brainstorm), [
      use(twice, TWICE.ref.id, { damaged: [brainstorm] }, 2),
    ]);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(mustInstance(state, brainstorm).statuses.tough).toBe(0);
    // Paid all the same (RRG 1.8 "Cost", p. 14): the effects resolved, and read nothing taken.
    expect(events.some((e) => e.type === "abilityResolved" && e.abilityId === TWICE.ref.id)).toBe(true);
    expect(count(state, twice, "mark")).toBe(0);
    expect(count(state, twice, "genius")).toBe(0);
    expect(count(state, brainstorm, "hit")).toBe(0);
  });

  it("an interrupt prevents all of it (1 dealt, 1 prevented): the cost is paid, nothing is bound, 0 taken", () => {
    const t = table(TWICE_CARD, SHIELDED_GENIUS, SHIELD_CARD);
    const [twice, shielded] = t.ids as [InstanceId, InstanceId];
    const { state, events } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [shielded] }, 1)]);
    expect(mustInstance(state, shielded).damage).toBe(0);
    expect(events.some((e) => e.type === "abilityResolved" && e.abilityId === TWICE.ref.id)).toBe(true);
    expect(count(state, twice, "mark")).toBe(0);
    expect(count(state, twice, "genius")).toBe(0);
    expect(count(state, shielded, "hit")).toBe(0);
  });

  it("redirected from a Genius to a non-Genius: the identity that took it is bound, the Genius is not", () => {
    const t = table(TWICE_CARD, BRAINSTORM, REDIRECT_CARD);
    const [twice, brainstorm] = t.ids as [InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [brainstorm] }, 2)]);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(mustInstance(state, t.hero).damage).toBe(2);
    // The picked Genius's damage was replaced, so she was not damaged (RRG 1.8 "Prevent", p. 35; ruling #225); the
    // identity took the redirected damage, still the cost's (ruling November 14, 2024, #34), so it was damaged this way.
    expect(count(state, twice, "genius")).toBe(0);
    expect(count(state, twice, "mark")).toBe(2);
    expect(count(state, t.hero, "hit")).toBe(1);
    expect(count(state, brainstorm, "hit")).toBe(0);
  });

  it("redirected from a non-Genius onto a Genius: the Genius is bound, with the amount she took", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, BRAINSTORM, TO_GENIUS_CARD);
    const [twice, decoy, brainstorm] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 3)]);
    expect(mustInstance(state, decoy).damage).toBe(0);
    expect(mustInstance(state, brainstorm).damage).toBe(3);
    expect(count(state, twice, "mark")).toBe(3);
    expect(count(state, twice, "genius")).toBe(1);
    expect(count(state, brainstorm, "hit")).toBe(1);
    expect(count(state, decoy, "hit")).toBe(0);
  });

  it('redirected onto a Genius from inside an "if" in the replacement: the Genius is still bound', () => {
    const t = table(TWICE_CARD, DECOY_ALLY, BRAINSTORM, TO_GENIUS_IF_CARD);
    const [twice, decoy, brainstorm] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 2)]);
    expect(mustInstance(state, decoy).damage).toBe(0);
    expect(mustInstance(state, brainstorm).damage).toBe(2);
    expect(count(state, twice, "mark")).toBe(2);
    expect(count(state, twice, "genius")).toBe(1);
    expect(count(state, brainstorm, "hit")).toBe(1);
  });

  it("redirected onto a Genius whose interrupt prevents part of it: she is bound, with what she took", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, SHIELDED_GENIUS, TO_GENIUS_CARD, SHIELD_CARD);
    const [twice, decoy, shielded] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 3)]);
    expect(mustInstance(state, shielded).damage).toBe(2);
    expect(count(state, twice, "mark")).toBe(2);
    expect(count(state, twice, "genius")).toBe(1);
    expect(count(state, shielded, "hit")).toBe(1);
  });

  it("redirected onto a Genius whose tough status card prevents it all: nothing is bound, 0 taken", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, BRAINSTORM, TO_GENIUS_CARD);
    const [twice, decoy, brainstorm] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state, events } = run(withTough(t.state, brainstorm), [use(twice, TWICE.ref.id, { damaged: [decoy] }, 2)]);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(mustInstance(state, brainstorm).statuses.tough).toBe(0);
    expect(mustInstance(state, decoy).damage).toBe(0);
    expect(events.some((e) => e.type === "abilityResolved" && e.abilityId === TWICE.ref.id)).toBe(true);
    expect(count(state, twice, "mark")).toBe(0);
    expect(count(state, twice, "genius")).toBe(0);
    expect(count(state, brainstorm, "hit")).toBe(0);
    expect(count(state, decoy, "hit")).toBe(0);
  });

  it("a response to the redirected damage deals more: only the redirected damage is the cost's", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, SORE_GENIUS, TO_GENIUS_CARD, ACHE_CARD);
    const [twice, decoy, sore] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 2)]);
    expect(mustInstance(state, sore).damage).toBe(3);
    expect(count(state, twice, "mark")).toBe(2);
    expect(count(state, twice, "genius")).toBe(1);
    expect(count(state, sore, "hit")).toBe(1);
  });

  it("one member of a group redirected: its redirect target and the other member are bound, the total summed", () => {
    const t = table(PAIR_CARD, BRAINSTORM, PAL, REDIRECT_CARD);
    const [pair, brainstorm, pal] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(pair, PAIR.ref.id, { damaged: [brainstorm, pal] })]);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(mustInstance(state, pal).damage).toBe(1);
    expect(mustInstance(state, t.hero).damage).toBe(1);
    expect(count(state, pair, "mark")).toBe(2);
    expect(count(state, pair, "genius")).toBe(0);
    expect(count(state, pal, "hit")).toBe(1);
    expect(count(state, t.hero, "hit")).toBe(1);
    expect(count(state, brainstorm, "hit")).toBe(0);
  });

  it("an interrupt prevents part of it (2 dealt, 1 taken): she is bound, and the effects read 1", () => {
    const t = table(TWICE_CARD, SHIELDED_GENIUS, SHIELD_CARD);
    const [twice, shielded] = t.ids as [InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [shielded] }, 2)]);
    expect(mustInstance(state, shielded).damage).toBe(1);
    expect(count(state, twice, "mark")).toBe(1);
    expect(count(state, twice, "genius")).toBe(1);
    expect(count(state, shielded, "hit")).toBe(1);
  });

  it("a response to the cost's damage deals her more: the effects resolve after it and read the raised total", () => {
    const t = table(TWICE_CARD, SORE_GENIUS, ACHE_CARD);
    const [twice, sore] = t.ids as [InstanceId, InstanceId];
    const { state, events } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [sore] }, 2)]);
    expect(mustInstance(state, sore).damage).toBe(3);
    // The response resolves (its damage dealt) before the ability's effects do.
    const resolvedAt = (abilityId: string) =>
      events.findIndex((e) => e.type === "abilityResolved" && e.abilityId === abilityId);
    expect(resolvedAt(ACHE.ref.id)).toBeGreaterThanOrEqual(0);
    expect(resolvedAt(ACHE.ref.id)).toBeLessThan(resolvedAt(TWICE.ref.id));
    // The response's damage is its own effect's, not the cost's ("damaged this way"), so the total is the cost's 2.
    expect(count(state, twice, "mark")).toBe(2);
    expect(count(state, twice, "genius")).toBe(1);
  });

  it("a response to the cost's damage defeats her: she is still bound, read anywhere, after she left play", () => {
    const t = table(TWICE_CARD, DOOMED_GENIUS, DOOM_CARD);
    const [twice, doomed] = t.ids as [InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [doomed] }, 1)]);
    expect(mustPlayer(state, P1).playArea).not.toContain(doomed);
    expect(count(state, twice, "mark")).toBe(1);
    expect(count(state, twice, "genius")).toBe(1);
  });

  it("several picks dealt as one group: only the ones that took damage are bound, and the total is summed", () => {
    const t = table(PAIR_CARD, BRAINSTORM, PAL);
    const [pair, brainstorm, pal] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(withTough(t.state, brainstorm), [use(pair, PAIR.ref.id, { damaged: [brainstorm, pal] })]);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(mustInstance(state, pal).damage).toBe(1);
    expect(count(state, pair, "mark")).toBe(1);
    expect(count(state, pair, "genius")).toBe(0);

    const both = run(t.state, [use(pair, PAIR.ref.id, { damaged: [brainstorm, pal] })]).state;
    expect(count(both, pair, "mark")).toBe(2);
    expect(count(both, pair, "genius")).toBe(1);
  });

  it("a Genius the damage defeats was still damaged this way (read anywhere)", () => {
    const t = table(TWICE_CARD, FRAIL_GENIUS);
    const [twice, frail] = t.ids as [InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [frail] }, 3)]);
    expect(mustPlayer(state, P1).playArea).not.toContain(frail);
    expect(count(state, twice, "genius")).toBe(1);
    expect(count(state, twice, "mark")).toBe(3);
  });

  it("an event card's cost: the bind reaches the event's effects through its play frame", () => {
    const t = table(BRAINSTORM);
    const [brainstorm] = t.ids as [InstanceId];
    const given = giveCard(t.state, P1, EVENT_CARD.id);
    const hand = mustPlayer(given.state, P1).hand.length;
    const play: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: given.id,
      payment: [],
      attachToInstanceId: null,
      costChoices: { damaged: [brainstorm] },
    };
    const { state } = run(given.state, [play]);
    expect(mustInstance(state, brainstorm).damage).toBe(2);
    expect(mustPlayer(state, P1).hand.length).toBe(hand - 1 + 2);
  });

  it("an event card's cost a tough status card prevents: nothing bound, 0 taken, and the event still resolves", () => {
    const t = table(BRAINSTORM);
    const [brainstorm] = t.ids as [InstanceId];
    const given = giveCard(withTough(t.state, brainstorm), P1, EVENT_CARD.id);
    const hand = mustPlayer(given.state, P1).hand.length;
    const play: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: given.id,
      payment: [],
      attachToInstanceId: null,
      costChoices: { damaged: [brainstorm] },
    };
    const { state, events } = run(given.state, [play]);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(events.some((e) => e.type === "abilityResolved" && e.abilityId === EVENT_TWICE.ref.id)).toBe(true);
    expect(mustPlayer(state, P1).hand.length).toBe(hand - 1); // played, drew nothing
  });
});

describe("an effect's own bound damage (`<bind>.damaged`, Bombshell's shape), redirected", () => {
  const useBomb = (card: InstanceId): Command => ({
    type: "useAbility",
    playerId: P1,
    cardInstanceId: card,
    abilityId: BOMB.ref.id,
    payment: [],
  });

  it("not redirected: the character dealt the damage is bound", () => {
    const t = table(BOMB_CARD, BRAINSTORM);
    const [bomb, brainstorm] = t.ids as [InstanceId, InstanceId];
    const { state } = run(t.state, [useBomb(bomb)]);
    expect(count(state, brainstorm, "seen")).toBe(1);
    expect(count(state, bomb, "mark")).toBe(2);
  });

  it("redirected: the character the damage moved to was damaged this way, the one it moved off was not", () => {
    // Ruling November 14, 2024, #34: redirected damage is still the original effect's damage.
    const t = table(BOMB_CARD, BRAINSTORM, REDIRECT_CARD);
    const [bomb, brainstorm] = t.ids as [InstanceId, InstanceId];
    const { state } = run(t.state, [useBomb(bomb)]);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(mustInstance(state, t.hero).damage).toBe(2);
    expect(count(state, brainstorm, "seen")).toBe(0);
    expect(count(state, t.hero, "seen")).toBe(1);
    expect(count(state, bomb, "mark")).toBe(2);
  });
});

describe("redirected cost damage written anywhere in the replacement still reports as the cost's", () => {
  // Every frame of the "… instead" instruction is part of the replacement (`replacementOf`, `resolve/frames.ts`), so
  // the damage it deals is the cost's, redirected (ruling November 14, 2024, #34; RRG 1.8 "Replacement Effect", p. 37).
  const wrapped = [
    ["a chosen option", TO_GENIUS_CHOICE_CARD],
    ["a sentence", TO_GENIUS_SENTENCE_CARD],
    ['a "then"', TO_GENIUS_THEN_CARD],
    ["a for-each loop's pass", TO_GENIUS_EACH_CARD],
    ["a repeat's pass", TO_GENIUS_REPEAT_CARD],
  ] as const;
  for (const [where, card] of wrapped) {
    it(`inside ${where}: the Genius it reaches is bound, with what she took`, () => {
      const t = table(TWICE_CARD, DECOY_ALLY, BRAINSTORM, card);
      const [twice, decoy, brainstorm] = t.ids as [InstanceId, InstanceId, InstanceId];
      const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 2)]);
      expect(mustInstance(state, decoy).damage).toBe(0);
      expect(mustInstance(state, brainstorm).damage).toBe(2);
      expect(count(state, twice, "mark")).toBe(2);
      expect(count(state, twice, "genius")).toBe(1);
      expect(count(state, brainstorm, "hit")).toBe(1);
      expect(count(state, decoy, "hit")).toBe(0);
    });
  }

  it("redirected twice (onto a Genius, then off her onto the identity): only the identity is bound", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, BRAINSTORM, TO_GENIUS_CARD, REDIRECT_CARD);
    const [twice, decoy, brainstorm] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 2)]);
    expect(mustInstance(state, decoy).damage).toBe(0);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(mustInstance(state, t.hero).damage).toBe(2);
    expect(count(state, twice, "mark")).toBe(2);
    expect(count(state, twice, "genius")).toBe(0);
    expect(count(state, t.hero, "hit")).toBe(1);
    expect(count(state, brainstorm, "hit")).toBe(0);
  });

  it("a redirect that binds its own result: both its bind and the cost's report it, each once", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, BRAINSTORM, TO_GENIUS_BIND_CARD);
    const [twice, decoy, brainstorm] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 3)]);
    expect(mustInstance(state, brainstorm).damage).toBe(3);
    // The redirect's own bind.
    expect(count(state, brainstorm, "seen")).toBe(1);
    expect(count(state, brainstorm, "took")).toBe(3);
    // The cost's report, not counted twice.
    expect(count(state, twice, "mark")).toBe(3);
    expect(count(state, twice, "genius")).toBe(1);
    expect(count(state, brainstorm, "hit")).toBe(1);
  });

  it("a self-binding redirect redirected again: both reports follow it to the identity", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, BRAINSTORM, TO_GENIUS_BIND_CARD, REDIRECT_CARD);
    const [twice, decoy, brainstorm] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 2)]);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(mustInstance(state, t.hero).damage).toBe(2);
    expect(count(state, t.hero, "seen")).toBe(1);
    expect(count(state, t.hero, "took")).toBe(2);
    expect(count(state, brainstorm, "seen")).toBe(0);
    expect(count(state, twice, "mark")).toBe(2);
    expect(count(state, twice, "genius")).toBe(0);
    expect(count(state, t.hero, "hit")).toBe(1);
  });

  it("a self-binding redirect onto two Geniuses (one damage group): both are bound by both reports", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, BRAINSTORM, SECOND_GENIUS, TO_GENIUS_BIND_CARD);
    const [twice, decoy, brainstorm, second] = t.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 2)]);
    expect(mustInstance(state, decoy).damage).toBe(0);
    expect(mustInstance(state, brainstorm).damage).toBe(2);
    expect(mustInstance(state, second).damage).toBe(2);
    // The redirect's own bind: both damaged, `r.amount` the group's total.
    expect(count(state, brainstorm, "seen")).toBe(1);
    expect(count(state, second, "seen")).toBe(1);
    expect(count(state, brainstorm, "took")).toBe(4);
    // The cost's report (through the group's `alsoReportTo`): both bound once, the total summed once.
    expect(count(state, brainstorm, "hit")).toBe(1);
    expect(count(state, second, "hit")).toBe(1);
    expect(count(state, twice, "mark")).toBe(4);
    expect(count(state, twice, "genius")).toBe(1); // READ_HIT adds one "genius" counter when a Genius was bound
  });

  it("each member of that group redirected again: both reports follow both shares to the identity", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, BRAINSTORM, SECOND_GENIUS, TO_GENIUS_BIND_CARD, REDIRECT_CARD);
    const [twice, decoy, brainstorm, second] = t.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 2)]);
    expect(mustInstance(state, brainstorm).damage).toBe(0);
    expect(mustInstance(state, second).damage).toBe(0);
    expect(mustInstance(state, t.hero).damage).toBe(4);
    // Each member's redirect read the group's report (`group.reportTo`), its own bind and the cost's.
    expect(count(state, t.hero, "seen")).toBe(1);
    expect(count(state, t.hero, "took")).toBe(4);
    expect(count(state, t.hero, "hit")).toBe(1);
    expect(count(state, brainstorm, "hit")).toBe(0);
    expect(count(state, second, "hit")).toBe(0);
    expect(count(state, twice, "mark")).toBe(4);
    expect(count(state, twice, "genius")).toBe(0);
  });

  it("a response to the self-binding redirect's damage stays its own: neither report counts it", () => {
    const t = table(TWICE_CARD, DECOY_ALLY, SORE_GENIUS, TO_GENIUS_BIND_CARD, ACHE_CARD);
    const [twice, decoy, sore] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state } = run(t.state, [use(twice, TWICE.ref.id, { damaged: [decoy] }, 2)]);
    expect(mustInstance(state, sore).damage).toBe(3);
    expect(count(state, sore, "took")).toBe(2);
    expect(count(state, twice, "mark")).toBe(2);
    expect(count(state, twice, "genius")).toBe(1);
  });
});
