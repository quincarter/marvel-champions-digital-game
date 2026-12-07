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
import { characterProfile, mustInstance, mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { EffectSpec, StatusName, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubMinion, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCard, giveCards, TREACHERY } from "./testing/scenario.js";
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
const THUG = stubMinion({ id: "unpaid-thug", atk: 1, sch: 1, hp: 9, boostIcons: 0 });

const two = { kind: "const", value: 2 } as const;
const minions = { categories: ["minion"] } as const;
const action = (id: string, label: "attack" | null, effects: readonly EffectSpec[]) =>
  stubAbility(id, { trigger: { kind: "action" }, ...(label ? { label: [label] } : {}), effects });
/** "Action (attack): Deal 2 damage to each minion." */
const SWEEP_ACTION = action("unpaid-sweep.action", "attack", [
  { kind: "dealDamage", target: { kind: "each", query: minions }, amount: two },
]);
const SWEEP = stubSupport({ id: "unpaid-sweep", cost: 0, abilities: [SWEEP_ACTION.ref] });
/** "Action (attack): Deal 4 damage divided among minions." */
const STING_ACTION = action("unpaid-sting.action", "attack", [
  { kind: "divide", what: "damage", amount: { kind: "const", value: 4 }, among: minions, chooser: you },
]);
const STING = stubSupport({ id: "unpaid-sting", cost: 0, abilities: [STING_ACTION.ref] });
/** "Action (attack): Your hero attacks unpaid-reaper for 2." (an `attack` effect) */
const STRIKE_ACTION = action("unpaid-strike.action", "attack", [
  { kind: "attack", target: { kind: "each", query: { name: "unpaid-reaper" } }, amount: two },
]);
const STRIKE = stubSupport({ id: "unpaid-strike", cost: 0, abilities: [STRIKE_ACTION.ref] });

/** "As an additional cost to change form, take 1 damage." */
const ACHE_COST = constant("unpaid-ache.constant", [{ kind: "formChangeCost", player: you, cost: { damageSelf: 1 } }]);
const ACHE = stubSupport({ id: "unpaid-ache", cost: 0, abilities: [ACHE_COST.ref] });
/** "As an additional cost to change form, take 1 indirect damage." */
const STRAIN_COST = constant("unpaid-strain.constant", [
  { kind: "formChangeCost", player: you, cost: { indirectDamage: 1 } },
]);
const STRAIN = stubSupport({ id: "unpaid-strain", cost: 0, abilities: [STRAIN_COST.ref] });
/** "Forced Interrupt: When an identity would take damage, prevent 1 of it." */
const PADDING_INTERRUPT = stubAbility("unpaid-padding.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { categories: ["identity"] } } },
  effects: [{ kind: "preventDamage", amount: { kind: "const", value: 1 } }],
});
const PADDING = stubSupport({ id: "unpaid-padding", cost: 0, abilities: [PADDING_INTERRUPT.ref] });

/** "Action: Each ally gets +2 ATK for its next basic attack." */
const KICK_ACTION = action("unpaid-kick.action", null, [
  {
    kind: "modifyStatUntil",
    stat: "atk",
    amount: two,
    target: { kind: "each", query: { categories: ["ally"] } },
    until: { kind: "nextBasicPower", powers: ["attack"] },
  },
]);
const KICK = stubSupport({ id: "unpaid-kick", cost: 0, abilities: [KICK_ACTION.ref] });
/** "Forced Interrupt: When a character uses a basic power, …" and "Forced Response: After …": a counter each. */
const USING_INTERRUPT = stubAbility("unpaid-watch.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "basicPowerUsing" } },
  effects: [counted("using")],
});
const USED_RESPONSE = stubAbility("unpaid-watch.forced-response", {
  trigger: { kind: "response", forced: true, on: { on: "basicPowerUsed" } },
  effects: [counted("used")],
});
const WATCH = stubSupport({ id: "unpaid-watch", cost: 0, abilities: [USING_INTERRUPT.ref, USED_RESPONSE.ref] });
/** "Forced Interrupt: When a character would attack, cancel it and place 1 web counter here." (Webbed Up's shape) */
const WEB_INTERRUPT = stubAbility("unpaid-web.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "characterWouldAct", eventIs: { act: "attack" } } },
  effects: [{ kind: "replaceTriggeringEvent", with: [counted("web")] }],
});
const WEB = stubSupport({ id: "unpaid-web", cost: 0, abilities: [WEB_INTERRUPT.ref] });
/** "Action (attack): Deal 2 damage to each minion. Then place 1 counter here." */
const SWEEP_THEN_ACTION = action("unpaid-sweep-then.action", "attack", [
  { kind: "dealDamage", target: { kind: "each", query: minions }, amount: two },
  { kind: "then", effects: [counted("after")] },
]);
const SWEEP_THEN = stubSupport({ id: "unpaid-sweep-then", cost: 0, abilities: [SWEEP_THEN_ACTION.ref] });
/** "Action (attack): Defeat unpaid-reaper." */
const SLAY_ACTION = action("unpaid-slay.action", "attack", [
  { kind: "defeat", target: { kind: "each", query: { name: "unpaid-reaper" } } },
]);
const SLAY = stubSupport({ id: "unpaid-slay", cost: 0, abilities: [SLAY_ACTION.ref] });
/** "As an additional cost to attack unpaid-reaper, take 1 damage." */
const BRUISE_COST = constant("unpaid-bruise.constant", [
  { kind: "additionalAttackCost", target: { name: "unpaid-reaper" }, cost: { damageSelf: 1 } },
]);
const BRUISE = stubSupport({ id: "unpaid-bruise", cost: 0, abilities: [BRUISE_COST.ref] });
/** "As an additional cost to attack unpaid-thug, confuse your hero" and "…, discard 1 card from your hand." */
const THUG_GIVE_COST = constant("unpaid-thug-give.constant", [
  { kind: "additionalAttackCost", target: { name: "unpaid-thug" }, cost: give("confused") },
]);
const THUG_GIVE = stubSupport({ id: "unpaid-thug-give", cost: 0, abilities: [THUG_GIVE_COST.ref] });
const THUG_TOLL_COST = constant("unpaid-thug-toll.constant", [
  { kind: "additionalAttackCost", target: { name: "unpaid-thug" }, cost: { discardFromHand: { min: 1, max: 1 } } },
]);
const THUG_TOLL = stubSupport({ id: "unpaid-thug-toll", cost: 0, abilities: [THUG_TOLL_COST.ref] });
/** "Forced Response: After you change form, heal 1 damage from your hero." */
const MEND_RESPONSE = stubAbility("unpaid-mend.forced-response", {
  trigger: { kind: "response", forced: true, on: { on: "formChanged", playerIs: "controller" } },
  effects: [{ kind: "heal", target: yourIdentity, amount: { kind: "const", value: 1 } }],
});
const MEND = stubSupport({ id: "unpaid-mend", cost: 0, abilities: [MEND_RESPONSE.ref] });
/** "Your hero may divide its basic attack's damage among enemies." (Giant Wasp's shape) */
const GIANT_RULE = constant("unpaid-giant.constant", [
  { kind: "divideBasicPower", power: "attack", target: { categories: ["identity"], controller: "you" } },
]);
const GIANT = stubSupport({ id: "unpaid-giant", cost: 0, abilities: [GIANT_RULE.ref] });
/** "Your hero gets +1 ATK." and "+2 ATK." */
const atkUp = (id: string, amount: number) =>
  stubAbility(id, {
    trigger: {
      kind: "constant",
      modifiers: [{ stat: "atk", amount, target: { categories: ["identity"], controller: "you" } }],
    },
    effects: [],
  });
const BRACE_RULE = atkUp("unpaid-brace.constant", 1);
const BRACE = stubSupport({ id: "unpaid-brace", cost: 0, abilities: [BRACE_RULE.ref] });
const POWER_RULE = atkUp("unpaid-power.constant", 2);
const POWER = stubSupport({ id: "unpaid-power", cost: 0, abilities: [POWER_RULE.ref] });
/** "Forced Interrupt: When you use a basic power, +2 (-1) to that power for this use." (Rapid Growth's shape) */
const powerUse = (id: string, value: number) =>
  stubAbility(id, {
    trigger: { kind: "interrupt", forced: true, on: { on: "basicPowerUsing" } },
    effects: [{ kind: "modifyBasicPower", amount: { kind: "const", value } }],
  });
const GROW_INTERRUPT = powerUse("unpaid-grow.forced-interrupt", 2);
const GROW = stubSupport({ id: "unpaid-grow", cost: 0, abilities: [GROW_INTERRUPT.ref] });
const SHRINK_INTERRUPT = powerUse("unpaid-shrink.forced-interrupt", -1);
const SHRINK = stubSupport({ id: "unpaid-shrink", cost: 0, abilities: [SHRINK_INTERRUPT.ref] });
/**
 * "Forced Interrupt: When a character would attack, place 1 counter here." and "While this card has a counter, as an
 * additional cost to attack unpaid-reaper, confuse your hero.": a cost owed only once the attack's events are made.
 */
const LATE_INTERRUPT = stubAbility("unpaid-late.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "characterWouldAct", eventIs: { act: "attack" } } },
  effects: [counted("late")],
});
const LATE_COST = constant("unpaid-late.constant", [
  {
    kind: "additionalAttackCost",
    target: { name: "unpaid-reaper" },
    cost: give("confused"),
    while: { kind: "counterAtLeast", of: { kind: "self" }, counterType: "late", amount: 1 },
  },
]);
const LATE = stubSupport({ id: "unpaid-late", cost: 0, abilities: [LATE_INTERRUPT.ref, LATE_COST.ref] });
/** "Forced Response: After you attack, place 1 counter here." */
const AFTER_RESPONSE = stubAbility("unpaid-after.forced-response", {
  trigger: { kind: "response", forced: true, on: { on: "attack" } },
  effects: [counted("after")],
});
const AFTER = stubSupport({ id: "unpaid-after", cost: 0, abilities: [AFTER_RESPONSE.ref] });
/** "Your hero must divide its basic attack's damage as evenly as possible among enemies." (Bombshell's shape) */
const EVEN_RULE = constant("unpaid-even.constant", [
  { kind: "divideBasicPower", power: "attack", target: { categories: ["identity"], controller: "you" }, evenly: true },
]);
const EVEN = stubSupport({ id: "unpaid-even", cost: 0, abilities: [EVEN_RULE.ref] });
/** "Forced Interrupt: When unpaid-reaper would be attacked, cancel that attack." */
const PARRY_INTERRUPT = stubAbility("unpaid-parry.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, would: true, on: { on: "attack", targetIs: { name: "unpaid-reaper" } } },
  effects: [{ kind: "cancelTriggeringEvent" }],
});
const PARRY = stubSupport({ id: "unpaid-parry", cost: 0, abilities: [PARRY_INTERRUPT.ref] });
const GOON = stubMinion({ id: "unpaid-goon", atk: 1, sch: 1, hp: 9, boostIcons: 0 });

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
  SWEEP_ACTION,
  STING_ACTION,
  STRIKE_ACTION,
  ACHE_COST,
  STRAIN_COST,
  PADDING_INTERRUPT,
  KICK_ACTION,
  USING_INTERRUPT,
  USED_RESPONSE,
  WEB_INTERRUPT,
  GIANT_RULE,
  SWEEP_THEN_ACTION,
  SLAY_ACTION,
  BRUISE_COST,
  THUG_GIVE_COST,
  THUG_TOLL_COST,
  MEND_RESPONSE,
  BRACE_RULE,
  POWER_RULE,
  GROW_INTERRUPT,
  SHRINK_INTERRUPT,
  LATE_INTERRUPT,
  LATE_COST,
  AFTER_RESPONSE,
  EVEN_RULE,
  PARRY_INTERRUPT,
);
const CARDS = [
  SHIELD,
  DROP,
  DIZZY,
  SWITCH,
  SWAP,
  FEUD,
  TOLL,
  REAPER,
  THUG,
  BRAWLER,
  SCOUT,
  RECKLESS,
  PLAIN,
  SWEEP,
  STING,
  STRIKE,
  ACHE,
  STRAIN,
  PADDING,
  KICK,
  WATCH,
  WEB,
  GIANT,
  SWEEP_THEN,
  SLAY,
  BRUISE,
  THUG_GIVE,
  THUG_TOLL,
  MEND,
  BRACE,
  POWER,
  GROW,
  SHRINK,
  LATE,
  AFTER,
  EVEN,
  PARRY,
  GOON,
];
const PLAYER_CARDS = CARDS.filter((card) => card !== REAPER && card !== THUG && card !== GOON);

/** Every player's first turn in hero form, with `cards` in P1's play area (and the shield when asked). */
function table(shielded: boolean, cards: readonly { readonly id: CardId }[], players: 1 | 2 = 1) {
  let state = gameAtFirstTurn({
    cards: CARDS,
    deps,
    players,
    deck: PLAYER_CARDS.map((card) => card.id),
    encounter: [
      ...copiesOf(REAPER.id, 1),
      ...copiesOf(THUG.id, 1),
      ...copiesOf(GOON.id, 1),
      ...copiesOf(TREACHERY.id, 20),
    ],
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
function run(
  state: GameState,
  command: Command | readonly Command[],
  pick?: (state: GameState) => readonly string[],
): { state: GameState; events: readonly GameEvent[] } {
  const commands = Array.isArray(command) ? command : [command as Command];
  const { session, events } = driveSession(startSession(state), deps, commands, pick);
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

const useAction = (card: InstanceId, ability: { readonly ref: { readonly id: string } }): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: ability.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
  payment: [],
});
const counters = (state: GameState, id: InstanceId, type: string) => mustInstance(state, id).counters[type] ?? 0;
/** Both minions engaged with P1. */
function twoMinions(state: GameState) {
  const reaper = minionEngagedWith(state, REAPER.id);
  const thug = minionEngagedWith(reaper.state, THUG.id);
  return { state: thug.state, reaper: reaper.id, thug: thug.id };
}

describe('an additional cost to attack an enemy an "(attack)" ability\'s instruction names (#1235)', () => {
  it("each minion: replaced, the enemy with the cost is dealt nothing and not attacked; the other still is", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [FEUD, SWEEP]);
      const m = twoMinions(t.state);
      const { state, events } = run(m.state, useAction(t.placed[1]!, SWEEP_ACTION));
      expect(mustInstance(state, m.reaper).damage).toBe(shielded ? 0 : 2);
      expect(mustInstance(state, m.thug).damage).toBe(2);
      expect(heroOf(state).statuses.confused).toBe(shielded ? 0 : 1);
      const attacked = events.flatMap((e) =>
        e.type === "triggerEvent" && e.phase !== "cancelled" && e.event.kind === "characterAttacked"
          ? [e.event.targetInstanceId]
          : [],
      );
      expect(attacked.includes(m.reaper)).toBe(!shielded);
      expect(attacked.includes(m.thug)).toBe(true);
      const stops = events.flatMap((e) => (e.type === "unpaidCostStopped" ? [e] : []));
      expect(stops.map((e) => [e.stopped, e.targetInstanceId])).toEqual(shielded ? [["attack", m.reaper]] : []);
    }
  });

  it("a division: every share's cost is paid before any damage; only the unpaid enemy's share is not dealt", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [FEUD, STING]);
      const m = twoMinions(t.state);
      const split = (state: GameState): readonly string[] =>
        state.pendingChoice?.prompt.kind === "divide"
          ? [`${m.reaper}#1`, `${m.reaper}#2`, `${m.thug}#1`, `${m.thug}#2`]
          : defaultPick(state);
      const { state, events } = run(m.state, useAction(t.placed[1]!, STING_ACTION), split);
      // Owner ruling #1235 (2026-12-06), A: only the unpaid enemy's share is skipped, and its 2 damage is not dealt to
      // the other enemy (4 divided 2 + 2; the thug still takes 2, not 4).
      expect(mustInstance(state, m.reaper).damage).toBe(shielded ? 0 : 2);
      expect(mustInstance(state, m.thug).damage).toBe(2);
      expect(stoppedOn(events)).toEqual(shielded ? [m.reaper] : []);
      expect(attackedIn(events).includes(m.reaper)).toBe(!shielded);
      // The cost is settled before the first damage is dealt.
      const paidAt = events.findIndex((e) => e.type === "additionalAttackCostPaid");
      const dealtAt = events.findIndex((e) => e.type === "damageDealt");
      expect(paidAt).toBeGreaterThanOrEqual(0);
      if (dealtAt >= 0) expect(paidAt).toBeLessThan(dealtAt);
    }
  });

  it("an `attack` effect: replaced, the attack event is stopped", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [FEUD, STRIKE]);
      const engaged = minionEngagedWith(t.state, REAPER.id);
      const { state, events } = run(engaged.state, useAction(t.placed[1]!, STRIKE_ACTION));
      expect(mustInstance(state, engaged.id).damage).toBe(shielded ? 0 : 2);
      expect(stopped(events)).toEqual(shielded ? [{ stopped: "attack", instanceId: identity(state).instanceId }] : []);
    }
  });

  it("a divided basic attack with one share on the enemy with the cost: charged once; unpaid, only its share is skipped", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [FEUD, GIANT]);
      const m = twoMinions(t.state);
      const hero = identity(m.state).instanceId;
      const atk = characterProfile(m.state, hero, deps)?.atk ?? 0;
      expect(atk).toBeGreaterThan(1);
      const { state, events } = run(m.state, {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: hero,
        targetInstanceId: m.thug,
        divide: [
          { targetInstanceId: m.thug, amount: atk - 1 },
          { targetInstanceId: m.reaper, amount: 1 },
        ],
      });
      expect(events.filter((e) => e.type === "additionalAttackCostPaid")).toHaveLength(1);
      // Owner ruling #1235 (2026-12-06), A: unpaid, only the reaper's share is skipped; the thug's is made with the
      // damage declared for it, and the reaper's 1 is not moved onto the thug.
      expect(mustInstance(state, m.reaper).damage).toBe(shielded ? 0 : 1);
      expect(mustInstance(state, m.thug).damage).toBe(atk - 1);
      expect(stopped(events)).toEqual(shielded ? [{ stopped: "attack", instanceId: hero }] : []);
      expect(stoppedOn(events)).toEqual(shielded ? [m.reaper] : []);
      expect(attackedIn(events)).toEqual(shielded ? [m.thug] : [m.thug, m.reaper]);
      // The attack was made: the hero exhausted and its confused card (the cost) was replaced or given.
      expect(mustInstance(state, hero).exhausted).toBe(true);
      expect(heroOf(state).statuses.confused).toBe(shielded ? 0 : 1);
    }
  });

  it("a divided basic attack whose every share's cost is left unpaid is not made", () => {
    const t = table(true, [FEUD, THUG_GIVE, GIANT]);
    const m = twoMinions(t.state);
    const hero = identity(m.state).instanceId;
    const atk = characterProfile(m.state, hero, deps)?.atk ?? 0;
    const { state, events } = run(m.state, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: hero,
      targetInstanceId: m.thug,
      divide: [
        { targetInstanceId: m.thug, amount: atk - 1 },
        { targetInstanceId: m.reaper, amount: 1 },
      ],
    });
    expect(mustInstance(state, m.reaper).damage).toBe(0);
    expect(mustInstance(state, m.thug).damage).toBe(0);
    expect(stopped(events)).toEqual([{ stopped: "basicAttack", instanceId: hero }]);
    expect(events.some((e) => e.type === "triggerEvent" && e.event.kind === "attack")).toBe(false);
    expect(mustInstance(state, hero).exhausted).toBe(true);
  });
});

describe("a basic attack left unpaid leaves nothing of the attack behind (#1235)", () => {
  it("no 'uses a basic power' windows, and a 'next basic attack' bonus still waits", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [FEUD, PLAIN, KICK, WATCH]);
      const engaged = minionEngagedWith(t.state, REAPER.id);
      const [, ally, kick, watch] = t.placed as [InstanceId, InstanceId, InstanceId, InstanceId];
      const { state } = run(engaged.state, [useAction(kick, KICK_ACTION), attackWith(ally, engaged.id)]);
      expect(counters(state, watch, "using")).toBe(shielded ? 0 : 1);
      expect(counters(state, watch, "used")).toBe(shielded ? 0 : 1);
      const waiting = state.lastingEffects.filter((e) => e.duration.kind === "nextBasicPower");
      expect(waiting.length > 0).toBe(shielded);
      expect(mustInstance(state, engaged.id).damage).toBe(shielded ? 0 : 4);
    }
  });
});

describe("a stunned or confused character whose basic power has a cost (#1235)", () => {
  it("a stunned hero with a cost to attack: paid, the stunned card replaces it before 'would attack'", () => {
    const t = table(false, [FEUD, WEB]);
    const engaged = minionEngagedWith(t.state, REAPER.id);
    const hero = identity(engaged.state).instanceId;
    const { state } = run(withStatus(engaged.state, hero, "stunned"), attackWith(hero, engaged.id));
    // Status first, as on the path with no cost (FFG ruling April 30, 2026 - Ruling 5 puts both at step 6).
    expect(mustInstance(state, hero).statuses.stunned).toBe(0);
    expect(counters(state, t.placed[1]!, "web")).toBe(0);
    expect(mustInstance(state, hero).statuses.confused).toBe(1);
    expect(mustInstance(state, engaged.id).damage).toBe(0);
  });

  it("a confused thwarter with a status-card cost: paid, the confused card replaces it; unpaid, it stays", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [SCOUT]);
      const scout = t.placed[0]!;
      const scheme = t.state.mainScheme.instanceId;
      const before = withStatus(
        {
          ...t.state,
          instances: { ...t.state.instances, [scheme]: { ...mustInstance(t.state, scheme), threat: 5 } },
        },
        scout,
        "confused",
      );
      const { state, events } = run(before, {
        type: "basicThwart",
        playerId: P1,
        thwarterInstanceId: scout,
        schemeInstanceId: scheme,
      });
      expect(mustInstance(state, scheme).threat).toBe(5);
      expect(mustInstance(state, scout).statuses.confused).toBe(shielded ? 1 : 0);
      expect(heroOf(state).statuses.stunned).toBe(shielded ? 0 : 1);
      expect(mustInstance(state, scout).exhausted).toBe(true);
      expect(stopped(events)).toEqual(shielded ? [{ stopped: "basicThwart", instanceId: scout }] : []);
    }
  });
});

describe("damage taken as an additional cost to change form, prevented by an interrupt (#1235)", () => {
  it("the change form option: prevented, the identity does not change form", () => {
    for (const [cost, padded] of [
      [ACHE, true],
      [ACHE, false],
      [STRAIN, true],
      [STRAIN, false],
    ] as const) {
      const t = table(false, padded ? [cost, PADDING] : [cost]);
      const { state, events } = run(t.state, { type: "changeForm", playerId: P1 });
      expect(identity(state).form).toBe(padded ? "hero" : "alterEgo");
      expect(heroOf(state).damage).toBe(padded ? 0 : 1);
      expect(stopped(events)).toEqual(
        padded ? [{ stopped: "changeForm", instanceId: identity(state).instanceId }] : [],
      );
    }
  });

  it("a card's 'change form' effect: prevented, the identity does not change form", () => {
    for (const padded of [true, false]) {
      const t = table(false, padded ? [ACHE, SWITCH, PADDING] : [ACHE, SWITCH]);
      const { state, events } = run(t.state, useAction(t.placed[1]!, SWITCH_ACTION));
      expect(identity(state).form).toBe(padded ? "hero" : "alterEgo");
      expect(stopped(events)).toEqual(
        padded ? [{ stopped: "changeForm", instanceId: identity(state).instanceId }] : [],
      );
    }
  });
});

/** P1's hand set to exactly `count` copies of the plain ally (as blank cards to discard). */
function withHand(state: GameState, count: number): GameState {
  let next: GameState = { ...state, players: state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [] } : p)) };
  const ids: InstanceId[] = [];
  for (let i = 0; i < count; i++) {
    const given = giveCard(next, P1, PLAIN.id, ids);
    next = given.state;
    ids.push(given.id);
  }
  return { ...next, players: next.players.map((p) => (p.playerId === P1 ? { ...p, hand: ids } : p)) };
}
const attackedIn = (events: readonly GameEvent[]) => [
  ...new Set(
    events.flatMap((e) =>
      e.type === "triggerEvent" && e.phase !== "cancelled" && e.event.kind === "characterAttacked"
        ? [e.event.targetInstanceId]
        : [],
    ),
  ),
];
const stoppedOn = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "unpaidCostStopped" ? [e.targetInstanceId ?? null] : []));

describe('an "(attack)" ability\'s enemy left unpaid: the hand and the rest of the ability (#1235)', () => {
  it("a cost the hand cannot pay when the enemy is named: that enemy is skipped, nothing of its cost is paid", () => {
    const t = table(false, [TOLL, SWEEP]);
    const m = twoMinions(t.state);
    const { state, events } = run(withHand(m.state, 0), useAction(t.placed[1]!, SWEEP_ACTION));
    expect(mustInstance(state, m.reaper).damage).toBe(0);
    expect(mustInstance(state, m.thug).damage).toBe(2);
    expect(attackedIn(events)).toEqual([m.thug]);
    // Barred from the attack as it is named (`canAttack`): logged as skipped, never charged.
    const skipped = events.flatMap((e) => (e.type === "attackTargetSkipped" ? [e.targetInstanceId] : []));
    expect(skipped).toEqual([m.reaper]);
    expect(events.some((e) => e.type === "additionalAttackCostPaid")).toBe(false);
  });

  it("the hand emptied as another cost is paid: that enemy is not attacked, what was paid stays paid", () => {
    const t = table(false, [FEUD, TOLL, DROP, SWEEP]);
    const m = twoMinions(t.state);
    const { state, events } = run(withHand(m.state, 1), useAction(t.placed[3]!, SWEEP_ACTION));
    expect(mustPlayer(state, P1).hand).toEqual([]);
    expect(heroOf(state).statuses.confused).toBe(1);
    expect(mustInstance(state, m.reaper).damage).toBe(0);
    expect(mustInstance(state, m.thug).damage).toBe(2);
    expect(attackedIn(events)).toEqual([m.thug]);
    // One line for the enemy, not a second one for the cost.
    expect(stoppedOn(events)).toEqual([m.reaper]);
    expect(events.some((e) => e.type === "additionalAttackCostNotPaid")).toBe(false);
  });

  it("costs already known to be unpayable when the enemy's turn to pay comes: none of them is paid", () => {
    // One card in hand pays one discard: the first enemy charged takes it, and the other's two costs (a status card
    // and a discard) cannot both be paid, so neither is (RRG 1.8 "Cost", p. 14).
    const t = table(false, [TOLL, THUG_GIVE, THUG_TOLL, SWEEP]);
    const m = twoMinions(t.state);
    const { state, events } = run(withHand(m.state, 1), useAction(t.placed[3]!, SWEEP_ACTION));
    const dealt = [mustInstance(state, m.reaper).damage, mustInstance(state, m.thug).damage];
    expect(dealt.filter((n) => n === 2)).toHaveLength(1);
    expect(stoppedOn(events)).toHaveLength(1);
    if (dealt[0] === 2) expect(heroOf(state).statuses.confused).toBe(0);
  });

  it("text after a 'then' does not resolve when an enemy was not attacked; the rest does", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [FEUD, SWEEP_THEN]);
      const m = twoMinions(t.state);
      const { state } = run(m.state, useAction(t.placed[1]!, SWEEP_THEN_ACTION));
      expect(mustInstance(state, m.thug).damage).toBe(2);
      expect(counters(state, t.placed[1]!, "after")).toBe(shielded ? 0 : 1);
    }
  });

  it("a defeat instruction aimed at the enemy left unpaid: it is not defeated", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [FEUD, SLAY]);
      const engaged = minionEngagedWith(t.state, REAPER.id);
      const { state } = run(engaged.state, useAction(t.placed[1]!, SLAY_ACTION));
      expect(cardsInPlay(state).includes(engaged.id)).toBe(shielded);
    }
  });

  // Two costs to attack the reaper, in order: the hero's damage (prevented, so unpaid) or a confused card (replaced, so
  // unpaid), then a discard. The attack will be cancelled, so the discard is not asked for and both cards stay.
  it.each([
    ["damage prevented", BRUISE, PADDING],
    ["status card replaced", FEUD, SHIELD],
  ] as const)(
    "an earlier cost left unpaid (%s): a later discard cost is neither asked nor paid (#1290)",
    (_, first, failing) => {
      const t = table(false, [first, failing, TOLL]);
      const engaged = minionEngagedWith(t.state, REAPER.id);
      const given = giveCards(engaged.state, P1, PLAIN.id, SCOUT.id);
      const start = {
        ...given.state,
        players: given.state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [...given.ids] } : p)),
      };
      const hero = identity(start).instanceId;
      const { state, events } = run(start, attackWith(hero, engaged.id));
      expect(mustInstance(state, engaged.id).damage).toBe(0);
      expect(mustPlayer(state, P1).hand).toEqual(given.ids);
      const discardAsked = events.some(
        (e) =>
          e.type === "choiceRequested" && e.choice.prompt.kind === "chooseTarget" && e.choice.prompt.slot === "discard",
      );
      expect(discardAsked).toBe(false);
      expect(events.filter((e) => e.type === "additionalAttackCostPaid")).toHaveLength(1);
      expect(stopped(events)).toEqual([{ stopped: "basicAttack", instanceId: hero }]);
    },
  );

  it("damage taken as an additional cost to attack, prevented by an interrupt: the attack is not made", () => {
    for (const padded of [true, false]) {
      const t = table(false, padded ? [BRUISE, PADDING] : [BRUISE]);
      const engaged = minionEngagedWith(t.state, REAPER.id);
      const hero = identity(engaged.state).instanceId;
      const { state, events } = run(engaged.state, attackWith(hero, engaged.id));
      expect(mustInstance(state, engaged.id).damage > 0).toBe(!padded);
      expect(stopped(events)).toEqual(padded ? [{ stopped: "basicAttack", instanceId: hero }] : []);
    }
  });
});

describe("a form change whose cost is damage: the damage first, then the change (#1235)", () => {
  it("an 'after you change form' response sees the cost damage already taken", () => {
    const t = table(false, [ACHE, MEND]);
    const { state } = run(t.state, { type: "changeForm", playerId: P1 });
    expect(identity(state).form).toBe("alterEgo");
    // Taken before the change, so the response heals it.
    expect(heroOf(state).damage).toBe(0);
  });

  it("a lethal cost: the player is eliminated in the old form and no change is announced", () => {
    const t = table(false, [ACHE, MEND], 2);
    const hero = identity(t.state).instanceId;
    const maxHp = characterProfile(t.state, hero, deps)?.maxHp ?? 0;
    const hurt = {
      ...t.state,
      instances: { ...t.state.instances, [hero]: { ...mustInstance(t.state, hero), damage: maxHp - 1 } },
    };
    const { state, events } = run(hurt, { type: "changeForm", playerId: P1 });
    expect(mustPlayer(state, P1).eliminated).toBe(true);
    expect(identity(state).form).toBe("hero");
    const changed = events.some(
      (e) => e.type === "triggerEvent" && e.event.kind === "formChanged" && e.event.playerId === P1,
    );
    expect(changed).toBe(false);
  });
});

describe("a divided basic attack whose share's cost the hand can no longer pay (#1235)", () => {
  it("the hand emptied as the first share's cost is paid: only the second share is skipped, nothing redistributed", () => {
    // The reaper's cost confuses the hero, and an interrupt to that card discards the only card in hand, so the thug's
    // "discard 1 card" finds nothing (`additionalAttackCostNotPaid`). Owner ruling #1235 (2026-12-06), A.
    const t = table(false, [FEUD, THUG_TOLL, DROP, GIANT]);
    const m = twoMinions(t.state);
    const start = withHand(m.state, 1);
    const hero = identity(start).instanceId;
    const atk = characterProfile(start, hero, deps)?.atk ?? 0;
    expect(atk).toBeGreaterThan(1);
    const { state, events } = run(start, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: hero,
      targetInstanceId: m.reaper,
      divide: [
        { targetInstanceId: m.reaper, amount: atk - 1 },
        { targetInstanceId: m.thug, amount: 1 },
      ],
    });
    expect(mustPlayer(state, P1).hand).toEqual([]);
    expect(heroOf(state).statuses.confused).toBe(1);
    expect(mustInstance(state, m.reaper).damage).toBe(atk - 1);
    expect(mustInstance(state, m.thug).damage).toBe(0);
    expect(events.some((e) => e.type === "additionalAttackCostNotPaid")).toBe(true);
    expect(stoppedOn(events)).toEqual([m.thug]);
    expect(attackedIn(events)).toEqual([m.reaper]);
  });
});

/** A divided basic attack by P1's hero; `split` is [target, amount] in the order given. */
const dividedAttack = (state: GameState, split: readonly (readonly [InstanceId, number])[]): Command => ({
  type: "basicAttack",
  playerId: P1,
  attackerInstanceId: identity(state).instanceId,
  targetInstanceId: split[0]![0],
  divide: split.map(([targetInstanceId, amount]) => ({ targetInstanceId, amount })),
});
const heroAtk = (state: GameState) => characterProfile(state, identity(state).instanceId, deps)?.atk ?? 0;

// Divided attack: shares settle from the final ATK (#1012 A); an enemy whose additional attack cost fails is skipped
// and its declared share is withheld, not redistributed (owner ruling #1235 (2026-12-06), A), whichever share was
// skipped and whenever its cost appeared. Engine reading built on owner rulings (rules-expert, 2026-12-06).
describe("a divided basic attack's skipped share and a changed ATK (#1235)", () => {
  it("ATK 3 split reaper 2 / thug 1, reaper unpaid: +2 for this use gives the thug 3; -1 gives it 0", () => {
    for (const [change, thugTakes] of [
      [GROW, 3],
      [SHRINK, 0],
    ] as const) {
      const t = table(true, [FEUD, GIANT, BRACE, change]);
      const m = twoMinions(t.state);
      expect(heroAtk(m.state)).toBe(3);
      const { state, events } = run(
        m.state,
        dividedAttack(m.state, [
          [m.reaper, 2],
          [m.thug, 1],
        ]),
      );
      expect(mustInstance(state, m.reaper).damage).toBe(0);
      expect(mustInstance(state, m.thug).damage).toBe(thugTakes);
      expect(stoppedOn(events)).toEqual([m.reaper]);
      // One enemy left: nothing to ask.
      expect(state.pendingChoice).toBeNull();
    }
  });

  it("the first share cancelled by a cost owed only once it arrives: the +2 still reaches the remaining enemy", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [LATE, GIANT, GROW]);
      const m = twoMinions(t.state);
      const atk = heroAtk(m.state);
      const { state, events } = run(
        m.state,
        dividedAttack(m.state, [
          [m.reaper, 1],
          [m.thug, atk - 1],
        ]),
        // Paid, the final atk + 2 is divided again among both: 1 to the reaper, the rest to the thug.
        (state) =>
          state.pendingChoice?.prompt.kind === "divide"
            ? [`${m.reaper}#1`, ...Array.from({ length: atk + 1 }, (_, n) => `${m.thug}#${n + 1}`)]
            : defaultPick(state),
      );
      expect(counters(state, t.placed[0]!, "late")).toBe(1);
      // Final ATK atk + 2; unpaid, the reaper's declared 1 is withheld and the thug takes the rest, nothing asked.
      expect(mustInstance(state, m.reaper).damage).toBe(shielded ? 0 : 1);
      expect(mustInstance(state, m.thug).damage).toBe(atk + 1);
      expect(stoppedOn(events)).toEqual(shielded ? [m.reaper] : []);
      expect(heroOf(state).statuses.confused).toBe(shielded ? 0 : 1);
    }
  });

  it("ATK 4 split 1/1/2 with the first enemy unpaid: one 'after you attack', one basicPowerUsed, re-split among the rest", () => {
    const t = table(true, [FEUD, GIANT, POWER, GROW, AFTER, WATCH]);
    const m = twoMinions(t.state);
    const goon = minionEngagedWith(m.state, GOON.id);
    const start = goon.state;
    expect(heroAtk(start)).toBe(4);
    const offered: InstanceId[][] = [];
    const pick = (state: GameState): readonly string[] => {
      const choice = state.pendingChoice;
      if (choice?.prompt.kind !== "divide") return defaultPick(state);
      offered.push([...new Set(choice.options.flatMap((o) => (o.ref?.kind === "card" ? [o.ref.instanceId] : [])))]);
      // Final ATK 6, the reaper's 1 withheld: 5 to divide, 2 to the thug and 3 to the goon.
      return [`${m.thug}#1`, `${m.thug}#2`, `${goon.id}#1`, `${goon.id}#2`, `${goon.id}#3`];
    };
    const { state, events } = run(
      start,
      dividedAttack(start, [
        [m.reaper, 1],
        [m.thug, 1],
        [goon.id, 2],
      ]),
      pick,
    );
    // Asked once, among the remaining enemies only.
    expect(offered).toEqual([[m.thug, goon.id]]);
    expect(mustInstance(state, m.reaper).damage).toBe(0);
    expect(mustInstance(state, m.thug).damage).toBe(2);
    expect(mustInstance(state, goon.id).damage).toBe(3);
    expect(counters(state, t.placed[4]!, "after")).toBe(1);
    expect(counters(state, t.placed[5]!, "used")).toBe(1);
    const announced = (kind: "basicPowerUsing" | "basicPowerUsed") =>
      events.filter((e) => e.type === "triggerEvent" && e.event.kind === kind && e.phase === "resolved");
    expect(announced("basicPowerUsed")).toHaveLength(1);
    expect(announced("basicPowerUsing")).toHaveLength(1);
    expect(stoppedOn(events)).toEqual([m.reaper]);
  });

  it("an even split stays even among the remaining enemies: ATK 4 split 1/1/1/1, the first unpaid, +2 gives 2/2/1", () => {
    // "As evenly as possible among each enemy": the villain is one of them.
    const t = table(true, [FEUD, EVEN, POWER, GROW]);
    const m = twoMinions(t.state);
    const goon = minionEngagedWith(m.state, GOON.id);
    const start = goon.state;
    const villain = start.villains[0]!.instanceId;
    expect(heroAtk(start)).toBe(4);
    const { state, events } = run(
      start,
      dividedAttack(start, [
        [m.reaper, 1],
        [m.thug, 1],
        [goon.id, 1],
        [villain, 1],
      ]),
    );
    // Final ATK 6, the reaper's 1 withheld: 5 split evenly among the other three, not asked.
    expect(events.some((e) => e.type === "choiceRequested" && e.choice.prompt.kind === "divide")).toBe(false);
    expect(mustInstance(state, m.reaper).damage).toBe(0);
    const rest = [m.thug, goon.id, villain].map((id) => mustInstance(state, id).damage);
    expect(rest.reduce((a, b) => a + b, 0)).toBe(5);
    expect(Math.max(...rest) - Math.min(...rest)).toBe(1);
  });

  it("a 'would' interrupt cancelling the first share passes nothing on: unannounced, the rest deal what was declared", () => {
    const t = table(false, [PARRY, GIANT, GROW]);
    const m = twoMinions(t.state);
    const atk = heroAtk(m.state);
    const { state, events } = run(
      m.state,
      dividedAttack(m.state, [
        [m.reaper, 1],
        [m.thug, atk - 1],
      ]),
    );
    // As before #1235 (`resolve/villainous.ts` `deferUsingAfterWould`): no "uses a basic power", so no +2.
    expect(mustInstance(state, m.reaper).damage).toBe(0);
    expect(mustInstance(state, m.thug).damage).toBe(atk - 1);
    expect(events.some((e) => e.type === "triggerEvent" && e.event.kind === "basicPowerUsing")).toBe(false);
    expect(events.some((e) => e.type === "lastingEffectRetimed")).toBe(false);
    expect(stoppedOn(events)).toEqual([]);
  });

  it("bonuses for the use reach the remaining share without retiming: made in its window, after the cancel", () => {
    // The share is cancelled as it arrives, before its window, so nothing lasting is timed to it yet: Rapid Growth's
    // +2 is made in the next share's window (the announcement passed on), and a "next basic attack" bonus is timed to
    // the last share (`startNextBasicPowerEffects`).
    const t = table(true, [LATE, GIANT, GROW]);
    const m = twoMinions(t.state);
    const atk = heroAtk(m.state);
    const { state, events } = run(
      m.state,
      dividedAttack(m.state, [
        [m.reaper, 1],
        [m.thug, atk - 1],
      ]),
    );
    const stoppedAt = events.findIndex((e) => e.type === "unpaidCostStopped");
    expect(stoppedAt).toBeGreaterThanOrEqual(0);
    expect(events.slice(0, stoppedAt).some((e) => e.type === "lastingEffectAdded")).toBe(false);
    expect(events.slice(stoppedAt).filter((e) => e.type === "lastingEffectAdded")).toHaveLength(1);
    expect(events.some((e) => e.type === "lastingEffectRetimed")).toBe(false);
    expect(mustInstance(state, m.thug).damage).toBe(atk + 1);
    expect(state.lastingEffects).toHaveLength(0);
  });
});
