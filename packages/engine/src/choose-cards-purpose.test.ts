/**
 * `purpose: "discard"` and `ownHand` on a discard from hand asked as a prompt (#659): plain data for the client's words.
 * It changes nothing about what may be picked.
 */
import { describe, expect, it } from "vitest";
import { applyCommand } from "./engine.js";
import type { EffectSpec } from "./spec.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const you = { kind: "controller" } as const;
const fromHand = { kind: "zone", zone: "hand", player: you } as const;
const chosen = { kind: "ref", ref: { kind: "slot", slot: "picked" } } as const;
const choose: EffectSpec = { kind: "chooseCards", slot: "picked", from: fromHand, chooser: you, min: 1, max: 1 };

function promptFor(effects: readonly EffectSpec[]) {
  const ability = stubAbility("robot.action", { trigger: { kind: "action" }, effects: [...effects] });
  const robot = stubSupport({ id: "robot", cost: 0, abilities: [ability.ref] });
  const deps = depsOf(ability);
  const placed = playerCardIntoPlay(gameAtFirstTurn({ cards: [robot], deps, deck: [robot.id] }), robot.id as never);
  const used = applyCommand(
    placed.state,
    { type: "useAbility", playerId: P1, cardInstanceId: placed.id, abilityId: ability.ref.id, payment: [] },
    deps,
  );
  if (!used.ok) throw new Error(used.error.message);
  return used.state.pendingChoice;
}

describe("a discard from hand says what it is for", () => {
  it("on discardFromHand, with the hand as the chooser's own", () => {
    const choice = promptFor([{ kind: "discardFromHand", player: you, amount: { kind: "const", value: 2 } }]);
    expect(choice?.prompt).toEqual({
      kind: "chooseTarget",
      slot: "discard",
      abilityId: null,
      purpose: "discard",
      ownHand: true,
    });
    expect([choice?.minSelections, choice?.maxSelections]).toEqual([2, 2]);
  });

  it("on a pick whose next step discards the chosen cards", () => {
    const choice = promptFor([choose, { kind: "moveCards", cards: chosen, to: "discard" }]);
    expect(choice?.prompt).toEqual({ kind: "chooseCards", slot: "picked", ownHand: true, purpose: "discard" });
  });

  it("on a pick wrapped in an if, discarded by the step after it", () => {
    const always = {
      kind: "compare",
      left: { kind: "const", value: 1 },
      op: "atLeast",
      right: { kind: "const", value: 1 },
    };
    const wrapped = { kind: "if", condition: always, then: [choose] } as unknown as EffectSpec;
    const choice = promptFor([wrapped, { kind: "moveCards", cards: chosen, to: "discard" }]);
    expect(choice?.prompt).toHaveProperty("purpose", "discard");
    expect(promptFor([wrapped, { kind: "moveCards", cards: chosen, to: "hand" }])?.prompt).not.toHaveProperty(
      "purpose",
    );
  });

  it("not on a pick that goes elsewhere, or with nothing after it", () => {
    expect(promptFor([choose])?.prompt).not.toHaveProperty("purpose");
    expect(promptFor([choose, { kind: "moveCards", cards: chosen, to: "hand" }])?.prompt).not.toHaveProperty("purpose");
  });
});
