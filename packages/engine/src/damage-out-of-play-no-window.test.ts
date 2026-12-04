/**
 * Damage aimed at a card that has left play is not dealt, so it does not happen: no response window opens and nothing
 * reads it as dealt or taken (`applyDamage` returns false, `applyEvent`'s "didn't happen" path).
 *
 * Source: RRG 1.8 "In Play and Out of Play" (p. 23): card abilities "only interact with … cards that are in play". The
 * consequential-damage case (an ally Speed Demon's attack defeated, docs/phase7-wave4.md §4 Q20) already dealt it
 * nothing; this pins that the undealt damage also answers no "after … is dealt damage" response, which an unlimited
 * "deal damage to it" response would otherwise answer for ever on the discarded card.
 */

import type { AbilityId } from "@mc/content";
import { trait } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command, CostChoices } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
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

const POKE_CARD = stubSupport({ id: "poke", cost: 0, abilities: [POKE.ref] });
const DOOM_CARD = stubSupport({ id: "doom", cost: 0, abilities: [DOOM.ref] });
const DOOMED_ALLY = stubAlly({ id: "doomed-ally", traits: [DOOMED], cost: 0, atk: 1, thw: 1, hp: 4 });
const CARDS = [POKE_CARD, DOOM_CARD, DOOMED_ALLY];
const deps: EngineDeps = depsOf(POKE, DOOM);

function table() {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: CARDS.map((card) => card.id) });
  const ids: InstanceId[] = [];
  for (const card of [POKE_CARD, DOOM_CARD, DOOMED_ALLY]) {
    const placed = playerCardIntoPlay(state, card.id);
    state = placed.state;
    ids.push(placed.id);
  }
  return { state, ids: ids as [InstanceId, InstanceId, InstanceId] };
}

const use = (card: InstanceId, abilityId: AbilityId, costChoices: CostChoices): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId,
  payment: [],
  costChoices,
});

function run(state: GameState, commands: readonly Command[]) {
  const driven = driveSession(startSession(state), deps, commands, defaultPick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

describe("damage to a card that has left play is not dealt and opens no response window", () => {
  it("an unlimited 'after it is dealt damage, deal 5 to it' stops once the ally is discarded", () => {
    const t = table();
    const [poke, , doomed] = t.ids;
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
});
