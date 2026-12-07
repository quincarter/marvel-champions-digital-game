/**
 * Capped each-player discard searches and `costUnverified` (#1235 on top of #1285): a play whose own discard search is
 * cut short is offered unverified only while no set of play cost reductions pays it verified, and a form change whose
 * search is cut short is offered unverified with its cost's sources (`formChangeCost`).
 *
 * The hand is #1285's: 22 Sparks (2 [energy] each, spent) and 2 Duds (1 [energy] spent, beside [physical] an [energy]
 * cost cannot use), every card special (a "When you spend this card" use), so a 2-card discard has C(24, 2) picks, past
 * the search's caps, and only holding back both Duds leaves 44 [energy].
 */
import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions, type LegalAction } from "./legal.js";
import { mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubAlly, stubResource, stubSupport } from "./testing/fixtures.js";
import { giveCards } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const SPARK_SPENT = stubAbility("epu-spark.spent", {
  trigger: { kind: "resource", whenSpent: true },
  generates: { energy: 1 },
  effects: [],
});
const SPARK = stubResource({ id: "epu-spark", icons: 0, produces: { energy: 1 }, abilities: [SPARK_SPENT.ref] });
const DUD = stubResource({ id: "epu-dud", icons: 0, produces: { physical: 2 }, abilities: [SPARK_SPENT.ref] });
const ENERGY_ONLY = stubAbility("epu-energy-only.constant", {
  trigger: { kind: "constant", paymentOnly: ["energy"] },
  effects: [],
});
/** "As an additional cost to play this card, each player discards 2 cards from hand." */
const OWN_COST = stubAbility("epu-hulk.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: { eachPlayer: { discardFromHand: 2 } },
  effects: [],
});
/** A cost-50 ally paid only in [energy], with the 2-card each-player discard. */
const HULK = stubAlly({ id: "epu-hulk", cost: 50, atk: 1, thw: 1, hp: 2, abilities: [OWN_COST.ref, ENERGY_ONLY.ref] });
/** "Interrupt: When you play a card from your hand, each player discards 1 card from hand → reduce the cost by 6." */
function reducer(id: string) {
  const ability = stubAbility(`${id}.reduction`, {
    trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
    playCostReduction: { amount: 6, fromHand: true },
    cost: { eachPlayer: { discardFromHand: 1 } },
    effects: [],
  });
  return { ability, card: stubSupport({ id, cost: 0, abilities: [ability.ref] }) };
}
const RA = reducer("epu-ra");
const RB = reducer("epu-rb");
/** "As an additional cost to change form, spend 44 [energy] resources and each player discards 2 cards from hand." */
const SHIFT_COST: AbilityCost = { resources: { energy: 44 }, eachPlayer: { discardFromHand: 2 } };
const SHIFT_RULE = stubAbility("epu-shift.constant", {
  trigger: { kind: "constant", rules: [{ kind: "formChangeCost", player: { kind: "controller" }, cost: SHIFT_COST }] },
  effects: [],
});
const SHIFT = stubSupport({ id: "epu-shift", cost: 0, abilities: [SHIFT_RULE.ref] });

const deps: EngineDeps = depsOf(SPARK_SPENT, ENERGY_ONLY, OWN_COST, RA.ability, RB.ability, SHIFT_RULE);
const CARDS = [SPARK, DUD, HULK, RA.card, RB.card, SHIFT];

/** Solo, hero form, `inPlay` in P1's play area and P1 holding `extra`, then 22 Sparks and 2 Duds, in that order. */
function holding(inPlay: readonly CardId[], extra: readonly CardId[]) {
  const hand = [...extra, ...Array.from({ length: 22 }, () => SPARK.id), DUD.id, DUD.id];
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: [...CARDS.map((c) => c.id), ...hand] });
  const placed: InstanceId[] = [];
  for (const id of inPlay) {
    const put = playerCardIntoPlay(state, id);
    state = put.state;
    placed.push(put.id);
  }
  const given = giveCards(state, P1, ...hand);
  const players = given.state.players.map((p) =>
    p.playerId === P1
      ? {
          ...p,
          hand: [...given.ids],
          discard: [...p.discard, ...p.hand.filter((id) => !given.ids.includes(id))],
          identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 },
        }
      : p,
  );
  return { state: { ...given.state, players } as GameState, placed, ids: given.ids };
}

function find(state: GameState, matches: (entry: LegalAction) => boolean): LegalAction | undefined {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
  return actions.legal.find(matches);
}

describe("capped each-player discard searches offer unverified, and a verified set of reductions wins (#1235)", () => {
  it("one reduction: the play is offered, unverified (its own search and the set's both cut short)", () => {
    const t = holding([RA.card.id], [HULK.id]);
    const hulk = t.ids[0]!;
    const found = find(t.state, (e) => e.action.kind === "playCard" && e.action.instanceId === hulk);
    expect(found?.costUnverified).toBe(true);
  });

  it("an unverified offer for the card's own cost and the single sets does not beat the pair that pays verified", () => {
    // The card's own search is cut short (offered unverified), and so is each single reduction's (44 left to pay,
    // only both Duds held back pay it, with no card left for the reduction's discard). Both reductions together leave
    // 38, which the defaults pay: the first four Sparks held back, 18 Sparks and 2 Duds spent. That pair is offered,
    // verified, naming both.
    const t = holding([RA.card.id, RB.card.id], [HULK.id]);
    const hulk = t.ids[0]!;
    const found = find(t.state, (e) => e.action.kind === "playCard" && e.action.instanceId === hulk);
    if (!found) throw new Error("not offered");
    expect(found.costUnverified).toBeUndefined();
    const named = (found.example as Extract<Command, { type: "playCard" }>).costReductionAbilities ?? [];
    expect(named.map((r) => r.abilityId)).toEqual([RA.ability.ref.id, RB.ability.ref.id]);
    const applied = applyCommand(t.state, found.example, deps);
    if (!applied.ok) throw new Error(applied.error.message);
  });

  it("a form change whose search is cut short: offered unverified, with its cost's sources", () => {
    const t = holding([SHIFT.id], []);
    const found = find(t.state, (e) => e.action.kind === "changeForm");
    if (!found) throw new Error("not offered");
    expect(found.costUnverified).toBe(true);
    expect(found.needsPayment).toBe(true);
    expect(found.formChangeCost).toEqual({ sourceInstanceIds: [t.placed[0]] });
    expect(mustPlayer(t.state, P1).hand).toHaveLength(24);
  });
});
