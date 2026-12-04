/**
 * Damage aimed at a card that has left play is not dealt, so it does not happen: no response window opens and nothing
 * reads it as dealt or taken (`applyDamage` returns false, `applyEvent`'s "didn't happen" path).
 *
 * Source: RRG 1.8 "In Play and Out of Play" (p. 23): card abilities "only interact with … cards that are in play". The
 * consequential-damage case (an ally Speed Demon's attack defeated, docs/phase7-wave4.md §4 Q20) already dealt it
 * nothing; this pins that the undealt damage also answers no "after … is dealt damage" response, which an unlimited
 * "deal damage to it" response would otherwise answer for ever on the discarded card. The same holds for a member of
 * simultaneous damage (`damageGroup`, RRG 1.8 "Indirect Damage", p. 24) whose target left play before the group was
 * applied: it is not dealt, starts no defeat and gets no response window, and the other members are dealt as usual.
 */

import type { AbilityId } from "@mc/content";
import { trait } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command, CostChoices } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import type { TriggerEvent } from "./trigger-events.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const yourCharacters: TargetQuery = { categories: ["identity", "ally"], controller: "you" };

/** "Deal 1 damage to a character you control → (nothing)": a way to deal the first damage. */
const POKE = stubAbility(
  "poke.action",
  def({
    trigger: { kind: "action" },
    cost: { damageCards: { slot: "damaged", query: yourCharacters, min: 1, max: 1, amount: 1 } },
    effects: [],
  }),
);
/** "Forced Response: after a [Doomed] character is dealt damage, deal 5 damage to it." No limit. */
const DOOMED = trait("Doomed");
const DOOM = stubAbility(
  "doom.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "dealDamage", targetIs: { trait: DOOMED } } },
    effects: [{ kind: "dealDamage", target: { kind: "eventTarget" }, amount: { kind: "const", value: 5 } }],
  }),
);

/** "Response: after a [Doomed] character is dealt damage, deal 5 damage to it." Optional, no limit. */
const DOOM_OPTIONAL = stubAbility(
  "doom-optional.response",
  def({
    trigger: { kind: "response", forced: false, on: { on: "dealDamage", targetIs: { trait: DOOMED } } },
    effects: [{ kind: "dealDamage", target: { kind: "eventTarget" }, amount: { kind: "const", value: 5 } }],
  }),
);
/** "Deal 1 damage to each of 2 characters you control → (nothing)": the two dealt as one damage group. */
const POKE_PAIR = stubAbility(
  "poke-pair.action",
  def({
    trigger: { kind: "action" },
    cost: { damageCards: { slot: "damaged", query: yourCharacters, min: 2, max: 2, amount: 1 } },
    effects: [],
  }),
);
/** "Forced Interrupt: when a [Fragile] character would take damage, discard it." */
const FRAGILE = trait("Fragile");
const SHATTER = stubAbility(
  "shatter.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { trait: FRAGILE } } },
    effects: [{ kind: "discardFromPlay", target: { kind: "eventTarget" } }],
  }),
);
/** "Forced Response: after an ally is dealt damage, place 1 tally counter here." */
const TALLY = stubAbility(
  "tally.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "dealDamage", targetIs: { categories: ["ally"] } } },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "tally", amount: { kind: "const", value: 1 } },
    ],
  }),
);

const POKE_CARD = stubSupport({ id: "poke", cost: 0, abilities: [POKE.ref] });
const DOOM_CARD = stubSupport({ id: "doom", cost: 0, abilities: [DOOM.ref] });
const DOOM_OPTIONAL_CARD = stubSupport({ id: "doom-optional", cost: 0, abilities: [DOOM_OPTIONAL.ref] });
const POKE_PAIR_CARD = stubSupport({ id: "poke-pair", cost: 0, abilities: [POKE_PAIR.ref] });
const SHATTER_CARD = stubSupport({ id: "shatter", cost: 0, abilities: [SHATTER.ref] });
const TALLY_CARD = stubSupport({ id: "tally", cost: 0, abilities: [TALLY.ref] });
const DOOMED_ALLY = stubAlly({ id: "doomed-ally", traits: [DOOMED], cost: 0, atk: 1, thw: 1, hp: 4 });
const FRAGILE_ALLY = stubAlly({ id: "fragile-ally", traits: [FRAGILE], cost: 0, atk: 1, thw: 1, hp: 5 });
const PAL = stubAlly({ id: "pal", cost: 0, atk: 1, thw: 1, hp: 5 });
const CARDS = [
  POKE_CARD,
  DOOM_CARD,
  DOOM_OPTIONAL_CARD,
  POKE_PAIR_CARD,
  SHATTER_CARD,
  TALLY_CARD,
  DOOMED_ALLY,
  FRAGILE_ALLY,
  PAL,
];
const deps: EngineDeps = depsOf(POKE, DOOM, DOOM_OPTIONAL, POKE_PAIR, SHATTER, TALLY);

/** P1 with `cards` in play, in order. */
function table(...cards: readonly (typeof CARDS)[number][]) {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: CARDS.map((card) => card.id) });
  const ids: InstanceId[] = [];
  for (const card of cards) {
    const placed = playerCardIntoPlay(state, card.id);
    state = placed.state;
    ids.push(placed.id);
  }
  return { state, ids };
}

const use = (card: InstanceId, abilityId: AbilityId, costChoices: CostChoices): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId,
  payment: [],
  costChoices,
});

function run(state: GameState, commands: readonly Command[], pick = defaultPick) {
  const driven = driveSession(startSession(state), deps, commands, pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

describe("damage to a card that has left play is not dealt and opens no response window", () => {
  it("an unlimited 'after it is dealt damage, deal 5 to it' stops once the ally is discarded", () => {
    const t = table(POKE_CARD, DOOM_CARD, DOOMED_ALLY);
    const [poke, , doomed] = t.ids as [InstanceId, InstanceId, InstanceId];
    const { state, events } = run(t.state, [use(poke, POKE.ref.id, { damaged: [doomed] })]);

    expect(mustPlayer(state, P1).playArea).not.toContain(doomed);
    expect(mustPlayer(state, P1).discard).toContain(doomed);
    // Defeated and discarded once.
    expect(events.filter((e) => e.type === "characterDefeated" && e.instanceId === doomed)).toHaveLength(1);
    expect(events.filter((e) => e.type === "cardDiscardedFromPlay" && e.instanceId === doomed)).toHaveLength(1);
    // DOOM answered the poke's 1 damage only: its own 5, dealt to the ally in play, defeated her, and the next 5 it
    // would deal, aimed at the discarded card, was not dealt and answered nothing.
    expect(events.filter((e) => e.type === "abilityResolved" && e.abilityId === DOOM.ref.id)).toHaveLength(2);
    expect(mustInstance(state, doomed).damage).toBe(0);
  });

  it("an optional response is not offered for the damage aimed at the discarded card", () => {
    const t = table(POKE_CARD, DOOM_OPTIONAL_CARD, DOOMED_ALLY);
    const [poke, , doomed] = t.ids as [InstanceId, InstanceId, InstanceId];
    // Takes every offered response, and notes the damage each response prompt answers.
    const asked: TriggerEvent[] = [];
    const takeAll = (state: GameState): readonly string[] => {
      const choice = state.pendingChoice;
      if (choice?.prompt.kind !== "chooseTriggers") return defaultPick(state);
      if (choice.prompt.timing === "response") asked.push(choice.prompt.event);
      return choice.options.map((o) => o.optionId);
    };
    const { state, events } = run(t.state, [use(poke, POKE.ref.id, { damaged: [doomed] })], takeAll);

    expect(mustPlayer(state, P1).discard).toContain(doomed);
    expect(events.filter((e) => e.type === "characterDefeated" && e.instanceId === doomed)).toHaveLength(1);
    // Offered after the poke's 1 and after its own first 5 (dealt in play); never for the next 5, at the discarded card.
    expect(asked.map((e) => (e.kind === "dealDamage" ? e.amount : null))).toEqual([1, 5]);
    expect(events.filter((e) => e.type === "abilityResolved" && e.abilityId === DOOM_OPTIONAL.ref.id)).toHaveLength(2);
  });

  it("a damage group member whose target left play before the group applied is not dealt and gets no window", () => {
    const t = table(POKE_PAIR_CARD, SHATTER_CARD, TALLY_CARD, FRAGILE_ALLY, PAL);
    const [pokePair, , tally, fragile, pal] = t.ids as [InstanceId, InstanceId, InstanceId, InstanceId, InstanceId];
    const { state, events } = run(t.state, [use(pokePair, POKE_PAIR.ref.id, { damaged: [fragile, pal] })]);

    // The Fragile ally's own interrupt discarded her: her share was not dealt, defeated nothing, answered nothing.
    expect(mustPlayer(state, P1).discard).toContain(fragile);
    expect(mustInstance(state, fragile).damage).toBe(0);
    expect(events.filter((e) => e.type === "characterDefeated" && e.instanceId === fragile)).toHaveLength(0);
    const group = events.find((e) => e.type === "damageGroupResolved");
    expect(group?.type === "damageGroupResolved" && group.members.map((m) => m.taken)).toEqual([0, 1]);
    // The other member is dealt as usual, and its response is the only one.
    expect(mustInstance(state, pal).damage).toBe(1);
    expect(mustInstance(state, tally).counters["tally" as "mark"] ?? 0).toBe(1);
    expect(events.filter((e) => e.type === "abilityResolved" && e.abilityId === TALLY.ref.id)).toHaveLength(1);
  });
});
