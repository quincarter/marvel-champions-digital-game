/**
 * An either/or cost (`AbilityCost.either`) on a response or interrupt: the window asks the payer which branch to pay
 * among those that can be paid now (`askCostBranch`, `resolve/window.ts`), as an action names `costSelection.branch`
 * (reported scripting Powerhouse). RRG 1.8 "Initiating Abilities" (p. 24): the cost is determined before it is paid;
 * "Choose (Option)" (p. 12): a branch whose cost cannot be paid cannot be chosen.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { Predicate } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubSupport, stubVillain } from "./testing/fixtures.js";
import { ALLY, RESOURCE, defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

/** "Response: After an enemy attacks, exhaust this card or remove 1 charge counter from it → …" */
const EITHER = stubAbility("either.response", {
  trigger: { kind: "response", forced: false, on: { on: "enemyAttack" } },
  cost: { either: [{ exhaustSelf: true }, { spendCounters: { counterType: "charge", amount: 1 } }] },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "fired", amount: { kind: "const", value: 1 } },
  ],
} satisfies AbilityDefinition);
const VILLAIN_ATTACKS = stubAbility("villain-attacks.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "enemyAttack", enemies: { kind: "villain" }, against: { kind: "controller" } }],
} satisfies AbilityDefinition);

const BOSS = stubVillain({ id: "boss", stages: [{ hp: flat(40), atk: 1, sch: 1 }] });
const PLOT = stubMainScheme({
  id: "plot",
  stages: [{ startingThreat: flat(0), targetThreat: flat(90), acceleration: flat(0) }],
});
const DEVICE = stubSupport({ id: "device", cost: 0, abilities: [EITHER.ref] });
const BUTTON = stubSupport({ id: "button", cost: 0, abilities: [VILLAIN_ATTACKS.ref] });
const BLANK = stubEvent({ id: "blank", cost: 0 });
/** "Spend 2 resources or exhaust an ally you control": the second branch needs a pick of a card in play. */
const PAY_OR_ALLY: AbilityCost = {
  either: [
    { resources: 2 },
    { exhaustCards: { slot: "ally", query: { categories: ["ally"], controller: "you" }, min: 1, max: 1 } },
  ],
};
const SHIP_CONTROLLED: Predicate = {
  kind: "exists",
  query: { categories: ["support"], name: "ship", controller: "you" },
};
const FIRED = [
  { kind: "addCounters", target: { kind: "self" }, counterType: "fired", amount: { kind: "const", value: 1 } },
] as const;
const PAY_OR_ALLY_RESPONSE = stubAbility("pay-or-ally.response", {
  trigger: { kind: "response", forced: false, on: { on: "enemyAttack" } },
  cost: PAY_OR_ALLY,
  effects: FIRED,
} satisfies AbilityDefinition);
/** "If you control the ship, either spend 2 resources or exhaust an ally; otherwise exhaust this card" (`costIf`). */
const IF_SHIP_RESPONSE = stubAbility("if-ship.response", {
  trigger: { kind: "response", forced: false, on: { on: "enemyAttack" } },
  cost: { conditional: { condition: SHIP_CONTROLLED, then: PAY_OR_ALLY, else: { exhaustSelf: true } } },
  effects: FIRED,
} satisfies AbilityDefinition);
/** Navigation Column's shape (`gmw` 16172): "discard 1 card from your hand (the top card of your deck instead if you
 * control the ship)", a `conditional` cost with no either/or whose else branch is a hand-discard pick. */
const NAV_RESPONSE = stubAbility("nav.response", {
  trigger: { kind: "response", forced: false, on: { on: "enemyAttack" } },
  cost: {
    conditional: {
      condition: SHIP_CONTROLLED,
      then: { discardFromDeck: 1 },
      else: { discardFromHand: { min: 1, max: 1 } },
    },
  },
  effects: FIRED,
} satisfies AbilityDefinition);
/** "Exhaust this card (exhaust an ally you control instead unless you control the ship)": an in-play pick on else. */
const ALLY_ELSE_RESPONSE = stubAbility("ally-else.response", {
  trigger: { kind: "response", forced: false, on: { on: "enemyAttack" } },
  cost: {
    conditional: {
      condition: SHIP_CONTROLLED,
      then: { exhaustSelf: true },
      else: { exhaustCards: { slot: "ally", query: { categories: ["ally"], controller: "you" }, min: 1, max: 1 } },
    },
  },
  effects: FIRED,
} satisfies AbilityDefinition);
const RIG = stubSupport({ id: "rig", cost: 0, abilities: [PAY_OR_ALLY_RESPONSE.ref] });
const NAV_RIG = stubSupport({ id: "nav-rig", cost: 0, abilities: [NAV_RESPONSE.ref] });
const ALLY_ELSE_RIG = stubSupport({ id: "ally-else-rig", cost: 0, abilities: [ALLY_ELSE_RESPONSE.ref] });
const SHIP_RIG = stubSupport({ id: "ship-rig", cost: 0, abilities: [IF_SHIP_RESPONSE.ref] });
const SHIP = stubSupport({ id: "ship", cost: 0 });
const deps = depsOf(EITHER, VILLAIN_ATTACKS, PAY_OR_ALLY_RESPONSE, IF_SHIP_RESPONSE, NAV_RESPONSE, ALLY_ELSE_RESPONSE);
/** Each rig and the response it carries. */
const RIGS = [
  [RIG, PAY_OR_ALLY_RESPONSE],
  [SHIP_RIG, IF_SHIP_RESPONSE],
  [NAV_RIG, NAV_RESPONSE],
  [ALLY_ELSE_RIG, ALLY_ELSE_RESPONSE],
] as const;
type Rig = (typeof RIGS)[number][0];

/** The villain attacks P1; the Device (2 charge counters, `exhausted` as given) answers, paying `branch` when asked. */
function play(branch: string, exhausted = false) {
  const base = gameAtFirstTurn({
    cards: [BOSS, PLOT, DEVICE, BUTTON, BLANK, RIG, SHIP_RIG, NAV_RIG, ALLY_ELSE_RIG, SHIP],
    deps,
    players: 1,
    villain: BOSS,
    mainScheme: PLOT,
    deck: [DEVICE.id, BUTTON.id],
    encounter: copiesOf(BLANK.id, 20),
  });
  const heroes: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })),
  };
  const device = playerCardIntoPlay(heroes, DEVICE.id, P1);
  const charged = mustInstance(device.state, device.id);
  const button = playerCardIntoPlay(
    {
      ...device.state,
      instances: { ...device.state.instances, [device.id]: { ...charged, exhausted, counters: { charge: 2 } } },
    },
    BUTTON.id,
    P1,
  );
  const command: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: button.id,
    abilityId: VILLAIN_ATTACKS.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
    payment: [],
  };
  const own = `${device.id}:${EITHER.ref.id}`;
  const branchesOffered: (readonly string[])[] = [];
  const run = driveSession(startSession(button.state), deps, [command], (s) => {
    const choice = s.pendingChoice;
    if (choice?.prompt.kind === "chooseTriggers" && choice.options.some((o) => o.optionId === own)) return [own];
    if (choice?.prompt.kind === "chooseOption" && choice.options[0]?.ref.kind === "ability") {
      branchesOffered.push(choice.options.map((o) => o.optionId));
      return [branch];
    }
    if (choice?.prompt.kind === "declareDefender") return ["decline"];
    return defaultPick(s);
  });
  const card = mustInstance(run.session.state, device.id as InstanceId);
  return {
    branchesOffered,
    exhausted: card.exhausted,
    charge: card.counters?.["charge"] ?? 0,
    fired: card.counters?.["fired"] ?? 0,
  };
}

describe("either/or cost on a response: the window asks which branch to pay", () => {
  it("both branches payable: the payer is asked, and choosing the first exhausts the card", () => {
    const r = play("0");
    expect(r.branchesOffered).toEqual([["0", "1"]]);
    expect(r).toMatchObject({ exhausted: true, charge: 2, fired: 1 });
  });

  it("choosing the second removes a charge counter and leaves the card ready", () => {
    const r = play("1");
    expect(r.branchesOffered).toEqual([["0", "1"]]);
    expect(r).toMatchObject({ exhausted: false, charge: 1, fired: 1 });
  });

  it("one payable branch (the card is already exhausted): not asked, that branch is paid", () => {
    const r = play("0", true);
    expect(r.branchesOffered).toEqual([]);
    expect(r).toMatchObject({ exhausted: true, charge: 1, fired: 1 });
  });
});

interface RigSetup {
  /** The card answering the attack (`RIGS`). */
  readonly rig: Rig;
  /** Allies P1 controls (ready). */
  readonly allies: number;
  /** Resource cards in P1's hand (P1's hand is only these). */
  readonly resources: number;
  /** Whether P1 controls the ship (`SHIP_CONTROLLED`). */
  readonly ship?: boolean;
  /** The branch to answer the `chooseOption` prompt with. */
  readonly branch: string;
  /** Which ally to pick when the ally branch asks among several (index into the allies). */
  readonly pickAlly?: number;
  /** Which hand card to pick when a hand discard asks (index into the resource cards). */
  readonly pickHand?: number;
}

/** The villain attacks P1 and the rig answers, paying `branch` when asked; every prompt is recorded. */
function playRig(setup: RigSetup) {
  let state: GameState = gameAtFirstTurn({
    cards: [BOSS, PLOT, DEVICE, BUTTON, BLANK, RIG, SHIP_RIG, NAV_RIG, ALLY_ELSE_RIG, SHIP],
    deps,
    players: 1,
    villain: BOSS,
    mainScheme: PLOT,
    deck: [BUTTON.id, RIG.id, SHIP_RIG.id, NAV_RIG.id, ALLY_ELSE_RIG.id, SHIP.id],
    encounter: copiesOf(BLANK.id, 20),
  });
  state = { ...state, players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })) };
  const rig = playerCardIntoPlay(state, setup.rig.id, P1);
  const button = playerCardIntoPlay(rig.state, BUTTON.id, P1);
  state = button.state;
  if (setup.ship) state = playerCardIntoPlay(state, SHIP.id, P1).state;
  const allies: InstanceId[] = [];
  for (let i = 0; i < setup.allies; i++) {
    const ally = playerCardIntoPlay(state, ALLY.id, P1);
    allies.push(ally.id);
    state = ally.state;
  }
  // P1's hand is exactly `resources` resource cards (test surgery; the rest go back to the deck).
  const seat = mustPlayer(state, P1);
  state = {
    ...state,
    players: state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [], deck: [...seat.hand, ...p.deck] } : p)),
  };
  const hand: InstanceId[] = [];
  for (let i = 0; i < setup.resources; i++) {
    const given = giveCard(state, P1, RESOURCE.id, hand);
    hand.push(given.id);
    state = given.state;
  }
  const command: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: button.id,
    abilityId: VILLAIN_ATTACKS.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
    payment: [],
  };
  const abilityId = RIGS.find(([card]) => card === setup.rig)![1].ref.id;
  const discardBefore = mustPlayer(state, P1).discard.length;
  const own = `${rig.id}:${abilityId}`;
  const prompts: string[] = [];
  const costPickModes: string[] = [];
  let offered = false;
  const branchesOffered: (readonly string[])[] = [];
  const run = driveSession(startSession(state), deps, [command], (s) => {
    const choice = s.pendingChoice;
    if (!choice) return [];
    prompts.push(choice.prompt.kind);
    if (choice.prompt.kind === "chooseTriggers" && choice.options.some((o) => o.optionId === own)) {
      offered = true;
      return [own];
    }
    if (choice.prompt.kind === "chooseOption" && choice.options[0]?.ref.kind === "ability") {
      branchesOffered.push(choice.options.map((o) => o.optionId));
      return [setup.branch];
    }
    if (choice.prompt.kind === "chooseCostCards") {
      costPickModes.push(choice.prompt.mode);
      return choice.prompt.mode === "discardFromHand" ? [hand[setup.pickHand ?? 0]!] : [allies[setup.pickAlly ?? 0]!];
    }
    if (choice.prompt.kind === "payForAbility") return hand.map((id) => `hand:${id}`);
    if (choice.prompt.kind === "declareDefender") return ["decline"];
    return defaultPick(s);
  });
  const end = run.session.state;
  return {
    offered,
    prompts,
    costPickModes,
    branchesOffered,
    alliesExhausted: allies.map((id) => mustInstance(end, id).exhausted),
    handLeft: mustPlayer(end, P1).hand.filter((id) => hand.includes(id)).length,
    discarded: mustPlayer(end, P1).discard.filter((id) => hand.includes(id)).length,
    /** Hand cards still in hand, in order (`hand` indexes). */
    handKept: hand.flatMap((id, index) => (mustPlayer(end, P1).hand.includes(id) ? [index] : [])),
    /** Cards added to P1's discard pile from anywhere but the given hand cards (the deck). */
    otherDiscards:
      mustPlayer(end, P1).discard.length -
      discardBefore -
      (hand.length - hand.filter((id) => mustPlayer(end, P1).hand.includes(id)).length),
    fired: mustInstance(end, rig.id).counters?.["fired"] ?? 0,
  };
}

describe("either/or cost on a response: a branch with a further step", () => {
  it("the ally branch asks which ally to exhaust, exhausts it and spends no resources", () => {
    const r = playRig({ rig: RIG, allies: 2, resources: 2, branch: "1", pickAlly: 1 });
    expect(r.branchesOffered).toEqual([["0", "1"]]);
    expect(r.prompts).toContain("chooseCostCards");
    expect(r.prompts).not.toContain("payForAbility");
    expect(r).toMatchObject({ alliesExhausted: [false, true], handLeft: 2, discarded: 0, fired: 1 });
  });

  it("the resource branch goes to the pay prompt, spends the resources and leaves the allies ready", () => {
    const r = playRig({ rig: RIG, allies: 2, resources: 2, branch: "0" });
    expect(r.branchesOffered).toEqual([["0", "1"]]);
    expect(r.prompts).toContain("payForAbility");
    expect(r.prompts).not.toContain("chooseCostCards");
    expect(r).toMatchObject({ alliesExhausted: [false, false], handLeft: 0, discarded: 2, fired: 1 });
  });

  it("no branch payable (no ally, no cards in hand): the response is not offered", () => {
    const r = playRig({ rig: RIG, allies: 0, resources: 0, branch: "0" });
    expect(r.offered).toBe(false);
    expect(r.branchesOffered).toEqual([]);
    expect(r.fired).toBe(0);
  });
});

describe("either/or cost inside a conditional cost (`costIf` around `eitherCost`)", () => {
  it("the condition holds: the branches are the either's, and the ally branch asks and exhausts the pick", () => {
    const r = playRig({ rig: SHIP_RIG, ship: true, allies: 2, resources: 2, branch: "1", pickAlly: 1 });
    expect(r.branchesOffered).toEqual([["0", "1"]]);
    expect(r.prompts).toContain("chooseCostCards");
    expect(r).toMatchObject({ alliesExhausted: [false, true], handLeft: 2, discarded: 0, fired: 1 });
  });

  it("the condition holds: the resource branch is paid from hand", () => {
    const r = playRig({ rig: SHIP_RIG, ship: true, allies: 2, resources: 2, branch: "0" });
    expect(r.branchesOffered).toEqual([["0", "1"]]);
    expect(r).toMatchObject({ alliesExhausted: [false, false], handLeft: 0, discarded: 2, fired: 1 });
  });

  it("the condition fails: no branch is asked, the card is exhausted", () => {
    const r = playRig({ rig: SHIP_RIG, ship: false, allies: 2, resources: 2, branch: "1" });
    expect(r.branchesOffered).toEqual([]);
    expect(r).toMatchObject({ alliesExhausted: [false, false], handLeft: 2, fired: 1 });
  });
});

describe("a conditional cost with no either/or asks the picks of the branch the board picks", () => {
  it("Navigation Column shape, no ship: the hand discard is asked and the chosen card is discarded", () => {
    const r = playRig({ rig: NAV_RIG, ship: false, allies: 0, resources: 2, branch: "0", pickHand: 1 });
    expect(r.branchesOffered).toEqual([]);
    expect(r.costPickModes).toEqual(["discardFromHand"]);
    expect(r).toMatchObject({ handKept: [0], discarded: 1, otherDiscards: 0, fired: 1 });
  });

  it("Navigation Column shape, ship controlled: nothing is asked and the top card of the deck pays", () => {
    const r = playRig({ rig: NAV_RIG, ship: true, allies: 0, resources: 2, branch: "0" });
    expect(r.costPickModes).toEqual([]);
    expect(r).toMatchObject({ handKept: [0, 1], discarded: 0, otherDiscards: 1, fired: 1 });
  });

  it("an exhaust-an-ally else branch, no ship, 2 allies: the ally is asked and the chosen one exhausted", () => {
    const r = playRig({ rig: ALLY_ELSE_RIG, ship: false, allies: 2, resources: 0, branch: "0", pickAlly: 1 });
    expect(r.costPickModes).toEqual(["exhaust"]);
    expect(r).toMatchObject({ alliesExhausted: [false, true], fired: 1 });
  });

  it("an exhaust-an-ally else branch, ship controlled: nothing is asked and the allies stay ready", () => {
    const r = playRig({ rig: ALLY_ELSE_RIG, ship: true, allies: 2, resources: 0, branch: "0" });
    expect(r.costPickModes).toEqual([]);
    expect(r).toMatchObject({ alliesExhausted: [false, false], fired: 1 });
  });
});
