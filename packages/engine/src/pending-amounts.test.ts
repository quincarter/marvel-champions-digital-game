/**
 * `pendingTargetAmount` (issue #1655): the amount stated while a target is picked is what that target then takes, and
 * nothing is stated where the amount could still change. A wrong number is worse than none, so most cases are nulls.
 */
import { describe, expect, it } from "vitest";
import { applyCommand } from "./engine.js";
import { pendingTargetAmount } from "./pending-amounts.js";
import type { EffectSpec } from "./spec.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const n = (value: number) => ({ kind: "const", value }) as const;
const slot = { kind: "slot", slot: "enemy" } as const;
const pick = {
  kind: "chooseTarget",
  slot: "enemy",
  query: { categories: ["enemy"] },
  chooser: { kind: "controller" },
} as unknown as EffectSpec;
const damage = (value: number, extra: object = {}) =>
  ({ kind: "dealDamage", amount: n(value), target: slot, ...extra }) as unknown as EffectSpec;

/** What is stated at the pick, and what the villain then takes from it. */
function statedAndDealt(...after: readonly EffectSpec[]) {
  const ability = stubAbility("robot.action", { trigger: { kind: "action" }, effects: [pick, ...after] });
  const robot = stubSupport({ id: "robot", cost: 0, abilities: [ability.ref] });
  const deps = depsOf(ability);
  const placed = playerCardIntoPlay(gameAtFirstTurn({ cards: [robot], deps, deck: [robot.id] }), robot.id as never);
  const used = applyCommand(
    placed.state,
    { type: "useAbility", playerId: P1, cardInstanceId: placed.id, abilityId: ability.ref.id, payment: [] },
    deps,
  );
  if (!used.ok) throw new Error(used.error.message);
  const choice = used.state.pendingChoice;
  if (choice?.prompt.kind !== "chooseTarget") throw new Error("expected the target pick");
  const stated = pendingTargetAmount(used.state, deps);
  const villain = used.state.villains[0]!.instanceId;
  const option = choice.options.find((o) => o.ref.kind === "card" && o.ref.instanceId === villain)!;
  const picked = applyCommand(
    used.state,
    { type: "resolveChoice", playerId: P1, choiceId: choice.choiceId, selectedOptionIds: [option.optionId] },
    deps,
  );
  if (!picked.ok) throw new Error(picked.error.message);
  return {
    stated: stated && { kind: stated.kind, amount: stated.amounts.get(villain) },
    dealt: picked.state.instances[villain]!.damage - used.state.instances[villain]!.damage,
  };
}

describe("pendingTargetAmount", () => {
  it("states what the picked enemy is then dealt", () => {
    expect(statedAndDealt(damage(3))).toEqual({ stated: { kind: "damage", amount: 3 }, dealt: 3 });
  });

  it("states nothing when two instructions aim at the pick", () => {
    expect(statedAndDealt(damage(1), damage(2))).toEqual({ stated: null, dealt: 3 });
  });

  it("states nothing when damage is moved to the pick too, or is all that reaches it", () => {
    // The source is the robot's controller, hurt first so there is damage to move.
    const hero = { kind: "identityOf", player: { kind: "controller" } };
    const hurt = { kind: "dealDamage", amount: n(1), target: hero } as unknown as EffectSpec;
    const move = { kind: "moveDamage", moveDamageFrom: hero, target: slot, amount: n(1) } as unknown as EffectSpec;
    expect(statedAndDealt(damage(2), hurt, move)).toEqual({ stated: null, dealt: 3 });
    expect(statedAndDealt(hurt, move)).toEqual({ stated: null, dealt: 1 });
  });

  it("states nothing for damage inside a branch", () => {
    const branch = {
      kind: "if",
      condition: { kind: "exists", query: { categories: ["support"] } },
      then: [damage(2)],
    } as unknown as EffectSpec;
    expect(statedAndDealt(branch)).toEqual({ stated: null, dealt: 2 });
  });

  it("states nothing when another instruction resolves first and could change the amount", () => {
    const first = { kind: "draw", player: { kind: "controller" }, amount: n(1) } as unknown as EffectSpec;
    expect(statedAndDealt(first, damage(2)).stated).toBeNull();
  });

  it("states nothing for an amount that reads the enemy still being picked, or a number not recorded yet", () => {
    const ofThePick = { kind: "stat", stat: "atk", of: slot };
    expect(statedAndDealt(damage(1, { amount: ofThePick })).stated).toBeNull();
    expect(statedAndDealt(damage(1, { amount: { kind: "var", name: "later" } })).stated).toBeNull();
  });

  it("states nothing when nothing aims at the pick", () => {
    expect(statedAndDealt().stated).toBeNull();
  });
});
