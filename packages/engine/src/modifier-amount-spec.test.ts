/**
 * `ActiveModifier.abilityId` / `amountSpec` (issue #1135): view-only fields so a client can say why a stat modifier is
 * what it is ("+1 DEF from Aerial" on Captain Marvel's Helmet, `gets("def", ifElse(youHaveTrait(AERIAL), 2, 1),
 * YOUR_HERO)`). They carry the ability id and the amount as defined, unresolved; the resolved `amount` is unchanged.
 *
 * Synthetic cards: a support with that constant (the default hero has no traits, so it reads the `else` branch).
 */

import { abilityId, trait, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { InstanceId } from "./ids.js";
import type { LastingEffect } from "./lasting.js";
import { modifiersFor, statBonus } from "./modifiers.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { TargetQuery, ValueSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubSupport } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1 } from "./testing/wave3.js";

const AERIAL = trait("AERIAL");
const YOUR_IDENTITY: TargetQuery = { categories: ["identity"], controller: "you" };
const ifAerial: ValueSpec = {
  kind: "conditional",
  if: { kind: "hasTrait", of: { kind: "identityOf", player: { kind: "controller" } }, trait: AERIAL },
  then: { kind: "const", value: 2 },
  else: { kind: "const", value: 1 },
};

const HELMET_ABILITY = stubAbility("helmet-def", {
  trigger: { kind: "constant", modifiers: [{ stat: "def", amount: ifAerial, target: YOUR_IDENTITY }] },
  effects: [],
});
const FLAT_ABILITY = stubAbility("flat-thw", {
  trigger: { kind: "constant", modifiers: [{ stat: "thw", amount: 1, target: YOUR_IDENTITY }] },
  effects: [],
});
const HELMET = stubSupport({ id: "helmet", cost: 1, abilities: [HELMET_ABILITY.ref, FLAT_ABILITY.ref] });
const deps = depsOf(HELMET_ABILITY, FLAT_ABILITY);

function withHelmet(): { readonly state: GameState; readonly hero: InstanceId; readonly helmet: InstanceId } {
  const start = gameAtFirstTurn({ cards: [HELMET], deps, deck: [HELMET.id as CardId] });
  const given = giveCard(start, P1, HELMET.id);
  const player = mustPlayer(given.state, P1);
  const state: GameState = {
    ...given.state,
    players: given.state.players.map((p) =>
      p.playerId === P1
        ? { ...p, hand: p.hand.filter((id) => id !== given.id), playArea: [...p.playArea, given.id] }
        : p,
    ),
    instances: { ...given.state.instances, [given.id]: { ...mustInstance(given.state, given.id), faceup: true } },
  };
  return { state, hero: player.identity.instanceId, helmet: given.id };
}

describe("ActiveModifier view fields (#1135)", () => {
  it("a constant ifElse(hasTrait) modifier exposes its ability id and unresolved amount", () => {
    const { state, hero, helmet } = withHelmet();
    const [modifier] = modifiersFor(state, deps, hero, "def");
    expect(modifier).toEqual({
      sourceInstanceId: helmet,
      stat: "def",
      amount: 1,
      origin: "constant",
      abilityId: abilityId("helmet-def"),
      amountSpec: ifAerial,
    });
    expect(statBonus(state, deps, hero, "def")).toBe(1);
    // Plain data: survives a JSON round trip unchanged.
    expect(JSON.parse(JSON.stringify(modifier))).toEqual(modifier);
  });

  it("a constant with a plain number amount has an ability id and no spec", () => {
    const { state, hero } = withHelmet();
    const [modifier] = modifiersFor(state, deps, hero, "thw");
    expect(modifier?.abilityId).toBe(abilityId("flat-thw"));
    expect(modifier && "amountSpec" in modifier).toBe(false);
  });

  it("a lasting effect exposes an expression amount, not a const one, and no ability id", () => {
    const { state, hero } = withHelmet();
    const lasting = (id: string, stat: "atk" | "rec", amount: ValueSpec): LastingEffect => ({
      kind: "statModifier",
      stat,
      amount,
      targets: [hero],
      affects: null,
      scope: { selfInstanceId: null, controllerId: P1, vars: {}, bindings: {} },
      id,
      duration: { kind: "endOfPhase" },
    });
    const withLasting: GameState = {
      ...state,
      lastingEffects: [
        ...state.lastingEffects,
        lasting("lx", "atk", ifAerial),
        lasting("ly", "rec", { kind: "const", value: 3 }),
      ],
    };
    const [atk] = modifiersFor(withLasting, deps, hero, "atk");
    expect(atk).toMatchObject({ origin: "lasting", amount: 1, amountSpec: ifAerial });
    expect(atk && "abilityId" in atk).toBe(false);
    const [rec] = modifiersFor(withLasting, deps, hero, "rec");
    expect(rec).toEqual({ sourceInstanceId: null, stat: "rec", amount: 3, origin: "lasting" });
  });
});
