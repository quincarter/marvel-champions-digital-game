/**
 * A resource ability whose own cost fails as it is paid (issue #1235), on synthetic cards shaped like Grim Resolve
 * (`x23` 43010: "Resource: Exhaust this card and take 1 damage → generate a [wild] resource") and Clarity of Purpose
 * (`spdr` 31029, "deal 1 damage to attached character →").
 *
 * RRG 1.8 "Cost" p.14: a take-damage cost is unpaid if any damage is prevented (resource not generated); a deal-damage
 * cost stays paid (FFG 2026-06-25 R6, 2026-07-09 R2). FAQ "Focused Rage (#27)" (p. 57): a cost a tough status card
 * would prevent cannot be paid, so the ability cannot be used at all.
 *
 * What the payment does then is owner ruling B (2026-12-06), an engine interpretation: the failed ability does not end
 * the payment. What is left covers the cost: the play goes on. Short: the payer may cover it from other sources, or
 * decline, and then the card is not played (nothing refunded, #1217 A).
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command, Payment } from "./commands.js";
import { applyCommand, replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { activeVillain, mustInstance, mustPlayer } from "./query.js";
import { basicPowerUses } from "./basic-power-uses.js";
import { legalActions } from "./legal.js";
import type { EffectSpec } from "./spec.js";
import type { PendingChoice } from "./choices.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubAlly, stubEvent, stubResource, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { defaultPick, giveCard, giveCards } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

const ONE_WILD = { kind: "amount", resource: "wild", amount: { kind: "const", value: 1 } } as const;
const YOUR_IDENTITY = { categories: ["identity"], controller: "you" } as const;

/** "Resource: Exhaust this card and take 1 damage → generate a [wild] resource." */
const GRIM_RESOURCE = stubAbility("grim.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true, damageSelf: 1 },
  generates: ONE_WILD,
  effects: [],
} as Omit<AbilityDefinition, "id">);
const GRIM = stubSupport({ id: "grim", cost: 0, abilities: [GRIM_RESOURCE.ref] });

/** "Resource: Exhaust this card and deal 1 damage to your identity → generate a [wild] resource" (Clarity's shape). */
const CLARITY_RESOURCE = stubAbility("clarity.resource", {
  trigger: { kind: "resource" },
  cost: {
    exhaustSelf: true,
    damageCards: { slot: "damaged", query: YOUR_IDENTITY, min: 1, max: 1, amount: 1 },
  },
  generates: ONE_WILD,
  effects: [],
} as Omit<AbilityDefinition, "id">);
const CLARITY = stubUpgrade({ id: "clarity", cost: 0, abilities: [CLARITY_RESOURCE.ref] });

/** "Forced Interrupt: when your identity would take damage, prevent all of it." */
const WALL_ABILITY = stubAbility("wall.interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: YOUR_IDENTITY } },
  effects: [{ kind: "preventDamage" }],
});
const WALL = stubSupport({ id: "wall", cost: 0, abilities: [WALL_ABILITY.ref] });

/** "Action: place a `resolved` counter on your identity": marks that the card paid for resolved. */
const MARK: EffectSpec = {
  kind: "addCounters",
  target: { kind: "identityOf", player: { kind: "controller" } },
  counterType: "resolved",
  amount: { kind: "const", value: 1 },
};
const MARK_ACTION = stubAbility("mark.action", { trigger: { kind: "action" }, effects: [MARK] });
const ONE = stubEvent({ id: "cost-one", cost: 1, abilities: [MARK_ACTION.ref] });
/** "Action: Spend 1 resource → place a `resolved` counter on your identity." */
const LEVER_ACTION = stubAbility("lever.action", {
  trigger: { kind: "action" },
  cost: { resources: 1 },
  effects: [MARK],
});
const LEVER = stubSupport({ id: "lever", cost: 0, abilities: [LEVER_ACTION.ref] });
const SPARE = stubResource({ id: "spare", icons: 1, produces: { energy: 1 } });

/** A Grim with Focus ("If you pay for a card using only Focus resources, reduce its resource cost by 1"). */
const FOCUS_GRIM = stubSupport({
  id: "focus-grim",
  cost: 0,
  keywords: [{ name: "focus" }],
  abilities: [GRIM_RESOURCE.ref],
});
/** "Action: place a `resolved` counter for each resource paid for it (`paid.total`)" on a 1-cost event. */
const COUNT_ACTION = stubAbility("count.action", {
  trigger: { kind: "action" },
  effects: [{ ...MARK, amount: { kind: "var", name: "paid.total" } }],
});
const COUNT = stubEvent({ id: "count", cost: 1, abilities: [COUNT_ACTION.ref] });
const TWO = stubEvent({ id: "cost-two", cost: 2, abilities: [MARK_ACTION.ref] });
const ALLIED = stubEvent({ id: "allied", cost: 1, keywords: [{ name: "alliance" }], abilities: [MARK_ACTION.ref] });
/** "As an additional cost for you to attack with your identity, spend 1 resource." */
const POWER_TAX_ABILITY = stubAbility("power-tax.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "additionalPowerCost", character: { categories: ["identity"] }, powers: ["attack"], resources: 1 }],
  },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const POWER_TAX = stubSupport({ id: "power-tax", cost: 0, abilities: [POWER_TAX_ABILITY.ref] });
/** "As an additional cost for your identity to attack, spend 2 resources." */
const POWER_TAX_TWO_ABILITY = stubAbility("power-tax-two.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "additionalPowerCost", character: { categories: ["identity"] }, powers: ["attack"], resources: 2 }],
  },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const POWER_TAX_TWO = stubSupport({ id: "power-tax-two", cost: 0, abilities: [POWER_TAX_TWO_ABILITY.ref] });
/** "As an additional cost to change form, spend 1 resource." */
const FORM_TAX_ABILITY = stubAbility("form-tax.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "formChangeCost", player: { kind: "controller" }, cost: { resources: 1 } }],
  },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const FORM_TAX = stubSupport({ id: "form-tax", cost: 0, abilities: [FORM_TAX_ABILITY.ref] });
/** "As an additional cost to change form, spend …": one rule's cost each, for two costs on one change. */
const formTax = (id: string, cost: AbilityDefinition["cost"]) =>
  stubAbility(id, {
    trigger: { kind: "constant", rules: [{ kind: "formChangeCost", player: { kind: "controller" }, cost }] },
    effects: [],
  } as Omit<AbilityDefinition, "id">);
/** "… 2 resources of the same type." */
const FORM_SAME_ABILITY = formTax("form-same.constant", { resources: 2, sameResourceType: true });
const FORM_SAME = stubSupport({ id: "form-same", cost: 0, abilities: [FORM_SAME_ABILITY.ref] });
/** "… 2 different resources." */
const FORM_DIFFERENT_ABILITY = formTax("form-different.constant", { resources: 2, distinctResourceTypes: 2 });
/** An ally: "As an additional cost for this ally to attack, spend 2 resources of the same type." */
const PAIRED_ATTACK_COST = stubAbility("paired-attacker.constant", {
  trigger: { kind: "constant", basicPowerCosts: [{ power: "attack", cost: { resources: 2, sameResourceType: true } }] },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const PAIRED_ATTACKER = stubAlly({
  id: "paired-attacker",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 3,
  abilities: [PAIRED_ATTACK_COST.ref],
});
const FORM_DIFFERENT = stubSupport({ id: "form-different", cost: 0, abilities: [FORM_DIFFERENT_ABILITY.ref] });
/** "Action: You may spend 1 resource. If you do, place a `resolved` counter on your identity." */
const TRADE_ACTION = stubAbility("trade.action", {
  trigger: { kind: "action" },
  effects: [
    { kind: "spendResources", player: { kind: "controller" }, resources: { generic: 1 }, bind: "spent" },
    { kind: "if", condition: { kind: "varAtLeast", name: "spent.made", amount: 1 }, then: [MARK] },
  ],
} as Omit<AbilityDefinition, "id">);
const TRADE = stubSupport({ id: "trade", cost: 0, abilities: [TRADE_ACTION.ref] });

const markIf = (bind: string): EffectSpec => ({
  kind: "if",
  condition: { kind: "varAtLeast", name: `${bind}.made`, amount: 1 },
  then: [MARK],
});
const spend = (bind: string): EffectSpec => ({
  kind: "spendResources",
  player: { kind: "controller" },
  resources: { generic: 1 },
  bind,
});
/** "Action: You may spend 1 resource. If you do, …. You may spend 1 resource. If you do, …" (two spends, one frame). */
const TWICE_ACTION = stubAbility("twice.action", {
  trigger: { kind: "action" },
  effects: [spend("a"), markIf("a"), spend("b"), markIf("b")],
} as Omit<AbilityDefinition, "id">);
const TWICE = stubSupport({ id: "twice", cost: 0, abilities: [TWICE_ACTION.ref] });
/** "Action: You may spend X resources (X up to 2). Place X `resolved` counters on your identity." */
const XSPEND_ACTION = stubAbility("xspend.action", {
  trigger: { kind: "action" },
  effects: [
    { ...spend("x"), x: { max: { kind: "const", value: 2 } } },
    { ...MARK, amount: { kind: "var", name: "x.amount" } },
  ],
} as Omit<AbilityDefinition, "id">);
const XSPEND = stubSupport({ id: "xspend", cost: 0, abilities: [XSPEND_ACTION.ref] });
/** "Action: Change your form." */
const MORPH_ACTION = stubAbility("morph.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "changeForm", player: { kind: "controller" } }],
} as Omit<AbilityDefinition, "id">);
const MORPH = stubSupport({ id: "morph", cost: 0, abilities: [MORPH_ACTION.ref] });
/** "Action: Change your form. Then change your form again." Two form changes, two payments, one effects frame. */
const MORPH_TWICE_ACTION = stubAbility("morph-twice.action", {
  trigger: { kind: "action" },
  effects: [
    { kind: "changeForm", player: { kind: "controller" } },
    { kind: "changeForm", player: { kind: "controller" } },
  ],
} as Omit<AbilityDefinition, "id">);
const MORPH_TWICE = stubSupport({ id: "morph-twice", cost: 0, abilities: [MORPH_TWICE_ACTION.ref] });
const AFTER_YOU_PLAY_AN_EVENT = {
  on: "cardPlayed",
  playerIs: "controller",
  targetIs: { categories: ["event"], name: "cost-one" },
} as const;
/** "Response: After you play an event, spend 1 resource → place a `resolved` counter on your identity." */
const ECHO_RESPONSE = stubAbility("echo.response", {
  trigger: { kind: "response", forced: false, on: AFTER_YOU_PLAY_AN_EVENT },
  cost: { resources: 1 },
  effects: [MARK],
} as Omit<AbilityDefinition, "id">);
const ECHO = stubSupport({ id: "echo", cost: 0, abilities: [ECHO_RESPONSE.ref] });
/** A 1-cost response event: "Response: After you play an event, place a `resolved` counter on your identity." */
const REPLY_RESPONSE = stubAbility("reply.response", {
  trigger: { kind: "response", forced: false, on: AFTER_YOU_PLAY_AN_EVENT },
  effects: [MARK],
} as Omit<AbilityDefinition, "id">);
const REPLY = stubEvent({ id: "reply", cost: 1, abilities: [REPLY_RESPONSE.ref] });
/** "Action: Spend 2 resources of the same type → place a `resolved` counter on your identity." */
const PAIR_ACTION = stubAbility("pair.action", {
  trigger: { kind: "action" },
  cost: { resources: 2, sameResourceType: true },
  effects: [MARK],
} as Omit<AbilityDefinition, "id">);
const PAIR = stubSupport({ id: "pair", cost: 0, abilities: [PAIR_ACTION.ref] });
const PHYS = stubResource({ id: "phys", icons: 1, produces: { physical: 1 } });
/** "Resource: Exhaust this card and take 1 damage → generate 2 [wild] resources", without Focus. */
const GRIM_TWO_RESOURCE = stubAbility("grim-two.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true, damageSelf: 1 },
  generates: { ...ONE_WILD, amount: { kind: "const", value: 2 } },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const GRIM_TWO = stubSupport({ id: "grim-two", cost: 0, abilities: [GRIM_TWO_RESOURCE.ref] });
/** A 2-cost event with "Spend X resources" as more of its cost: X `resolved` counters on your identity. */
const COST_X_ACTION = stubAbility("cost-x.action", {
  trigger: { kind: "action" },
  cost: { resourcesX: { resource: "any", bind: "x" } },
  effects: [{ ...MARK, amount: { kind: "var", name: "x" } }],
} as Omit<AbilityDefinition, "id">);
const COST_X = stubEvent({ id: "cost-x", cost: 2, abilities: [COST_X_ACTION.ref] });
/** An [energy] resource card with Focus. */
const FOCUS_SPARE = {
  ...stubResource({ id: "focus-spare", icons: 1, produces: { energy: 1 } }),
  keywords: [{ name: "focus" as const }],
};

/** A counter of `type` on your identity: marks that a resource ability's own effect resolved. */
const markOf = (type: string): EffectSpec => ({ ...MARK, counterType: type });
/** "Resource: Exhaust and take 1 damage → generate a [wild] resource and place a `fx` counter on your identity." */
const GRIM_FX_RESOURCE = stubAbility("grim-fx.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true, damageSelf: 1 },
  generates: ONE_WILD,
  effects: [markOf("fx")],
} as Omit<AbilityDefinition, "id">);
const GRIM_FX = stubSupport({ id: "grim-fx", cost: 0, abilities: [GRIM_FX_RESOURCE.ref] });
/** "Resource: Exhaust → generate a [wild] resource and place a `fxfree` counter on your identity." */
const FREE_FX_RESOURCE = stubAbility("free-fx.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true },
  generates: ONE_WILD,
  effects: [markOf("fxfree")],
} as Omit<AbilityDefinition, "id">);
const FREE_FX = stubSupport({ id: "free-fx", cost: 0, abilities: [FREE_FX_RESOURCE.ref] });
/** "Action: Spend 2 Focus resources → place a `resolved` counter on your identity." */
const FOCUS_SPEND_ACTION = stubAbility("focus-spend.action", {
  trigger: { kind: "action" },
  cost: { resources: 2, resourcesWithKeyword: "focus" },
  effects: [MARK],
} as Omit<AbilityDefinition, "id">);
const FOCUS_SPEND = stubSupport({ id: "focus-spend", cost: 0, abilities: [FOCUS_SPEND_ACTION.ref] });
/** "Forced Response: After you spend one or more cards, place a `spent` counter on your identity." */
const SPENT_WATCH_RESPONSE = stubAbility("spent-watch.response", {
  trigger: { kind: "response", forced: true, on: { on: "resourcesSpent", playerIs: "controller" } },
  effects: [markOf("spent")],
} as Omit<AbilityDefinition, "id">);
const SPENT_WATCH = stubSupport({ id: "spent-watch", cost: 0, abilities: [SPENT_WATCH_RESPONSE.ref] });
/**
 * A 2-cost event that reads its payment: a `cards` counter for each resource card that paid (`paid.cards.resource`), a
 * `total` counter for each resource paid (`paid.total`), a `focus` counter if paid with only Focus resources
 * (`paid.onlyKeyword.focus`), and a `resolved` counter.
 */
const READER_ACTION = stubAbility("reader.action", {
  trigger: { kind: "action" },
  effects: [
    { ...markOf("cards"), amount: { kind: "var", name: "paid.cards.resource" } },
    { ...markOf("total"), amount: { kind: "var", name: "paid.total" } },
    { ...markOf("focus"), amount: { kind: "var", name: "paid.onlyKeyword.focus" } },
    MARK,
  ],
} as Omit<AbilityDefinition, "id">);
const READER = stubEvent({ id: "reader", cost: 2, abilities: [READER_ACTION.ref] });
/**
 * A 1-cost event that reads which cards in play paid: an `inPlay` counter for each (slot `paid.inPlayCards`), a `grims`
 * counter for each resource a Grim's ability paid (`paid.ability.grim.resource`), and a `resolved` counter.
 */
const IN_PLAY_READER_ACTION = stubAbility("in-play-reader.action", {
  trigger: { kind: "action" },
  effects: [
    {
      ...markOf("inPlay"),
      amount: { kind: "countInRef", cards: { kind: "slot", slot: "paid.inPlayCards" }, query: {} },
    },
    { ...markOf("grims"), amount: { kind: "var", name: `paid.ability.${GRIM_RESOURCE.ref.id}` } },
    MARK,
  ],
} as Omit<AbilityDefinition, "id">);
const IN_PLAY_READER = stubEvent({ id: "in-play-reader", cost: 1, abilities: [IN_PLAY_READER_ACTION.ref] });
/** "Resource: Exhaust this card and take 1 damage → generate an [energy] resource to overpay for a card." */
const GRIM_STAR_RESOURCE = stubAbility("grim-star.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true, damageSelf: 1 },
  generates: { energy: 1 },
  overpayOnly: true,
  effects: [],
} as Omit<AbilityDefinition, "id">);
const GRIM_STAR = stubSupport({ id: "grim-star", cost: 0, abilities: [GRIM_STAR_RESOURCE.ref] });
/** "Resource: Generate an [energy] resource to overpay for a card." */
const STAR_RESOURCE = stubAbility("star.resource", {
  trigger: { kind: "resource" },
  generates: { energy: 1 },
  overpayOnly: true,
  effects: [],
} as Omit<AbilityDefinition, "id">);
const STAR = stubSupport({ id: "star", cost: 0, abilities: [STAR_RESOURCE.ref] });
/** A 1-cost event: an `overpaid` counter per `overpaid.total`, a `total` counter per `paid.total`, and `resolved`. */
const OVERPAY_READER_ACTION = stubAbility("overpay-reader.action", {
  trigger: { kind: "action" },
  effects: [
    { ...markOf("overpaid"), amount: { kind: "var", name: "overpaid.total" } },
    { ...markOf("total"), amount: { kind: "var", name: "paid.total" } },
    MARK,
  ],
} as Omit<AbilityDefinition, "id">);
/**
 * A support with "Action: Spend 1 resource → place a `resolved` counter" and "Resource: Exhaust this card → generate a
 * [wild] resource for an ability" (`generatesForAbility`): offered only for an ability's payment, never a play's.
 */
const SELF_PAY_RESOURCE = stubAbility("self-pay.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true },
  generates: ONE_WILD,
  generatesForAbility: true,
  effects: [],
} as Omit<AbilityDefinition, "id">);
const SELF_PAY = stubSupport({ id: "self-pay", cost: 0, abilities: [LEVER_ACTION.ref, SELF_PAY_RESOURCE.ref] });
/** "Interrupt: When you play a card, reduce its cost by 1" (Star-Lord's shape, `play-cost-reduction.test.ts`). */
const REDUCE_BY_ONE = stubAbility("reduce-by-one.cost", {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 1, fromHand: true },
  limit: { count: 1, period: "round" },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const REDUCER = stubSupport({ id: "reduce-by-one", cost: 0, abilities: [REDUCE_BY_ONE.ref] });
const OVERPAY_READER = stubEvent({ id: "overpay-reader", cost: 1, abilities: [OVERPAY_READER_ACTION.ref] });

const deps: EngineDeps = depsOf(
  PAIRED_ATTACK_COST,
  FORM_SAME_ABILITY,
  FORM_DIFFERENT_ABILITY,
  SELF_PAY_RESOURCE,
  GRIM_STAR_RESOURCE,
  STAR_RESOURCE,
  OVERPAY_READER_ACTION,
  IN_PLAY_READER_ACTION,
  POWER_TAX_TWO_ABILITY,
  READER_ACTION,
  SPENT_WATCH_RESPONSE,
  MORPH_TWICE_ACTION,
  GRIM_FX_RESOURCE,
  FREE_FX_RESOURCE,
  FOCUS_SPEND_ACTION,
  TWICE_ACTION,
  XSPEND_ACTION,
  MORPH_ACTION,
  ECHO_RESPONSE,
  REPLY_RESPONSE,
  PAIR_ACTION,
  GRIM_RESOURCE,
  CLARITY_RESOURCE,
  WALL_ABILITY,
  MARK_ACTION,
  LEVER_ACTION,
  COUNT_ACTION,
  POWER_TAX_ABILITY,
  FORM_TAX_ABILITY,
  TRADE_ACTION,
  GRIM_TWO_RESOURCE,
  COST_X_ACTION,
  REDUCE_BY_ONE,
);
const ALL_CARDS = [
  PAIRED_ATTACKER,
  FORM_SAME,
  FORM_DIFFERENT,
  SELF_PAY,
  GRIM_STAR,
  STAR,
  OVERPAY_READER,
  IN_PLAY_READER,
  POWER_TAX_TWO,
  READER,
  SPENT_WATCH,
  MORPH_TWICE,
  GRIM_FX,
  FREE_FX,
  FOCUS_SPEND,
  GRIM,
  CLARITY,
  WALL,
  LEVER,
  ONE,
  SPARE,
  FOCUS_GRIM,
  FOCUS_SPARE,
  GRIM_TWO,
  COST_X,
  COUNT,
  TWO,
  ALLIED,
  POWER_TAX,
  FORM_TAX,
  TRADE,
  TWICE,
  XSPEND,
  MORPH,
  ECHO,
  REPLY,
  PAIR,
  PHYS,
  REDUCER,
];

interface Table {
  readonly state: GameState;
  readonly grims: readonly InstanceId[];
  readonly clarity: InstanceId;
  readonly lever: InstanceId;
  readonly card: InstanceId;
  readonly spares: readonly InstanceId[];
}

/** A game at the first turn with every card here in each deck and nothing in hand. */
function start(players: 1 | 2 = 1): GameState {
  const deck = [
    ...ALL_CARDS.map((c) => c.id),
    GRIM.id,
    SPARE.id,
    SPARE.id,
    SPARE.id,
    FOCUS_GRIM.id,
    FOCUS_SPARE.id,
    FOCUS_SPARE.id,
  ];
  const state = gameAtFirstTurn({ cards: ALL_CARDS, deps, deck, players });
  return { ...state, players: state.players.map((p) => ({ ...p, hand: [], deck: [...p.hand, ...p.deck] })) };
}

/** Two Grims, Clarity, Lever and (unless `wall` is false) the wall in play; the 1-cost event and `spares` in hand. */
function table(spares: number, wall = true): Table {
  let state = start();
  state = { ...state, players: state.players.map((p) => ({ ...p, hand: [], deck: [...p.hand, ...p.deck] })) };
  const inPlay = (id: string): InstanceId => {
    const placed = playerCardIntoPlay(state, id as never);
    state = placed.state;
    return placed.id;
  };
  const grims = [inPlay(GRIM.id), inPlay(GRIM.id)];
  const clarity = inPlay(CLARITY.id);
  const lever = inPlay(LEVER.id);
  if (wall) inPlay(WALL.id);
  const given = giveCard(state, P1, ONE.id as never);
  state = given.state;
  const spareIds: InstanceId[] = [];
  for (let i = 0; i < spares; i++) {
    const spare = giveCard(state, P1, SPARE.id as never);
    state = spare.state;
    spareIds.push(spare.id);
  }
  return { state, grims, clarity, lever, card: given.id, spares: spareIds };
}

const grimUse = (grim: InstanceId): Payment => ({ ability: { instanceId: grim, abilityId: GRIM_RESOURCE.ref.id } });
const play = (t: Table, payment: readonly Payment[]): Command => ({
  type: "playCard",
  playerId: P1,
  cardInstanceId: t.card,
  payment,
  attachToInstanceId: null,
});

/** Runs `command`, answering a shortfall prompt with `cover` (the option ids to pick) and anything else by default. */
function run(state: GameState, command: Command, cover: (state: GameState) => readonly string[] = () => []) {
  const asked: string[] = [];
  const pick = (current: GameState): readonly string[] => {
    const choice = current.pendingChoice;
    if (choice?.prompt.kind === "spendResources" && choice.prompt.shortfall) {
      asked.push("shortfall");
      return cover(current);
    }
    return defaultPick(current);
  };
  const { state: after, events, session } = runCommandsPicking(state, deps, pick, command);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(after);
  return { state: after, events, asked };
}

const identityOf = (state: GameState): InstanceId => mustPlayer(state, P1).identity.instanceId;
const resolvedCount = (state: GameState): number => mustInstance(state, identityOf(state)).counters["resolved"] ?? 0;
const handOf = (state: GameState): readonly InstanceId[] => mustPlayer(state, P1).hand;
const ofType = <T extends GameEvent["type"]>(events: readonly GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const spareOption = (state: GameState, spare: InstanceId): string => {
  const option = state.pendingChoice?.options.find((o) => o.optionId === `hand:${spare}`);
  if (!option) throw new Error(`no option for ${spare}`);
  return option.optionId;
};

describe("a take-damage resource cost an interrupt prevents (#1235, owner ruling B)", () => {
  it("the rest of the payment covers the cost: the card is played, the lost [wild] logged", () => {
    const t = table(1);
    const { state, events, asked } = run(t.state, play(t, [grimUse(t.grims[0]!), { fromHand: t.spares[0]! }]));
    expect(asked).toEqual([]);
    expect(resolvedCount(state)).toBe(1);
    expect(mustInstance(state, identityOf(state)).damage).toBe(0);
    expect(ofType(events, "resourceCostNotPaid")).toEqual([
      expect.objectContaining({ instanceId: t.grims[0], stillCovered: true, payingForInstanceId: t.card }),
    ]);
    // A resource's own cost stops no ability: `resourceCostNotPaid` is the log's one line for it (#1655).
    const [settled] = ofType(events, "costDamageSettled");
    expect(settled).toMatchObject({ paid: false });
    expect(settled).not.toHaveProperty("stoppedAbility");
    expect(ofType(events, "playCostNotPaid")).toEqual([]);
  });

  it("short: the payer covers the shortfall with a hand card, and the card is played", () => {
    const t = table(1);
    const { state, events, asked } = run(t.state, play(t, [grimUse(t.grims[0]!)]), (s) => [
      spareOption(s, t.spares[0]!),
    ]);
    expect(asked).toEqual(["shortfall"]);
    expect(resolvedCount(state)).toBe(1);
    expect(handOf(state)).not.toContain(t.spares[0]);
    expect(ofType(events, "resourceCostNotPaid")).toEqual([expect.objectContaining({ stillCovered: false })]);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([
      expect.objectContaining({ covered: true, pool: { physical: 0, mental: 0, energy: 1, wild: 0 } }),
    ]);
  });

  it("short and declined: the card is not played, Grim stays exhausted, the hand card stays", () => {
    const t = table(1);
    const { state, events, asked } = run(t.state, play(t, [grimUse(t.grims[0]!)]));
    expect(asked).toEqual(["shortfall"]);
    expect(resolvedCount(state)).toBe(0);
    expect(mustInstance(state, t.grims[0]!).exhausted).toBe(true);
    expect(handOf(state)).toContain(t.spares[0]);
    expect(handOf(state)).not.toContain(t.card);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: false })]);
    expect(ofType(events, "playCostNotPaid")).toEqual([expect.objectContaining({ instanceId: t.card })]);
  });

  it("short with nothing else to spend: not asked, the card is not played", () => {
    const t = table(0);
    const exhausted = (s: GameState, id: InstanceId): GameState => ({
      ...s,
      instances: { ...s.instances, [id]: { ...mustInstance(s, id), exhausted: true } },
    });
    const bare = exhausted(exhausted(t.state, t.grims[1]!), t.clarity);
    const { state, events, asked } = run(bare, play(t, [grimUse(t.grims[0]!)]));
    expect(asked).toEqual([]);
    expect(resolvedCount(state)).toBe(0);
    expect(ofType(events, "playCostNotPaid")).toHaveLength(1);
  });

  it("two failing sources: the first leaves the payment covered, the second leaves it short", () => {
    const t = table(1);
    const { state, events, asked } = run(t.state, play(t, [grimUse(t.grims[0]!), grimUse(t.grims[1]!)]), (s) => [
      spareOption(s, t.spares[0]!),
    ]);
    expect(ofType(events, "resourceCostNotPaid").map((e) => e.stillCovered)).toEqual([true, false]);
    expect(asked).toEqual(["shortfall"]);
    expect(resolvedCount(state)).toBe(1);
  });

  it("the shortfall covered by another source whose own cost fails in turn: asked again, then not played", () => {
    const t = table(0);
    let asks = 0;
    const second = `ability:${t.grims[1]}:${GRIM_RESOURCE.ref.id}`;
    const { state, events, asked } = run(t.state, play(t, [grimUse(t.grims[0]!)]), (s) => {
      asks += 1;
      expect(s.pendingChoice?.options.some((o) => o.optionId === second)).toBe(asks === 1);
      return asks === 1 ? [second] : [];
    });
    expect(asked).toEqual(["shortfall", "shortfall"]);
    expect(ofType(events, "resourceCostNotPaid").map((e) => e.instanceId)).toEqual([t.grims[0], t.grims[1]]);
    expect(mustInstance(state, t.grims[1]!).exhausted).toBe(true);
    expect(resolvedCount(state)).toBe(0);
  });

  it("a cover whose own cost fails, then a cover that pays: only the paying cover's card paid (#1290 review)", () => {
    const t = table(0);
    const reader = inHand(t.state, IN_PLAY_READER.id);
    const secondGrim = `ability:${t.grims[1]}:${GRIM_RESOURCE.ref.id}`;
    const clarity = `ability:${t.clarity}:${CLARITY_RESOURCE.ref.id}`;
    let asks = 0;
    const { state, events, asked } = run(reader.state, playCard(reader.id, [grimUse(t.grims[0]!)]), () => {
      asks += 1;
      return asks === 1 ? [secondGrim] : [clarity];
    });
    expect(asked).toEqual(["shortfall", "shortfall"]);
    expect(ofType(events, "resourceCostNotPaid").map((e) => e.instanceId)).toEqual([t.grims[0], t.grims[1]]);
    const counters = mustInstance(state, identityOf(state)).counters;
    expect(counters["resolved"]).toBe(1);
    // Clarity alone paid: neither Grim, though the second was judged a paying cover before its own cost failed.
    expect(counters["inPlay"]).toBe(1);
    expect(counters["grims"] ?? 0).toBe(0);
  });

  it("a failed overpay-only source leaves a covered play covered: no shortfall, and it is no longer overpaid (#1290 review)", () => {
    const table = placed(start(), [GRIM_STAR.id, WALL.id]);
    const [star] = table.ids as [InstanceId];
    const reader = inHand(table.state, OVERPAY_READER.id);
    const spare = inHand(reader.state, SPARE.id);
    const starUse: Payment = { ability: { instanceId: star, abilityId: GRIM_STAR_RESOURCE.ref.id } };
    const { state, events, asked } = run(spare.state, playCard(reader.id, [starUse, { fromHand: spare.id }]));
    // The wall prevents the damage, so the [energy] to overpay is not generated; the spare still pays the 1.
    expect(ofType(events, "resourceCostNotPaid")).toEqual([
      expect.objectContaining({ instanceId: star, stillCovered: true }),
    ]);
    expect(asked).toEqual([]);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([]);
    const counters = mustInstance(state, identityOf(state)).counters;
    expect(counters["resolved"]).toBe(1);
    expect(counters["overpaid"] ?? 0).toBe(0);
    expect(counters["total"]).toBe(1);
  });

  it("a cover's overpay-only resources are overpaid: the cover pays, its [energy] to overpay counts as overpaid", () => {
    const t = table(1);
    const both = placed(t.state, [STAR.id]);
    const [star] = both.ids as [InstanceId];
    const reader = inHand(both.state, OVERPAY_READER.id);
    const starOption = `ability:${star}:${STAR_RESOURCE.ref.id}`;
    const { state, asked } = run(reader.state, playCard(reader.id, [grimUse(t.grims[0]!)]), (s) => {
      expect(s.pendingChoice?.options.some((o) => o.optionId === starOption)).toBe(true);
      return [spareOption(s, t.spares[0]!), starOption];
    });
    expect(asked).toEqual(["shortfall"]);
    const counters = mustInstance(state, identityOf(state)).counters;
    expect(counters["resolved"]).toBe(1);
    // The Grim's [wild] lost; the spare's [energy] pays the 1 and the star's [energy] is overpaid.
    expect(counters["overpaid"]).toBe(1);
    expect(counters["total"]).toBe(2);
  });

  it("an ability's shortfall covered by its own card's resource ability: offered and accepted (#1290 review)", () => {
    const table = placed(start(), [GRIM.id, WALL.id, SELF_PAY.id]);
    const [grim, , card] = table.ids as [InstanceId, InstanceId, InstanceId];
    const own = `ability:${card}:${SELF_PAY_RESOURCE.ref.id}`;
    const command: Command = { ...useOn(card, LEVER_ACTION.ref.id), payment: [grimUse(grim)] };
    const { state, events, asked } = run(table.state, command, (s) => {
      expect(s.pendingChoice?.options.map((o) => o.optionId)).toContain(own);
      return [own];
    });
    expect(asked).toEqual(["shortfall"]);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(mustInstance(state, card).exhausted).toBe(true);
    expect(resolvedCount(state)).toBe(1);
  });

  it("an ability's payment short and declined: its effects do not resolve", () => {
    const t = table(1);
    const command: Command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: t.lever,
      abilityId: LEVER_ACTION.ref.id,
      payment: [grimUse(t.grims[0]!)],
    };
    const { state, asked } = run(t.state, command);
    expect(asked).toEqual(["shortfall"]);
    expect(resolvedCount(state)).toBe(0);
  });

  it("a deal-damage resource cost prevented stays paid: the resource is generated and the card played", () => {
    const t = table(0);
    const identity = identityOf(t.state);
    const clarity: Payment = {
      ability: { instanceId: t.clarity, abilityId: CLARITY_RESOURCE.ref.id, costChoices: { damaged: [identity] } },
    };
    const { state, events, asked } = run(t.state, play(t, [clarity]));
    expect(asked).toEqual([]);
    expect(resolvedCount(state)).toBe(1);
    expect(ofType(events, "resourceCostNotPaid")).toEqual([]);
  });

  it("a tough status card already on the identity: Grim cannot be used, the play is refused (FAQ #27)", () => {
    const t = table(1, false);
    const id = identityOf(t.state);
    const instance = mustInstance(t.state, id);
    const tough: GameState = {
      ...t.state,
      instances: { ...t.state.instances, [id]: { ...instance, statuses: { ...instance.statuses, tough: 1 } } },
    };
    expect(applyCommand(tough, play(t, [grimUse(t.grims[0]!)]), deps).ok).toBe(false);
  });

  it("nothing prevents the damage: no settle event, the card is played", () => {
    const t = table(0, false);
    const { state, events } = run(t.state, play(t, [grimUse(t.grims[0]!)]));
    expect(resolvedCount(state)).toBe(1);
    expect(mustInstance(state, identityOf(state)).damage).toBe(1);
    expect(ofType(events, "resourceCostNotPaid")).toEqual([]);
  });
});

/** The game with P1's identity in hero form. */
const asHero = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((p) => (p.playerId === P1 ? { ...p, identity: { ...p.identity, form: "hero" } } : p)),
});

/** Puts `cards` into `player`'s play area, in order, returning their ids. */
function placed(state: GameState, cards: readonly string[], player = P1): { state: GameState; ids: InstanceId[] } {
  const ids: InstanceId[] = [];
  let current = state;
  for (const card of cards) {
    const put = playerCardIntoPlay(current, card as never, player);
    current = put.state;
    ids.push(put.id);
  }
  return { state: current, ids };
}
const inHand = (state: GameState, card: string, player = P1) => giveCard(state, player, card as never);
const playCard = (card: InstanceId, payment: readonly Payment[], playerId = P1): Command => ({
  type: "playCard",
  playerId,
  cardInstanceId: card,
  payment,
  attachToInstanceId: null,
});

describe("the other payments a resource ability's failed cost leaves short (#1235, owner ruling B)", () => {
  it("a basic power's additional cost: short and declined, the attack is not made", () => {
    const table = placed(asHero(start()), [GRIM.id, WALL.id, POWER_TAX.id]);
    const [grim] = table.ids as [InstanceId];
    const villain = activeVillain(table.state).instanceId;
    const spare = inHand(table.state, SPARE.id);
    const attack: Command = {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(spare.state),
      targetInstanceId: villain,
      payment: [grimUse(grim)],
    };
    const { state, events, asked } = run(spare.state, attack);
    expect(asked).toEqual(["shortfall"]);
    expect(mustInstance(state, villain).damage).toBe(0);
    expect(ofType(events, "unpaidCostStopped")).toEqual([expect.objectContaining({ stopped: "basicAttack" })]);
  });

  it("a basic power's additional cost: covered with a hand card, the attack is made", () => {
    const table = placed(asHero(start()), [GRIM.id, WALL.id, POWER_TAX.id]);
    const [grim] = table.ids as [InstanceId];
    const villain = activeVillain(table.state).instanceId;
    const spare = inHand(table.state, SPARE.id);
    const attack: Command = {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(spare.state),
      targetInstanceId: villain,
      payment: [grimUse(grim)],
    };
    const { state, asked } = run(spare.state, attack, (s) => [spareOption(s, spare.id)]);
    expect(asked).toEqual(["shortfall"]);
    expect(mustInstance(state, villain).damage).toBeGreaterThan(0);
  });

  it("a basic power's cost of the same type: a mixed payment is refused, one of a type pays (#1290 review)", () => {
    const table = placed(start(), [PAIRED_ATTACKER.id]);
    const [ally] = table.ids as [InstanceId];
    const villain = activeVillain(table.state).instanceId;
    const hand = giveCards(table.state, P1, SPARE.id, SPARE.id, PHYS.id);
    const [energy1, energy2, physical] = hand.ids as [InstanceId, InstanceId, InstanceId];
    const attack = (payment: readonly Payment[]): Command => ({
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: ally,
      targetInstanceId: villain,
      payment,
    });
    const mixed = applyCommand(hand.state, attack([{ fromHand: energy1 }, { fromHand: physical }]), deps);
    expect(mixed.ok).toBe(false);
    if (!mixed.ok) expect(mixed.error.message).toContain("of the same type");
    const paired = applyCommand(hand.state, attack([{ fromHand: energy1 }, { fromHand: energy2 }]), deps);
    if (!paired.ok) throw new Error(paired.error.message);
    expect(mustInstance(paired.state, ally).exhausted).toBe(true);
  });

  it("a basic power's cost of the same type is offered to an effect only when one type can pay it (#1290 review)", () => {
    const table = placed(start(), [PAIRED_ATTACKER.id]);
    const [ally] = table.ids as [InstanceId];
    const offered = (state: GameState): boolean =>
      [...basicPowerUses(state, deps, P1, ["attack"])].some((use) => use.characterInstanceId === ally);
    const mixed = giveCards(table.state, P1, SPARE.id, PHYS.id);
    expect(offered(mixed.state)).toBe(false);
    const paired = giveCards(table.state, P1, SPARE.id, SPARE.id);
    expect(offered(paired.state)).toBe(true);
  });

  it("a basic attack whose cost needs one type is listed only with a payment of one type (#1290 review)", () => {
    const table = placed(start(), [PAIRED_ATTACKER.id]);
    const [ally] = table.ids as [InstanceId];
    const listed = (state: GameState) => {
      const actions = legalActions(state, P1, deps);
      if (actions.kind !== "turn") throw new Error(`not the player's turn: ${actions.kind}`);
      return actions.legal.find((a) => a.action.kind === "basicAttack" && a.action.instanceId === ally);
    };
    expect(listed(giveCards(table.state, P1, SPARE.id, PHYS.id).state)).toBeUndefined();
    // With a third card the pair of [energy] pays, though the hand is mixed; the listed payment is that pair.
    const three = giveCards(table.state, P1, SPARE.id, PHYS.id, SPARE.id);
    const offered = listed(three.state);
    expect(offered).toBeDefined();
    const [energy1, , energy2] = three.ids as [InstanceId, InstanceId, InstanceId];
    const command = offered!.example as { payment?: readonly Payment[] };
    expect(command.payment).toEqual([{ fromHand: energy1 }, { fromHand: energy2 }]);
  });

  it("a form change's additional cost: short and declined, the form does not change", () => {
    const table = placed(start(), [GRIM.id, WALL.id, FORM_TAX.id]);
    const [grim] = table.ids as [InstanceId];
    const spare = inHand(table.state, SPARE.id);
    const before = mustPlayer(spare.state, P1).identity.form;
    const change: Command = { type: "changeForm", playerId: P1, payment: [grimUse(grim)] };
    const { state, events, asked } = run(spare.state, change);
    expect(asked).toEqual(["shortfall"]);
    expect(mustPlayer(state, P1).identity.form).toBe(before);
    expect(ofType(events, "unpaidCostStopped")).toEqual([expect.objectContaining({ stopped: "changeForm" })]);
  });

  it("a form change with two cost rules: a loss that breaks only the second needs a cover that meets it (#1290 review)", () => {
    // 2 of the same type and 2 different, 4 in all: the Grim's [wild] and four [energy]. The [wild] lost leaves four
    // [energy], still 4 and 2 of one type, but one type only.
    const setUp = (state: GameState) => {
      const table = placed(state, [GRIM.id, WALL.id, FORM_SAME.id, FORM_DIFFERENT.id]);
      const spares = giveCards(table.state, P1, SPARE.id, SPARE.id, SPARE.id, SPARE.id);
      const phys = inHand(spares.state, PHYS.id);
      const before = mustPlayer(phys.state, P1).identity.form;
      const payment: Payment[] = [grimUse(table.ids[0]!), ...spares.ids.map((fromHand) => ({ fromHand }))];
      const change: Command = { type: "changeForm", playerId: P1, payment };
      return { state: phys.state, phys: phys.id, before, change };
    };
    const declined = setUp(start());
    const left = run(declined.state, declined.change);
    expect(left.asked).toEqual(["shortfall"]);
    expect(mustPlayer(left.state, P1).identity.form).toBe(declined.before);
    const covered = setUp(start());
    const after = run(covered.state, covered.change, (s) => [spareOption(s, covered.phys)]);
    expect(after.asked).toEqual(["shortfall"]);
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(mustPlayer(after.state, P1).identity.form).not.toBe(covered.before);
  });

  it('a "spend resources" effect: short and declined, the spend was not made', () => {
    const table = placed(start(), [GRIM.id, WALL.id, TRADE.id]);
    const [grim, , trade] = table.ids as [InstanceId, InstanceId, InstanceId];
    const spare = inHand(table.state, SPARE.id);
    const use: Command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: trade,
      abilityId: TRADE_ACTION.ref.id,
      payment: [],
    };
    const asked: string[] = [];
    const pick = (current: GameState): readonly string[] => {
      const choice = current.pendingChoice;
      if (choice?.prompt.kind === "spendResources") {
        asked.push(choice.prompt.shortfall ? "shortfall" : "spend");
        return choice.prompt.shortfall ? [] : [`ability:${grim}:${GRIM_RESOURCE.ref.id}`];
      }
      return defaultPick(current);
    };
    const { state } = runCommandsPicking(spare.state, deps, pick, use);
    expect(asked).toEqual(["spend", "shortfall"]);
    expect(resolvedCount(state)).toBe(0);
  });

  it("an alliance payment: another player's Grim fails, and the player paying is asked", () => {
    const base = start(2);
    const theirs = placed(base, [GRIM.id, WALL.id], P2);
    const [grim] = theirs.ids as [InstanceId];
    const card = inHand(theirs.state, ALLIED.id);
    const spare = inHand(card.state, SPARE.id);
    const askedOf: string[] = [];
    const pick = (current: GameState): readonly string[] => {
      const choice = current.pendingChoice;
      if (choice?.prompt.kind === "spendResources" && choice.prompt.shortfall) {
        askedOf.push(choice.playerId);
        return [spareOption(current, spare.id)];
      }
      return defaultPick(current);
    };
    const { state } = runCommandsPicking(spare.state, deps, pick, playCard(card.id, [grimUse(grim)]));
    expect(askedOf).toEqual([P1]);
    expect(resolvedCount(state)).toBe(1);
  });

  it("a Focus payment priced at the reduced cost: losing the Focus source leaves the non-Focus rest short", () => {
    const table = placed(start(), [FOCUS_GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, TWO.id);
    const spares = giveCards(card.state, P1, SPARE.id as never, SPARE.id as never);
    const spare = { id: spares.ids[0]!, state: spares.state };
    // [wild] from the Focus Grim pays the reduced cost of 1; the spare [energy] is overpaid. Lost, the spare alone is
    // not only Focus resources, so it is held to the full cost of 2.
    const { state, asked, events } = run(spare.state, playCard(card.id, [grimUse(grim), { fromHand: spare.id }]));
    expect(ofType(events, "resourceCostNotPaid")).toEqual([expect.objectContaining({ stillCovered: false })]);
    expect(asked).toEqual(["shortfall"]);
    expect(resolvedCount(state)).toBe(0);
  });

  it("the paid-for card's `paid.total` reads what was paid after the loss and the cover", () => {
    const table = placed(start(), [GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, COUNT.id);
    const spare = inHand(card.state, SPARE.id);
    const surplus = run(spare.state, playCard(card.id, [grimUse(grim), { fromHand: spare.id }]));
    expect(resolvedCount(surplus.state)).toBe(1); // the [wild] lost, the [energy] paid
    const covered = run(spare.state, playCard(card.id, [grimUse(grim)]), (s) => [spareOption(s, spare.id)]);
    expect(resolvedCount(covered.state)).toBe(1); // the [wild] lost, the [energy] covering it
  });
});

/** Answers each prompt by kind: `answers[kind]` (called with the choice), else the default pick. */
function drive(
  state: GameState,
  command: Command,
  answers: Record<string, (choice: PendingChoice) => readonly string[]>,
) {
  const asked: string[] = [];
  const pick = (current: GameState): readonly string[] => {
    const choice = current.pendingChoice;
    if (!choice) return [];
    const kind =
      choice.prompt.kind === "spendResources" && choice.prompt.shortfall ? "shortfall" : (choice.prompt.kind as string);
    asked.push(kind);
    const answer = answers[kind];
    return answer ? answer(choice) : defaultPick(current);
  };
  const { state: after, events, session } = runCommandsPicking(state, deps, pick, command);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(after);
  return { state: after, events, asked };
}
const grimOption = (grim: InstanceId): string => `ability:${grim}:${GRIM_RESOURCE.ref.id}`;
const useOn = (card: InstanceId, abilityId: string): Extract<Command, { type: "useAbility" }> => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: abilityId as never,
  payment: [],
});
const DECLINE = (): readonly string[] => [];

describe("review of #1235: more payment paths and the tallies of one effects frame", () => {
  it("two spends in one text: the first spend's cover does not cover the second's shortfall", () => {
    const table = placed(start(), [GRIM.id, GRIM.id, WALL.id, TWICE.id]);
    const [grim1, grim2, , twice] = table.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const spares = giveCards(table.state, P1, SPARE.id, SPARE.id);
    const [spare1] = spares.ids as [InstanceId, InstanceId];
    let spends = 0;
    let shortfalls = 0;
    const { state, asked } = drive(spares.state, useOn(twice, TWICE_ACTION.ref.id), {
      spendResources: () => [grimOption(++spends === 1 ? grim1 : grim2)],
      shortfall: () => (++shortfalls === 1 ? [`hand:${spare1}`] : []),
    });
    // The second Grim's loss is its own: asked again, declined, and only the first spend was made.
    expect(asked.filter((kind) => kind === "shortfall")).toHaveLength(2);
    expect(resolvedCount(state)).toBe(1);
  });

  it("two spends in one text: the first left unpaid, the second's failure is still settled and asked", () => {
    const table = placed(start(), [GRIM.id, GRIM.id, WALL.id, TWICE.id]);
    const [grim1, grim2, , twice] = table.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const spare = inHand(table.state, SPARE.id);
    let spends = 0;
    const { state, asked } = drive(spare.state, useOn(twice, TWICE_ACTION.ref.id), {
      spendResources: () => [grimOption(++spends === 1 ? grim1 : grim2)],
      shortfall: DECLINE,
    });
    expect(asked.filter((kind) => kind === "shortfall")).toHaveLength(2);
    expect(resolvedCount(state)).toBe(0); // both spends read as not made
  });

  it("an X spend left short and declined: `<bind>.amount` reads 0", () => {
    const table = placed(start(), [GRIM.id, WALL.id, XSPEND.id]);
    const [grim, , xspend] = table.ids as [InstanceId, InstanceId, InstanceId];
    const spare = inHand(table.state, SPARE.id);
    const { state, asked } = drive(spare.state, useOn(xspend, XSPEND_ACTION.ref.id), {
      chooseNumber: () => ["1"],
      spendResources: () => [grimOption(grim)],
      shortfall: DECLINE,
    });
    expect(asked).toContain("shortfall");
    expect(resolvedCount(state)).toBe(0);
  });

  it("a form change by an effect, its cost left short and declined: the form does not change", () => {
    const table = placed(start(), [GRIM.id, WALL.id, FORM_TAX.id, MORPH.id]);
    const [grim, , , morph] = table.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const spare = inHand(table.state, SPARE.id);
    const before = mustPlayer(spare.state, P1).identity.form;
    const { state, asked } = drive(spare.state, useOn(morph, MORPH_ACTION.ref.id), {
      spendResources: () => [grimOption(grim)],
      shortfall: DECLINE,
    });
    expect(asked).toContain("shortfall");
    expect(mustPlayer(state, P1).identity.form).toBe(before);
  });

  it("a form change by an effect, its cost covered: the form changes", () => {
    const table = placed(start(), [GRIM.id, WALL.id, FORM_TAX.id, MORPH.id]);
    const [grim, , , morph] = table.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const spare = inHand(table.state, SPARE.id);
    const before = mustPlayer(spare.state, P1).identity.form;
    const { state } = drive(spare.state, useOn(morph, MORPH_ACTION.ref.id), {
      spendResources: () => [grimOption(grim)],
      shortfall: () => [`hand:${spare.id}`],
    });
    expect(mustPlayer(state, P1).identity.form).not.toBe(before);
  });

  it("a window ability's payment (payForAbility) left short and declined: the response does nothing", () => {
    const table = placed(start(), [GRIM.id, WALL.id, ECHO.id]);
    const [grim] = table.ids as [InstanceId];
    const cards = giveCards(table.state, P1, ONE.id, SPARE.id, SPARE.id);
    const [one, spare] = cards.ids as [InstanceId, InstanceId];
    const { state, asked } = drive(cards.state, playCard(one, [{ fromHand: spare }]), {
      chooseTriggers: (choice) => choice.options.map((o) => o.optionId),
      payForAbility: () => [grimOption(grim)],
      shortfall: DECLINE,
    });
    expect(asked).toContain("shortfall");
    expect(resolvedCount(state)).toBe(1); // the event's own; not the response's
  });

  it("a window event's payment (payForCard) left short and declined: the event is not played", () => {
    const table = placed(start(), [GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const cards = giveCards(table.state, P1, ONE.id, REPLY.id, SPARE.id, SPARE.id);
    const [one, reply, spare] = cards.ids as [InstanceId, InstanceId, InstanceId];
    const { state, events, asked } = drive(cards.state, playCard(one, [{ fromHand: spare }]), {
      chooseTriggers: (choice) => choice.options.map((o) => o.optionId),
      payForCard: () => [grimOption(grim)],
      shortfall: DECLINE,
    });
    expect(asked).toContain("shortfall");
    expect(resolvedCount(state)).toBe(1);
    expect(ofType(events, "playCostNotPaid")).toEqual([expect.objectContaining({ instanceId: reply })]);
  });

  it("a same-type cost: a cover of another type does not cover it", () => {
    const table = placed(start(), [GRIM.id, WALL.id, PAIR.id]);
    const [grim, , pair] = table.ids as [InstanceId, InstanceId, InstanceId];
    const cards = giveCards(table.state, P1, SPARE.id, PHYS.id, SPARE.id);
    const [energy, phys, energy2] = cards.ids as [InstanceId, InstanceId, InstanceId];
    const use: Command = { ...useOn(pair, PAIR_ACTION.ref.id), payment: [grimUse(grim), { fromHand: energy }] };
    const mixed = drive(cards.state, use, { shortfall: () => [`hand:${phys}`] });
    expect(ofType(mixed.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: false })]);
    expect(resolvedCount(mixed.state)).toBe(0);
    const same = drive(cards.state, use, { shortfall: () => [`hand:${energy2}`] });
    expect(ofType(same.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(same.state)).toBe(1);
  });

  it("a same-type cost: nothing the payer holds can cover it, so it is not asked", () => {
    const table = placed(start(), [GRIM.id, WALL.id, PAIR.id]);
    const [grim, , pair] = table.ids as [InstanceId, InstanceId, InstanceId];
    const cards = giveCards(table.state, P1, SPARE.id, PHYS.id);
    const [energy] = cards.ids as [InstanceId];
    const use: Command = { ...useOn(pair, PAIR_ACTION.ref.id), payment: [grimUse(grim), { fromHand: energy }] };
    const { state, asked } = drive(cards.state, use, {});
    expect(asked).not.toContain("shortfall");
    expect(resolvedCount(state)).toBe(0);
  });
});

describe("Focus after a failed resource ability (#1235 B, reading A): the reduction is judged again with the cover", () => {
  // A 2-cost card paid with the Focus Grim's [wild] alone, at the reduced cost of 1. The Grim's cost fails, so it
  // generated nothing, and "only Focus" is judged on what finally pays.
  const focusPlay = (...hand: string[]) => {
    const table = placed(start(), [FOCUS_GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, TWO.id);
    const cards = giveCards(card.state, P1, ...(hand as never[]));
    return { state: cards.state, ids: cards.ids, play: playCard(card.id, [grimUse(grim)]) };
  };
  const owedOf = (choice: PendingChoice): number => {
    const prompt = choice.prompt as Extract<PendingChoice["prompt"], { kind: "spendResources" }>;
    return Object.values(prompt.requirement).reduce((sum, n) => sum + (n ?? 0), 0);
  };

  it("a Focus cover keeps the reduced cost: it owes 1", () => {
    const { state, ids, play } = focusPlay(FOCUS_SPARE.id, SPARE.id);
    const [focus] = ids as [InstanceId];
    let owed = -1;
    const after = drive(state, play, {
      shortfall: (choice) => {
        owed = owedOf(choice);
        return [`hand:${focus}`];
      },
    });
    expect(owed).toBe(1);
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(after.state)).toBe(1);
  });

  it("a non-Focus cover brings back the full cost: it owes 2", () => {
    const { state, ids, play } = focusPlay(SPARE.id, SPARE.id);
    const [spare1, spare2] = ids as [InstanceId, InstanceId];
    let owed = -1;
    const one = drive(state, play, {
      shortfall: (choice) => {
        owed = owedOf(choice);
        return [`hand:${spare1}`];
      },
    });
    expect(owed).toBe(2);
    expect(ofType(one.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: false })]);
    expect(resolvedCount(one.state)).toBe(0);
    const two = drive(state, play, { shortfall: () => [`hand:${spare1}`, `hand:${spare2}`] });
    expect(ofType(two.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(two.state)).toBe(1);
  });

  it("no cover abandons the play", () => {
    const { state, play } = focusPlay(FOCUS_SPARE.id);
    const after = drive(state, play, { shortfall: DECLINE });
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: false })]);
    expect(ofType(after.events, "playCostNotPaid")).toHaveLength(1);
    expect(resolvedCount(after.state)).toBe(0);
  });

  it("a spare already overpaid stays overpaid: a Focus cover still pays the reduced cost", () => {
    const table = placed(start(), [FOCUS_GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, TWO.id);
    const cards = giveCards(card.state, P1, SPARE.id as never, FOCUS_SPARE.id as never);
    const [spare, focus] = cards.ids as [InstanceId, InstanceId];
    const after = drive(cards.state, playCard(card.id, [grimUse(grim), { fromHand: spare }]), {
      shortfall: () => [`hand:${focus}`],
    });
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(after.state)).toBe(1);
  });
  it("a Focus cover whose own cost fails in turn comes off the reduced cost too: the card is not played", () => {
    const table = placed(start(), [FOCUS_GRIM.id, FOCUS_GRIM.id, WALL.id]);
    const [grim1, grim2] = table.ids as [InstanceId, InstanceId];
    const card = inHand(table.state, TWO.id);
    let asks = 0;
    const after = drive(card.state, playCard(card.id, [grimUse(grim1)]), {
      shortfall: () => (++asks === 1 ? [grimOption(grim2)] : []),
    });
    // Nothing is left to cover the second loss, so it is not asked again.
    expect(after.asked.filter((kind) => kind === "shortfall")).toEqual(["shortfall"]);
    expect(ofType(after.events, "resourceCostNotPaid").map((e) => e.instanceId)).toEqual([grim1, grim2]);
    expect(ofType(after.events, "paymentShortfallSettled").map((e) => e.covered)).toEqual([true, false]);
    expect(resolvedCount(after.state)).toBe(0);
  });

  it("an X spent at the reduced cost: a lost Focus source is owed with the X still in the cost", () => {
    const table = placed(start(), [FOCUS_GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, COST_X.id);
    const cards = giveCards(card.state, P1, FOCUS_SPARE.id as never, FOCUS_SPARE.id as never, FOCUS_SPARE.id as never);
    const [focus1, focus2, focus3] = cards.ids as [InstanceId, InstanceId, InstanceId];
    // Three Focus resources: the reduced cost of 1 and X = 2. The Grim's [wild] is lost, so 2 are left for 3.
    const play = playCard(card.id, [grimUse(grim), { fromHand: focus1 }, { fromHand: focus2 }]);
    const declined = drive(cards.state, play, { shortfall: DECLINE });
    expect(declined.asked).toContain("shortfall");
    expect(resolvedCount(declined.state)).toBe(0);
    const covered = drive(cards.state, play, { shortfall: () => [`hand:${focus3}`] });
    expect(ofType(covered.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(covered.state)).toBe(2);
  });

  it("a payment priced at the full cost: a non-Focus source of 2 lost, a Focus cover owes 1", () => {
    const table = placed(start(), [GRIM_TWO.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, TWO.id);
    const cards = giveCards(card.state, P1, FOCUS_SPARE.id as never);
    const [focus] = cards.ids as [InstanceId];
    let owed = -1;
    const after = drive(
      cards.state,
      playCard(card.id, [{ ability: { instanceId: grim, abilityId: GRIM_TWO_RESOURCE.ref.id } }]),
      {
        shortfall: (choice) => {
          owed = owedOf(choice);
          return [`hand:${focus}`];
        },
      },
    );
    expect(owed).toBe(1);
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(after.state)).toBe(1);
  });

  it('a "full" allocation whose non-Focus source is lost: the Focus source left pays the reduced cost', () => {
    const table = placed(start(), [GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, TWO.id);
    const cards = giveCards(card.state, P1, FOCUS_SPARE.id as never);
    const [focus] = cards.ids as [InstanceId];
    const play = {
      ...(playCard(card.id, [grimUse(grim), { fromHand: focus }]) as Extract<Command, { type: "playCard" }>),
      keywordAllocation: "full" as const,
    };
    const after = drive(cards.state, play, {});
    expect(ofType(after.events, "resourceCostNotPaid")).toEqual([expect.objectContaining({ stillCovered: true })]);
    expect(after.asked).not.toContain("shortfall");
    expect(resolvedCount(after.state)).toBe(1);
  });
  it("a cost reduced to 0: a Focus cover still owes 1, as the reduction needs a Focus resource paying", () => {
    const table = placed(start(), [FOCUS_GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, ONE.id);
    const cards = giveCards(card.state, P1, FOCUS_SPARE.id as never);
    const [focus] = cards.ids as [InstanceId];
    let owed = -1;
    const after = drive(cards.state, playCard(card.id, [grimUse(grim)]), {
      shortfall: (choice) => {
        owed = owedOf(choice);
        return [`hand:${focus}`];
      },
    });
    expect(owed).toBe(1);
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(after.state)).toBe(1);
  });
});

describe("the settlement of one payment (#1235 B): a use's effects and generation wait on its own cost", () => {
  const countersOf = (state: GameState, type: string): number =>
    mustInstance(state, identityOf(state)).counters[type] ?? 0;
  const fxUse = (id: InstanceId): Payment => ({ ability: { instanceId: id, abilityId: GRIM_FX_RESOURCE.ref.id } });
  const freeUse = (id: InstanceId): Payment => ({ ability: { instanceId: id, abilityId: FREE_FX_RESOURCE.ref.id } });
  const fxTable = () => {
    const table = placed(start(), [GRIM_FX.id, FREE_FX.id, WALL.id]);
    const [grim, free] = table.ids as [InstanceId, InstanceId];
    const card = inHand(table.state, TWO.id);
    const spare = inHand(card.state, SPARE.id);
    return { state: spare.state, play: playCard(card.id, [fxUse(grim), freeUse(free)]), spare: spare.id };
  };

  it("a covered play: the failed use's own effect never resolves, the other use's does", () => {
    const t = fxTable();
    const after = drive(t.state, t.play, { shortfall: () => [`hand:${t.spare}`] });
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(after.state)).toBe(1);
    expect(countersOf(after.state, "fx")).toBe(0);
    expect(countersOf(after.state, "fxfree")).toBe(1);
  });

  it("an abandoned play: the failed use's own effect never resolves; the paid use's still does", () => {
    const t = fxTable();
    const after = drive(t.state, t.play, { shortfall: DECLINE });
    expect(ofType(after.events, "playCostNotPaid")).toHaveLength(1);
    expect(resolvedCount(after.state)).toBe(0);
    expect(countersOf(after.state, "fx")).toBe(0);
    expect(countersOf(after.state, "fxfree")).toBe(1);
  });
});

describe('"Spend 2 Focus resources →" after a failed Focus source (#1235 B): only Focus sources pay it', () => {
  const focusSpend = (...hand: string[]) => {
    const table = placed(start(), [FOCUS_GRIM.id, WALL.id, FOCUS_SPEND.id]);
    const [grim, , spender] = table.ids as [InstanceId, InstanceId, InstanceId];
    const cards = giveCards(table.state, P1, ...(hand as never[]));
    return { state: cards.state, ids: cards.ids, grim, spender };
  };
  const use = (t: ReturnType<typeof focusSpend>, ...fromHand: InstanceId[]) => ({
    ...useOn(t.spender, FOCUS_SPEND_ACTION.ref.id),
    payment: [grimUse(t.grim), ...fromHand.map((id) => ({ fromHand: id }))],
  });

  it("too few Focus survive beside a non-Focus spare: short, though the spare makes up the count", () => {
    const t = focusSpend(FOCUS_SPARE.id, SPARE.id);
    const [focus, spare] = t.ids as [InstanceId, InstanceId];
    const after = drive(t.state, use(t, focus, spare), { shortfall: DECLINE });
    expect(ofType(after.events, "resourceCostNotPaid")).toEqual([expect.objectContaining({ stillCovered: false })]);
    expect(resolvedCount(after.state)).toBe(0);
  });

  it("a non-Focus cover does not pay it", () => {
    const t = focusSpend(FOCUS_SPARE.id, SPARE.id, SPARE.id);
    const [focus, spare, spare2] = t.ids as [InstanceId, InstanceId, InstanceId];
    const after = drive(t.state, use(t, focus, spare), { shortfall: () => [`hand:${spare2}`] });
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: false })]);
    expect(resolvedCount(after.state)).toBe(0);
  });

  it("a Focus cover pays it", () => {
    const t = focusSpend(FOCUS_SPARE.id, SPARE.id, FOCUS_SPARE.id);
    const [focus, spare, focus2] = t.ids as [InstanceId, InstanceId, InstanceId];
    const after = drive(t.state, use(t, focus, spare), { shortfall: () => [`hand:${focus2}`] });
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(after.state)).toBe(1);
  });
});

describe("two form changes in one effects frame (#1235 B): each payment is settled on its own", () => {
  const twice = () => {
    const table = placed(start(), [GRIM.id, GRIM.id, WALL.id, FORM_TAX.id, MORPH_TWICE.id]);
    const [grim1, grim2, , , morph] = table.ids as [InstanceId, InstanceId, InstanceId, InstanceId, InstanceId];
    const spares = giveCards(table.state, P1, SPARE.id, SPARE.id);
    const [spare1, spare2] = spares.ids as [InstanceId, InstanceId];
    return { state: spares.state, grim1, grim2, spare1, spare2, use: useOn(morph, MORPH_TWICE_ACTION.ref.id) };
  };
  const formOf = (state: GameState) => mustPlayer(state, P1).identity.form;
  /** Each change of form in order: made (`formChanged`) or stopped for its unpaid cost (`unpaidCostStopped`). */
  const changes = (events: readonly GameEvent[]) =>
    events.flatMap((e) =>
      e.type === "formChanged"
        ? ["changed"]
        : e.type === "unpaidCostStopped" && e.stopped === "changeForm"
          ? ["stopped"]
          : [],
    );

  it("the first payment's loss is not the second's: the second, still covered without its own lost source, is paid", () => {
    const t = twice();
    let payments = 0;
    const after = drive(t.state, t.use, {
      // First change: the Grim alone, lost and not covered. Second: the other Grim and a spare, the spare paying.
      spendResources: () => (++payments === 1 ? [grimOption(t.grim1)] : [grimOption(t.grim2), `hand:${t.spare1}`]),
      shortfall: DECLINE,
    });
    expect(ofType(after.events, "resourceCostNotPaid").map((e) => e.stillCovered)).toEqual([false, true]);
    expect(after.asked.filter((kind) => kind === "shortfall")).toHaveLength(1);
    // The first change did not happen and the second did.
    expect(changes(after.events)).toEqual(["stopped", "changed"]);
    expect(formOf(after.state)).not.toBe(formOf(t.state));
  });

  it("the first payment's cover is not the second's: the second, short of its own lost source, is asked", () => {
    const t = twice();
    let payments = 0;
    let shortfalls = 0;
    const after = drive(t.state, t.use, {
      spendResources: () => (++payments === 1 ? [grimOption(t.grim1)] : [grimOption(t.grim2)]),
      // The first change's shortfall covered with a spare; the second's declined.
      shortfall: () => (++shortfalls === 1 ? [`hand:${t.spare1}`] : []),
    });
    expect(ofType(after.events, "paymentShortfallSettled").map((e) => e.covered)).toEqual([true, false]);
    // The first change happened and the second did not.
    expect(changes(after.events)).toEqual(["changed", "stopped"]);
    expect(formOf(after.state)).not.toBe(formOf(t.state));
  });
});

describe("one payment, one occurrence (#1235 B): a cover joins the payment's announcements", () => {
  const countersOf = (state: GameState, type: string): number =>
    mustInstance(state, identityOf(state)).counters[type] ?? 0;
  const freeUse = (id: InstanceId): Payment => ({ ability: { instanceId: id, abilityId: FREE_FX_RESOURCE.ref.id } });

  it('"after you spend one or more cards" answers a covered play once, the cover with the cards first spent', () => {
    const table = placed(start(), [GRIM.id, WALL.id, SPENT_WATCH.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, TWO.id);
    const spares = giveCards(card.state, P1, SPARE.id, SPARE.id);
    const [spare1, spare2] = spares.ids as [InstanceId, InstanceId];
    const after = drive(spares.state, playCard(card.id, [{ fromHand: spare1 }, grimUse(grim)]), {
      shortfall: () => [`hand:${spare2}`],
    });
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolvedCount(after.state)).toBe(1);
    expect(countersOf(after.state, "spent")).toBe(1);
  });

  it('in order: a paid use\'s own effect, then the "after you spend" response, then the card paid for', () => {
    const table = placed(start(), [GRIM.id, FREE_FX.id, WALL.id, SPENT_WATCH.id]);
    const [grim, free] = table.ids as [InstanceId, InstanceId];
    const card = inHand(table.state, TWO.id);
    const spare = inHand(card.state, SPARE.id);
    // The Grim's [wild] is lost; the spare's [energy] and the free use's [wild] still pay the 2.
    const after = drive(spare.state, playCard(card.id, [{ fromHand: spare.id }, freeUse(free), grimUse(grim)]), {});
    expect(after.asked).not.toContain("shortfall");
    const placedCounters = ofType(after.events, "counterAdded").map((event) => event.counterType);
    expect(placedCounters.filter((type) => type !== "damage")).toEqual(["fxfree", "spent", "resolved"]);
  });
});

describe("a joined payment through the ledger (#1235 B): a basic power's additional cost announces its hand cards", () => {
  const spentEvents = (events: readonly GameEvent[]) =>
    events.flatMap((e) =>
      e.type === "triggerEvent" && e.phase === "initiated" && e.event.kind === "resourcesSpent"
        ? [e.event.cardInstanceIds]
        : [],
    );
  const countersOf = (state: GameState, type: string): number =>
    mustInstance(state, identityOf(state)).counters[type] ?? 0;
  const attackTable = (wall: boolean, tax: string) => {
    const cards = [GRIM.id, SPENT_WATCH.id, tax];
    const table = placed(asHero(start()), wall ? [...cards, WALL.id] : cards);
    const [grim] = table.ids as [InstanceId];
    const spares = giveCards(table.state, P1, SPARE.id, SPARE.id);
    const [spare1, spare2] = spares.ids as [InstanceId, InstanceId];
    const villain = activeVillain(spares.state).instanceId;
    const attack: Command = {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(spares.state),
      targetInstanceId: villain,
      payment: [{ fromHand: spare1 }, grimUse(grim)],
    };
    return { state: spares.state, attack, villain, spare1, spare2 };
  };

  it("nothing fails: the hand card's spending is announced, once", () => {
    const t = attackTable(false, POWER_TAX.id);
    const after = drive(t.state, t.attack, {});
    expect(spentEvents(after.events)).toEqual([[t.spare1]]);
    expect(countersOf(after.state, "spent")).toBe(1);
    expect(mustInstance(after.state, t.villain).damage).toBeGreaterThan(0);
  });

  it("the Grim fails and a spare covers it: both hand cards in one announcement", () => {
    const t = attackTable(true, POWER_TAX_TWO.id);
    const after = drive(t.state, t.attack, { shortfall: () => [`hand:${t.spare2}`] });
    expect(ofType(after.events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(spentEvents(after.events)).toEqual([[t.spare1, t.spare2]]);
    expect(countersOf(after.state, "spent")).toBe(1);
    expect(mustInstance(after.state, t.villain).damage).toBeGreaterThan(0);
  });
});

describe("Focus allocations after a loss (#1235 B): the declared allocation stands while it holds", () => {
  const countersOf = (state: GameState, type: string): number =>
    mustInstance(state, identityOf(state)).counters[type] ?? 0;

  it("the reduced allocation's only Focus source lost: the full cost is paid, and its resource cards are read again", () => {
    const table = placed(start(), [FOCUS_GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, READER.id);
    const cards = giveCards(card.state, P1, SPARE.id, SPARE.id);
    const [spare1, spare2] = cards.ids as [InstanceId, InstanceId];
    // Priced "reduced": the Focus Grim pays the reduced cost of 1 and the spares are overpaid. The Grim's [wild] is
    // lost, so the spares pay the full cost of 2.
    const play = playCard(card.id, [grimUse(grim), { fromHand: spare1 }, { fromHand: spare2 }]);
    const after = drive(cards.state, play, {});
    expect(ofType(after.events, "resourceCostNotPaid")).toEqual([expect.objectContaining({ stillCovered: true })]);
    expect(resolvedCount(after.state)).toBe(1);
    expect(countersOf(after.state, "total")).toBe(2);
    expect(countersOf(after.state, "cards")).toBe(2);
    expect(countersOf(after.state, "focus")).toBe(0);
  });

  it('a declared "full" allocation that still holds is kept, though the Focus sources alone pay the reduced cost', () => {
    const table = placed(start(), [GRIM.id, WALL.id]);
    const [grim] = table.ids as [InstanceId];
    const card = inHand(table.state, READER.id);
    const cards = giveCards(card.state, P1, FOCUS_SPARE.id, FOCUS_SPARE.id, SPARE.id);
    const [focus1, focus2, spare] = cards.ids as [InstanceId, InstanceId, InstanceId];
    const play = {
      ...(playCard(card.id, [
        grimUse(grim),
        { fromHand: focus1 },
        { fromHand: focus2 },
        { fromHand: spare },
      ]) as Extract<Command, { type: "playCard" }>),
      keywordAllocation: "full" as const,
    };
    const after = drive(cards.state, play, {});
    expect(ofType(after.events, "resourceCostNotPaid")).toEqual([expect.objectContaining({ stillCovered: true })]);
    expect(resolvedCount(after.state)).toBe(1);
    // Every source left pays the full cost, so the payment is not "only Focus" and all three resource cards paid.
    expect(countersOf(after.state, "focus")).toBe(0);
    expect(countersOf(after.state, "cards")).toBe(3);
  });
});

describe("what a settled play saved on its printed cost (`playPaymentSettled.costReduced`, #1424)", () => {
  /** A Focus Grim whose cost the wall fails, a -1 reducer, `card` and `hand` in hand; `card` is paid with the Grim. */
  const focusPlay = (card: string, hand: readonly string[], reduced = false) => {
    const table = placed(start(), [FOCUS_GRIM.id, WALL.id, REDUCER.id]);
    const [grim, , reducer] = table.ids as [InstanceId, InstanceId, InstanceId];
    const played = inHand(table.state, card);
    const cards = giveCards(played.state, P1, ...(hand as never[]));
    const play = {
      ...(playCard(played.id, [grimUse(grim)]) as Extract<Command, { type: "playCard" }>),
      ...(reduced ? { costReductionAbilities: [{ instanceId: reducer, abilityId: REDUCE_BY_ONE.ref.id }] } : {}),
    };
    return { state: cards.state, ids: cards.ids, play };
  };
  /** The saving as priced, and as settled (none logged: the payment needed no settlement). */
  const savings = (events: readonly GameEvent[]) => ({
    priced: ofType(events, "cardPlayed").map((e) => e.costReduced),
    settled: ofType(events, "playPaymentSettled").map((e) => e.costReduced),
  });

  it("the reduction goes with the Focus source: the full cost is paid, so nothing is saved", () => {
    const { state, ids, play } = focusPlay(TWO.id, [SPARE.id, SPARE.id]);
    const after = drive(state, play, { shortfall: () => ids.map((id) => `hand:${id}`) });
    expect(resolvedCount(after.state)).toBe(1);
    expect(savings(after.events)).toEqual({ priced: [1], settled: [0] });
  });

  it("one of two reductions goes: a play priced free saves only the other", () => {
    const { state, ids, play } = focusPlay(TWO.id, [SPARE.id], true);
    const after = drive(state, play, { shortfall: () => [`hand:${ids[0]}`] });
    expect(resolvedCount(after.state)).toBe(1);
    expect(savings(after.events)).toEqual({ priced: [2], settled: [1] });
  });

  it("a Focus cover keeps the reduction, and a free play stays free", () => {
    const kept = focusPlay(TWO.id, [FOCUS_SPARE.id]);
    const one = drive(kept.state, kept.play, { shortfall: () => [`hand:${kept.ids[0]}`] });
    expect(savings(one.events)).toEqual({ priced: [1], settled: [1] });
    const free = focusPlay(TWO.id, [FOCUS_SPARE.id], true);
    const two = drive(free.state, free.play, { shortfall: () => [`hand:${free.ids[0]}`] });
    expect(resolvedCount(two.state)).toBe(1);
    expect(savings(two.events)).toEqual({ priced: [2], settled: [2] });
  });

  it("a play priced at the full cost and settled at the reduced one: the saving is logged as it settles", () => {
    const table = placed(start(), [GRIM.id, WALL.id]);
    const card = inHand(table.state, TWO.id);
    const cards = giveCards(card.state, P1, FOCUS_SPARE.id as never);
    const play = {
      ...(playCard(card.id, [grimUse(table.ids[0]!), { fromHand: cards.ids[0]! }]) as Extract<
        Command,
        { type: "playCard" }
      >),
      keywordAllocation: "full" as const,
    };
    const after = drive(cards.state, play, {});
    expect(resolvedCount(after.state)).toBe(1);
    expect(savings(after.events)).toEqual({ priced: [undefined], settled: [1] });
  });

  it("an abandoned play settles no saving: `playCostNotPaid` takes the priced one back", () => {
    const { state, play } = focusPlay(TWO.id, [FOCUS_SPARE.id]);
    const after = drive(state, play, { shortfall: DECLINE });
    expect(ofType(after.events, "playCostNotPaid")).toHaveLength(1);
    expect(savings(after.events)).toEqual({ priced: [1], settled: [] });
  });
});
