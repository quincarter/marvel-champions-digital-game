/**
 * `ChoicePrompt chooseCards.ownHand` on an effect's own pick (issue #1655, H.E.R.B.I.E.: "choose up to 2 cards in your
 * hand and discard them"): set when the effect looks only through the chooser's hand, so the client can offer Back out;
 * never when it also looked somewhere the player cannot see, even if only hand cards were found.
 */
import { describe, expect, it } from "vitest";
import { applyCommand } from "./engine.js";
import type { EffectSpec } from "./spec.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

type ChooseCards = Extract<EffectSpec, { kind: "chooseCards" }>;
const you = { kind: "controller" } as const;

function promptFor(from: ChooseCards["from"]) {
  const ability = stubAbility("robot.action", {
    trigger: { kind: "action" },
    effects: [{ kind: "chooseCards", slot: "picked", from, chooser: you, min: 1, max: 2 }],
  });
  const robot = stubSupport({ id: "robot", cost: 0, abilities: [ability.ref] });
  const deps = depsOf(ability);
  const placed = playerCardIntoPlay(gameAtFirstTurn({ cards: [robot], deps, deck: [robot.id] }), robot.id as never);
  const used = applyCommand(
    placed.state,
    { type: "useAbility", playerId: P1, cardInstanceId: placed.id, abilityId: ability.ref.id, payment: [] },
    deps,
  );
  if (!used.ok) throw new Error(used.error.message);
  return used.state.pendingChoice?.prompt;
}

describe("chooseCards from the chooser's own hand", () => {
  it("says the pick is from their own hand", () => {
    expect(promptFor({ kind: "zone", zone: "hand", player: you })).toEqual({
      kind: "chooseCards",
      slot: "picked",
      ownHand: true,
    });
  });

  it("does not when the deck was searched too, or the hand's cards were drawn at random", () => {
    expect(promptFor({ kind: "zone", zone: ["hand", "deck"], player: you })).not.toHaveProperty("ownHand");
    expect(
      promptFor({ kind: "zone", zone: "hand", player: you, random: { kind: "const", value: 2 } }),
    ).not.toHaveProperty("ownHand");
  });
});
