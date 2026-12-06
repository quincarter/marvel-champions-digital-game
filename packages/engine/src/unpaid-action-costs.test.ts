/**
 * Costs left unpaid as they are paid (issue #1235) on the paths with no ability frame of their own: an additional cost
 * to change form (`RuleSpec formChangeCost`), a basic power's own additional cost (`basicPowerCosts`) and an additional
 * cost to attack an enemy (`RuleSpec additionalAttackCost`). A status card replaced in its "would be given" window, or
 * a hand card gone before a discard cost is paid, leaves the cost unpaid, so the change, the power or the attack does
 * not occur (RRG 1.8 "Cost", p. 14: "if they cannot pay for all of the costs at once, then they do not pay any of the
 * costs and the effect associated with the costs does not occur"; "Initiating Abilities", p. 24, step 5: interrupts to
 * a cost resolve before it is paid). What was paid stays paid (the owner's decision on #1217; FFG ruling October 12,
 * 2026 - Ruling 5).
 *
 * Stunned and confused status cards replace a basic power at step 6, once its costs are paid (FFG ruling April 30,
 * 2026 - Ruling 5; RRG 1.8 "Stun, Stunned", p. 41; "Confuse, Confused", p. 13): a cost that fails never reaches it, so
 * the status card stays; one the cost itself gave the character takes effect. Synthetic cards only.
 */

import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, EngineDeps, RuleSpec } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, StatusName, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubMinion, stubSupport } from "./testing/fixtures.js";
import { giveCard, TREACHERY } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

const you = { kind: "controller" } as const;
const yourIdentity: TargetRef = { kind: "identityOf", player: you };
const give = (status: StatusName, to: TargetRef = yourIdentity): AbilityCost => ({ giveStatus: { status, to } });
const counted = (counterType: string): EffectSpec => ({
  kind: "addCounters",
  target: { kind: "self" },
  counterType,
  amount: { kind: "const", value: 1 },
});
const constant = (id: string, rules: readonly RuleSpec[]) =>
  stubAbility(id, { trigger: { kind: "constant", rules }, effects: [] });
const powerCost = (id: string, power: "attack" | "thwart", cost: AbilityCost) =>
  stubAbility(id, { trigger: { kind: "constant", basicPowerCosts: [{ power, cost }] }, effects: [] });

/** "Forced Interrupt: When a character would be given a status card, place 1 shield counter here instead." */
const SHIELD_INTERRUPT = stubAbility("unpaid-shield.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, would: true, on: { on: "statusBeingGiven" } },
  effects: [{ kind: "replaceTriggeringEvent", with: [counted("shield")] }],
});
const SHIELD = stubSupport({ id: "unpaid-shield", cost: 0, abilities: [SHIELD_INTERRUPT.ref] });

/** "Forced Interrupt: When a character would be given a status card, discard 1 card at random from your hand." */
const DROP_INTERRUPT = stubAbility("unpaid-drop.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, would: true, on: { on: "statusBeingGiven" } },
  effects: [{ kind: "discardFromHand", player: you, amount: { kind: "const", value: 1 }, random: true }],
});
const DROP = stubSupport({ id: "unpaid-drop", cost: 0, abilities: [DROP_INTERRUPT.ref] });

/** "As an additional cost to change form, confuse your hero." */
const DIZZY_COST = constant("unpaid-dizzy.constant", [{ kind: "formChangeCost", player: you, cost: give("confused") }]);
const DIZZY = stubSupport({ id: "unpaid-dizzy", cost: 0, abilities: [DIZZY_COST.ref] });

/** The player's own card: "Action: Change form." */
const SWITCH_ACTION = stubAbility("unpaid-switch.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "changeForm", player: you }],
});
const SWITCH = stubSupport({ id: "unpaid-switch", cost: 0, abilities: [SWITCH_ACTION.ref] });
/** The player's own card: "Action: Each player changes form." */
const SWAP_ACTION = stubAbility("unpaid-swap.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "changeForm", player: { kind: "each" } }],
});
const SWAP = stubSupport({ id: "unpaid-swap", cost: 0, abilities: [SWAP_ACTION.ref] });

/** "As an additional cost to attack unpaid-reaper, confuse your hero." */
const FEUD_COST = constant("unpaid-feud.constant", [
  { kind: "additionalAttackCost", target: { name: "unpaid-reaper" }, cost: give("confused") },
]);
const FEUD = stubSupport({ id: "unpaid-feud", cost: 0, abilities: [FEUD_COST.ref] });
/** "As an additional cost to attack unpaid-reaper, discard 1 card from your hand." */
const TOLL_COST = constant("unpaid-toll.constant", [
  { kind: "additionalAttackCost", target: { name: "unpaid-reaper" }, cost: { discardFromHand: { min: 1, max: 1 } } },
]);
const TOLL = stubSupport({ id: "unpaid-toll", cost: 0, abilities: [TOLL_COST.ref] });
const REAPER = stubMinion({ id: "unpaid-reaper", atk: 1, sch: 1, hp: 9, boostIcons: 0 });

/** Allies: "As an additional cost for this ally to attack (thwart), confuse your hero" and "…, stun this ally". */
const BRAWLER_COST = powerCost("unpaid-brawler.constant", "attack", give("confused"));
const BRAWLER = stubAlly({ id: "unpaid-brawler", cost: 0, atk: 2, thw: 1, hp: 4, abilities: [BRAWLER_COST.ref] });
const SCOUT_COST = powerCost("unpaid-scout.constant", "thwart", give("stunned"));
const SCOUT = stubAlly({ id: "unpaid-scout", cost: 0, atk: 1, thw: 2, hp: 4, abilities: [SCOUT_COST.ref] });
const RECKLESS_COST = powerCost("unpaid-reckless.constant", "attack", give("stunned", { kind: "self" }));
const RECKLESS = stubAlly({ id: "unpaid-reckless", cost: 0, atk: 2, thw: 1, hp: 4, abilities: [RECKLESS_COST.ref] });
const PLAIN = stubAlly({ id: "unpaid-plain", cost: 0, atk: 2, thw: 1, hp: 4 });

const deps: EngineDeps = depsOf(
  SHIELD_INTERRUPT,
  DROP_INTERRUPT,
  DIZZY_COST,
  SWITCH_ACTION,
  SWAP_ACTION,
  FEUD_COST,
  TOLL_COST,
  BRAWLER_COST,
  SCOUT_COST,
  RECKLESS_COST,
);
const CARDS = [SHIELD, DROP, DIZZY, SWITCH, SWAP, FEUD, TOLL, REAPER, BRAWLER, SCOUT, RECKLESS, PLAIN];
const PLAYER_CARDS = CARDS.filter((card) => card !== REAPER);

/** Every player's first turn in hero form, with `cards` in P1's play area (and the shield when asked). */
function table(shielded: boolean, cards: readonly { readonly id: CardId }[], players: 1 | 2 = 1) {
  let state = gameAtFirstTurn({
    cards: CARDS,
    deps,
    players,
    deck: PLAYER_CARDS.map((card) => card.id),
    encounter: [...copiesOf(REAPER.id, 1), ...copiesOf(TREACHERY.id, 20)],
  });
  const placed: InstanceId[] = [];
  for (const card of [...cards, ...(shielded ? [SHIELD] : [])]) {
    const put = playerCardIntoPlay(state, card.id);
    state = put.state;
    placed.push(put.id);
  }
  // In hero form, as a hero's turn usually is (the default table starts in alter-ego form).
  state = {
    ...state,
    players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 } })),
  };
  return { state, placed };
}
function run(state: GameState, command: Command): { state: GameState; events: readonly GameEvent[] } {
  const { session, events } = driveSession(startSession(state), deps, [command]);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(session.state);
  return { state: session.state, events };
}
const identity = (state: GameState, player = P1) => mustPlayer(state, player).identity;
const heroOf = (state: GameState) => mustInstance(state, identity(state).instanceId);
const stopped = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "unpaidCostStopped" ? [{ stopped: e.stopped, instanceId: e.instanceId }] : []));
const withStatus = (state: GameState, id: InstanceId, status: StatusName): GameState => ({
  ...state,
  instances: {
    ...state.instances,
    [id]: { ...mustInstance(state, id), statuses: { ...mustInstance(state, id).statuses, [status]: 1 } },
  },
});
const attackWith = (attacker: InstanceId, target: InstanceId): Command => ({
  type: "basicAttack",
  playerId: P1,
  attackerInstanceId: attacker,
  targetInstanceId: target,
});

describe("an additional cost to change form that gives a status card (#1235)", () => {
  it("the change form option: replaced, the identity does not change form", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [DIZZY]);
      const { state, events } = run(t.state, { type: "changeForm", playerId: P1 });
      expect(identity(state).form).toBe(shielded ? "hero" : "alterEgo");
      expect(heroOf(state).statuses.confused).toBe(shielded ? 0 : 1);
      expect(stopped(events)).toEqual(
        shielded ? [{ stopped: "changeForm", instanceId: identity(state).instanceId }] : [],
      );
    }
  });

  it("a card's 'change form' effect: replaced, the identity does not change form", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [DIZZY, SWITCH]);
      const { state, events } = run(t.state, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: t.placed[1]!,
        abilityId: SWITCH_ACTION.ref.id,
        payment: [],
      });
      expect(identity(state).form).toBe(shielded ? "hero" : "alterEgo");
      expect(heroOf(state).statuses.confused).toBe(shielded ? 0 : 1);
      expect(stopped(events)).toEqual(
        shielded ? [{ stopped: "changeForm", instanceId: identity(state).instanceId }] : [],
      );
    }
  });

  it("an effect changing every player's form: only the player whose cost was left unpaid stays", () => {
    const t = table(true, [DIZZY, SWAP], 2);
    const { state, events } = run(t.state, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: t.placed[1]!,
      abilityId: SWAP_ACTION.ref.id,
      payment: [],
    });
    // The cost is P1's alone (the rule's "you"); P2's change costs nothing and happens.
    expect(identity(state, P1).form).toBe("hero");
    expect(identity(state, P2).form).toBe("alterEgo");
    expect(stopped(events)).toEqual([{ stopped: "changeForm", instanceId: identity(state, P1).instanceId }]);
  });
});

describe("a basic power's own additional cost that gives a status card (#1235)", () => {
  it("a basic thwart: replaced, the thwart is not made", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [SCOUT]);
      const scheme = t.state.mainScheme.instanceId;
      const before = {
        ...t.state,
        instances: { ...t.state.instances, [scheme]: { ...mustInstance(t.state, scheme), threat: 5 } },
      };
      const { state, events } = run(before, {
        type: "basicThwart",
        playerId: P1,
        thwarterInstanceId: t.placed[0]!,
        schemeInstanceId: scheme,
      });
      expect(mustInstance(state, scheme).threat).toBe(shielded ? 5 : 3);
      expect(heroOf(state).statuses.stunned).toBe(shielded ? 0 : 1);
      expect(mustInstance(state, t.placed[0]!).exhausted).toBe(true);
      expect(stopped(events)).toEqual(shielded ? [{ stopped: "basicThwart", instanceId: t.placed[0]! }] : []);
    }
  });

  it("a stunned attacker: paid, the stunned card replaces the attack; unpaid, the attempt never reaches it", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [BRAWLER]);
      const engaged = minionEngagedWith(t.state, REAPER.id);
      const ally = t.placed[0]!;
      const { state, events } = run(withStatus(engaged.state, ally, "stunned"), attackWith(ally, engaged.id));
      expect(mustInstance(state, engaged.id).damage).toBe(0);
      expect(mustInstance(state, ally).damage).toBe(0);
      expect(mustInstance(state, ally).exhausted).toBe(true);
      // FFG ruling April 30, 2026 - Ruling 5: the status card takes effect at step 6, after the costs.
      expect(mustInstance(state, ally).statuses.stunned).toBe(shielded ? 1 : 0);
      expect(heroOf(state).statuses.confused).toBe(shielded ? 0 : 1);
      expect(stopped(events)).toEqual(shielded ? [{ stopped: "basicAttack", instanceId: ally }] : []);
    }
  });

  it("a stunned card the cost gives the attacker itself replaces that attack", () => {
    const t = table(false, [RECKLESS]);
    const engaged = minionEngagedWith(t.state, REAPER.id);
    const ally = t.placed[0]!;
    const { state, events } = run(engaged.state, attackWith(ally, engaged.id));
    // "So long as the hero is stunned when they reach step 6, the status card takes effect" (FFG ruling April 30,
    // 2026 - Ruling 5): given at step 5, it is removed instead of attacking.
    expect(mustInstance(state, engaged.id).damage).toBe(0);
    expect(mustInstance(state, ally).statuses.stunned).toBe(0);
    expect(mustInstance(state, ally).damage).toBe(0);
    expect(mustInstance(state, ally).exhausted).toBe(true);
    expect(stopped(events)).toEqual([]);
  });
});

describe("an additional cost to attack an enemy (#1235)", () => {
  it("gives a status card: replaced, the attack is not made", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [FEUD]);
      const engaged = minionEngagedWith(t.state, REAPER.id);
      const hero = identity(engaged.state).instanceId;
      const { state, events } = run(engaged.state, attackWith(hero, engaged.id));
      expect(mustInstance(state, hero).statuses.confused).toBe(shielded ? 0 : 1);
      const dealt = mustInstance(state, engaged.id).damage;
      if (shielded) expect(dealt).toBe(0);
      else expect(dealt).toBeGreaterThan(0);
      // Exhausting is the attack's cost and stays paid.
      expect(mustInstance(state, hero).exhausted).toBe(true);
      expect(stopped(events)).toEqual(shielded ? [{ stopped: "basicAttack", instanceId: hero }] : []);
    }
  });

  it("discards a card no longer in hand when it is paid: an ally's attack is not made and deals it no consequential damage", () => {
    // The ally's own cost confuses the hero; an interrupt to that card discards the only card in hand, so the
    // additional cost to attack the reaper finds nothing to discard (`additionalAttackCostNotPaid`).
    for (const dropped of [true, false]) {
      const t = table(false, dropped ? [BRAWLER, TOLL, DROP] : [BRAWLER, TOLL]);
      const engaged = minionEngagedWith(t.state, REAPER.id);
      const given = giveCard(engaged.state, P1, PLAIN.id);
      const start = {
        ...given.state,
        players: given.state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [given.id] } : p)),
      };
      const ally = t.placed[0]!;
      const { state, events } = run(start, attackWith(ally, engaged.id));
      expect(mustPlayer(state, P1).hand).toEqual([]);
      expect(mustInstance(state, engaged.id).damage).toBe(dropped ? 0 : 2);
      expect(mustInstance(state, ally).damage).toBe(dropped ? 0 : 1);
      expect(mustInstance(state, ally).exhausted).toBe(true);
      expect(events.some((e) => e.type === "additionalAttackCostNotPaid")).toBe(dropped);
      // No attack event was made: the attack's events are pushed only once its costs are paid.
      const attacked = events.some((e) => e.type === "triggerEvent" && e.event.kind === "attack");
      expect(attacked).toBe(!dropped);
      expect(stopped(events)).toEqual(dropped ? [{ stopped: "basicAttack", instanceId: ally }] : []);
    }
  });
});
