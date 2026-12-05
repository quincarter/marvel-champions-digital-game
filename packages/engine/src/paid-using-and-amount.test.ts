/**
 * Issue #1230 (Codex finding on the payment-reader probe): a `cardPaidFor` listener that requires both a type paid
 * (`EventPattern.paidUsing`) and an amount of a type (`paidAmountOf`) is a reader of the payment, so a wild that could
 * change what it reads is declared and an overpayment's paid set is chosen. Synthetic: "After you pay for an upgrade
 * using an [energy] resource, place 1 item counter here for each [mental] resource spent on it."
 *
 * Sources: RRG 1.8 "Wild Resource" (p. 48): a wild is used as the type its player specifies. "Cost" (p. 13): overpaid
 * resources "were not paid for that cost"; FFG ruling May 16, 2024 (#187): the player chooses which resources pay.
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay } from "./engine.js";
import { playerId, type InstanceId } from "./ids.js";
import { mustInstance } from "./query.js";
import { createGame } from "./setup.js";
import type { GameState } from "./state.js";
import { EMPTY_POOL, paidSetOptionId, wildTypeOptionId, type ResourcePool } from "./resources.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands, runCommandsPicking } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubSupport, stubTreachery, stubUpgrade, stubVillain } from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, giveCard, HERO, seatIdentities } from "./testing/scenario.js";

const p1 = playerId("p1");

const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const QUIET_VILLAIN = stubVillain({ id: "quiet", stages: [{ hp: flat(50), atk: 0, sch: 0 }] });
const LONG_SCHEME = stubMainScheme({
  id: "long",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0) }],
});

const BOTH_RESPONSE = stubAbility("both.response", {
  trigger: {
    kind: "response",
    forced: true,
    on: {
      on: "cardPaidFor",
      playerIs: "controller",
      targetIs: { categories: ["upgrade"] },
      paidUsing: "energy",
      paidAmountOf: "mental",
    },
  },
  effects: [
    {
      kind: "addCounters",
      target: { kind: "self" },
      counterType: "item",
      amount: { kind: "eventPaidAmount", type: "mental" },
    },
  ],
});
const BOTH = stubSupport({ id: "both", cost: 0, abilities: [BOTH_RESPONSE.ref] });

const PAIR_GIZMO = stubUpgrade({ id: "pair-gizmo", cost: 2 });
const MENTAL = stubEvent({ id: "mental-card", cost: 9, resourceIcons: { mental: 1 } });
const PHYSICAL = stubEvent({ id: "physical-card", cost: 9, resourceIcons: { physical: 1 } });
const ENERGY = stubEvent({ id: "energy-card", cost: 9, resourceIcons: { energy: 1 } });
const WILD = stubEvent({ id: "wild-card", cost: 9, resourceIcons: { wild: 1 } });
/** One card generating a [mental] and an [energy] resource. */
const MIXED = stubEvent({ id: "mixed-card", cost: 9, resourceIcons: { mental: 1, energy: 1 } });

const deps: EngineDeps = depsOf(BOTH_RESPONSE);
const PLAYER_CARDS = [BOTH, PAIR_GIZMO, MENTAL, PHYSICAL, ENERGY, WILD, MIXED];

function game(): GameState {
  const identities = seatIdentities(HERO, 1);
  const result = createGame(
    {
      seed: 4,
      cards: [...DEFAULT_CARDS, QUIET_VILLAIN, LONG_SCHEME, BLANK, ...PLAYER_CARDS, ...identities],
      villainCardId: QUIET_VILLAIN.id,
      mainSchemeCardId: LONG_SCHEME.id,
      encounterDeck: Array.from({ length: 16 }, () => BLANK.id),
      includeIdentitySets: false,
      players: identities.map((identity) => ({
        identityCardId: identity.id,
        deck: [...DEFAULT_DECK, ...PLAYER_CARDS.map((card) => card.id)],
      })),
    },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  return runCommands(result.state, deps).state;
}

const playCard = (id: InstanceId, payment: readonly InstanceId[] = []): Command => ({
  type: "playCard",
  playerId: p1,
  cardInstanceId: id,
  payment: payment.map((fromHand) => ({ fromHand })),
  attachToInstanceId: null,
});

/** Puts the listener into play, then plays the cost-2 upgrade paid with `payWith`; returns the prompts and counters. */
function play(payWith: readonly CardId[], answers: { paid?: Partial<ResourcePool>; wildAs?: "mental" | "physical" }) {
  const asked: string[] = [];
  const pick = (state: GameState): readonly string[] => {
    const choice = state.pendingChoice;
    if (!choice) return [];
    asked.push(choice.prompt.kind);
    if (choice.prompt.kind === "choosePaidResources" && answers.paid) {
      return [paidSetOptionId({ ...EMPTY_POOL, ...answers.paid })];
    }
    if (choice.prompt.kind === "declareWildTypes" && answers.wildAs) return [wildTypeOptionId(0, answers.wildAs)];
    return choice.options[0] ? [choice.options[0].optionId] : [];
  };
  let state = game();
  const listener = giveCard(state, p1, BOTH.id);
  state = runCommands(listener.state, deps, playCard(listener.id)).state;
  const played = giveCard(state, p1, PAIR_GIZMO.id);
  state = played.state;
  const payment: InstanceId[] = [];
  for (const resource of payWith) {
    const given = giveCard(state, p1, resource, [played.id, ...payment]);
    state = given.state;
    payment.push(given.id);
  }
  const { state: after, session } = runCommandsPicking(state, deps, pick, playCard(played.id, payment));
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(after);
  return { asked, items: mustInstance(after, listener.id).counters["item"] ?? 0 };
}

describe("issue #1230: a listener requiring both `paidUsing` and `paidAmountOf` reads the payment", () => {
  it("a wild beside an [energy] resource is declared: as [mental] it answers, as [physical] it does not", () => {
    const asMental = play([WILD.id, ENERGY.id], { wildAs: "mental" });
    expect(asMental.asked).toContain("declareWildTypes");
    expect(asMental.items).toBe(1);
    const asPhysical = play([WILD.id, ENERGY.id], { wildAs: "physical" });
    expect(asPhysical.asked).toContain("declareWildTypes");
    expect(asPhysical.items).toBe(0);
  });

  it("an overpayment's paid set is the player's: [mental]+[energy] paid answers, [energy]+[physical] does not", () => {
    const both = play([MIXED.id, PHYSICAL.id], { paid: { mental: 1, energy: 1 } });
    expect(both.asked).toContain("choosePaidResources");
    expect(both.items).toBe(1);
    const noMental = play([MIXED.id, PHYSICAL.id], { paid: { energy: 1, physical: 1 } });
    expect(noMental.asked).toContain("choosePaidResources");
    expect(noMental.items).toBe(0);
  });
});
