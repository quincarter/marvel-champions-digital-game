/**
 * Review of #1204 (P1): the Focus reduction and the paid resources a payment reader sees are one allocation.
 *
 * "(If you pay for a card using only Focus resources, reduce its resource cost by 1.)" (Brainstorming, community pack
 * `brainstorm-dh`): with a non-Focus resource in the payment the Focus ones alone pay the reduced cost, the other is
 * overpaid. Overpaid resources are not "paid for" the cost (RRG v1.8 "Cost" p. 13); the player declares which resources
 * pay and which overpay (FFG ruling May 16, 2024 #187). Taking the reduction is that declaration: a reader of the paid
 * types ("after you pay for an event using a [energy] resource", Neptune's Trident shape, `paidUsing`) must not be
 * offered the non-Focus resource as the paid one, since with it paid the cost would not have been reduced.
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand, replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import { playerId, type InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { EMPTY_POOL, paidSetOptionId, wildTypeOptionId, type ResourcePool } from "./resources.js";
import { createGame } from "./setup.js";
import type { TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands, runCommandsPicking } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, giveCard, HERO, seatIdentities } from "./testing/scenario.js";

const p1 = playerId("p1");
const yourIdentity: TargetRef = { kind: "identityOf", player: { kind: "controller" } };
const copies = (id: CardId, n: number): readonly CardId[] => Array.from({ length: n }, () => id);

const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const QUIET_VILLAIN = stubVillain({ id: "quiet", stages: [{ hp: flat(50), atk: 0, sch: 0 }] });
const LONG_SCHEME = stubMainScheme({
  id: "long",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0) }],
});

/** "After you pay for an event using a [energy] resource, place 1 'deep' counter on your identity" (forced). */
const TRIDENT_RESPONSE = stubAbility("trident.response", {
  trigger: {
    kind: "response",
    forced: true,
    on: { on: "cardPaidFor", playerIs: "controller", targetIs: { categories: ["event"] }, paidUsing: "energy" },
  },
  effects: [{ kind: "addCounters", target: yourIdentity, counterType: "deep", amount: { kind: "const", value: 1 } }],
});
const TRIDENT = stubSupport({ id: "trident", cost: 0, abilities: [TRIDENT_RESPONSE.ref] });

/** A cost-2 event: "If you paid for this card using only Focus resources, place 1 'focus' counter on your identity." */
const PRICEY_ACTION = stubAbility("pricey.action", {
  trigger: { kind: "action" },
  effects: [
    {
      kind: "if",
      condition: { kind: "paidWithOnlyKeyword", keyword: "focus" },
      then: [{ kind: "addCounters", target: yourIdentity, counterType: "focus", amount: { kind: "const", value: 1 } }],
    },
  ],
});
const PRICEY = stubEvent({ id: "pricey", cost: 2, abilities: [PRICEY_ACTION.ref] });

/** The same, and "Spend X resources →" as more of its cost: X 'spent' counters on your identity (`resourcesX`). */
const spentCounters = {
  kind: "addCounters",
  target: yourIdentity,
  counterType: "spent",
  amount: { kind: "var", name: "x" },
} as const;
const SPEND_X_ACTION = stubAbility("spend-x.action", {
  trigger: { kind: "action" },
  cost: { resourcesX: { resource: "any", bind: "x" } },
  effects: [...PRICEY_ACTION.definition.effects, spentCounters],
});
const SPEND_X = stubEvent({ id: "spend-x", cost: 2, abilities: [SPEND_X_ACTION.ref] });
/** Cost 1, and "spend 1 to 3 resources" as more of its cost: that many 'spent' counters (`ResourcesChoice`). */
const CHOSEN_ACTION = stubAbility("chosen.action", {
  trigger: { kind: "action" },
  cost: { resources: { choose: { min: 1, max: 3 } } },
  effects: [...PRICEY_ACTION.definition.effects, { ...spentCounters, amount: { kind: "var", name: "cost.resources" } }],
});
const CHOSEN = stubEvent({ id: "chosen", cost: 1, abilities: [CHOSEN_ACTION.ref] });
const DEAR = stubEvent({ id: "dear", cost: 3, abilities: [PRICEY_ACTION.ref] });

const focus = (id: string, icons: Partial<ResourcePool>) =>
  stubEvent({ id, cost: 9, resourceIcons: icons, keywords: [{ name: "focus" }] });
const FOCUS_MENTAL = focus("focus-mental", { mental: 1 });
const FOCUS_ENERGY = focus("focus-energy", { energy: 1 });
const FOCUS_WILD = focus("focus-wild", { wild: 1 });
const ENERGY = stubEvent({ id: "energy-card", cost: 9, resourceIcons: { energy: 1 } });
const MENTAL = stubEvent({ id: "mental-card", cost: 9, resourceIcons: { mental: 1 } });

const deps: EngineDeps = depsOf(TRIDENT_RESPONSE, PRICEY_ACTION, SPEND_X_ACTION, CHOSEN_ACTION);
const PLAYER_CARDS = [TRIDENT, PRICEY, DEAR, SPEND_X, CHOSEN, FOCUS_MENTAL, FOCUS_ENERGY, FOCUS_WILD, ENERGY, MENTAL];

function game(): GameState {
  const identities = seatIdentities(HERO, 1);
  const result = createGame(
    {
      seed: 4,
      cards: [...DEFAULT_CARDS, QUIET_VILLAIN, LONG_SCHEME, BLANK, ...PLAYER_CARDS, ...identities],
      villainCardId: QUIET_VILLAIN.id,
      mainSchemeCardId: LONG_SCHEME.id,
      encounterDeck: copies(BLANK.id, 16),
      includeIdentitySets: false,
      players: identities.map((identity) => ({
        identityCardId: identity.id,
        deck: [...DEFAULT_DECK, ...PLAYER_CARDS.map((card) => card.id), MENTAL.id, ENERGY.id],
      })),
    },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  return runCommands(result.state, deps).state;
}

interface Options {
  /** `playCard.keywordAllocation`. */
  readonly allocation?: "reduced" | "full";
  /** `playCard.costSelection.resources`: the size named for a chosen-size cost. */
  readonly size?: number;
}

const playCard = (id: InstanceId, payment: readonly InstanceId[] = [], options: Options = {}): Command => ({
  type: "playCard",
  playerId: p1,
  cardInstanceId: id,
  payment: payment.map((fromHand) => ({ fromHand })),
  attachToInstanceId: null,
  ...(options.allocation ? { keywordAllocation: options.allocation } : {}),
  ...(options.size !== undefined ? { costSelection: { resources: options.size } } : {}),
});

/** Trident in play, `card` and one card of each of `payWith` in hand: the play command, and the state to apply it to. */
function setUp(card: CardId, payWith: readonly CardId[], options: Options = {}) {
  const trident = giveCard(game(), p1, TRIDENT.id);
  let state = runCommands(trident.state, deps, playCard(trident.id)).state;
  const played = giveCard(state, p1, card);
  state = played.state;
  const payment: InstanceId[] = [];
  for (const resource of payWith) {
    const given = giveCard(state, p1, resource, [played.id, ...payment]);
    state = given.state;
    payment.push(given.id);
  }
  return { state, payment, command: playCard(played.id, payment, options) };
}

/** The message the engine refuses the play with (undefined if it accepts it). */
function refusal(card: CardId, payWith: readonly CardId[], options: Options): string | undefined {
  const { state, command } = setUp(card, payWith, options);
  const result = applyCommand(state, command, deps);
  return result.ok ? undefined : result.error.message;
}

/**
 * Trident in play, then `card` played paid for with one card of each of `payWith`. A `choosePaidResources` choice is
 * answered with `paid` (else its first option), a wild declared as `wildAs`; the prompts asked are recorded. The log
 * replays to the same state.
 */
function play(
  card: CardId,
  payWith: readonly CardId[],
  answers: { readonly paid?: Partial<ResourcePool>; readonly wildAs?: "energy" | "mental" } & Options = {},
) {
  const { state, payment, command } = setUp(card, payWith, answers);
  const asked: string[] = [];
  const pick = (current: GameState): readonly string[] => {
    const choice = current.pendingChoice;
    if (!choice) return [];
    asked.push(choice.prompt.kind);
    if (choice.prompt.kind === "choosePaidResources" && answers.paid) {
      const wanted = paidSetOptionId({ ...EMPTY_POOL, ...answers.paid });
      if (choice.options.some((option) => option.optionId === wanted)) return [wanted];
    }
    if (choice.prompt.kind === "declareWildTypes" && answers.wildAs) return [wildTypeOptionId(0, answers.wildAs)];
    return choice.options[0] ? [choice.options[0].optionId] : [];
  };
  const { state: after, events, session } = runCommandsPicking(state, deps, pick, command);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(after);
  const identity = mustInstance(after, mustPlayer(after, p1).identity.instanceId);
  return {
    asked,
    events,
    deep: identity.counters["deep"] ?? 0,
    focused: identity.counters["focus"] ?? 0,
    spent: identity.counters["spent"] ?? 0,
    discarded: payment.every((id) => mustPlayer(after, p1).discard.includes(id)),
  };
}

const paidForEvents = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "triggerEvent" && e.event.kind === "cardPaidFor" ? [e] : []));

describe("review of #1204 (P1): the Focus reduction fixes which resources were paid", () => {
  it("Focus [mental] + plain [energy] for a cost of 2: the Focus one pays the reduced cost, the [energy] is overpaid", () => {
    // Asked to name [energy] as paid, the player is not offered it: no prompt at all, one paid set.
    const { asked, events, deep, focused, discarded } = play(PRICEY.id, [FOCUS_MENTAL.id, ENERGY.id], {
      paid: { energy: 1 },
    });
    expect(discarded).toBe(true);
    expect(asked).not.toContain("choosePaidResources");
    expect(focused).toBe(1);
    expect(deep).toBe(0);
    expect(paidForEvents(events)).toEqual([]);
  });

  it("Focus [energy] + plain [mental]: the Focus [energy] paid, so the reader hears it with the reduction", () => {
    const { asked, events, deep, focused } = play(PRICEY.id, [FOCUS_ENERGY.id, MENTAL.id], { paid: { mental: 1 } });
    expect(asked).not.toContain("choosePaidResources");
    expect(focused).toBe(1);
    expect(deep).toBe(1);
    expect(paidForEvents(events)[0]?.event).toMatchObject({ kind: "cardPaidFor", paidTypes: ["energy"] });
  });

  it("the Focus part too small for the reduced cost: everything pays the full cost, [energy] included, not only Focus", () => {
    const { deep, focused } = play(DEAR.id, [FOCUS_MENTAL.id, ENERGY.id, MENTAL.id]);
    expect(focused).toBe(0);
    expect(deep).toBe(1);
  });

  it("a Focus [wild] + plain [energy]: only the wild is declared, and only it can be the paid [energy]", () => {
    const asEnergy = play(PRICEY.id, [FOCUS_WILD.id, ENERGY.id], { wildAs: "energy" });
    expect(asEnergy.asked).toContain("declareWildTypes");
    expect(asEnergy.asked).not.toContain("choosePaidResources");
    expect(asEnergy.focused).toBe(1);
    expect(asEnergy.deep).toBe(1);

    const asMental = play(PRICEY.id, [FOCUS_WILD.id, ENERGY.id], { wildAs: "mental", paid: { energy: 1 } });
    expect(asMental.asked).toContain("declareWildTypes");
    expect(asMental.asked).not.toContain("choosePaidResources");
    expect(asMental.focused).toBe(1);
    expect(asMental.deep).toBe(0);
  });

  it("the payment's vars read the same allocation: one paid, the [energy] overpaid, one card paid", () => {
    const { events } = play(PRICEY.id, [FOCUS_MENTAL.id, ENERGY.id]);
    const played = events.find((e) => e.type === "triggerEvent" && e.event.kind === "cardPlayed");
    const payment = played?.type === "triggerEvent" && played.event.kind === "cardPlayed" ? played.event.payment : {};
    expect(payment).toMatchObject({
      "paid.total": 2,
      "paid.count": 1,
      "paid.as.mental": 1,
      "overpaid.total": 1,
      "overpaid.energy": 1,
      "overpaid.mental": 0,
      // Only the Focus card paid (`paid.cards`); the plain [energy] card was overpaid.
      "paid.cards.event": 1,
      "paid.onlyKeyword.focus": 1,
    });
    expect(payment).not.toHaveProperty("paid.as.energy");
  });
});

describe("review of #1204: the player may decline the Focus reduction and pay the full cost with everything", () => {
  it("Focus [mental] + plain [energy], `full` named: both pay the cost of 2, the [energy] was paid, not only Focus", () => {
    const { asked, events, deep, focused, discarded } = play(PRICEY.id, [FOCUS_MENTAL.id, ENERGY.id], {
      allocation: "full",
    });
    expect(discarded).toBe(true);
    expect(asked).not.toContain("choosePaidResources");
    expect(focused).toBe(0);
    expect(deep).toBe(1);
    expect(paidForEvents(events)[0]?.event).toMatchObject({ paidTypes: ["mental", "energy"] });
  });

  it("the same payment, `reduced` named: as by default, the Focus [mental] pays the reduced cost", () => {
    const { focused, deep } = play(PRICEY.id, [FOCUS_MENTAL.id, ENERGY.id], { allocation: "reduced" });
    expect(focused).toBe(1);
    expect(deep).toBe(0);
  });

  it("an allocation that is not legal for the payment is refused", () => {
    // One Focus resource cannot pay the full cost of 2.
    expect(refusal(PRICEY.id, [FOCUS_MENTAL.id], { allocation: "full" })).toMatch(/every resource/);
    // Two plain resources earn no reduction.
    expect(refusal(PRICEY.id, [MENTAL.id, ENERGY.id], { allocation: "reduced" })).toMatch(/no keyword cost reduction/);
    // The Focus part too small for the reduced cost: it earns no reduction at all.
    expect(refusal(DEAR.id, [FOCUS_MENTAL.id, ENERGY.id, MENTAL.id], { allocation: "reduced" })).toMatch(
      /no keyword cost reduction/,
    );
  });

  it("spend X: 1 Focus + 3 plain for a cost of 2 + X counts every resource the player added toward X by default", () => {
    const byDefault = play(SPEND_X.id, [FOCUS_MENTAL.id, ENERGY.id, MENTAL.id, MENTAL.id]);
    expect(byDefault.focused).toBe(0);
    expect(byDefault.spent).toBe(2);
    // Declared the Focus way: the Focus resource pays the reduced cost of 1, X is 0 and the rest is overpaid.
    const reduced = play(SPEND_X.id, [FOCUS_MENTAL.id, ENERGY.id, MENTAL.id, MENTAL.id], { allocation: "reduced" });
    expect(reduced.focused).toBe(1);
    expect(reduced.spent).toBe(0);
  });

  it("a chosen size of 2 the Focus resources cannot cover: the full allocation pays it; `reduced` is refused", () => {
    const named = play(CHOSEN.id, [FOCUS_MENTAL.id, ENERGY.id, MENTAL.id], { size: 2 });
    expect(named.focused).toBe(0);
    expect(named.spent).toBe(2);
    expect(refusal(CHOSEN.id, [FOCUS_MENTAL.id, ENERGY.id, MENTAL.id], { size: 2, allocation: "reduced" })).toMatch(
      /spend|payment is/,
    );
    // With two Focus resources, the reduced allocation (cost 0 + 2 chosen) is legal and taken by default.
    const focusOnly = play(CHOSEN.id, [FOCUS_MENTAL.id, FOCUS_ENERGY.id, MENTAL.id], { size: 2 });
    expect(focusOnly.focused).toBe(1);
    expect(focusOnly.spent).toBe(2);
  });
});
