/**
 * Issue #1230: `EventPattern.paidAmountOf` and `ValueSpec eventPaidAmount`, read on `cardPaidFor`. Synthetic cards
 * shaped like community pack `ff-campaign-cards-dh`'s Find Invisible Components ("Alter-Ego Response: After you spend
 * X [mental] resources on an upgrade, place X item counters here.").
 *
 * Sources: RRG 1.8 "Initiating Abilities" (p. 24): costs are paid at step 5, and a response "may be initiated
 * immediately after that triggering condition becomes true". "Wild Resource" (p. 48): a wild is used as the type its
 * player specifies. "Cost" (p. 13): overpaid resources "were not paid for that cost"; FFG ruling May 16, 2024 (#187):
 * the player chooses which resources pay. FAQ "Unstoppable Force (#6)" (p. 60): a cost of 0 takes nothing.
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import { playerId, type InstanceId } from "./ids.js";
import { mustInstance } from "./query.js";
import { createGame } from "./setup.js";
import type { GameState } from "./state.js";
import { EMPTY_POOL, paidSetOptionId, wildTypeOptionId, type ResourcePool } from "./resources.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands, runCommandsPicking } from "./testing/drive.js";
import {
  stubEvent,
  stubMainScheme,
  stubResource,
  stubSupport,
  stubTreachery,
  stubUpgrade,
  stubVillain,
} from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, giveCard, HERO, seatIdentities } from "./testing/scenario.js";

const p1 = playerId("p1");
const copies = (id: CardId, n: number): readonly CardId[] => Array.from({ length: n }, () => id);

const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const QUIET_VILLAIN = stubVillain({ id: "quiet", stages: [{ hp: flat(50), atk: 0, sch: 0 }] });
const LONG_SCHEME = stubMainScheme({
  id: "long",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0) }],
});

/**
 * "After you spend X [mental] resources on an upgrade, place X item counters here": what
 * `response(on.youPaidFor(query("upgrade"), { amountOf: "mental" }), addCounters(self, "item", eventPaidAmount("mental")))`
 * compiles to, forced so the driver uses it.
 */
const COMPONENTS_RESPONSE = stubAbility("components.response", {
  trigger: {
    kind: "response",
    forced: true,
    on: { on: "cardPaidFor", playerIs: "controller", targetIs: { categories: ["upgrade"] }, paidAmountOf: "mental" },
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
const COMPONENTS = stubSupport({ id: "components", cost: 0, abilities: [COMPONENTS_RESPONSE.ref] });

const GIZMO = stubUpgrade({ id: "gizmo", cost: 1 });
const BIG_GIZMO = stubUpgrade({ id: "big-gizmo", cost: 3 });
const FREE_GIZMO = stubUpgrade({ id: "free-gizmo", cost: 0 });
const GADGET = stubSupport({ id: "gadget", cost: 1 });
const TRICK = stubEvent({ id: "trick", cost: 1 });

const MENTAL = stubEvent({ id: "mental-card", cost: 9, resourceIcons: { mental: 1 } });
const PHYSICAL = stubEvent({ id: "physical-card", cost: 9, resourceIcons: { physical: 1 } });
const ENERGY = stubEvent({ id: "energy-card", cost: 9, resourceIcons: { energy: 1 } });
const WILD = stubEvent({ id: "wild-card", cost: 9, resourceIcons: { wild: 1 } });
/** A resource card printing two [mental] icons: it generates 2 [mental] resources. */
const DOUBLE_MENTAL = stubResource({ id: "double-mental", icons: 0, produces: { mental: 2 } });
/** One card generating a [mental] and an [energy] resource: a cost of 1 paid with it overpays by one. */
const MIXED = stubEvent({ id: "mixed-card", cost: 9, resourceIcons: { mental: 1, energy: 1 } });

const deps: EngineDeps = depsOf(COMPONENTS_RESPONSE);
const PLAYER_CARDS = [
  COMPONENTS,
  GIZMO,
  BIG_GIZMO,
  FREE_GIZMO,
  GADGET,
  TRICK,
  MENTAL,
  PHYSICAL,
  ENERGY,
  WILD,
  DOUBLE_MENTAL,
  MIXED,
];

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

/**
 * Puts Components into play, then plays `card` paid for with one card of each of `payWith`, answering choices with
 * `pick` (the driver's default when absent); the log replays to the same state.
 */
function play(card: CardId, payWith: readonly CardId[], pick?: (state: GameState) => readonly string[]) {
  let state = game();
  const components = giveCard(state, p1, COMPONENTS.id);
  state = runCommands(components.state, deps, playCard(components.id)).state;
  const played = giveCard(state, p1, card);
  state = played.state;
  const payment: InstanceId[] = [];
  for (const resource of payWith) {
    const given = giveCard(state, p1, resource, [played.id, ...payment]);
    state = given.state;
    payment.push(given.id);
  }
  const command = playCard(played.id, payment);
  const {
    state: after,
    events,
    session,
  } = pick ? runCommandsPicking(state, deps, pick, command) : runCommands(state, deps, command);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(after);
  const items = mustInstance(after, components.id).counters["item"] ?? 0;
  return { state: after, events, items, playedId: played.id };
}

/** Answers `choosePaidResources` with `paid` and `declareWildTypes` with `wildAs`; records which prompts were asked. */
const picking = (answers: { paid?: Partial<ResourcePool>; wildAs?: "mental" | "physical" | "wild" }) => {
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
  return { asked, pick };
};

const paidForEvents = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "triggerEvent" && e.event.kind === "cardPaidFor" ? [e] : []));

describe("issue #1230: `paidAmountOf` and `eventPaidAmount`", () => {
  it("an upgrade paid with 1 [mental] resource: X is 1", () => {
    const { events, items, playedId } = play(GIZMO.id, [MENTAL.id]);
    expect(items).toBe(1);
    expect(paidForEvents(events)[0]?.event).toMatchObject({
      kind: "cardPaidFor",
      instanceId: playedId,
      paidTypes: ["mental"],
      paidAmounts: { mental: 1 },
    });
  });

  it("a resource card printing two [mental] icons generates 2 [mental] resources: X counts resources, not cards", () => {
    const { items } = play(BIG_GIZMO.id, [DOUBLE_MENTAL.id, MENTAL.id]);
    expect(items).toBe(3);
  });

  it("a mixed payment counts only its [mental] resources", () => {
    const { events, items } = play(BIG_GIZMO.id, [MENTAL.id, PHYSICAL.id, ENERGY.id]);
    expect(items).toBe(1);
    expect(paidForEvents(events)[0]?.event).toMatchObject({
      paidAmounts: { mental: 1, physical: 1, energy: 1 },
    });
  });

  it("X = 0: an upgrade paid with no [mental] resource is not answered, so not even pushed", () => {
    const { events, items } = play(GIZMO.id, [PHYSICAL.id]);
    expect(items).toBe(0);
    expect(paidForEvents(events)).toEqual([]);
  });

  it("a cost of 0 overpaid with [mental] paid nothing for the upgrade", () => {
    const { events, items } = play(FREE_GIZMO.id, [MENTAL.id]);
    expect(items).toBe(0);
    expect(paidForEvents(events)).toEqual([]);
  });

  it("an event or a support paid with [mental] is not an upgrade: not answered", () => {
    expect(play(TRICK.id, [MENTAL.id]).items).toBe(0);
    expect(play(GADGET.id, [MENTAL.id]).items).toBe(0);
  });

  describe("a wild counts only as the type its player declares (RRG 1.8 'Wild Resource', p. 48)", () => {
    it("declared [mental]: X is 1", () => {
      const { asked, pick } = picking({ wildAs: "mental" });
      const { items } = play(GIZMO.id, [WILD.id], pick);
      expect(asked).toContain("declareWildTypes");
      expect(items).toBe(1);
    });

    it("declared [physical] or left a wild: no [mental] resource was spent", () => {
      for (const wildAs of ["physical", "wild"] as const) {
        const { asked, pick } = picking({ wildAs });
        const { events, items } = play(GIZMO.id, [WILD.id], pick);
        expect(asked).toContain("declareWildTypes");
        expect(items).toBe(0);
        expect(paidForEvents(events)).toEqual([]);
      }
    });

    it("a wild beside a [mental] resource for a cost of 2 is still asked: it changes X", () => {
      const { asked, pick } = picking({ wildAs: "mental" });
      const { items } = play(BIG_GIZMO.id, [WILD.id, MENTAL.id, PHYSICAL.id], pick);
      expect(asked).toContain("declareWildTypes");
      expect(items).toBe(2);
    });
  });

  describe("overpaid: only the resources that paid count (RRG 1.8 'Cost', p. 13)", () => {
    it("a [mental]+[energy] card for a cost of 1, [energy] named as paid: the [mental] was overpaid, no response", () => {
      const { asked, pick } = picking({ paid: { energy: 1 } });
      const { events, items } = play(GIZMO.id, [MIXED.id], pick);
      expect(asked).toContain("choosePaidResources");
      expect(items).toBe(0);
      expect(paidForEvents(events)).toEqual([]);
    });

    it("the same payment with [mental] named as paid: X is 1", () => {
      const { asked, pick } = picking({ paid: { mental: 1 } });
      const { items } = play(GIZMO.id, [MIXED.id], pick);
      expect(asked).toContain("choosePaidResources");
      expect(items).toBe(1);
    });
  });

  it("without a `paidAmountOf` listener nobody is asked about the payment", () => {
    const asked: string[] = [];
    let state = game();
    const played = giveCard(state, p1, GIZMO.id);
    const wild = giveCard(played.state, p1, WILD.id, [played.id]);
    state = runCommandsPicking(
      wild.state,
      deps,
      (s) => {
        if (s.pendingChoice) asked.push(s.pendingChoice.prompt.kind);
        return s.pendingChoice?.options[0] ? [s.pendingChoice.options[0].optionId] : [];
      },
      playCard(played.id, [wild.id]),
    ).state;
    expect(asked).toEqual([]);
  });
});
