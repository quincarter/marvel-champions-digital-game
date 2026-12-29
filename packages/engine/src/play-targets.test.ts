/**
 * `playTargets`: what an event in hand could be aimed at and which enemies are kept from it, and `preview` with the
 * target answered. RRG 1.8 "Guard" (p. 21), "Attack (Player Ability Type)" (p. 10), "Labeled Ability" (p. 26).
 */
import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { Command } from "./commands.js";
import { playerId, type InstanceId } from "./ids.js";
import { playPayment, playTargets } from "./play-targets.js";
import { preview } from "./preview.js";
import { activeVillain, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent, stubMainScheme, stubMinion, stubVillain } from "./testing/fixtures.js";
import { defaultPick, giveCard, newGame, RESOURCE, runWith, settle } from "./testing/scenario.js";

const p1 = playerId("p1");
const endTurn: Command = { type: "endTurn", playerId: p1 };
const toHero: Command = { type: "changeForm", playerId: p1 };
const VILLAIN = stubVillain({ id: "villain", stages: [{ hp: flat(50), atk: 1, sch: 1 }] });
const SCHEME = stubMainScheme({
  id: "scheme",
  stages: [{ startingThreat: flat(0), targetThreat: flat(200), acceleration: flat(0) }],
});
const BODYGUARD = stubMinion({ id: "bodyguard", atk: 0, sch: 0, hp: 9, boostIcons: 0, keywords: [{ name: "guard" }] });
const you = { kind: "controller" } as const;
const yourIdentity: TargetRef = { kind: "identityOf", player: you };
const enemy: TargetRef = { kind: "slot", slot: "enemy" };
const hit: EffectSpec = { kind: "attack", target: enemy, amount: { kind: "const", value: 4 } };

const event = (id: string, effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, label: ["attack"], effects });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
const choose = (categories: ("enemy" | "minion")[]): EffectSpec => ({
  kind: "chooseTarget",
  slot: "enemy",
  chooser: you,
  query: { categories, attackableBy: yourIdentity },
});
/** "Deal 4 damage to an enemy." */
const ENEMY = event("enemy-hit", [choose(["enemy"]), hit]);
/** "Deal 4 damage to a minion." */
const MINION = event("minion-hit", [choose(["minion"]), hit]);
/** "Deal 4 damage to an enemy. This attack ignores guard." */
const THROW = event("throw", [choose(["enemy"]), { ...hit, ignores: ["guard"] } as EffectSpec]);
/** "Deal 4 damage to an enemy. Deal 4 damage to an enemy." */
const TWICE = event("twice", [choose(["enemy"]), hit, choose(["enemy"]), hit]);
/** An attack and, beside it, an ability a stun does not cancel, which only reaches minions. */
const PLAIN = stubAbility("either.plain", {
  trigger: { kind: "action" },
  effects: [choose(["minion"]), { kind: "dealDamage", target: enemy, amount: { kind: "const", value: 1 } }],
});
const EITHER = event("either", [choose(["enemy"]), hit]);
const either = {
  card: stubEvent({ id: "either", cost: 0, abilities: [EITHER.ability.ref, PLAIN.ref] }),
  ability: EITHER.ability,
};
const EVENTS = [ENEMY, MINION, THROW, TWICE, either];
const deps = depsOf(...EVENTS.map((each) => each.ability), PLAIN);

function game(): { state: GameState; guard: InstanceId; villain: InstanceId } {
  let state = newGame({
    villain: VILLAIN,
    mainScheme: SCHEME,
    deck: EVENTS.flatMap((each) => [each.card.id, each.card.id]).concat(Array(14).fill(RESOURCE.id)),
    extraCards: [VILLAIN, SCHEME, BODYGUARD, ...EVENTS.map((each) => each.card)],
    encounterDeck: Array(20).fill(BODYGUARD.id),
    deps,
  });
  state = settle(runWith(deps, state, toHero, endTurn), defaultPick, deps);
  const guard = mustPlayer(state, p1).playArea.find((id) => mustInstance(state, id).cardId === BODYGUARD.id)!;
  return { state, guard, villain: activeVillain(state).instanceId };
}

const inHand = (state: GameState, card: (typeof EVENTS)[number]) => giveCard(state, p1, card.card.id);
const play = (id: InstanceId): Command => ({
  type: "playCard",
  playerId: p1,
  cardInstanceId: id,
  payment: [],
  attachToInstanceId: null,
});

describe("playTargets", () => {
  it("offers the guard minion and says guard keeps the villain out", () => {
    const { state: base, guard, villain } = game();
    const { state, id } = inHand(base, ENEMY);
    const found = playTargets(state, deps, p1, id)!;
    expect(found.targets).toContain(guard);
    expect(found.targets).not.toContain(villain);
    expect(found.excluded).toEqual([{ instanceId: villain, bar: { kind: "guard", byInstanceId: guard } }]);
    expect(found.labels).toEqual(["attack"]);
    expect(found.replacedBy).toEqual([]);
  });

  it("says nothing of the villain for a card that could never choose him", () => {
    const { state: base, villain } = game();
    const { state, id } = inHand(base, MINION);
    const found = playTargets(state, deps, p1, id)!;
    expect(found.targets).not.toContain(villain);
    expect(found.excluded).toEqual([]);
  });

  it("offers the villain to an attack that ignores guard", () => {
    const { state: base, villain } = game();
    const { state, id } = inHand(base, THROW);
    const found = playTargets(state, deps, p1, id)!;
    expect(found.targets).toContain(villain);
    expect(found.excluded).toEqual([]);
  });

  it("says a stunned hero's attack only removes the status", () => {
    const { state: base } = game();
    const { state, id } = inHand(base, ENEMY);
    const hero = mustPlayer(state, p1).identity.instanceId;
    const instance = state.instances[hero]!;
    const stunned = {
      ...state,
      instances: { ...state.instances, [hero]: { ...instance, statuses: { ...instance.statuses, stunned: 1 } } },
    };
    expect(playTargets(stunned, deps, p1, id)!.replacedBy).toEqual(["stunned"]);
  });

  it("does not call the play cancelled while one of its abilities would still resolve", () => {
    const { state: base, villain } = game();
    const { state, id } = inHand(base, either);
    const hero = mustPlayer(state, p1).identity.instanceId;
    const instance = state.instances[hero]!;
    const stunned = {
      ...state,
      instances: { ...state.instances, [hero]: { ...instance, statuses: { ...instance.statuses, stunned: 1 } } },
    };
    const found = playTargets(stunned, deps, p1, id)!;
    expect(found.replacedBy).toEqual([]);
    // Only what the ability that resolves can reach, and nothing about the attack.
    expect(found.labels).toEqual([]);
    expect(found.targets).not.toContain(villain);
    expect(found.excluded).toEqual([]);
  });

  it("is null for a card that is not an event", () => {
    const { state, guard } = game();
    expect(playTargets(state, deps, p1, guard)).toBeNull();
  });
});

describe("playPayment", () => {
  it("is true for an ability that reads how it was paid for, and false for one that does not", () => {
    const paid = event("paid", [
      choose(["enemy"]),
      {
        kind: "if",
        condition: { kind: "paidWith", resource: "mental" },
        then: [hit],
      } as unknown as EffectSpec,
    ]);
    const withPaid = depsOf(...EVENTS.map((each) => each.ability), paid.ability);
    const { state: base } = game();
    const { state, id } = inHand(base, ENEMY);
    expect(playPayment(state, deps, { playerId: p1, cardInstanceId: id }).amountDependsOnPayment).toBe(false);
    const swapped = {
      ...state,
      cardPool: { ...state.cardPool, [paid.card.id]: paid.card },
      instances: { ...state.instances, [id]: { ...state.instances[id]!, cardId: paid.card.id } },
    };
    expect(playPayment(swapped, withPaid, { playerId: p1, cardInstanceId: id }).amountDependsOnPayment).toBe(true);
  });
});

describe("preview with the target answered", () => {
  it("runs the command and the answer as one, and leaves the state alone", () => {
    const { state: base, guard } = game();
    const { state, id } = inHand(base, ENEMY);
    expect(preview(state, play(id), deps).stop.kind).toBe("choice");
    const answered = preview(state, play(id), deps, [[guard]]);
    expect(answered.stop.kind).toBe("complete");
    expect(answered.events).toContainEqual(expect.objectContaining({ type: "damageDealt", targetInstanceId: guard }));
    expect(state.instances[guard]!.damage).toBe(0);
  });

  it("stops at a second choice that was not answered", () => {
    const { state: base, guard } = game();
    const { state, id } = inHand(base, TWICE);
    const once = preview(state, play(id), deps, [[guard]]);
    expect(once.stop.kind).toBe("choice");
    expect(once.events.filter((each) => each.type === "damageDealt")).toHaveLength(1);
  });

  it("ignores an answer the choice does not offer", () => {
    const { state: base, villain } = game();
    const { state, id } = inHand(base, ENEMY);
    const refused = preview(state, play(id), deps, [[villain]]);
    expect(refused.stop.kind).toBe("choice");
    expect(refused.events.some((each) => each.type === "damageDealt")).toBe(false);
  });
});
