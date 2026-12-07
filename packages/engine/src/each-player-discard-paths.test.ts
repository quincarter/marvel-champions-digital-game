/**
 * Each player's discard from hand as a cost (`AbilityCost.eachPlayer.discardFromHand`, #1218) on the paths with no
 * ability frame of their own (#1235): an additional cost to change form (`RuleSpec formChangeCost`), a basic power's
 * additional cost (`basicPowerCosts`), an additional cost to attack an enemy (`RuleSpec additionalAttackCost`) and a
 * play cost reduction's cost; and beside a discard at random from hand in one cost. Each player picks their own as the
 * cost is paid (`payEachPlayerDiscard`), and the random discard is drawn from what their picks leave.
 *
 * Unpaid, what was paid stays paid (the owner's decision on #1217, A; FFG ruling October 12, 2026 - Ruling 5) and the
 * change, the power, the attack or the play does not occur (RRG 1.8 "Cost", p. 14: "if they cannot pay for all of the
 * costs at once, then they do not pay any of the costs and the effect associated with the costs does not occur"); an
 * attack skips only the enemy whose cost went unpaid (owner ruling #1235, 2026-12-06, A). Here a cost goes unpaid from
 * outside: a forced response to damage taken as a cost (the cost's own, or a paying resource ability's) discards P2's
 * hand before P2 is asked.
 * The random payer is never offered picks that leave the random discard unpayable (RRG 1.8 "Cost", p. 13-14;
 * "Initiating Abilities", step 5, p. 24; FAQ "Focused Rage (#27)", p. 57: "you cannot partially pay a cost"; #1235
 * rules verdict B). Synthetic cards only.
 */

import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, AbilityDefinition, EngineDeps, RuleSpec } from "./abilities.js";
import type { Command, CostChoices } from "./commands.js";
import { EACH_PLAYER_DISCARD_SLOT } from "./each-player-cost.js";
import { applyCommand, replay, sessionApply, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import {
  firstLegalTrial,
  jointSearch,
  legalActions,
  REDUCER_SUBSET_CAP,
  reducerSubsetSearch,
  type LegalAction,
} from "./legal.js";
import { createRng } from "./rng.js";
import { mustInstance, mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubMinion, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCard, TREACHERY } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

const you = { kind: "controller" } as const;
const GEM = stubSupport({ id: "epd-gem", cost: 0, resources: 1 });
const COIN = stubSupport({ id: "epd-coin", cost: 0, resources: 1 });
const DUD = stubSupport({ id: "epd-dud", cost: 0 });
/** "Each player discards 1 card from hand." */
const EACH: AbilityCost = { eachPlayer: { discardFromHand: 1 } };
/** "Take 1 damage and each player discards 1 card from hand." */
const HURT_EACH: AbilityCost = { damageSelf: 1, eachPlayer: { discardFromHand: 1 } };
const gemOnly = { name: GEM.id };
/** "Each player discards 1 card from hand and you discard 1 [gem] card at random from your hand." */
const PICKY: AbilityCost = { ...EACH, discardRandomFromHand: 1, discardRandomFromHandFilter: gemOnly };
const counted = (counterType: string): EffectSpec => ({
  kind: "addCounters",
  target: { kind: "self" },
  counterType,
  amount: { kind: "const", value: 1 },
});
const constant = (id: string, rules: readonly RuleSpec[]) =>
  stubAbility(id, { trigger: { kind: "constant", rules }, effects: [] });

/** "As an additional cost to change form, [HURT_EACH]." */
const RITE_COST = constant("epd-rite.constant", [{ kind: "formChangeCost", player: you, cost: HURT_EACH }]);
const RITE = stubSupport({ id: "epd-rite", cost: 0, abilities: [RITE_COST.ref] });
/** "As an additional cost to change form, each player discards 2 cards from hand." Twice, as TWO_A and TWO_B. */
const TWO: AbilityCost = { eachPlayer: { discardFromHand: 2 } };
const TWO_A_COST = constant("epd-two-a.constant", [{ kind: "formChangeCost", player: you, cost: TWO }]);
const TWO_A = stubSupport({ id: "epd-two-a", cost: 0, abilities: [TWO_A_COST.ref] });
const TWO_B_COST = constant("epd-two-b.constant", [{ kind: "formChangeCost", player: you, cost: TWO }]);
const TWO_B = stubSupport({ id: "epd-two-b", cost: 0, abilities: [TWO_B_COST.ref] });
/** "As an additional cost to change form, discard 1 card at random from your hand." */
const DRAW_COST = constant("epd-draw.constant", [
  { kind: "formChangeCost", player: you, cost: { discardRandomFromHand: 1 } },
]);
const DRAW = stubSupport({ id: "epd-draw", cost: 0, abilities: [DRAW_COST.ref] });
/** "As an additional cost to change form, discard 1 card from your hand." */
const PICK_COST = constant("epd-pick.constant", [
  { kind: "formChangeCost", player: you, cost: { discardFromHand: { min: 1, max: 1 } } },
]);
const PICK = stubSupport({ id: "epd-pick", cost: 0, abilities: [PICK_COST.ref] });
/** A second "As an additional cost to change form, [EACH]." */
const HYMN_COST = constant("epd-hymn.constant", [{ kind: "formChangeCost", player: you, cost: EACH }]);
const HYMN = stubSupport({ id: "epd-hymn", cost: 0, abilities: [HYMN_COST.ref] });
/** An ally: "As an additional cost for this ally to attack, [EACH]." */
const BRUTE_COST = stubAbility("epd-brute.constant", {
  trigger: { kind: "constant", basicPowerCosts: [{ power: "attack", cost: EACH }] },
  effects: [],
});
const BRUTE = stubAlly({ id: "epd-brute", cost: 0, atk: 2, thw: 1, hp: 4, abilities: [BRUTE_COST.ref] });
/** An ally: "As an additional cost for this ally to attack, spend 1 resource and [EACH]." */
const OGRE_COST = stubAbility("epd-ogre.constant", {
  trigger: { kind: "constant", basicPowerCosts: [{ power: "attack", cost: { ...EACH, resources: 1 } }] },
  effects: [],
});
const OGRE = stubAlly({ id: "epd-ogre", cost: 0, atk: 2, thw: 1, hp: 4, abilities: [OGRE_COST.ref] });
/** "Resource: Take 1 damage → generate a [wild] resource." */
const SPARK_RESOURCE = stubAbility("epd-spark.resource", {
  trigger: { kind: "resource" },
  cost: { damageSelf: 1 },
  generates: { wild: 1 },
  effects: [],
});
const SPARK = stubSupport({ id: "epd-spark", cost: 0, abilities: [SPARK_RESOURCE.ref] });
/** "Forced Interrupt: When your identity would take damage, prevent all of it": a Spark's cost fails, 1 short. */
const WALL_FORCED = stubAbility("epd-wall.interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "dealDamage", targetIs: { categories: ["identity"], controller: "you" } },
  },
  effects: [{ kind: "preventDamage" }],
});
const WALL = stubSupport({ id: "epd-wall", cost: 0, abilities: [WALL_FORCED.ref] });
/** "As an additional cost to attack epd-reaper, [HURT_EACH]." */
const FEE_COST = constant("epd-fee.constant", [
  { kind: "additionalAttackCost", target: { name: "epd-reaper" }, cost: HURT_EACH },
]);
const FEE = stubSupport({ id: "epd-fee", cost: 0, abilities: [FEE_COST.ref] });
/** "Action (attack): Deal 2 damage to each minion." */
const SWEEP_ACTION = stubAbility("epd-sweep.action", {
  trigger: { kind: "action" },
  label: ["attack"],
  effects: [
    {
      kind: "dealDamage",
      target: { kind: "each", query: { categories: ["minion"] } },
      amount: { kind: "const", value: 2 },
    },
  ],
});
const SWEEP = stubSupport({ id: "epd-sweep", cost: 0, abilities: [SWEEP_ACTION.ref] });
/** "Interrupt: When you play a card from your hand, [HURT_EACH] → reduce the cost to play that card by 3." */
const CUT_REDUCTION = stubAbility("epd-cut.reduction", {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 3, fromHand: true },
  cost: HURT_EACH,
  effects: [],
});
const CUT = stubSupport({ id: "epd-cut", cost: 0, abilities: [CUT_REDUCTION.ref] });
/** "Interrupt: When you play a card from your hand, [EACH] → reduce the cost to play that card by 3." */
const SNIP_REDUCTION = stubAbility("epd-snip.reduction", {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 3, fromHand: true },
  cost: EACH,
  effects: [],
});
const SNIP = stubSupport({ id: "epd-snip", cost: 0, abilities: [SNIP_REDUCTION.ref] });
/** "Interrupt: When you play a card from your hand, each player discards 2 cards from hand → reduce the cost by 3." */
const GRIND_REDUCTION = stubAbility("epd-grind.reduction", {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 3, fromHand: true },
  cost: { eachPlayer: { discardFromHand: 2 } },
  effects: [],
});
const GRIND = stubSupport({ id: "epd-grind", cost: 0, abilities: [GRIND_REDUCTION.ref] });
/** A cost-3 ally: "As an additional cost to play this card, [EACH]." */
const ALMS_COST = stubAbility("epd-alms.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: EACH,
  effects: [],
});
const ALMS = stubAlly({ id: "epd-alms", cost: 3, atk: 1, thw: 1, hp: 2, abilities: [ALMS_COST.ref] });
/** A cost-3 ally: "As an additional cost to play this card, [EACH] and you discard 1 card at random from your hand." */
const LOTTO_COST = stubAbility("epd-lotto.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: { ...EACH, discardRandomFromHand: 1 },
  effects: [],
});
const LOTTO = stubAlly({ id: "epd-lotto", cost: 3, atk: 1, thw: 1, hp: 2, abilities: [LOTTO_COST.ref] });
/** "Interrupt: When you play a card from your hand, discard 1 card at random from your hand → reduce the cost by 3." */
const TOSS_REDUCTION = stubAbility("epd-toss.reduction", {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 3, fromHand: true },
  cost: { discardRandomFromHand: 1 },
  effects: [],
});
const TOSS = stubSupport({ id: "epd-toss", cost: 0, abilities: [TOSS_REDUCTION.ref] });
/** As `TOSS`, the random discard only of a [gem] card. */
const GEMTOSS_REDUCTION = stubAbility("epd-gemtoss.reduction", {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 3, fromHand: true },
  cost: { discardRandomFromHand: 1, discardRandomFromHandFilter: gemOnly },
  effects: [],
});
const GEMTOSS = stubSupport({ id: "epd-gemtoss", cost: 0, abilities: [GEMTOSS_REDUCTION.ref] });
/** A cost-3 ally: "As an additional cost to play this card, discard 2 cards at random from your hand." */
const DICE_COST = stubAbility("epd-dice.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: { discardRandomFromHand: 2 },
  effects: [],
});
const DICE = stubAlly({ id: "epd-dice", cost: 3, atk: 1, thw: 1, hp: 2, abilities: [DICE_COST.ref] });
/** A cost-3 ally: "As an additional cost to play this card, discard 1 [gem] card at random from your hand." */
const GEMDICE_COST = stubAbility("epd-gemdice.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: { discardRandomFromHand: 1, discardRandomFromHandFilter: gemOnly },
  effects: [],
});
const GEMDICE = stubAlly({ id: "epd-gemdice", cost: 3, atk: 1, thw: 1, hp: 2, abilities: [GEMDICE_COST.ref] });
/** "You cannot choose to discard this card." (System Shock's rule, 21185.) */
const STUCK_RULE = stubAbility("epd-stuck.constant", {
  trigger: { kind: "constant", rules: [{ kind: "cannotChooseToDiscard" }] },
  activeIn: "hand",
  effects: [],
} satisfies AbilityDefinition);
const STUCK = stubSupport({ id: "epd-stuck", cost: 0, abilities: [STUCK_RULE.ref] });
/** A second card P1 cannot choose to discard. */
const STUCK2 = stubSupport({ id: "epd-stuck2", cost: 0, abilities: [STUCK_RULE.ref] });
/** A cost-3 ally: "As an additional cost to play this card, discard 1 card at random from your hand." */
const FLIP_COST = stubAbility("epd-flip.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: { discardRandomFromHand: 1 },
  effects: [],
});
const FLIP = stubAlly({ id: "epd-flip", cost: 3, atk: 1, thw: 1, hp: 2, abilities: [FLIP_COST.ref] });
const KNIGHT = stubAlly({ id: "epd-knight", cost: 3, atk: 1, thw: 1, hp: 2 });
/** A cost-6 ally: only two of the 3-reductions together pay for it from a hand of 1 resource. */
const GIANT = stubAlly({ id: "epd-giant", cost: 6, atk: 1, thw: 1, hp: 2 });
/** A cost-9 ally: only three of the 3-reductions together pay for it from a hand of 1 resource. */
const TITAN = stubAlly({ id: "epd-titan", cost: 9, atk: 1, thw: 1, hp: 2 });
/** A unique `TITAN`, refused while a copy is in play whatever the payment. */
const UTITAN = { ...stubAlly({ id: "epd-utitan", cost: 9, atk: 1, thw: 1, hp: 2 }), unique: true };
/** A cost-12 ally for the seven-reduction search. */
const COLOSSUS = stubAlly({ id: "epd-colossus", cost: 12, atk: 1, thw: 1, hp: 2 });
/** A support with "Interrupt: When you play a card from your hand, `cost` → reduce the cost to play that card by `amount`." */
function reducerCard(id: string, amount: number, cost: AbilityCost) {
  const ability = stubAbility(`${id}.reduction`, {
    trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
    playCostReduction: { amount, fromHand: true },
    cost,
    effects: [],
  });
  return { ability, card: stubSupport({ id, cost: 0, abilities: [ability.ref] }) };
}
/** Two reductions by 4 that each exhaust your hero (so never both in one play), and five by 3; all ask [EACH]. */
const SEVEN = [
  reducerCard("epd-heavy-a", 4, { exhaustIdentity: true, ...EACH }),
  reducerCard("epd-heavy-b", 4, { exhaustIdentity: true, ...EACH }),
  ...[1, 2, 3, 4, 5].map((n) => reducerCard(`epd-light-${n}`, 3, EACH)),
];
/**
 * Twelve reductions by 7 that each exhaust your hero (so never two in one play), and one by 1 (`LIGHT`); all ask [EACH].
 * Against a cost-9 card and 1 resource in hand, no one reduction reaches the cost, every pair of heavies does and fails
 * (66 sets, judged before any heavy with `LIGHT` as they reduce more), and a heavy with `LIGHT` pays.
 */
const HEAVY = Array.from({ length: 12 }, (_, n) =>
  reducerCard(`epd-heavier-${n}`, 7, { exhaustIdentity: true, ...EACH }),
);
const LIGHT = reducerCard("epd-lighter", 1, EACH);
/** A cost-3 ally: "As an additional cost to play this card, discard 2 cards from your hand." */
const TOLL_COST = stubAbility("epd-toll.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: { discardFromHand: { min: 2, max: 2 } },
  effects: [],
});
const TOLL = stubAlly({ id: "epd-toll", cost: 3, atk: 1, thw: 1, hp: 2, abilities: [TOLL_COST.ref] });
/** "Action: Each player discards 1 card from hand and you discard 1 card at random → place 1 counter here." */
const COMBO_ACTION = stubAbility("epd-combo.action", {
  trigger: { kind: "action" },
  cost: { ...EACH, discardRandomFromHand: 1 },
  effects: [counted("combo")],
});
const COMBO = stubSupport({ id: "epd-combo", cost: 0, abilities: [COMBO_ACTION.ref] });
/** As `COMBO`, the random discard only of a [gem] card. */
const GEMMY_ACTION = stubAbility("epd-gemmy.action", { trigger: { kind: "action" }, cost: PICKY, effects: [] });
const GEMMY = stubSupport({ id: "epd-gemmy", cost: 0, abilities: [GEMMY_ACTION.ref] });
/** As `GEMMY`, with 1 resource to spend too. */
const DEARGEM_ACTION = stubAbility("epd-deargem.action", {
  trigger: { kind: "action" },
  cost: { ...PICKY, resources: 1 },
  effects: [],
});
const DEARGEM = stubSupport({ id: "epd-deargem", cost: 0, abilities: [DEARGEM_ACTION.ref] });
/** "Action: Each player discards 2 cards from hand and you discard 1 [gem] card at random → place 1 counter here." */
const PAIR_ACTION = stubAbility("epd-pair.action", {
  trigger: { kind: "action" },
  cost: { eachPlayer: { discardFromHand: 2 }, discardRandomFromHand: 1, discardRandomFromHandFilter: gemOnly },
  effects: [counted("pair")],
});
const PAIR = stubSupport({ id: "epd-pair", cost: 0, abilities: [PAIR_ACTION.ref] });
/** P2's: "Forced Response: After damage is dealt, discard your hand." */
const SHRED_FORCED = stubAbility("epd-shred.forced", {
  trigger: { kind: "response", forced: true, on: { on: "dealDamage" } },
  effects: [{ kind: "discardFromHand", player: you, amount: { kind: "const", value: 99 } }],
} satisfies AbilityDefinition);
const SHRED = stubSupport({ id: "epd-shred", cost: 0, abilities: [SHRED_FORCED.ref] });
const REAPER = stubMinion({ id: "epd-reaper", atk: 1, sch: 1, hp: 9, boostIcons: 0 });
const THUG = stubMinion({ id: "epd-thug", atk: 1, sch: 1, hp: 9, boostIcons: 0 });

const deps: EngineDeps = depsOf(
  RITE_COST,
  HYMN_COST,
  TWO_A_COST,
  TWO_B_COST,
  DRAW_COST,
  PICK_COST,
  BRUTE_COST,
  OGRE_COST,
  SPARK_RESOURCE,
  WALL_FORCED,
  FEE_COST,
  SWEEP_ACTION,
  CUT_REDUCTION,
  SNIP_REDUCTION,
  GRIND_REDUCTION,
  ALMS_COST,
  LOTTO_COST,
  TOSS_REDUCTION,
  GEMTOSS_REDUCTION,
  DICE_COST,
  GEMDICE_COST,
  STUCK_RULE,
  FLIP_COST,
  TOLL_COST,
  COMBO_ACTION,
  GEMMY_ACTION,
  DEARGEM_ACTION,
  PAIR_ACTION,
  SHRED_FORCED,
  ...SEVEN.map((r) => r.ability),
  ...HEAVY.map((r) => r.ability),
  LIGHT.ability,
);
const PLAYER_CARDS = [
  COIN,
  DEARGEM,
  GEM,
  DUD,
  RITE,
  HYMN,
  TWO_A,
  TWO_B,
  DRAW,
  PICK,
  BRUTE,
  OGRE,
  SPARK,
  WALL,
  FEE,
  SWEEP,
  CUT,
  SNIP,
  GRIND,
  ALMS,
  LOTTO,
  TOSS,
  GEMTOSS,
  DICE,
  GEMDICE,
  STUCK,
  STUCK2,
  FLIP,
  KNIGHT,
  GIANT,
  TITAN,
  UTITAN,
  COLOSSUS,
  ...SEVEN.map((r) => r.card),
  ...HEAVY.map((r) => r.card),
  LIGHT.card,
  TOLL,
  COMBO,
  GEMMY,
  PAIR,
  SHRED,
];

/**
 * Two players' first turn in hero form, `cards` in P1's play area (and `theirs` in P2's), and the hands set: P1 holds
 * `extra`, a [gem] and a dud, P2 two duds, so each player has a choice to make for a 1-card each-player discard.
 */
function table(
  cards: readonly { readonly id: CardId }[],
  extra: readonly { readonly id: CardId }[] = [],
  p2Cards: readonly { readonly id: CardId }[] = [],
) {
  let state = gameAtFirstTurn({
    cards: [...PLAYER_CARDS, REAPER, THUG],
    deps,
    players: 2,
    deck: [
      ...PLAYER_CARDS.map((card) => card.id),
      ...copiesOf(DUD.id, 4),
      ...copiesOf(GEM.id, 2),
      // A second copy of the unique ally: one in play, one in hand.
      UTITAN.id,
    ],
    encounter: [...copiesOf(REAPER.id, 1), ...copiesOf(THUG.id, 1), ...copiesOf(TREACHERY.id, 20)],
  });
  const placed: InstanceId[] = [];
  for (const card of cards) {
    const put = playerCardIntoPlay(state, card.id);
    state = put.state;
    placed.push(put.id);
  }
  for (const card of p2Cards) state = playerCardIntoPlay(state, card.id, P2).state;
  const handedOut: InstanceId[] = [];
  const hand = (player: PlayerId, ids: readonly CardId[]): readonly InstanceId[] =>
    ids.map((id) => {
      const put = giveCard(state, player, id, handedOut);
      state = put.state;
      handedOut.push(put.id);
      return put.id;
    });
  const extras = hand(
    P1,
    extra.map((card) => card.id),
  );
  const [gem, dud] = hand(P1, [GEM.id, DUD.id]) as [InstanceId, InstanceId];
  const theirs = hand(P2, [DUD.id, DUD.id]);
  state = {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      hand: p.playerId === P1 ? [...extras, gem, dud] : [...theirs],
      identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 },
    })),
  };
  return { state, placed, gem, dud, theirs, extras };
}

/** Answers each player's each-player discard prompt with `picks[player]`; every other choice by `defaultPick`. */
const picking =
  (picks: Partial<Record<PlayerId, InstanceId>>) =>
  (state: GameState): readonly string[] => {
    const choice = state.pendingChoice;
    if (choice?.prompt.kind === "chooseCostCards" && choice.prompt.slot === EACH_PLAYER_DISCARD_SLOT) {
      const named = picks[choice.playerId];
      if (named !== undefined) return [named];
    }
    return defaultPick(state);
  };

function run(
  state: GameState,
  command: Command,
  pick: (state: GameState) => readonly string[],
): { state: GameState; events: readonly GameEvent[] } {
  const { session, events } = driveSession(startSession(state), deps, [command], pick);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(session.state);
  return { state: session.state, events };
}

const handOf = (state: GameState, player: PlayerId) => mustPlayer(state, player).hand;
const identityOf = (state: GameState) => mustPlayer(state, P1).identity;
const stopped = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "unpaidCostStopped" ? [e.stopped] : []));
const askedPlayers = (events: readonly GameEvent[]) =>
  events.flatMap((e) =>
    e.type === "choiceRequested" && e.choice.prompt.kind === "chooseCostCards" ? [e.choice.playerId] : [],
  );
const attackWith = (attacker: InstanceId, target: InstanceId): Command => ({
  type: "basicAttack",
  playerId: P1,
  attackerInstanceId: attacker,
  targetInstanceId: target,
});
const useAction = (card: InstanceId, ability: { readonly ref: { readonly id: string } }, choices?: CostChoices) =>
  ({
    type: "useAbility",
    playerId: P1,
    cardInstanceId: card,
    abilityId: ability.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
    payment: [],
    ...(choices ? { costChoices: choices } : {}),
  }) satisfies Command;
const playWithCut = (card: InstanceId, cut: InstanceId, costChoices?: CostChoices): Command =>
  playReduced(card, [{ instanceId: cut, abilityId: CUT_REDUCTION.ref.id }], costChoices);
const playReduced = (
  card: InstanceId,
  reductions: readonly { readonly instanceId: InstanceId; readonly abilityId: string }[],
  costChoices?: CostChoices,
): Command =>
  ({
    type: "playCard",
    playerId: P1,
    cardInstanceId: card,
    payment: [],
    attachToInstanceId: null,
    costReductionAbilities: reductions,
    ...(costChoices ? { costChoices } : {}),
  }) as unknown as Command;

/**
 * The two outcomes every path is checked for: paid, P1 discards the dud and P2 their first card; unpaid (P2's hand
 * discarded from outside before P2 is asked), nobody discards for the cost and P1 keeps every card.
 */
function expectSettled(
  t: ReturnType<typeof table>,
  state: GameState,
  paid: boolean,
  extraInHand: readonly InstanceId[] = t.extras,
) {
  if (paid) {
    expect(handOf(state, P1)).toEqual([...extraInHand, t.gem]);
    expect(mustPlayer(state, P1).discard).toContain(t.dud);
    expect(handOf(state, P2)).toEqual(t.theirs.slice(1));
  } else {
    expect(handOf(state, P1)).toEqual([...extraInHand, t.gem, t.dud]);
    expect(handOf(state, P2)).toEqual([]);
  }
}
const pickDud = (t: ReturnType<typeof table>) => picking({ [P1]: t.dud, [P2]: t.theirs[0]! });

/** The legal action `matches` picks out of P1's turn, and its example accepted by the engine. */
function offered(state: GameState, matches: (entry: LegalAction) => boolean): LegalAction {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
  const found = actions.legal.find(matches);
  if (!found) throw new Error("not offered");
  const applied = applyCommand(state, found.example, deps);
  expect(applied.ok).toBe(true);
  return found;
}

describe("each player's discard as an additional cost to change form (#1235)", () => {
  it("is offered, and its example is accepted", () => {
    const t = table([RITE]);
    offered(t.state, (entry) => entry.action.kind === "changeForm");
  });

  for (const paid of [true, false]) {
    it(paid ? "paid: each player picks, the form changes" : "unpaid: the form does not change", () => {
      const t = table([RITE], [], paid ? [] : [SHRED]);
      const { state, events } = run(t.state, { type: "changeForm", playerId: P1 }, pickDud(t));
      expect(askedPlayers(events)).toEqual(paid ? [P1, P2] : [P1]);
      expectSettled(t, state, paid);
      expect(identityOf(state).form).toBe(paid ? "alterEgo" : "hero");
      // The damage was taken: what was paid stays paid.
      expect(mustInstance(state, identityOf(state).instanceId).damage).toBe(1);
      expect(stopped(events)).toEqual(paid ? [] : ["changeForm"]);
    });
  }

  it("two such costs: offered with both costs' discards held back from the payment, and the example is paid", () => {
    // Each player discards 1 for each cost: P1's [gem] and dud and P2's two cards are all needed. Neither cost asks for
    // resources, so there is no wallet to protect; but with nothing to pay the payment tried is P1's whole hand
    // (overpaying is legal), and held back for one cost only it spends P1's other card, which the command's joint check
    // (`planFormChangeCosts`) refuses. So this guards the legal.ts trials staying matched to the command; it passes
    // without either change too, since without the joint check the overspending command is accepted.
    const t = table([RITE, HYMN]);
    const found = offered(t.state, (entry) => entry.action.kind === "changeForm");
    expect((found.example as { payment?: readonly unknown[] }).payment ?? []).toEqual([]);
    const { state, events } = run(t.state, found.example, defaultPick);
    expect(stopped(events)).toEqual([]);
    expect(identityOf(state).form).toBe("alterEgo");
    expect(handOf(state, P1)).toEqual([]);
    expect(handOf(state, P2)).toEqual([]);
  });

  it("two costs of 2 cards each, P2 holding 3: each fits alone, together P2 owes 4: refused", () => {
    // P1 holds 4 (two extras, the [gem] and the dud), P2 their 2 duds and a [gem]. RRG 1.8 "Cost", p. 14: additional
    // costs are paid together, so the shares asked of P2 are counted together (`eachPlayerAsksShortFault`).
    const t = table([TWO_A, TWO_B], [GEM, DUD]);
    const state = giveCard(t.state, P2, GEM.id, [...t.extras, t.gem]).state;
    expect(handOf(state, P1)).toHaveLength(4);
    expect(handOf(state, P2)).toHaveLength(3);
    const refused = applyCommand(state, { type: "changeForm", playerId: P1 }, deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
  });

  it("a random draw beside another cost's named pick: the draw spares the pick under every seed", () => {
    // The draw's cost comes first, so it is paid before the pick is discarded; it spares the [gem] P1 named for the
    // other cost (`CostPlan.drawSpares`), so it takes the dud, and both are discarded.
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const t = table([DRAW, PICK]);
      const start: GameState = { ...t.state, rng: createRng(seed * 7919 + 1) };
      const command = {
        type: "changeForm",
        playerId: P1,
        payment: [],
        costChoices: { discard: [t.gem] },
      } as unknown as Command;
      const { state, events } = run(start, command, defaultPick);
      expect(stopped(events)).toEqual([]);
      expect(identityOf(state).form).toBe("alterEgo");
      // Had the draw taken the [gem], the named pick could not be paid: the change would stop and the dud stay in hand.
      expect(handOf(state, P1)).toEqual([]);
      for (const id of [t.gem, t.dud]) expect(mustPlayer(state, P1).discard).toContain(id);
    }
  });

  it("two such costs, P2 holding one card: refused", () => {
    const t = table([RITE, HYMN]);
    const short = {
      ...t.state,
      players: t.state.players.map((p) => (p.playerId === P2 ? { ...p, hand: t.theirs.slice(0, 1) } : p)),
    };
    const refused = applyCommand(short, { type: "changeForm", playerId: P1 }, deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
  });
});

describe("each player's discard as a basic power's additional cost (#1235)", () => {
  it("is offered, and its example is accepted", () => {
    const t = table([BRUTE]);
    const engaged = minionEngagedWith(t.state, REAPER.id);
    const ally = t.placed[0]!;
    offered(engaged.state, (entry) => entry.action.kind === "basicAttack" && entry.action.instanceId === ally);
  });

  for (const paid of [true, false]) {
    it(paid ? "paid: the ally attacks" : "unpaid: the attack is not made; the ally's exhaust stays paid", () => {
      // The resource is paid with a resource ability whose own damage cost resolves before the players are asked.
      const t = table([OGRE, SPARK], [], paid ? [] : [SHRED]);
      const engaged = minionEngagedWith(t.state, REAPER.id);
      const ally = t.placed[0]!;
      const spark = { ability: { instanceId: t.placed[1]!, abilityId: SPARK_RESOURCE.ref.id } } as const;
      const command = { ...attackWith(ally, engaged.id), payment: [spark] } as Command;
      const { state, events } = run(engaged.state, command, pickDud(t));
      expect(askedPlayers(events)).toEqual(paid ? [P1, P2] : [P1]);
      expectSettled(t, state, paid);
      expect(mustInstance(state, engaged.id).damage).toBe(paid ? 2 : 0);
      expect(mustInstance(state, ally).exhausted).toBe(true);
      expect(stopped(events)).toEqual(paid ? [] : ["basicAttack"]);
    });
  }

  it("a shortfall's cover cannot take the card the power's own discard takes (#1290 review, Codex)", () => {
    // The Spark's damage is prevented, so the resource is 1 short. P1 holds only the [gem], which the discard needs.
    // The discard is paid before the shortfall is asked, so the [gem] is gone, it is not offered as the cover, and the
    // attack is not made. (Were the discard still pending, `Ledger.pendingDiscards` would read it by its frame's
    // `costFor`.)
    const t = table([OGRE, SPARK, WALL]);
    const engaged = minionEngagedWith(t.state, REAPER.id);
    const only = {
      ...engaged.state,
      players: engaged.state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [t.gem] } : p)),
    };
    const ally = t.placed[0]!;
    const spark = { ability: { instanceId: t.placed[1]!, abilityId: SPARK_RESOURCE.ref.id } } as const;
    const command = { ...attackWith(ally, engaged.id), payment: [spark] } as Command;
    const offeredCovers: string[][] = [];
    const pick = (state: GameState): readonly string[] => {
      const choice = state.pendingChoice;
      if (choice?.prompt.kind === "spendResources" && choice.prompt.shortfall) {
        offeredCovers.push(choice.options.map((o) => o.optionId));
        return [];
      }
      return picking({ [P2]: t.theirs[0]! })(state);
    };
    const { state, events } = run(only, command, pick);
    expect(offeredCovers.flat().filter((id) => id.includes(t.gem))).toEqual([]);
    expect(mustInstance(state, engaged.id).damage).toBe(0);
    expect(stopped(events)).toEqual(["basicAttack"]);
  });
});

describe("each player's discard as an additional cost to attack an enemy (#1235)", () => {
  it("a basic attack on the enemy is offered, and its example is accepted", () => {
    const t = table([FEE]);
    const engaged = minionEngagedWith(t.state, REAPER.id);
    const hero = identityOf(engaged.state).instanceId;
    const found = offered(
      engaged.state,
      (entry) => entry.action.kind === "basicAttack" && entry.action.instanceId === hero,
    );
    expect(found.targets).toContain(engaged.id);
  });

  for (const paid of [true, false]) {
    it(
      paid ? "a basic attack, paid: the enemy is attacked" : "a basic attack, unpaid: not made; the exhaust stays",
      () => {
        const t = table([FEE], [], paid ? [] : [SHRED]);
        const engaged = minionEngagedWith(t.state, REAPER.id);
        const hero = identityOf(engaged.state).instanceId;
        const { state, events } = run(engaged.state, attackWith(hero, engaged.id), pickDud(t));
        expect(askedPlayers(events)).toEqual(paid ? [P1, P2] : [P1]);
        expectSettled(t, state, paid);
        if (paid) expect(mustInstance(state, engaged.id).damage).toBeGreaterThan(0);
        else expect(mustInstance(state, engaged.id).damage).toBe(0);
        expect(mustInstance(state, hero).exhausted).toBe(true);
        expect(stopped(events)).toEqual(paid ? [] : ["basicAttack"]);
      },
    );

    it(
      paid
        ? 'an "(attack)" ability on each minion, paid: both are dealt damage'
        : 'an "(attack)" ability on each minion, unpaid: only the enemy with the cost is skipped (owner ruling A)',
      () => {
        const t = table([FEE, SWEEP], [], paid ? [] : [SHRED]);
        const reaper = minionEngagedWith(t.state, REAPER.id);
        const thug = minionEngagedWith(reaper.state, THUG.id);
        const { state, events } = run(thug.state, useAction(t.placed[1]!, SWEEP_ACTION), pickDud(t));
        expect(askedPlayers(events)).toEqual(paid ? [P1, P2] : [P1]);
        expectSettled(t, state, paid);
        expect(mustInstance(state, reaper.id).damage).toBe(paid ? 2 : 0);
        expect(mustInstance(state, thug.id).damage).toBe(2);
        expect(stopped(events)).toEqual(paid ? [] : ["attack"]);
      },
    );
  }
});

describe("each player's discard as a play cost reduction's cost (#1235)", () => {
  it("the reduced play is offered, and its example is accepted", () => {
    const t = table([CUT], [KNIGHT]);
    const found = offered(
      t.state,
      (entry) => entry.action.kind === "playCard" && entry.action.instanceId === t.extras[0],
    );
    expect(found.example).toMatchObject({ costReductionAbilities: [{ abilityId: CUT_REDUCTION.ref.id }] });
  });

  for (const paid of [true, false]) {
    it(paid ? "paid: the ally enters play" : "unpaid: the ally is not played and is discarded", () => {
      const t = table([CUT], [KNIGHT], paid ? [] : [SHRED]);
      const knight = t.extras[0]!;
      const { state, events } = run(t.state, playWithCut(knight, t.placed[0]!), pickDud(t));
      expect(askedPlayers(events)).toEqual(paid ? [P1, P2] : [P1]);
      // The knight leaves the hand as it is played, whether or not its cost is paid.
      expectSettled(t, state, paid, []);
      // The prompt names the reduction's own ability, not the card being played.
      const prompts = events.flatMap((e) =>
        e.type === "choiceRequested" && e.choice.prompt.kind === "chooseCostCards" ? [e.choice.prompt] : [],
      );
      expect(prompts.every((p) => p.instanceId === t.placed[0] && p.abilityId === CUT_REDUCTION.ref.id)).toBe(true);
      expect(cardsInPlay(state).includes(knight)).toBe(paid);
      expect(mustPlayer(state, P1).discard.includes(knight)).toBe(!paid);
    });
  }

  it("cannot discard the cards the card's own cost discards: refused before anything is paid", () => {
    // P1 holds the ally and two cards its own "discard 2" cost names; the reduction's "each player discards 1" has no
    // card of P1's left to take (RRG 1.8 "Cost", p. 13: costs paid together cannot share a card).
    const t = table([CUT], [TOLL]);
    const toll = t.extras[0]!;
    const refused = applyCommand(t.state, playWithCut(toll, t.placed[0]!, { discard: [t.gem, t.dud] }), deps);
    expect(refused.ok).toBe(false);
  });
});

describe("two each-player discards on one play, asked together (#1235)", () => {
  // RRG 1.8 "Cost" (pp. 13-14): the costs of one play are paid at once, so P2 must hold a card for each ask; "Initiating
  // Abilities" step 5 (p. 24) pays them before the play goes on. Each ask alone is payable; together they are not.
  const withP2Hand = (state: GameState, hand: readonly InstanceId[]): GameState => ({
    ...state,
    players: state.players.map((p) => (p.playerId === P2 ? { ...p, hand } : p)),
  });
  const offersReducedPlay = (state: GameState, card: InstanceId): boolean => {
    const actions = legalActions(state, P1, deps);
    if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
    return actions.legal.some((entry) => entry.action.kind === "playCard" && entry.action.instanceId === card);
  };

  it("the card's own ask and a reduction's, P2 holding one card: refused, and not offered", () => {
    const t = table([CUT], [ALMS]);
    const alms = t.extras[0]!;
    const state = withP2Hand(t.state, t.theirs.slice(0, 1));
    const refused = applyCommand(state, playWithCut(alms, t.placed[0]!), deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
    expect(offersReducedPlay(state, alms)).toBe(false);
  });

  it("the card's own ask with P2 choosing and a reduction taking P2's hand whole: refused, and not offered", () => {
    // P2's two cards: the card's own "each player discards 1" asks P2 to pick one, and the reduction's "each player
    // discards 2" takes both, so P2 is a card short. P1 holds enough for both.
    const t = table([GRIND], [ALMS, DUD, DUD]);
    const alms = t.extras[0]!;
    const command = playReduced(alms, [{ instanceId: t.placed[0]!, abilityId: GRIND_REDUCTION.ref.id }]);
    const refused = applyCommand(t.state, command, deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
    expect(offersReducedPlay(t.state, alms)).toBe(false);
    // A third card in P2's hand pays both.
    const third = giveCard(t.state, P2, GEM.id, [t.gem]);
    expect(applyCommand(third.state, command, deps).ok).toBe(true);
    expect(offersReducedPlay(third.state, alms)).toBe(true);
  });

  it("the same play, P2 holding two cards: offered, accepted and paid", () => {
    const t = table([CUT], [ALMS]);
    const alms = t.extras[0]!;
    expect(offersReducedPlay(t.state, alms)).toBe(true);
    const { state, events } = run(t.state, playWithCut(alms, t.placed[0]!), defaultPick);
    expect(stopped(events)).toEqual([]);
    expect(cardsInPlay(state).includes(alms)).toBe(true);
    // Each player discards a card for each ask.
    expect(handOf(state, P1)).toEqual([]);
    expect(handOf(state, P2)).toEqual([]);
    for (const id of [t.gem, t.dud]) expect(mustPlayer(state, P1).discard).toContain(id);
    for (const id of t.theirs) expect(mustPlayer(state, P2).discard).toContain(id);
  });

  it("the card's own ask and random draw and a reduction's ask, P1 holding two cards: refused, and not offered", () => {
    // P1 picks one card for the card's own ask, the draw takes the other, and the reduction's ask finds P1's hand empty.
    const t = table([SNIP], [LOTTO]);
    const lotto = t.extras[0]!;
    const command = playReduced(lotto, [{ instanceId: t.placed[0]!, abilityId: SNIP_REDUCTION.ref.id }]);
    const refused = applyCommand(t.state, command, deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
    expect(offersReducedPlay(t.state, lotto)).toBe(false);
  });

  it("the same play, P1 holding three cards: offered, accepted and paid", () => {
    for (const seed of [1, 2, 3, 4]) {
      const t = table([SNIP], [LOTTO, DUD]);
      const start: GameState = { ...t.state, rng: createRng(seed) };
      const lotto = t.extras[0]!;
      expect(offersReducedPlay(start, lotto)).toBe(true);
      const command = playReduced(lotto, [{ instanceId: t.placed[0]!, abilityId: SNIP_REDUCTION.ref.id }]);
      const { state, events } = run(start, command, defaultPick);
      expect(stopped(events)).toEqual([]);
      expect(cardsInPlay(state).includes(lotto)).toBe(true);
      expect(handOf(state, P1)).toEqual([]);
      expect(handOf(state, P2)).toEqual([]);
    }
  });

  it("P1's own picks named up front, then a reduction asks P1 again on what is left: refused when short", () => {
    const t = table([SNIP], [ALMS]);
    const alms = t.extras[0]!;
    const command = playReduced(alms, [{ instanceId: t.placed[0]!, abilityId: SNIP_REDUCTION.ref.id }], {
      [EACH_PLAYER_DISCARD_SLOT]: [t.gem],
    });
    // Without the dud, the reduction has nothing of P1's left once the [gem] is named.
    const short = {
      ...t.state,
      players: t.state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [alms, t.gem] } : p)),
    };
    const refused = applyCommand(short, command, deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
    // With it, the [gem] pays the card's own ask and the dud the reduction's.
    const { state, events } = run(t.state, command, defaultPick);
    expect(stopped(events)).toEqual([]);
    expect(cardsInPlay(state).includes(alms)).toBe(true);
    expect(handOf(state, P1)).toEqual([]);
    for (const id of [t.gem, t.dud]) expect(mustPlayer(state, P1).discard).toContain(id);
    expect(handOf(state, P2)).toEqual([]);
  });

  it("a reduction's random draw is not drawn to judge the play: the verdict is the same under every seed", () => {
    // One [gem] in P1's hand: the card's own [gem] draw needs it, and the reduction's draw takes it under some seeds.
    const t = table([TOSS], [GEMDICE]);
    const gemdice = t.extras[0]!;
    const command = playReduced(gemdice, [{ instanceId: t.placed[0]!, abilityId: TOSS_REDUCTION.ref.id }]);
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    // These seeds draw different cards for the reduction alone.
    const knightHand = table([TOSS], [KNIGHT]);
    const knightPlay = playReduced(knightHand.extras[0]!, [
      { instanceId: knightHand.placed[0]!, abilityId: TOSS_REDUCTION.ref.id },
    ]);
    const drawnBy = seeds.map((seed) => {
      const { state } = run({ ...knightHand.state, rng: createRng(seed) }, knightPlay, defaultPick);
      return mustPlayer(state, P1).discard.find((id) => id === knightHand.gem || id === knightHand.dud);
    });
    expect(new Set(drawnBy).size).toBe(2);
    const verdicts = seeds.map((seed) => {
      const start: GameState = { ...t.state, rng: createRng(seed) };
      const applied = applyCommand(start, command, deps);
      return [applied.ok ? "ok" : applied.error.code, offersReducedPlay(start, gemdice)];
    });
    // Two draws from P1's hand with different pools: refused, whatever the next random card.
    expect(new Set(verdicts.map((v) => JSON.stringify(v)))).toEqual(
      new Set([JSON.stringify(["card_not_in_zone", false])]),
    );
  });

  it("two reductions drawing at random from one hand with different pools: refused, however many cards", () => {
    const t = table([TOSS, GEMTOSS], [KNIGHT, GEM, GEM, DUD]);
    const knight = t.extras[0]!;
    const both = [
      { instanceId: t.placed[0]!, abilityId: TOSS_REDUCTION.ref.id },
      { instanceId: t.placed[1]!, abilityId: GEMTOSS_REDUCTION.ref.id },
    ];
    const refused = applyCommand(t.state, playReduced(knight, both), deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
    // Either alone is paid.
    for (const one of both) expect(applyCommand(t.state, playReduced(knight, [one]), deps).ok).toBe(true);
  });

  it("a filtered random draw beside a share asked of the same player by another cost: refused, however many cards", () => {
    // The `filtered` refusal decides it, whatever P1 holds: the reduction's [gem] draw cannot take P1's duds, and the
    // card's own ask is another cost's share. P1's one [gem] only keeps the unreduced play unaffordable.
    const t = table([GEMTOSS], [ALMS, DUD, DUD]);
    const alms = t.extras[0]!;
    const command = playReduced(alms, [{ instanceId: t.placed[0]!, abilityId: GEMTOSS_REDUCTION.ref.id }]);
    const refused = applyCommand(t.state, command, deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
    expect(offersReducedPlay(t.state, alms)).toBe(false);
  });

  it("a draw that can take a card P1 cannot choose: the reduction's picks must survive the draw taking candidates", () => {
    // The card's own draw of 2 is made as it is paid, before the reduction's "each player discards 2" is answered, and
    // may take two of P1's three choosable cards rather than the one P1 cannot choose: refused. With a fourth
    // choosable card, two are left whatever the draw takes.
    const short = table([GRIND], [DICE, STUCK, GEM]);
    const dice = short.extras[0]!;
    const grind = (t: ReturnType<typeof table>) =>
      playReduced(t.extras[0]!, [{ instanceId: t.placed[0]!, abilityId: GRIND_REDUCTION.ref.id }]);
    const refused = applyCommand(short.state, grind(short), deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
    expect(offersReducedPlay(short.state, dice)).toBe(false);
    // Offered with a payment that spends none of the four cards (#1235), and its example, reduction included, is accepted.
    const roomy = table([GRIND], [DICE, STUCK, GEM, DUD]);
    const reduced = offered(
      roomy.state,
      (entry) => entry.action.kind === "playCard" && entry.action.instanceId === roomy.extras[0],
    );
    expect(JSON.stringify(reduced.example)).toContain(GRIND_REDUCTION.ref.id);
    for (const seed of [1, 2, 3, 4]) {
      const t = table([GRIND], [DICE, STUCK, GEM, DUD]);
      const start: GameState = { ...t.state, rng: createRng(seed) };
      const { state, events } = run(start, grind(t), defaultPick);
      expect(stopped(events)).toEqual([]);
      expect(cardsInPlay(state).includes(t.extras[0]!)).toBe(true);
      expect(handOf(state, P1)).toHaveLength(1);
    }
  });

  it("a reduction's random draw leaves the card's own named picks alone: a large hand pays both", () => {
    // The reduction's draw is made before the card's own "discard 2" is paid, and spares its picks (RRG 1.8 "Cost",
    // pp. 13-14: the picks first, the draw from what they leave).
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const t = table([TOSS], [TOLL, DUD, GEM, GEM]);
      const toll = t.extras[0]!;
      const start: GameState = { ...t.state, rng: createRng(seed) };
      const command = playReduced(toll, [{ instanceId: t.placed[0]!, abilityId: TOSS_REDUCTION.ref.id }], {
        discard: [t.gem, t.dud],
      });
      const { state, events } = run(start, command, defaultPick);
      expect(stopped(events)).toEqual([]);
      expect(cardsInPlay(state).includes(toll)).toBe(true);
      for (const id of [t.gem, t.dud]) expect(mustPlayer(state, P1).discard).toContain(id);
      // The draw took one of the three spares.
      expect(handOf(state, P1)).toHaveLength(2);
      expect(t.extras.slice(1)).toEqual(expect.arrayContaining([...handOf(state, P1)]));
    }
  });

  it("a reduction's random draw with only the card's own named picks left to take: refused", () => {
    const t = table([TOSS], [TOLL]);
    const toll = t.extras[0]!;
    const command = playReduced(toll, [{ instanceId: t.placed[0]!, abilityId: TOSS_REDUCTION.ref.id }], {
      discard: [t.gem, t.dud],
    });
    const refused = applyCommand(t.state, command, deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
  });

  it("a reduction's draw made as it is paid, when a later reduction names that player's last choosable card: refused", () => {
    // TOSS draws from P1's hand as it is paid, before SNIP is planned, so it cannot spare the [gem] SNIP must take
    // (P1's only card they can choose to discard): the draw may take it (`mayTake`).
    const t = table([TOSS, SNIP], [KNIGHT, STUCK]);
    const state = {
      ...t.state,
      players: t.state.players.map((p) =>
        p.playerId === P1 ? { ...p, hand: [t.extras[0]!, t.extras[1]!, t.gem] } : p,
      ),
    };
    const command = playReduced(t.extras[0]!, [
      { instanceId: t.placed[0]!, abilityId: TOSS_REDUCTION.ref.id },
      { instanceId: t.placed[1]!, abilityId: SNIP_REDUCTION.ref.id },
    ]);
    const refused = applyCommand(state, command, deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
  });

  it("the card's own draw spares a reduction's named pick, under every seed", () => {
    // SNIP names P1's [gem] (the only card P1 can choose to discard); the card's own draw, made before SNIP's step is
    // answered, takes one of the two cards P1 cannot choose, never the [gem].
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const t = table([SNIP], [FLIP, STUCK, STUCK2]);
      const [flip, stuck, stuck2] = t.extras as [InstanceId, InstanceId, InstanceId];
      const players = t.state.players.map((p) =>
        p.playerId === P1 ? { ...p, hand: [flip, stuck, stuck2, t.gem] } : p,
      );
      const start: GameState = { ...t.state, players, rng: createRng(seed) };
      const command = playReduced(flip, [{ instanceId: t.placed[0]!, abilityId: SNIP_REDUCTION.ref.id }]);
      const { state, events } = run(start, command, defaultPick);
      expect(stopped(events)).toEqual([]);
      expect(cardsInPlay(state).includes(flip)).toBe(true);
      expect(mustPlayer(state, P1).discard).toContain(t.gem);
      expect(handOf(state, P1)).toHaveLength(1);
      expect([stuck, stuck2]).toContain(handOf(state, P1)[0]);
    }
  });

  it("a play only two reductions that each ask pay for: offered, with an example the engine accepts", () => {
    // GIANT costs 6 and P1's hand holds 1 resource: CUT or SNIP alone leaves 3 to pay, both together leave nothing.
    // Each asks every player to discard 1, so P1's two cards and P2's two cards are held back for them.
    const t = table([CUT, SNIP], [GIANT]);
    const giant = t.extras[0]!;
    const found = offered(t.state, (entry) => entry.action.kind === "playCard" && entry.action.instanceId === giant);
    expect(found.example).toMatchObject({
      costReductionAbilities: [{ abilityId: CUT_REDUCTION.ref.id }, { abilityId: SNIP_REDUCTION.ref.id }],
    });
    const { state, events } = run(t.state, found.example, defaultPick);
    expect(stopped(events)).toEqual([]);
    expect(cardsInPlay(state).includes(giant)).toBe(true);
    expect(handOf(state, P1)).toEqual([]);
    expect(handOf(state, P2)).toEqual([]);
  });

  it("a play only three reductions that each ask pay for: offered, with an example the engine accepts", () => {
    // TITAN costs 9 and P1's hand holds 1 resource: no one or two of CUT, SNIP and GRIND (3 each) pay for it, all three
    // do. Their discards ask 1 + 1 + 2 cards of each player, so P1's four other cards and P2's four are held back.
    const t = table([CUT, SNIP, GRIND], [TITAN, DUD, DUD]);
    const titan = t.extras[0]!;
    let start = t.state;
    for (let i = 0; i < 2; i++) start = giveCard(start, P2, GEM.id, [t.gem, ...handOf(start, P2)]).state;
    expect(handOf(start, P2)).toHaveLength(4);
    const found = offered(start, (entry) => entry.action.kind === "playCard" && entry.action.instanceId === titan);
    expect(found.example).toMatchObject({
      costReductionAbilities: [
        { abilityId: CUT_REDUCTION.ref.id },
        { abilityId: SNIP_REDUCTION.ref.id },
        { abilityId: GRIND_REDUCTION.ref.id },
      ],
    });
    const { state, events } = run(start, found.example, defaultPick);
    expect(stopped(events)).toEqual([]);
    expect(cardsInPlay(state).includes(titan)).toBe(true);
    expect(handOf(state, P1)).toEqual([]);
    expect(handOf(state, P2)).toEqual([]);
  });

  it("seven reductions: the one payable set of four, not the first set of four, is offered", () => {
    // COLOSSUS costs 12 and P1's hand holds 1 resource. No set of three pays (one heavy and two light make 10; two
    // heavies cannot both exhaust the hero). The sets of four with both heavies come first (the largest totals) and
    // fail the same way; one heavy and three light (13) pays, and is judged once the sets turned down cost nothing.
    const t = table(
      SEVEN.map((r) => r.card),
      [COLOSSUS, DUD, DUD],
    );
    const colossus = t.extras[0]!;
    let start = t.state;
    for (let i = 0; i < 2; i++) start = giveCard(start, P2, GEM.id, [t.gem, ...handOf(start, P2)]).state;
    const found = offered(start, (entry) => entry.action.kind === "playCard" && entry.action.instanceId === colossus);
    const named = (found.example as Extract<Command, { type: "playCard" }>).costReductionAbilities ?? [];
    expect(named.map((r) => r.abilityId)).toEqual([
      SEVEN[0]!.ability.ref.id,
      SEVEN[2]!.ability.ref.id,
      SEVEN[3]!.ability.ref.id,
      SEVEN[4]!.ability.ref.id,
    ]);
    const { state, events } = run(start, found.example, defaultPick);
    expect(stopped(events)).toEqual([]);
    expect(cardsInPlay(state).includes(colossus)).toBe(true);
  });

  it("a payable set of reductions past the search's cap: offered unverified, not left out", () => {
    // TITAN costs 9 and P1's hand holds 1 resource. The 66 pairs of heavies (14 each) are judged first and fail, as two
    // cannot both exhaust the hero; the cap stops the search before a heavy with LIGHT (8), which pays. So the play is
    // offered with `costUnverified`, and the command naming that pair is accepted.
    const run13 = (heavies: number) => {
      const t = table([...HEAVY.slice(0, heavies).map((r) => r.card), LIGHT.card], [TITAN, DUD, DUD]);
      const titan = t.extras[0]!;
      const pair = [
        { instanceId: t.placed[0]!, abilityId: HEAVY[0]!.ability.ref.id },
        { instanceId: t.placed[heavies]!, abilityId: LIGHT.ability.ref.id },
      ];
      return { t, titan, pair };
    };
    const { t, titan, pair } = run13(12);
    const actions = legalActions(t.state, P1, deps);
    if (actions.kind !== "turn") throw new Error(actions.kind);
    const found = actions.legal.find((e) => e.action.kind === "playCard" && e.action.instanceId === titan);
    expect(found?.costUnverified).toBe(true);
    const paid = { ...playReduced(titan, pair), payment: [{ fromHand: t.gem }] } as Command;
    const { state, events } = run(t.state, paid, defaultPick);
    expect(stopped(events)).toEqual([]);
    expect(cardsInPlay(state).includes(titan)).toBe(true);
    // With eleven heavies (55 pairs) the search reaches the paying pair inside its cap: offered, verified.
    const small = run13(11);
    const verified = offered(small.t.state, (e) => e.action.kind === "playCard" && e.action.instanceId === small.titan);
    expect(verified.costUnverified).toBeUndefined();
    const named = (verified.example as Extract<Command, { type: "playCard" }>).costReductionAbilities ?? [];
    expect(named.map((r) => r.abilityId)).toEqual(small.pair.map((r) => r.abilityId));
  });

  it("a cut-short reduction search over a play refused for a reason no reduction changes: still hidden", () => {
    // As above, the cap stops the search before the paying pair, but a copy of the unique ally is in play: the play
    // is refused for that under every set, so it is not offered unverified.
    const t = table([...HEAVY.map((r) => r.card), LIGHT.card, UTITAN], [UTITAN, DUD, DUD]);
    const titan = t.extras[0]!;
    const actions = legalActions(t.state, P1, deps);
    if (actions.kind !== "turn") throw new Error(actions.kind);
    const mine = (e: { readonly action: LegalAction["action"] }) =>
      e.action.kind === "playCard" && e.action.instanceId === titan;
    expect(actions.legal.find(mine)).toBeUndefined();
    expect(actions.illegal.find(mine)?.reason).toBe("duplicate_unique_card");
  });

  it("two reductions that each ask, P2 holding one card: refused", () => {
    const t = table([CUT, SNIP], [KNIGHT]);
    const knight = t.extras[0]!;
    const both = [
      { instanceId: t.placed[0]!, abilityId: CUT_REDUCTION.ref.id },
      { instanceId: t.placed[1]!, abilityId: SNIP_REDUCTION.ref.id },
    ];
    const short = withP2Hand(t.state, t.theirs.slice(0, 1));
    const refused = applyCommand(short, playReduced(knight, both), deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
    // With two cards in P2's hand, both are paid.
    const { state, events } = run(t.state, playReduced(knight, both), defaultPick);
    expect(stopped(events)).toEqual([]);
    expect(cardsInPlay(state).includes(knight)).toBe(true);
    expect(handOf(state, P2)).toEqual([]);
  });
});

describe("the reduction set search (`reducerSubsetSearch`, #1235)", () => {
  it("lists smaller sets first, the largest total first within a size, ties in list order", () => {
    const search = reducerSubsetSearch(
      [1, 3, 2],
      (n) => n,
      () => true,
    );
    expect([...search.sets]).toEqual([[3], [2], [1], [3, 2], [1, 3], [1, 2], [1, 3, 2]]);
    expect(search.cutShort).toBe(false);
  });

  it("counts only the sets it hands out, and says when its cap leaves some unjudged", () => {
    const six = reducerSubsetSearch(
      [1, 2, 3, 4, 5, 6],
      () => 1,
      () => true,
    );
    expect([...six.sets]).toHaveLength(63);
    expect(six.cutShort).toBe(false);
    // Turned-down sets cost nothing: of seven, only the sets of four or more are kept, and all 64 are handed out.
    const seven = reducerSubsetSearch(
      [1, 2, 3, 4, 5, 6, 7],
      () => 1,
      (set) => set.length >= 4,
    );
    expect([...seven.sets]).toHaveLength(64);
    expect(seven.cutShort).toBe(false);
    const eight = reducerSubsetSearch(
      [1, 2, 3, 4, 5, 6, 7, 8],
      () => 1,
      () => true,
    );
    expect([...eight.sets]).toHaveLength(REDUCER_SUBSET_CAP);
    expect(eight.cutShort).toBe(true);
  });
});

describe("each-player discards searched together (`jointSearch`, #1235)", () => {
  const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}` as InstanceId);
  const searchOf = (prefix: string, more: number) => ({
    defaults: [`${prefix}d` as InstanceId],
    more: () => ({ trials: ids(prefix, more).map((id) => [id]), exhaustive: true }),
  });

  it("lists every pairing but the defaults' own, exhaustive when nothing is cut", () => {
    const search = jointSearch(searchOf("a", 1), (held) => searchOf(`${held[0]}-b`, 1));
    expect(search.defaults).toEqual(["ad", "ad-bd"]);
    const more = search.more!();
    expect([...more.trials]).toEqual([
      ["ad", "ad-b0"],
      ["a0", "a0-bd"],
      ["a0", "a0-b0"],
    ]);
    expect(more.exhaustive).toBe(true);
  });

  it("nested: an inner search cut short leaves the whole search not exhaustive, read once it is listed", () => {
    const short = {
      defaults: ["a0" as InstanceId],
      more: () => ({ trials: ids("a", 5).map((id) => [id]), exhaustive: false }),
    };
    const none = (name: string) => ({
      defaults: [`${name}d` as InstanceId],
      more: () => ({ trials: [] as (readonly InstanceId[])[], exhaustive: true }),
    });
    const inner = jointSearch(short, () => none("b"));
    const outer = jointSearch(inner, () => none("c"));
    const more = outer.more!();
    expect([...more.trials]).toHaveLength(5);
    expect(more.exhaustive).toBe(false);
    // The same nesting over exhaustive searches stays exhaustive.
    const whole = jointSearch(
      jointSearch(searchOf("a", 2), () => none("b")),
      () => none("c"),
    ).more!();
    expect([...whole.trials]).toHaveLength(2);
    expect(whole.exhaustive).toBe(true);
  });

  it("lists lazily: the inner searches past the budget are never asked", () => {
    let asked = 0;
    const counted = (held: readonly InstanceId[]) => {
      asked++;
      return searchOf(`${held[0]}-b`, 10);
    };
    const more = jointSearch(searchOf("a", 10), counted).more!();
    const iterator = more.trials[Symbol.iterator]();
    iterator.next();
    // The joint defaults' own search, and nothing else yet.
    expect(asked).toBe(1);
    expect([...more.trials]).toHaveLength(30);
    // 31 trials: the defaults' 10, then 11 for each of two more first-cost trials (the third cut short).
    expect(asked).toBe(3);
  });

  it("cut at the judging cap: not exhaustive, so a judge that never pays leaves the action unverified", () => {
    const search = jointSearch(searchOf("a", 10), (held) => searchOf(`${held[0]}-b`, 10));
    const more = search.more!();
    expect([...more.trials]).toHaveLength(31);
    expect(more.exhaustive).toBe(false);
    // Every trial judged is refused for a discard without its cards (a reason another trial could change).
    const illegal = {
      action: { kind: "changeForm", to: "alterEgo" },
      reason: "card_not_in_zone",
      message: "short",
      blockedTargets: [],
    } as const;
    const marker = { legal: { costUnverified: true } } as unknown as ReturnType<typeof firstLegalTrial>;
    const verdict = firstLegalTrial(
      jointSearch(searchOf("a", 10), (held) => searchOf(`${held[0]}-b`, 10)),
      () => ({ illegal }) as unknown as ReturnType<typeof firstLegalTrial>,
      0,
      () => marker,
    );
    expect(verdict).toBe(marker);
  });
});

describe("each player's discard beside a discard at random in one cost (#1235)", () => {
  it("the payer's picks named up front are never the random draw's: the draw takes from what they leave", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const t = table([COMBO], [DUD]);
      const start: GameState = { ...t.state, rng: createRng(seed) };
      const pick = picking({ [P2]: t.theirs[0]! });
      const command = useAction(t.placed[0]!, COMBO_ACTION, { [EACH_PLAYER_DISCARD_SLOT]: [t.gem] });
      const { state, events } = run(start, command, pick);
      // P1 named their pick, so only P2 is asked (a draw that took the [gem] first would have left P1 to be asked).
      expect(askedPlayers(events)).toEqual([P2]);
      expect(mustPlayer(state, P1).discard).toContain(t.gem);
      expect(handOf(state, P1)).toHaveLength(1);
      expect([t.dud, t.extras[0]]).toContain(handOf(state, P1)[0]);
      expect(handOf(state, P2)).toEqual(t.theirs.slice(1));
      expect(mustInstance(state, t.placed[0]!).counters["combo"]).toBe(1);
    }
  });

  it("a hand the each-player discard takes whole leaves nothing for the random draw: refused", () => {
    const t = table([COMBO]);
    const short = {
      ...t.state,
      players: t.state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [t.gem] } : p)),
    };
    const refused = applyCommand(short, useAction(t.placed[0]!, COMBO_ACTION), deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("card_not_in_zone");
  });

  // With P1 holding [dud, gem, coin] (the gem and the coin print 1 resource each), the plain wallet holds back the dud
  // and spends the gem, leaving nothing for the [gem] draw. The cost is payable: the coin pays, P1 discards the dud, and
  // the draw takes the gem, so a shorter wallet spending the drawable cards last finds it (#1235).
  it("legalActions offers a payable filtered random-plus-each-player cost whatever the hand order", () => {
    const t = table([DEARGEM], [COIN]);
    const coin = t.extras[0]!;
    const players = t.state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [t.dud, t.gem, coin] } : p));
    const state = { ...t.state, players };
    offered(state, (entry) => entry.action.kind === "useAbility" && entry.action.instanceId === t.placed[0]);
  });

  it("a filtered random draw: payable while the payer can pick a card the draw cannot take, and that card is theirs", () => {
    const t = table([GEMMY]);
    const { state, events } = run(t.state, useAction(t.placed[0]!, GEMMY_ACTION), pickDud(t));
    // The [gem] is not P1's to pick, so the dud is: P1 has no choice to make.
    expect(askedPlayers(events)).toEqual([P2]);
    expect(handOf(state, P1)).toEqual([]);
    for (const id of [t.gem, t.dud]) expect(mustPlayer(state, P1).discard).toContain(id);
    expect(handOf(state, P2)).toEqual(t.theirs.slice(1));
  });

  it("a filtered random draw: the only card it could take is not offered to the payer, and naming it is refused", () => {
    const t = table([GEMMY], [DUD]);
    const asked = applyCommand(t.state, useAction(t.placed[0]!, GEMMY_ACTION), deps);
    if (!asked.ok) throw new Error(asked.error.message);
    const choice = asked.state.pendingChoice!;
    expect(choice.playerId).toBe(P1);
    expect(choice.options.map((o) => o.optionId)).toEqual([t.extras[0], t.dud]);
    const refused = applyCommand(
      asked.state,
      { type: "resolveChoice", playerId: P1, choiceId: choice.choiceId, selectedOptionIds: [t.gem] },
      deps,
    );
    expect(refused.ok).toBe(false);
    // Named up front, it is refused too.
    const named = useAction(t.placed[0]!, GEMMY_ACTION, { [EACH_PLAYER_DISCARD_SLOT]: [t.gem] });
    expect(applyCommand(t.state, named, deps).ok).toBe(false);
  });

  it("a filtered random draw: the payer may pick some of the cards it could take, but not so many it is left short", () => {
    // P1 holds two [gem]s and two duds and discards 2; the draw needs 1 [gem], so at most 1 [gem] is P1's to pick.
    const t = table([PAIR], [GEM, DUD]);
    const [gem2, dud2] = t.extras as [InstanceId, InstanceId];
    let session = startSession(t.state);
    const apply = (command: Command) => {
      const result = sessionApply(session, command, deps);
      if (!result.ok) return result;
      session = result.session;
      return result;
    };
    expect(apply(useAction(t.placed[0]!, PAIR_ACTION)).ok).toBe(true);
    const choice = session.state.pendingChoice!;
    expect(choice.playerId).toBe(P1);
    expect(choice.prompt).toMatchObject({ atMostOf: { atMost: 1 } });
    const answer = (ids: readonly InstanceId[]): Command => ({
      type: "resolveChoice",
      playerId: P1,
      choiceId: choice.choiceId,
      selectedOptionIds: ids,
    });
    expect(apply(answer([gem2, t.gem])).ok).toBe(false);
    expect(apply(answer([gem2, dud2])).ok).toBe(true);
    // P2's two cards are forced; the draw takes the [gem] left.
    expect(session.state.pendingChoice).toBeNull();
    expect(handOf(session.state, P1)).toEqual([t.dud]);
    expect(mustPlayer(session.state, P1).discard).toEqual(expect.arrayContaining([gem2, dud2, t.gem]));
    expect(mustInstance(session.state, t.placed[0]!).counters["pair"]).toBe(1);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
  });
});
