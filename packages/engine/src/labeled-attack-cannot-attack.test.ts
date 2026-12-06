/**
 * An "(attack)" ability whose attacker cannot attack at all cannot be initiated, however its damage is scripted (#1246).
 *
 * RRG 1.8 "Labeled Ability" (p. 26) and FFG ruling June 17, 2025 (Multitalented: "your hero is considered to have
 * 'attacked'" whichever resources were paid): using the ability is an attack even when its damage sits in a branch that
 * is not taken. RRG 1.8 "'Cannot'" (p. 11) and FFG ruling Jan 18, 2023 (Vision, Intangible): a character that cannot
 * attack makes no attack. The attack an ability begins is another character's when every attack instruction names
 * that character (#1211), so a rule on the hero does not refuse it.
 *
 * Intangible ("[Attached character] cannot attack") is stubbed: the engine's tests cannot import the card scripts.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps, RuleSpec } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand } from "./engine.js";
import { playerId, type InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubAlly, stubEvent, stubMainScheme, stubMinion, stubUpgrade, stubVillain } from "./testing/fixtures.js";
import { giveCard, newGame, RESOURCE, runWith, settle } from "./testing/scenario.js";

const p1 = playerId("p1");
const endTurn: Command = { type: "endTurn", playerId: p1 };
const toHero: Command = { type: "changeForm", playerId: p1 };

const VILLAIN = stubVillain({ id: "villain", stages: [{ hp: flat(50), atk: 1, sch: 1 }] });
const SCHEME = stubMainScheme({
  id: "scheme",
  stages: [{ startingThreat: flat(0), targetThreat: flat(200), acceleration: flat(0) }],
});
const THUG = stubMinion({ id: "thug", atk: 0, sch: 0, hp: 9, boostIcons: 0 });

const n = (value: number) => ({ kind: "const", value }) as const;
const yourIdentity = { kind: "identityOf", player: { kind: "controller" } } as const;
/**
 * Multitalented's shape: "Hero Action (attack): Heal 2 damage from your hero. If <not taken>, deal 2 damage to the
 * villain." The branch is never taken in hero form, so the heal is the only part that resolves.
 */
const BRANCHED_ABILITY = stubAbility("branched.action", {
  trigger: { kind: "action" },
  label: ["attack"],
  effects: [
    { kind: "heal", target: yourIdentity, amount: n(2) },
    {
      kind: "if",
      condition: { kind: "form", player: { kind: "controller" }, form: "alterEgo" },
      then: [{ kind: "attack", target: { kind: "villain" }, amount: n(2) }],
    },
  ],
});
const BRANCHED = stubEvent({ id: "branched", cost: 0, abilities: [BRANCHED_ABILITY.ref] });
/** The same, labeled "(attack, thwart)" as Multitalented is: the confused hero's thwart waiver does not reach it. */
const DUAL_ABILITY = stubAbility("dual.action", { ...BRANCHED_ABILITY.definition, label: ["attack", "thwart"] });
const DUAL = stubEvent({ id: "dual", cost: 0, abilities: [DUAL_ABILITY.ref] });
/** An ally's "Action (attack): This ally attacks the villain": the attack is the ally's (#1211). */
const SIC_ABILITY = stubAbility("sic.action", {
  trigger: { kind: "action" },
  label: ["attack"],
  effects: [{ kind: "attack", target: { kind: "villain" }, amount: n(1), attacker: { kind: "self" } }],
});
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [SIC_ABILITY.ref] });
const INTANGIBLE_RULE = stubAbility("intangible.constant", {
  trigger: {
    kind: "constant",
    rules: [
      { kind: "cannotAttack", attacker: { hostOfSelf: true }, target: { categories: ["enemy"] } } satisfies RuleSpec,
    ],
  },
  effects: [],
});
const INTANGIBLE = stubUpgrade({ id: "intangible", cost: 0, abilities: [INTANGIBLE_RULE.ref] });
const deps: EngineDeps = depsOf(BRANCHED_ABILITY, DUAL_ABILITY, SIC_ABILITY, INTANGIBLE_RULE);

const playCommand = (card: InstanceId, attachTo: InstanceId | null = null): Command => ({
  type: "playCard",
  playerId: p1,
  cardInstanceId: card,
  payment: [],
  attachToInstanceId: attachTo,
});

/** P1's second turn in hero form, the hero wounded, the ally in play, and Intangible on `intangible` (or nowhere). */
function table(intangible: "hero" | "ally" | null) {
  const start = newGame({
    villain: VILLAIN,
    mainScheme: SCHEME,
    extraCards: [THUG, BUDDY, BRANCHED, DUAL, INTANGIBLE],
    encounterDeck: Array.from({ length: 12 }, () => THUG.id),
    deck: [...Array.from({ length: 20 }, () => RESOURCE.id), BUDDY.id, BRANCHED.id, DUAL.id, INTANGIBLE.id],
    deps,
  });
  const second = settle(runWith(deps, start, toHero, endTurn), undefined, deps);
  const hero = mustPlayer(second, p1).identity.instanceId;
  const givenAlly = giveCard(second, p1, BUDDY.id);
  let state: GameState = runWith(deps, givenAlly.state, playCommand(givenAlly.id));
  const ally = givenAlly.id;
  state = { ...state, instances: { ...state.instances, [hero]: { ...mustInstance(state, hero), damage: 3 } } };
  if (intangible) {
    const host = intangible === "hero" ? hero : ally;
    const given = giveCard(state, p1, INTANGIBLE.id);
    state = runWith(deps, given.state, playCommand(given.id, hero));
    if (host !== hero) {
      const without = (id: InstanceId) => mustInstance(state, id).attachments.filter((a) => a !== given.id);
      state = {
        ...state,
        instances: {
          ...state.instances,
          [given.id]: { ...mustInstance(state, given.id), attachedTo: host },
          [hero]: { ...mustInstance(state, hero), attachments: without(hero) },
          [host]: { ...mustInstance(state, host), attachments: [...without(host), given.id] },
        },
      };
    }
    if (mustInstance(state, given.id).attachedTo !== host) throw new Error("intangible not attached");
  }
  return { state, hero, ally };
}

const offered = (state: GameState, kind: "playCard" | "useAbility", id: InstanceId) => {
  const actions = legalActions(state, p1, deps);
  return actions.kind === "turn" && actions.legal.some((a) => a.action.kind === kind && a.action.instanceId === id);
};
const useSic = (ally: InstanceId): Command => ({
  type: "useAbility",
  playerId: p1,
  cardInstanceId: ally,
  abilityId: SIC_ABILITY.ref.id,
  payment: [],
});

describe("#1246: an (attack) ability whose attacker cannot attack at all cannot be initiated", () => {
  it("a branch-only attack with a heal of its own is playable while the hero may attack", () => {
    const { state } = table(null);
    const given = giveCard(state, p1, BRANCHED.id);
    expect(offered(given.state, "playCard", given.id)).toBe(true);
  });

  it("the same event is refused, heal and all, while the hero cannot attack", () => {
    const { state, hero } = table("hero");
    const given = giveCard(state, p1, BRANCHED.id);
    expect(offered(given.state, "playCard", given.id)).toBe(false);
    const result = applyCommand(given.state, playCommand(given.id), deps);
    expect(result.ok).toBe(false);
    expect(mustInstance(given.state, hero).damage).toBe(3);
  });

  it("an ally's own (attack) ability is not refused by a rule on the hero (#1211), and is by one on the ally", () => {
    const onHero = table("hero");
    expect(offered(onHero.state, "useAbility", onHero.ally)).toBe(true);
    const onAlly = table("ally");
    expect(offered(onAlly.state, "useAbility", onAlly.ally)).toBe(false);
    expect(applyCommand(onAlly.state, useSic(onAlly.ally), deps).ok).toBe(false);
  });

  it("a confused hero who cannot attack is refused an ability labeled both attack and thwart", () => {
    const { state, hero } = table("hero");
    const given = giveCard(state, p1, DUAL.id);
    const confused: GameState = {
      ...given.state,
      instances: {
        ...given.state.instances,
        [hero]: { ...mustInstance(given.state, hero), statuses: { stunned: 0, confused: 1, tough: 0 } },
      },
    };
    expect(offered(confused, "playCard", given.id)).toBe(false);
    expect(applyCommand(confused, playCommand(given.id), deps).ok).toBe(false);
  });

  it("a stunned hero does not waive the ally's own prohibition: the stun waiver is the target's, not the attacker's", () => {
    const { state, hero, ally } = table("ally");
    const stunned: GameState = {
      ...state,
      instances: {
        ...state.instances,
        [hero]: { ...mustInstance(state, hero), statuses: { stunned: 1, confused: 0, tough: 0 } },
      },
    };
    expect(offered(stunned, "useAbility", ally)).toBe(false);
    expect(applyCommand(stunned, useSic(ally), deps).ok).toBe(false);
  });
});
