/**
 * Several status cards given as costs in one payment are checked for room together (issue #1235): two resource
 * abilities, a resource ability and the card's own additional cost, or a play cost reduction and the card's own, that
 * each give your hero a tough status card. RRG 1.8 "Cost" (p. 13): the costs of one payment are paid simultaneously,
 * and a hero holds one tough status card ("Status Cards", p. 41), so they cannot all be paid and the play is refused
 * before anything is spent. Checked one by one, each was offered as payable and the second would fail as it was paid,
 * losing the card paid for (FFG ruling October 12, 2026 - Ruling 5).
 */

import { describe, expect, it } from "vitest";
import type { AbilityCost, AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command, Payment } from "./commands.js";
import { applyCommand } from "./engine.js";
import type { AbilityId, CardId } from "@mc/content";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { activeVillain, mustInstance, mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { StatusName, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubAlly, stubResource, stubSupport } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const yourIdentity: TargetRef = { kind: "identityOf", player: { kind: "controller" } };
const TOUGH: AbilityCost = { giveStatus: { status: "tough", to: yourIdentity } };

/** "Resource: Give your hero a tough status card → generate a [wild] resource." */
const armor = (id: string) =>
  stubAbility(id, { trigger: { kind: "resource" }, cost: TOUGH, generates: { wild: 1 }, effects: [] });
const ARMOR_A = armor("together-armor-a.resource");
const ARMOR_B = armor("together-armor-b.resource");
const ARMOR_CARD_A = stubSupport({ id: "together-armor-a", cost: 0, abilities: [ARMOR_A.ref] });
const ARMOR_CARD_B = stubSupport({ id: "together-armor-b", cost: 0, abilities: [ARMOR_B.ref] });

/** "Interrupt: When you play a card from your hand, give your hero a tough status card → reduce its cost by 1." */
const shell = (id: string) =>
  stubAbility(id, {
    trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
    playCostReduction: { amount: 1, fromHand: true },
    cost: TOUGH,
    effects: [],
  });
const SHELL_A = shell("together-shell-a.reduction");
const SHELL_B = shell("together-shell-b.reduction");
const SHELL_CARD_A = stubSupport({ id: "together-shell-a", cost: 0, abilities: [SHELL_A.ref] });
const SHELL_CARD_B = stubSupport({ id: "together-shell-b", cost: 0, abilities: [SHELL_B.ref] });

/** A cost-1 ally and a cost-2 ally. */
const SQUIRE = stubAlly({ id: "together-squire", cost: 1, atk: 1, thw: 1, hp: 2 });
const PAGE = stubAlly({ id: "together-page", cost: 2, atk: 1, thw: 1, hp: 2 });
/** A cost-1 ally: "As an additional cost to play this card, give your hero a tough status card." */
const PLATED_COST = stubAbility("together-plated.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: TOUGH,
  effects: [],
});
const PLATED = stubAlly({ id: "together-plated", cost: 1, atk: 1, thw: 1, hp: 2, abilities: [PLATED_COST.ref] });

/** Allies to give status cards to by name: a steady one and a vulnerable one. */
const STEADY = stubAlly({ id: "together-steady", cost: 0, atk: 1, thw: 1, hp: 3, keywords: [{ name: "steady" }] });
const FRAIL = stubAlly({ id: "together-frail", cost: 0, atk: 1, thw: 1, hp: 3, keywords: [{ name: "vulnerable" }] });
/** "Resource: Give [a named ally] a [status] status card → generate a [wild] resource." */
const naming = (id: string, status: StatusName, name: string) =>
  stubAbility(id, {
    trigger: { kind: "resource" },
    cost: { giveStatus: { status, to: { kind: "named", name } } },
    generates: { wild: 1 },
    effects: [],
  });
const STUN_STEADY_A = naming("together-stun-steady-a.resource", "stunned", STEADY.name);
const STUN_STEADY_B = naming("together-stun-steady-b.resource", "stunned", STEADY.name);
const STUN_STEADY_C = naming("together-stun-steady-c.resource", "stunned", STEADY.name);
const TOUGH_STEADY = naming("together-tough-steady.resource", "tough", STEADY.name);
const STUN_FRAIL = naming("together-stun-frail.resource", "stunned", FRAIL.name);
const CONFUSE_FRAIL = naming("together-confuse-frail.resource", "confused", FRAIL.name);
const supportOf = (ability: ReturnType<typeof naming>) =>
  stubSupport({ id: ability.ref.id.replace(".resource", ""), cost: 0, abilities: [ability.ref] });
const STUN_STEADY_CARD_A = supportOf(STUN_STEADY_A);
const STUN_STEADY_CARD_B = supportOf(STUN_STEADY_B);
const STUN_STEADY_CARD_C = supportOf(STUN_STEADY_C);
/** Four more, for seven sources that each stun the steady ally: past the exhaustive search (#1290 review). */
const MORE_STUN_STEADY = ["d", "e", "f", "g"].map((k) =>
  naming(`together-stun-steady-${k}.resource`, "stunned", STEADY.name),
);
const MORE_STUN_STEADY_CARDS = MORE_STUN_STEADY.map(supportOf);
/** Two more, for nine: past the sets `statusGiverWallets` tries of each size, so its wallets are a sample. */
const LAST_STUN_STEADY = ["h", "i"].map((k) => naming(`together-stun-steady-${k}.resource`, "stunned", STEADY.name));
const LAST_STUN_STEADY_CARDS = LAST_STUN_STEADY.map(supportOf);
/** "Resource: Give [the steady ally] a stunned status card → generate a [mental]" (seven) or "[physical]" (two). */
const typedStun = (id: string, type: "mental" | "physical") =>
  stubAbility(id, {
    trigger: { kind: "resource" },
    cost: { giveStatus: { status: "stunned", to: { kind: "named", name: STEADY.name } } },
    generates: { [type]: 1 },
    effects: [],
  });
const TYPED_STUNS = [
  ...["a", "b", "c", "d", "e", "f", "g"].map((k) => typedStun(`together-mind-stun-${k}.resource`, "mental")),
  ...["a", "b"].map((k) => typedStun(`together-body-stun-${k}.resource`, "physical")),
];
const TYPED_STUN_CARDS = TYPED_STUNS.map(supportOf);
/** "As an additional cost to change form, spend 2 [physical] resources." */
const DRILL_RULE = stubAbility("together-drill.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "formChangeCost", player: { kind: "controller" }, cost: { resources: { physical: 2 } } }],
  },
  effects: [],
});
const DRILL = stubSupport({ id: "together-drill", cost: 0, abilities: [DRILL_RULE.ref] });
/** A cost-3 ally and a cost-20 ally. */
const KNIGHT = stubAlly({ id: "together-knight", cost: 3, atk: 1, thw: 1, hp: 2 });
const LORD = stubAlly({ id: "together-lord", cost: 20, atk: 1, thw: 1, hp: 2 });
const TOUGH_STEADY_CARD = supportOf(TOUGH_STEADY);
const STUN_FRAIL_CARD = supportOf(STUN_FRAIL);
const CONFUSE_FRAIL_CARD = supportOf(CONFUSE_FRAIL);

/** "Your identity may have any number of tough status cards." */
const BULWARK_RULE = stubAbility("together-bulwark.constant", {
  trigger: {
    kind: "constant",
    rules: [
      {
        kind: "statusLimit",
        target: { categories: ["identity"], controller: "you" },
        status: "tough",
        max: "unlimited",
      },
    ],
  },
  effects: [],
});
const BULWARK = stubSupport({ id: "together-bulwark", cost: 0, abilities: [BULWARK_RULE.ref] });

/** "Action: Spend 1 resource and give your hero a tough status card → place 1 used counter here." */
const BRACE_ACTION = stubAbility("together-brace.action", {
  trigger: { kind: "action" },
  cost: { ...TOUGH, resources: 1 },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "used", amount: { kind: "const", value: 1 } },
  ],
});
const BRACE = stubSupport({ id: "together-brace", cost: 0, abilities: [BRACE_ACTION.ref] });

/** "As an additional cost for this ally to make a basic attack, spend 1 resource and give your hero a tough card." */
const LANCER_COST = stubAbility("together-lancer.constant", {
  trigger: { kind: "constant", basicPowerCosts: [{ power: "attack", cost: { ...TOUGH, resources: 1 } }] },
  effects: [],
});
const LANCER = stubAlly({ id: "together-lancer", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [LANCER_COST.ref] });

/** A resource card: "Interrupt: When you spend this card, give your hero a tough status card → generate a [wild]." */
const WARD_SPENT = stubAbility("together-ward.when-spent", {
  trigger: { kind: "resource", whenSpent: true },
  cost: TOUGH,
  generates: { wild: 1 },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const WARD = stubResource({ id: "together-ward", icons: 0, abilities: [WARD_SPENT.ref] });

const deps: EngineDeps = depsOf(
  ARMOR_A,
  ARMOR_B,
  SHELL_A,
  SHELL_B,
  PLATED_COST,
  STUN_STEADY_A,
  STUN_STEADY_B,
  STUN_STEADY_C,
  TOUGH_STEADY,
  STUN_FRAIL,
  CONFUSE_FRAIL,
  BULWARK_RULE,
  BRACE_ACTION,
  LANCER_COST,
  WARD_SPENT,
  ...MORE_STUN_STEADY,
  ...LAST_STUN_STEADY,
  ...TYPED_STUNS,
  DRILL_RULE,
);
const CARDS = [
  ARMOR_CARD_A,
  ARMOR_CARD_B,
  SHELL_CARD_A,
  SHELL_CARD_B,
  SQUIRE,
  PAGE,
  PLATED,
  STEADY,
  FRAIL,
  STUN_STEADY_CARD_A,
  STUN_STEADY_CARD_B,
  STUN_STEADY_CARD_C,
  TOUGH_STEADY_CARD,
  STUN_FRAIL_CARD,
  CONFUSE_FRAIL_CARD,
  BULWARK,
  BRACE,
  LANCER,
  WARD,
  ...MORE_STUN_STEADY_CARDS,
  ...LAST_STUN_STEADY_CARDS,
  KNIGHT,
  LORD,
  ...TYPED_STUN_CARDS,
  DRILL,
];

/** P1's first turn with `cards` in play and only `inHand` (then `alsoInHand`) in hand. */
function table(
  cards: readonly { readonly id: CardId }[],
  inHand: { readonly id: CardId },
  alsoInHand: readonly { readonly id: CardId }[] = [],
) {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: CARDS.map((c) => c.id) });
  const placed: InstanceId[] = [];
  for (const card of cards) {
    const put = playerCardIntoPlay(state, card.id);
    state = put.state;
    placed.push(put.id);
  }
  const hand: InstanceId[] = [];
  for (const card of [inHand, ...alsoInHand]) {
    const given = giveCard(state, P1, card.id);
    state = given.state;
    hand.push(given.id);
  }
  state = { ...state, players: state.players.map((p) => (p.playerId === P1 ? { ...p, hand } : p)) };
  return { state, placed, card: hand[0]!, hand };
}
const playWith = (card: InstanceId, payment: readonly Payment[], extra: Partial<Command> = {}): Command =>
  ({ type: "playCard", playerId: P1, cardInstanceId: card, payment, attachToInstanceId: null, ...extra }) as Command;
const use = (instanceId: InstanceId, abilityId: AbilityId): Payment => ({ ability: { instanceId, abilityId } });
const reducing = (...reductions: { instanceId: InstanceId; abilityId: string }[]): Partial<Command> =>
  ({ costReductionAbilities: reductions }) as Partial<Command>;
const hero = (state: GameState) => mustInstance(state, mustPlayer(state, P1).identity.instanceId);
/** Refused for room, before anything is spent: the card is still in hand and the hero holds no tough status card. */
function expectRefused(state: GameState, command: Command, card?: InstanceId): void {
  const applied = applyCommand(state, command, deps);
  expect(applied.ok).toBe(false);
  if (!applied.ok) expect(applied.error.code).toBe("no_valid_target");
  if (card) expect(mustPlayer(state, P1).hand).toContain(card);
  expect(hero(state).statuses.tough).toBe(0);
}
function expectPaid(state: GameState, command: Command): GameState {
  const applied = applyCommand(state, command, deps);
  if (!applied.ok) throw new Error(applied.error.message);
  return applied.state;
}

describe("status cards given by several costs of one payment are checked together (#1235)", () => {
  it("two resource abilities that each give your hero a tough status card are refused, the card kept in hand", () => {
    const t = table([ARMOR_CARD_A, ARMOR_CARD_B], PAGE);
    expectRefused(
      t.state,
      playWith(t.card, [use(t.placed[0]!, ARMOR_A.ref.id), use(t.placed[1]!, ARMOR_B.ref.id)]),
      t.card,
    );
  });

  it("one of them alone pays, and the hero gets its tough status card", () => {
    const t = table([ARMOR_CARD_A], SQUIRE);
    const after = expectPaid(t.state, playWith(t.card, [use(t.placed[0]!, ARMOR_A.ref.id)]));
    expect(hero(after).statuses.tough).toBe(1);
    expect(cardsInPlay(after).includes(t.card)).toBe(true);
  });

  it("legal actions list a card two of three pay for, when the third cannot join them (a steady ally holds two stuns)", () => {
    const t = table([STEADY, STUN_STEADY_CARD_A, STUN_STEADY_CARD_B, STUN_STEADY_CARD_C], PAGE);
    const actions = legalActions(t.state, P1, deps);
    if (actions.kind !== "turn") throw new Error(`not the player's turn: ${actions.kind}`);
    expect(actions.legal.some((a) => a.action.kind === "playCard" && a.action.instanceId === t.card)).toBe(true);
    // All three at once are refused for room; two of them pay the 2.
    const [, a, b, c] = t.placed as [InstanceId, InstanceId, InstanceId, InstanceId];
    expectRefused(
      t.state,
      playWith(t.card, [use(a, STUN_STEADY_A.ref.id), use(b, STUN_STEADY_B.ref.id), use(c, STUN_STEADY_C.ref.id)]),
    );
    expectPaid(t.state, playWith(t.card, [use(a, STUN_STEADY_A.ref.id), use(b, STUN_STEADY_B.ref.id)]));
  });

  it("legal actions list a card two of seven pay for, when no more than two can join (#1290 review)", () => {
    const sources = [STUN_STEADY_CARD_A, STUN_STEADY_CARD_B, STUN_STEADY_CARD_C, ...MORE_STUN_STEADY_CARDS];
    const t = table([STEADY, ...sources], PAGE);
    const actions = legalActions(t.state, P1, deps);
    if (actions.kind !== "turn") throw new Error(`not the player's turn: ${actions.kind}`);
    expect(actions.legal.some((a) => a.action.kind === "playCard" && a.action.instanceId === t.card)).toBe(true);
    const abilities = [STUN_STEADY_A, STUN_STEADY_B, STUN_STEADY_C, ...MORE_STUN_STEADY].map((a) => a.ref.id);
    const uses = t.placed.slice(1).map((id, i) => use(id, abilities[i]!));
    expect(uses).toHaveLength(7);
    // All seven, or any three, are refused for room; any two pay the 2.
    expectRefused(t.state, playWith(t.card, uses));
    expectRefused(t.state, playWith(t.card, uses.slice(4)));
    expectPaid(t.state, playWith(t.card, [uses[3]!, uses[6]!]));
  });

  it("nine sources, a sample of their sets: a cost everything at once covers is offered unverified (#1290, Codex)", () => {
    const sources = [
      STUN_STEADY_CARD_A,
      STUN_STEADY_CARD_B,
      STUN_STEADY_CARD_C,
      ...MORE_STUN_STEADY_CARDS,
      ...LAST_STUN_STEADY_CARDS,
    ];
    const offer = (card: { readonly id: CardId }) => {
      const t = table([STEADY, ...sources], card);
      const actions = legalActions(t.state, P1, deps);
      if (actions.kind !== "turn") throw new Error(`not the player's turn: ${actions.kind}`);
      const mine = (a: { readonly action: { readonly kind: string; readonly instanceId?: InstanceId } }) =>
        a.action.kind === "playCard" && a.action.instanceId === t.card;
      return { legal: actions.legal.find(mine), illegal: actions.illegal.find(mine) };
    };
    // Two of them pay a 2, found by the fitted wallet: offered, verified.
    const page = offer(PAGE);
    expect(page.legal).toBeDefined();
    expect(page.legal?.costUnverified).toBeUndefined();
    // A 3: all nine at once (9) are refused for room, and the sampled sets do not settle it, so it is offered
    // unverified; the engine judges the command it is sent (here none pays, as the steady ally holds two stuns).
    const knight = offer(KNIGHT);
    expect(knight.legal?.costUnverified).toBe(true);
    expect(knight.legal?.needsPayment).toBe(true);
    // A known limit: a 20 no set pays is offered unverified too, since everything at once is refused for room before
    // its price is read, so the verdict cannot tell it is short as well.
    expect(offer(LORD).legal?.costUnverified).toBe(true);
  });

  it("a sampled form change cost whose first wallet is an exact pair of the wrong type: offered unverified (#1290)", () => {
    // Nine sources stun the steady ally (room for two): seven make a [mental], the last two a [physical]. The change
    // costs 2 [physical]. The exact pairs it tries first (`FORM_CHANGE_WALLETS`, 32 of 36) and the sampled sets both
    // stop short of the two [physical] together, and every source at once is refused for room, not as short: so the
    // change is offered unverified, though the first wallet tried (two [mental]) was short. The pair pays when sent.
    const t = table([STEADY, DRILL, ...TYPED_STUN_CARDS], SQUIRE);
    const state: GameState = {
      ...t.state,
      players: t.state.players.map((p) =>
        p.playerId === P1 ? { ...p, identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 } } : p,
      ),
    };
    const actions = legalActions(state, P1, deps);
    if (actions.kind !== "turn") throw new Error(`not the player's turn: ${actions.kind}`);
    const change = actions.legal.find((a) => a.action.kind === "changeForm");
    expect(change?.costUnverified).toBe(true);
    const [, , ...sources] = t.placed;
    const pair = sources.slice(7).map((id, i) => use(id, TYPED_STUNS[7 + i]!.ref.id));
    const changed = applyCommand(state, { type: "changeForm", playerId: P1, payment: pair } as Command, deps);
    if (!changed.ok) throw new Error(changed.error.message);
    expect(mustPlayer(changed.state, P1).identity.form).toBe("alterEgo");
  });

  it("legal actions still list a card one of them pays for when both are in play", () => {
    const t = table([ARMOR_CARD_A, ARMOR_CARD_B], SQUIRE);
    const actions = legalActions(t.state, P1, deps);
    if (actions.kind !== "turn") throw new Error(`not the player's turn: ${actions.kind}`);
    expect(actions.legal.some((a) => a.action.kind === "playCard" && a.action.instanceId === t.card)).toBe(true);
  });

  it("a resource ability and the card's own additional cost that each give one are refused", () => {
    const t = table([ARMOR_CARD_A], PLATED);
    expectRefused(t.state, playWith(t.card, [use(t.placed[0]!, ARMOR_A.ref.id)]), t.card);
  });

  it("a play cost reduction and the card's own additional cost that each give one are refused", () => {
    const t = table([SHELL_CARD_A], PLATED);
    expectRefused(
      t.state,
      playWith(t.card, [], reducing({ instanceId: t.placed[0]!, abilityId: SHELL_A.ref.id })),
      t.card,
    );
  });

  it("two play cost reductions that each give one are refused", () => {
    const t = table([SHELL_CARD_A, SHELL_CARD_B], PAGE);
    const command = playWith(
      t.card,
      [],
      reducing(
        { instanceId: t.placed[0]!, abilityId: SHELL_A.ref.id },
        { instanceId: t.placed[1]!, abilityId: SHELL_B.ref.id },
      ),
    );
    expectRefused(t.state, command, t.card);
  });

  it("a play cost reduction and a resource ability in the payment that each give one are refused", () => {
    const t = table([SHELL_CARD_A, ARMOR_CARD_A], PAGE);
    const command = playWith(
      t.card,
      [use(t.placed[1]!, ARMOR_A.ref.id)],
      reducing({ instanceId: t.placed[0]!, abilityId: SHELL_A.ref.id }),
    );
    expectRefused(t.state, command, t.card);
  });

  it("a spent card's 'when you spend this card' cost and a resource ability that each give one are refused", () => {
    const t = table([ARMOR_CARD_A], PAGE, [WARD]);
    const ward: Payment = { fromHand: t.hand[1]!, whenSpent: { abilityId: WARD_SPENT.ref.id } };
    expectRefused(t.state, playWith(t.card, [ward, use(t.placed[0]!, ARMOR_A.ref.id)]), t.card);
  });

  it("an action ability's own status cost and a resource ability paying for it are refused", () => {
    const t = table([BRACE, ARMOR_CARD_A], SQUIRE);
    const command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: t.placed[0]!,
      abilityId: BRACE_ACTION.ref.id,
      payment: [use(t.placed[1]!, ARMOR_A.ref.id)],
    } as Command;
    expectRefused(t.state, command);
  });

  it("a basic power's own status cost and a resource ability paying for it are refused", () => {
    const t = table([LANCER, ARMOR_CARD_A], SQUIRE);
    const command: Command = {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: t.placed[0]!,
      targetInstanceId: activeVillain(t.state).instanceId,
      payment: [use(t.placed[1]!, ARMOR_A.ref.id)],
    };
    expectRefused(t.state, command);
  });

  it("a vulnerable ally that one cost's stun would discard cannot take another cost's confused card", () => {
    const t = table([FRAIL, STUN_FRAIL_CARD, CONFUSE_FRAIL_CARD], PAGE);
    expectRefused(
      t.state,
      playWith(t.card, [use(t.placed[1]!, STUN_FRAIL.ref.id), use(t.placed[2]!, CONFUSE_FRAIL.ref.id)]),
      t.card,
    );
    const alone = table([FRAIL, STUN_FRAIL_CARD], SQUIRE);
    expectPaid(alone.state, playWith(alone.card, [use(alone.placed[1]!, STUN_FRAIL.ref.id)]));
  });
});

describe("status costs of one payment that fit together are paid (#1235)", () => {
  it("two stunned cards to a steady ally", () => {
    const t = table([STEADY, STUN_STEADY_CARD_A, STUN_STEADY_CARD_B], PAGE);
    const payment = [use(t.placed[1]!, STUN_STEADY_A.ref.id), use(t.placed[2]!, STUN_STEADY_B.ref.id)];
    const after = expectPaid(t.state, playWith(t.card, payment));
    expect(mustInstance(after, t.placed[0]!).statuses.stunned).toBe(2);
    expect(cardsInPlay(after).includes(t.card)).toBe(true);
  });

  it("two tough status cards to a hero that may have any number", () => {
    const t = table([BULWARK, ARMOR_CARD_A, ARMOR_CARD_B], PAGE);
    const after = expectPaid(
      t.state,
      playWith(t.card, [use(t.placed[1]!, ARMOR_A.ref.id), use(t.placed[2]!, ARMOR_B.ref.id)]),
    );
    expect(hero(after).statuses.tough).toBe(2);
    expect(cardsInPlay(after).includes(t.card)).toBe(true);
  });

  it("tough status cards to different characters", () => {
    const t = table([STEADY, ARMOR_CARD_A, TOUGH_STEADY_CARD], PAGE);
    const after = expectPaid(
      t.state,
      playWith(t.card, [use(t.placed[1]!, ARMOR_A.ref.id), use(t.placed[2]!, TOUGH_STEADY.ref.id)]),
    );
    expect(hero(after).statuses.tough).toBe(1);
    expect(mustInstance(after, t.placed[0]!).statuses.tough).toBe(1);
  });
});
