/**
 * #1171: `EffectSpec increaseAmount` on a pending removal, heal or damage, heard through `EventPattern.fromPlayOf`, on
 * synthetic cards shaped like community pack `powerhouse-dh`, Empowerment: "When an aspect or basic card would remove
 * threat, deal damage or heal, increase that amount by 1." Owner ruling 2026-12-04 (#1171): only what a card does as
 * it is played counts (an event's own effects, a non-event's play-time effects); an ally's basic thwart and an
 * upgrade's later Action do not, nor do player side schemes (left out by the query). Empowerment sits on a support here.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps, EventPattern } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands } from "./testing/drive.js";
import { stubAlly, stubEvent, stubMainScheme, stubSupport, stubUpgrade, stubVillain } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const ASPECT_OR_BASIC: TargetQuery = {
  anyOf: [{ classification: "aspect" }, { classification: "basic" }],
  not: { playerSideScheme: true },
};
const fromPlay = (on: EventPattern["on"]): EventPattern => ({ on, fromPlayOf: ASPECT_OR_BASIC });
const EMPOWERMENT_ABILITY = stubAbility("empowerment.interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    wouldBeDealt: true,
    on: {
      on: ["removeThreat", "dealDamage", "healDamage"],
      anyOf: [fromPlay("removeThreat"), fromPlay("dealDamage"), fromPlay("healDamage")],
    },
  },
  effects: [{ kind: "increaseAmount", amount: { kind: "const", value: 1 } }],
} satisfies AbilityDefinition);
const EMPOWERMENT = stubSupport({ id: "empowerment", cost: 0, abilities: [EMPOWERMENT_ABILITY.ref] });

const two = { kind: "const", value: 2 } as const;
const action = (id: string, effects: AbilityDefinition["effects"]) =>
  stubAbility(id, { trigger: { kind: "action" }, effects } satisfies AbilityDefinition);
const REMOVE = action("remove.action", [{ kind: "removeThreat", target: { kind: "mainScheme" }, amount: two }]);
const HEAL = action("heal.action", [
  { kind: "heal", target: { kind: "identityOf", player: { kind: "controller" } }, amount: two },
]);
const BLAST = action("blast.action", [{ kind: "dealDamage", target: { kind: "villain" }, amount: two }]);
const ASPECT_REMOVE = stubEvent({ id: "aspect-remove", cost: 0, aspect: "justice", abilities: [REMOVE.ref] });
const BASIC_HEAL = stubEvent({ id: "basic-heal", cost: 0, aspect: "basic", abilities: [HEAL.ref] });
const ASPECT_BLAST = stubEvent({ id: "aspect-blast", cost: 0, aspect: "aggression", abilities: [BLAST.ref] });
const HERO_BLAST = stubEvent({ id: "hero-blast", cost: 0, aspect: "hero:hero", abilities: [BLAST.ref] });
/** A basic ally (THW 1): its basic thwart is no play of a card. */
const HELPER = stubAlly({ id: "helper", cost: 0, atk: 1, thw: 1, hp: 3, aspect: "justice" });
/** "Action: remove 2 threat from the main scheme." A basic upgrade's later Action. */
const UPGRADE_REMOVE = action("gadget.action", [{ kind: "removeThreat", target: { kind: "mainScheme" }, amount: two }]);
const GADGET = stubUpgrade({ id: "gadget", cost: 0, abilities: [UPGRADE_REMOVE.ref] });
/** "Response: After this ally enters play, deal 2 damage to the villain": a play-time effect of a non-event. */
const ARRIVAL = stubAbility("arrival.response", {
  trigger: { kind: "response", forced: true, on: { on: "cardEntersPlay", selfIs: "target" } },
  effects: [{ kind: "dealDamage", target: { kind: "villain" }, amount: two }],
} satisfies AbilityDefinition);
const ARRIVING = stubAlly({ id: "arriving", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [ARRIVAL.ref] });

const VILLAIN = stubVillain({ id: "plain", stages: [{ hp: flat(30), atk: 0, sch: 0 }] });
const SCHEME = stubMainScheme({
  id: "long",
  stages: [{ startingThreat: flat(10), targetThreat: flat(99), acceleration: flat(0) }],
});
const deps: EngineDeps = depsOf(EMPOWERMENT_ABILITY, REMOVE, HEAL, BLAST, UPGRADE_REMOVE, ARRIVAL);

function start(withEmpowerment = true): GameState {
  const base = gameAtFirstTurn({
    cards: [
      EMPOWERMENT,
      ASPECT_REMOVE,
      BASIC_HEAL,
      ASPECT_BLAST,
      HERO_BLAST,
      HELPER,
      GADGET,
      ARRIVING,
      VILLAIN,
      SCHEME,
    ],
    deps,
    villain: VILLAIN,
    mainScheme: SCHEME,
    deck: [EMPOWERMENT, ASPECT_REMOVE, BASIC_HEAL, ASPECT_BLAST, HERO_BLAST, HELPER, GADGET, ARRIVING].map((c) => c.id),
  });
  const state: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
  };
  // The hero has 5 damage to heal.
  const hero = mustPlayer(state, P1).identity.instanceId;
  const hurt: GameState = {
    ...state,
    instances: { ...state.instances, [hero]: { ...mustInstance(state, hero), damage: 5 } },
  };
  return withEmpowerment ? playerCardIntoPlay(hurt, EMPOWERMENT.id, P1).state : hurt;
}

const villainDamage = (state: GameState): number => mustInstance(state, state.villains[0]!.instanceId).damage;
const mainScheme = (state: GameState): InstanceId => state.mainScheme!.instanceId;
const threat = (state: GameState): number => mustInstance(state, mainScheme(state)).threat;
const heroDamage = (state: GameState): number => mustInstance(state, mustPlayer(state, P1).identity.instanceId).damage;
const play = (id: InstanceId): Command => ({
  type: "playCard",
  playerId: P1,
  cardInstanceId: id,
  payment: [],
  attachToInstanceId: null,
});
function run(state: GameState, ...commands: readonly Command[]): GameState {
  const { state: after, session } = runCommands(state, deps, ...commands);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(after);
  return after;
}
function playGiven(state: GameState, card: { readonly id: string }): GameState {
  const given = giveCard(state, P1, card.id as never);
  return run(given.state, play(given.id));
}

describe("increaseAmount heard through fromPlayOf (#1171, powerhouse-dh Empowerment)", () => {
  it("an aspect event removing 2 threat removes 3", () => {
    expect(threat(playGiven(start(false), ASPECT_REMOVE))).toBe(8);
    expect(threat(playGiven(start(), ASPECT_REMOVE))).toBe(7);
  });

  it("a basic event healing 2 heals 3", () => {
    expect(heroDamage(playGiven(start(false), BASIC_HEAL))).toBe(3);
    expect(heroDamage(playGiven(start(), BASIC_HEAL))).toBe(2);
  });

  it("an aspect event dealing 2 damage deals 3", () => {
    expect(villainDamage(playGiven(start(false), ASPECT_BLAST))).toBe(2);
    expect(villainDamage(playGiven(start(), ASPECT_BLAST))).toBe(3);
  });

  it("a played ally's enters-play damage, resolved during its play, is increased", () => {
    expect(villainDamage(playGiven(start(), ARRIVING))).toBe(3);
  });

  it("an identity-specific event is not increased", () => {
    expect(villainDamage(playGiven(start(), HERO_BLAST))).toBe(2);
  });

  it("an aspect ally's basic thwart is not increased", () => {
    const put = playerCardIntoPlay(start(), HELPER.id, P1);
    const state = run(put.state, {
      type: "basicThwart",
      playerId: P1,
      thwarterInstanceId: put.id,
      schemeInstanceId: mainScheme(put.state),
    });
    expect(threat(state)).toBe(9);
  });

  it("a basic upgrade's later Action is not increased", () => {
    const put = playerCardIntoPlay(start(), GADGET.id, P1);
    const state = run(put.state, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: put.id,
      abilityId: UPGRADE_REMOVE.ref.id,
      payment: [],
    });
    expect(threat(state)).toBe(8);
  });

  it("logs the increase", () => {
    const given = giveCard(start(), P1, ASPECT_REMOVE.id);
    const { events: logged } = runCommands(given.state, deps, play(given.id));
    expect(logged).toContainEqual({
      type: "amountIncreased",
      of: "removeThreat",
      targetInstanceId: mainScheme(given.state),
      amount: 1,
    });
  });
});
