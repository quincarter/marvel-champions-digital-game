/**
 * An attack on a named enemy that guard stops, before a "then": the attack did not resolve, so the text after "then"
 * does not resolve either. Shaped on Big Reach (community pack, Mister Fantastic): "Attack the villain for 3. Then deal
 * X damage to an enemy", played with a guard minion engaged.
 *
 * Sources: RRG 1.8 "'Then'" (p. 44: "If the pre-'then' text of an effect does not fully resolve, the post-'then' text
 * does not attempt to resolve"); "Guard" (p. 21: "that player cannot use cards they control to attack a villain without
 * this keyword"). Guard stops attacks only: damage that is not an attack is dealt to the villain as written, and its
 * "then" resolves.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand } from "./engine.js";
import type { GameEvent } from "./events.js";
import { playerId, type InstanceId } from "./ids.js";
import { activeVillain, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent, stubMainScheme, stubMinion, stubVillain } from "./testing/fixtures.js";
import { defaultPick, giveCard, newGame, RESOURCE, runWith, settle } from "./testing/scenario.js";

const p1 = playerId("p1");
const endTurn: Command = { type: "endTurn", playerId: p1 };
const toHero: Command = { type: "changeForm", playerId: p1 };

const VILLAIN = stubVillain({ id: "villain", stages: [{ hp: flat(50), atk: 0, sch: 0 }] });
const SCHEME = stubMainScheme({
  id: "scheme",
  stages: [{ startingThreat: flat(0), targetThreat: flat(200), acceleration: flat(0) }],
});
const BODYGUARD = stubMinion({ id: "bodyguard", atk: 0, sch: 0, hp: 9, boostIcons: 0, keywords: [{ name: "guard" }] });
const GRUNT = stubMinion({ id: "grunt", atk: 0, sch: 0, hp: 9, boostIcons: 0 });

const n = (value: number) => ({ kind: "const", value }) as const;
const you = { kind: "controller" } as const;
const yourIdentity: TargetRef = { kind: "identityOf", player: you };
const enemy: TargetRef = { kind: "slot", slot: "enemy" };
const villain: TargetRef = { kind: "villain" };
/** "Then deal 2 damage to an enemy" your identity may attack (the DSL's `andThen(anAttackableEnemy(), …)`). */
const thenDamage = (attackableOnly: boolean): EffectSpec => ({
  kind: "then",
  effects: [
    {
      kind: "chooseTarget",
      slot: "enemy",
      chooser: you,
      query: { categories: ["enemy"], ...(attackableOnly ? { attackableBy: yourIdentity } : {}) },
    },
    { kind: "dealDamage", target: enemy, amount: n(2) },
  ],
});

const event = (id: string, effects: readonly EffectSpec[], label?: "attack") => {
  const ability = stubAbility(`${id}.action`, {
    trigger: { kind: "action" },
    ...(label ? { label: [label] } : {}),
    effects,
  });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
/** "Action: Your hero attacks the villain for 3. Then deal 2 damage to an enemy." (Big Reach's shape.) */
const REACH = event("reach", [{ kind: "attack", target: villain, amount: n(3) }, thenDamage(true)]);
/** "Action: Deal 3 damage to the villain. Then deal 2 damage to an enemy." Damage, not an attack. */
const BLAST = event("blast", [{ kind: "dealDamage", target: villain, amount: n(3) }, thenDamage(false)]);
/** "Action: Your hero attacks each enemy for 1. Then deal 2 damage to an enemy." */
const SWEEP = event("sweep", [
  { kind: "attack", target: { kind: "each", query: { categories: ["enemy"] } }, amount: n(1) },
  thenDamage(true),
]);

const EVENTS = [REACH, BLAST, SWEEP];
const deps: EngineDeps = depsOf(...EVENTS.map((e) => e.ability));

interface Table {
  readonly state: GameState;
  readonly villain: InstanceId;
  readonly minion: InstanceId;
}

const play = (card: InstanceId): Command => ({
  type: "playCard",
  playerId: p1,
  cardInstanceId: card,
  payment: [],
  attachToInstanceId: null,
});

/** P1's second turn in hero form, with the minion (guard or not) the first villain phase engaged. */
function table(guard: boolean): Table {
  const minion = guard ? BODYGUARD : GRUNT;
  const start = newGame({
    villain: VILLAIN,
    mainScheme: SCHEME,
    extraCards: [BODYGUARD, GRUNT, ...EVENTS.map((e) => e.card)],
    encounterDeck: Array.from({ length: 12 }, () => minion.id),
    deck: [...Array.from({ length: 20 }, () => RESOURCE.id), ...EVENTS.map((e) => e.card.id)],
    deps,
  });
  const state = settle(runWith(deps, start, toHero, endTurn), undefined, deps);
  const engaged = mustPlayer(state, p1).playArea.find((id) => state.instances[id]?.cardId === minion.id);
  if (!engaged) throw new Error("no minion engaged");
  return { state, villain: activeVillain(state).instanceId, minion: engaged };
}

/** Plays `card` for 0, picking the engaged minion at any enemy choice: the end state and the events logged. */
function attempt(at: Table, card: (typeof EVENTS)[number]) {
  const given = giveCard(at.state, p1, card.card.id);
  const result = applyCommand(given.state, play(given.id), deps);
  if (!result.ok) throw new Error(result.error.code);
  const events: GameEvent[] = [...result.events];
  const picker = (state: GameState): readonly string[] => {
    const pending = state.pendingChoice;
    if (pending?.prompt.kind === "chooseTarget" && pending.options.some((o) => o.optionId === at.minion))
      return [at.minion];
    return defaultPick(state);
  };
  let state = result.state;
  for (let i = 0; state.pendingChoice && !state.outcome; i++) {
    if (i > 100) throw new Error("choice loop did not settle");
    const choice = state.pendingChoice;
    const next = applyCommand(
      state,
      { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: picker(state) },
      deps,
    );
    if (!next.ok) throw new Error(next.error.code);
    events.push(...next.events);
    state = next.state;
  }
  return { state, events };
}
const damage = (state: GameState, id: InstanceId) => mustInstance(state, id).damage;
const types = (events: readonly GameEvent[]) => events.map((e) => e.type);

describe('an attack guard stops, then more text (RRG 1.8 "\'Then\'", p. 44; "Guard", p. 21)', () => {
  it("with a guard minion engaged, the villain is not attacked and the text after 'then' does not resolve", () => {
    const at = table(true);
    const r = attempt(at, REACH);
    expect(damage(r.state, at.villain)).toBe(0);
    expect(damage(r.state, at.minion)).toBe(0);
    expect(r.events).toContainEqual(
      expect.objectContaining({ type: "attackTargetSkipped", targetInstanceId: at.villain }),
    );
    expect(r.events).toContainEqual({ type: "preThenUnresolved", cause: "attackNotMade", instanceId: at.villain });
    expect(types(r.events)).toContain("thenSkipped");
  });

  it("without guard, the villain is attacked and the text after 'then' resolves", () => {
    const at = table(false);
    const r = attempt(at, REACH);
    expect(damage(r.state, at.villain)).toBe(3);
    expect(damage(r.state, at.minion)).toBe(2);
    expect(types(r.events)).not.toContain("attackTargetSkipped");
    expect(types(r.events)).not.toContain("thenSkipped");
  });

  it("an attack on each enemy past a guard minion ignores the villain, attacks the minion, and its 'then' resolves", () => {
    // Ruling January 11, 2026 - Ruling 4 (Bombshell): the villain is not a valid target, so it is ignored.
    const at = table(true);
    const r = attempt(at, SWEEP);
    expect(damage(r.state, at.villain)).toBe(0);
    expect(damage(r.state, at.minion)).toBe(3);
    expect(r.events).toContainEqual(
      expect.objectContaining({ type: "attackTargetSkipped", targetInstanceId: at.villain }),
    );
    expect(types(r.events)).not.toContain("preThenUnresolved");
    expect(types(r.events)).not.toContain("thenSkipped");
  });

  it("guard does not stop damage that is not an attack: the villain is dealt it, and the 'then' resolves", () => {
    const at = table(true);
    const r = attempt(at, BLAST);
    expect(damage(r.state, at.villain)).toBe(3);
    expect(damage(r.state, at.minion)).toBe(2);
    expect(types(r.events)).not.toContain("thenSkipped");
  });
});
