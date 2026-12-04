/**
 * `RuleSpec cannotDefend.basicOnly`: "Attached character cannot use basic powers" (Bound, community pack
 * `alicia-masters-est`), its defense half. Only a basic defense is stopped: a hero at the Declare Defender step, or a
 * hero a card ability declares the defender. A "(defense)"-labeled ability still makes the hero the defender, and an
 * ally still defends. A plain "cannot defend" also stops a card ability from declaring the character.
 *
 * Sources: RRG 1.8 "Defend, Defense" (p. 15): "When a card ability says to 'declare [a hero] the defender' of an
 * attack, that hero is considered to be making a basic defense"; (p. 16): "Resolving a defense-labeled ability is not
 * a basic defense"; "'Cannot'" (p. 11); FFG ruling Mar 16, 2025 (allies do not use a basic power when they defend).
 *
 * Synthetic cards. The stub hero has DEF 2; the villain attacks for 3 (ATK 2 and a 1-icon boost card).
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, RuleSpec } from "./abilities.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import type { GameEvent } from "./events.js";
import { mustInstance, mustPlayer } from "./query.js";
import { legalDefenders } from "./resolve/index.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const yourIdentity = { kind: "identityOf", player: { kind: "controller" } } as const;
const whenAttacked = { on: "enemyAttack", playerIs: "controller", usesAttackedPlayer: true } as const;
const support = (id: string, ...abilities: readonly ReturnType<typeof stubAbility>[]) =>
  stubSupport({ id, cost: 0, abilities: abilities.map((ability) => ability.ref) });
const lock = (id: string, rule: RuleSpec) =>
  stubAbility(id, def({ trigger: { kind: "constant", rules: [rule] }, effects: [] }));

/** "Each character cannot use basic powers": the defense half, on every character. */
const BOUND_ABILITY = lock("bound.constant", {
  kind: "cannotDefend",
  target: { categories: ["character"] },
  basicOnly: true,
});
const BOUND = support("bound", BOUND_ABILITY);
/** "Your hero cannot defend." */
const WARD_ABILITY = lock("ward.constant", { kind: "cannotDefend", target: { categories: ["hero"] } });
const WARD = support("ward", WARD_ABILITY);
/** Herc's Helm's shape: "Hero Interrupt (defense): When an enemy attacks you, …" (declares nobody itself). */
const HELM_ABILITY = stubAbility(
  "helm.interrupt",
  def({ trigger: { kind: "interrupt", forced: true, on: whenAttacked }, label: ["defense"], effects: [] }),
);
const HELM = support("helm", HELM_ABILITY);
/** Bamf!'s shape: "When an enemy attacks you, declare your hero the defender without exhausting them." */
const DECLARE_ABILITY = stubAbility(
  "declare.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: whenAttacked },
    effects: [{ kind: "declareDefender", character: yourIdentity }],
  }),
);
const DECLARE = support("declare", DECLARE_ABILITY);
/** Shieldmaiden's shape: "Interrupt (defense): When an enemy attacks you, declare your hero the defender." */
const LABELED_DECLARE_ABILITY = stubAbility(
  "labeled-declare.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: whenAttacked },
    label: ["defense"],
    effects: [{ kind: "declareDefender", character: yourIdentity }],
  }),
);
const LABELED_DECLARE = support("labeled-declare", LABELED_DECLARE_ABILITY);
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 9 });
/** "Allies cannot defend." */
const NO_ALLIES_ABILITY = lock("no-allies.constant", { kind: "cannotDefend", target: { categories: ["ally"] } });
const NO_ALLIES = support("no-allies", NO_ALLIES_ABILITY);
/** Colossus's shape: "When an enemy attacks you, declare this ally the defender without exhausting it." */
const SENTRY_ABILITY = stubAbility(
  "sentry.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: whenAttacked },
    effects: [{ kind: "declareDefender", character: { kind: "self" } }],
  }),
);
const SENTRY = stubAlly({ id: "sentry", cost: 0, atk: 1, thw: 1, hp: 9, abilities: [SENTRY_ABILITY.ref] });
/** Mutant Protectors' shape: "Interrupt (defense): When an enemy attacks you, declare this ally the defender." */
const PROTECTOR_ABILITY = stubAbility(
  "protector.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: whenAttacked },
    label: ["defense"],
    effects: [{ kind: "declareDefender", character: { kind: "self" } }],
  }),
);
const PROTECTOR = stubAlly({ id: "protector", cost: 0, atk: 1, thw: 1, hp: 9, abilities: [PROTECTOR_ABILITY.ref] });
/** "Your hero must pay 1 resource to defend." */
const TAX_ABILITY = lock("tax.constant", {
  kind: "additionalPowerCost",
  character: { categories: ["hero"] },
  powers: ["defend"],
  resources: 1,
});
const TAX = support("tax", TAX_ABILITY);

const CARDS = [BOUND, WARD, HELM, DECLARE, LABELED_DECLARE, BUDDY, NO_ALLIES, SENTRY, PROTECTOR, TAX];
const deps = depsOf(
  BOUND_ABILITY,
  WARD_ABILITY,
  HELM_ABILITY,
  DECLARE_ABILITY,
  LABELED_DECLARE_ABILITY,
  NO_ALLIES_ABILITY,
  SENTRY_ABILITY,
  PROTECTOR_ABILITY,
  TAX_ABILITY,
);

/** P1 in hero form with `cards` in play. */
function table(cards: readonly { readonly id: (typeof BOUND)["id"] }[]): { state: GameState; hero: InstanceId } {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: CARDS.map((card) => card.id) });
  for (const card of cards) state = playerCardIntoPlay(state, card.id).state;
  const hero = mustPlayer(state, P1).identity.instanceId;
  state = {
    ...state,
    players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 } })),
  };
  return { state, hero };
}

/** The villain phase's attack on P1, declining the Declare Defender step if it is offered. */
function villainAttack(cards: readonly { readonly id: (typeof BOUND)["id"] }[]) {
  const { state, hero } = table(cards);
  const offered: string[][] = [];
  const pick = (current: GameState): readonly string[] => {
    if (current.pendingChoice?.prompt.kind !== "declareDefender") return defaultPick(current);
    const prompt = current.pendingChoice.prompt as { options?: readonly { id?: string }[] };
    offered.push((prompt.options ?? []).flatMap((option) => (option.id ? [option.id] : [])));
    return ["decline"];
  };
  const driven = driveSession(startSession(state), deps, [{ type: "endTurn", playerId: P1 }], pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  const after = driven.session.state;
  const inPlay = (id: string) =>
    mustPlayer(after, P1).playArea.find((instance) => mustInstance(after, instance).cardId === id)!;
  return { events: driven.events, hero, offered, inPlay, heroDamage: mustInstance(after, hero).damage };
}

/** Each resolved `defended` announcement, as [defender, basic]. */
const defended = (events: readonly GameEvent[]) =>
  events.flatMap((event) =>
    event.type === "triggerEvent" && event.phase === "resolved" && event.event.kind === "defended"
      ? [[event.event.defenderInstanceId, event.event.basic]]
      : [],
  );

describe("`cannotDefend.basicOnly` (Bound: 'cannot use basic powers')", () => {
  it("the hero is not offered at the Declare Defender step; an ally still is", () => {
    const { state, hero } = table([BOUND]);
    const buddy = playerCardIntoPlay(state, BUDDY.id);
    const defenders = legalDefenders(buddy.state, P1, deps, buddy.state.activeVillainId);
    expect(defenders).not.toContain(hero);
    expect(defenders).toContain(buddy.id);
  });

  it("without the rule the hero is offered (control)", () => {
    const { state, hero } = table([]);
    expect(legalDefenders(state, P1, deps, state.activeVillainId)).toContain(hero);
  });

  it("a '(defense)' ability (Herc's Helm) still makes the hero the defender: not basic, DEF does not count", () => {
    const run = villainAttack([BOUND, HELM]);
    expect(defended(run.events)).toEqual([[run.hero, false]]);
    expect(run.heroDamage).toBe(3);
  });

  it("'declare your hero the defender' (a basic defense) does not happen: the attack is undefended", () => {
    const run = villainAttack([BOUND, DECLARE]);
    expect(defended(run.events)).toEqual([]);
    expect(run.heroDamage).toBe(3);
  });

  it("a '(defense)' ability that declares the hero: the label's defense stands, the basic one is refused", () => {
    const run = villainAttack([BOUND, LABELED_DECLARE]);
    expect(defended(run.events)).toEqual([[run.hero, false]]);
    expect(run.heroDamage).toBe(3);
  });
});

describe("`cannotDefend.basicOnly` and allies (an ally's defense is never a basic one)", () => {
  it("an ally a card ability declares the defender still defends", () => {
    const run = villainAttack([BOUND, SENTRY]);
    expect(defended(run.events)).toEqual([[run.inPlay(SENTRY.id), false]]);
    expect(run.heroDamage).toBe(0);
  });
});

describe("a hero's additional cost to defend is not asked for a declaration that cannot happen", () => {
  it("Bound: the hero is not declared, so nothing is asked", () => {
    const run = villainAttack([BOUND, TAX, DECLARE]);
    expect(run.events.some((event) => event.type === "additionalPowerCostAsked")).toBe(false);
    expect(defended(run.events)).toEqual([]);
  });

  it("without Bound the cost is asked (control)", () => {
    const run = villainAttack([TAX, DECLARE]);
    expect(run.events.some((event) => event.type === "additionalPowerCostAsked")).toBe(true);
  });
});

describe("a plain 'cannot defend' stops a card ability's declaration too ('Cannot', RRG 1.8 p. 11)", () => {
  it("'declare your hero the defender' on a hero who cannot defend: undefended", () => {
    const run = villainAttack([WARD, DECLARE]);
    expect(defended(run.events)).toEqual([]);
    expect(run.heroDamage).toBe(3);
  });

  it("a '(defense)' ability declaring an ally that cannot defend: the label makes the hero the defender (ruling #60)", () => {
    const run = villainAttack([NO_ALLIES, PROTECTOR]);
    expect(defended(run.events)).toEqual([[run.hero, false]]);
    expect(run.heroDamage).toBe(3);
  });

  it("without the rule the declaration is a basic defense (control)", () => {
    const run = villainAttack([DECLARE]);
    expect(defended(run.events)).toEqual([[run.hero, true]]);
    expect(run.heroDamage).toBe(1);
  });
});
