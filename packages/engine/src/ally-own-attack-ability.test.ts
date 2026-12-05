/**
 * An ally's own "(attack)" ability whose attack is the ally's: "Hero Action (attack): Exhaust Human Torch → deal 1
 * damage to the villain" (Human Torch, community pack `ff-player-cards-dh`; #1211). The attack is the ally's from the
 * moment it begins: no attack event names the hero, so "after your hero attacks" does not hear it.
 *
 * Synthetic cards: the ally is the stub Torch, the hero is the stub identity.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { replay, startSession } from "./engine.js";
import { mustInstance, mustPlayer } from "./query.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const TORCH_ACTION = stubAbility(
  "torch.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [
      { kind: "attack", target: { kind: "villain" }, amount: { kind: "const", value: 1 }, attacker: { kind: "self" } },
    ],
  }),
);
const TORCH = stubAlly({ id: "torch", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [TORCH_ACTION.ref] });
/** "Forced Response: After your hero attacks, place 1 counter here." */
const HERO_WATCH = stubAbility(
  "hero-watch.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "attack", sourceIs: { categories: ["identity"], controller: "you" } },
    },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "heard", amount: { kind: "const", value: 1 } },
    ],
  }),
);
const WATCHER = stubSupport({ id: "hero-watch", cost: 0, abilities: [HERO_WATCH.ref] });
const deps = depsOf(TORCH_ACTION, HERO_WATCH);

describe("an ally's own (attack) ability", () => {
  it("is the ally's attack from the start: every attack event names the ally, and 'after your hero attacks' is silent", () => {
    let state = gameAtFirstTurn({ cards: [TORCH, WATCHER], deps, deck: [TORCH.id, WATCHER.id] });
    state = {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 },
      })),
    };
    const torch = playerCardIntoPlay(state, TORCH.id);
    const watcher = playerCardIntoPlay(torch.state, WATCHER.id);
    const hero = mustPlayer(watcher.state, P1).identity.instanceId;
    const villain = watcher.state.activeVillainId!;
    const hpBefore = mustInstance(watcher.state, villain).damage;
    const driven = driveSession(startSession(watcher.state), deps, [
      { type: "useAbility", playerId: P1, cardInstanceId: torch.id, abilityId: TORCH_ACTION.ref.id, payment: [] },
    ]);
    const attacks = driven.events.flatMap((event) =>
      event.type === "triggerEvent" && event.event.kind === "attack" ? [event.event.attackerInstanceId] : [],
    );
    expect(attacks.length).toBeGreaterThan(0);
    expect(attacks.every((attacker) => attacker === torch.id)).toBe(true);
    expect(attacks).not.toContain(hero);
    expect(mustInstance(driven.session.state, villain).damage).toBe(hpBefore + 1);
    expect(mustInstance(driven.session.state, watcher.id).counters.heard ?? 0).toBe(0);
    const replayed = replay(driven.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(driven.session.state);
  });
});
