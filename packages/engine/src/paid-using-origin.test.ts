/**
 * Review of #1204 (P2): the payment-reader probe (`paidUsingTypesHeard`) reads the play's real origin.
 *
 * `cardPaidFor` carries where the card was played from (`playedFromOf`), so a `paidUsing` listener narrowed to a play
 * from the discard pile (`eventIs: { from: "discard" }`) answers only such a play. Pricing must find it as a reader of
 * that play's payment: otherwise a mixed overpayment records no paid set and the event lists every type generated, so
 * an overpaid [energy] would answer "after you pay for an event using a [energy] resource" (RRG 1.8 "Cost", p. 13:
 * overpaid resources "were not paid for that cost"; FFG ruling May 16, 2024 #187: the player chooses which pay).
 * Played with Warzone's shape ("play an Attack event from your discard pile, paying its costs", `punisher-msp`).
 */
import { trait, type AnyCard, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { pricePlay } from "./actions.js";
import { createCtx } from "./ctx.js";
import { mustInstance, mustPlayer } from "./query.js";
import { EMPTY_POOL, paidSetOptionId, type ResourcePool } from "./resources.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubSupport, stubTreachery } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const you = { kind: "controller" } as const;

const WARZONE_ACTION = stubAbility(
  "warzone.action",
  def({
    trigger: { kind: "action" },
    effects: [
      {
        kind: "playFromHand",
        player: you,
        from: "discard",
        costReduction: { kind: "const", value: 0 },
        filter: { categories: ["event"], trait: trait("Attack") },
      },
    ],
  }),
);
const WARZONE = stubSupport({ id: "warzone", cost: 0, abilities: [WARZONE_ACTION.ref] });

/** An Attack event costing 1 that does nothing of note. */
const SHOT_ACTION = stubAbility("shot.action", def({ trigger: { kind: "action" }, effects: [] }));
const SHOT = { ...stubEvent({ id: "shot", cost: 1, abilities: [SHOT_ACTION.ref] }), traits: [trait("Attack")] };

/** "After you pay for an event played from your discard pile using a [energy] resource, place 1 counter here." */
const SALVAGE_RESPONSE = stubAbility(
  "salvage.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: {
        on: "cardPaidFor",
        playerIs: "controller",
        targetIs: { categories: ["event"] },
        eventIs: { from: "discard" },
        paidUsing: "energy",
      },
    },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "salvage", amount: { kind: "const", value: 1 } },
    ],
  }),
);
const SALVAGE = stubSupport({ id: "salvage", cost: 0, abilities: [SALVAGE_RESPONSE.ref] });

/** "You may play the top card of your deck as if it were in your hand" (Magik's line, on a support: `playableTopOfDeck`). */
const PORTAL_CONSTANT = stubAbility(
  "portal.constant",
  def({ trigger: { kind: "constant", playableTopOfDeck: { player: you } }, effects: [] }),
);
const PORTAL = stubSupport({ id: "portal", cost: 0, abilities: [PORTAL_CONSTANT.ref] });
/** The same listener as Salvage, narrowed to a play from the top of the deck. */
const TOP_RESPONSE = stubAbility(
  "top.response",
  def({
    ...SALVAGE_RESPONSE.definition,
    trigger: {
      kind: "response",
      forced: true,
      on: {
        on: "cardPaidFor",
        playerIs: "controller",
        targetIs: { categories: ["event"] },
        eventIs: { from: "deckTop" },
        paidUsing: "energy",
      },
    },
  }),
);
const TOP_WATCH = stubSupport({ id: "top-watch", cost: 0, abilities: [TOP_RESPONSE.ref] });

/** One card generating a [physical] and an [energy] resource: a cost of 1 paid with it overpays by one. */
const DOUBLE = stubEvent({ id: "double-card", cost: 9, resourceIcons: { physical: 1, energy: 1 } });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });

const deps = depsOf(WARZONE_ACTION, SHOT_ACTION, SALVAGE_RESPONSE, PORTAL_CONSTANT, TOP_RESPONSE);
const PLAYER_CARDS = [WARZONE, SHOT, SALVAGE, DOUBLE, PORTAL, TOP_WATCH];
const CARDS: readonly AnyCard[] = [...PLAYER_CARDS, BLANK];
const DECK: readonly CardId[] = PLAYER_CARDS.flatMap((card) => Array.from({ length: 10 }, () => card.id));

/** Hero form, Warzone and the listener in play, a Shot in the discard pile (or in hand) and a double card in hand. */
function start(shotIn: "discard" | "hand") {
  const base = gameAtFirstTurn({ cards: CARDS, deps, deck: DECK, encounter: copiesOf(BLANK.id, 20) });
  const hero: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })),
  };
  const shot = giveCard(hero, P1, SHOT.id);
  const seat = mustPlayer(shot.state, P1);
  const placed: GameState =
    shotIn === "hand"
      ? shot.state
      : {
          ...shot.state,
          players: shot.state.players.map((p) =>
            p.playerId === P1
              ? { ...p, hand: seat.hand.filter((id) => id !== shot.id), discard: [...seat.discard, shot.id] }
              : p,
          ),
        };
  const double = giveCard(placed, P1, DOUBLE.id, [shot.id]);
  const warzone = playerCardIntoPlay(double.state, WARZONE.id);
  const salvage = playerCardIntoPlay(warzone.state, SALVAGE.id);
  return { state: salvage.state, shot: shot.id, double: double.id, warzone: warzone.id, salvage: salvage.id };
}

/** Answers Warzone's payment with the double card and a `choosePaidResources` choice with `paid`; records prompts. */
function picker(double: InstanceId, paid: Partial<ResourcePool>) {
  const asked: string[] = [];
  const pick = (state: GameState): readonly string[] => {
    const choice = state.pendingChoice;
    if (!choice) return [];
    asked.push(choice.prompt.kind);
    if (choice.prompt.kind === "spendResources") return [`hand:${double}`];
    if (choice.prompt.kind === "choosePaidResources") return [paidSetOptionId({ ...EMPTY_POOL, ...paid })];
    return defaultPick(state);
  };
  return { asked, pick };
}

function run(state: GameState, commands: readonly Command[], pick: (state: GameState) => readonly string[]) {
  const driven = driveSession(startSession(state), deps, commands, pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

const useWarzone = (warzone: InstanceId): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: warzone,
  abilityId: WARZONE_ACTION.ref.id,
  payment: [],
});

const paidForEvents = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "triggerEvent" && e.event.kind === "cardPaidFor" ? [e.event] : []));

describe("review of #1204 (P2): a `paidUsing` reader narrowed to the play's origin", () => {
  it("played from the discard pile with [physical] named as paid: the overpaid [energy] does not answer", () => {
    const { state: base, double, warzone, salvage, shot } = start("discard");
    const { asked, pick } = picker(double, { physical: 1 });
    const { state, events } = run(base, [useWarzone(warzone)], pick);
    expect(mustPlayer(state, P1).discard).toContain(shot);
    expect(asked).toContain("choosePaidResources");
    expect(mustInstance(state, salvage).counters["salvage"] ?? 0).toBe(0);
    expect(paidForEvents(events)).toEqual([]);
  });

  it("the same play with [energy] named as paid: the response resolves, and the event carries the origin", () => {
    const { state: base, double, warzone, salvage } = start("discard");
    const { asked, pick } = picker(double, { energy: 1 });
    const { state, events } = run(base, [useWarzone(warzone)], pick);
    expect(asked).toContain("choosePaidResources");
    expect(mustInstance(state, salvage).counters["salvage"]).toBe(1);
    expect(paidForEvents(events)[0]).toMatchObject({ from: "discard", paidTypes: ["energy"] });
  });

  it("the same card played from the hand: the listener cannot answer, so nobody is asked which resources paid", () => {
    const { state: base, double, salvage, shot } = start("hand");
    const { asked, pick } = picker(double, { energy: 1 });
    const play: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: shot,
      payment: [{ fromHand: double }],
      attachToInstanceId: null,
    };
    const { state } = run(base, [play], pick);
    expect(asked).not.toContain("choosePaidResources");
    expect(mustInstance(state, salvage).counters["salvage"] ?? 0).toBe(0);
  });
});

describe("review of #1204: a `paidUsing` reader narrowed to a play under an as-if-in-hand permission", () => {
  /** The portal and the deck-top listener in play, a Shot on top of the deck and a double card in hand. */
  function deckTop() {
    const { state: base, double } = start("hand");
    const portal = playerCardIntoPlay(base, PORTAL.id);
    const watch = playerCardIntoPlay(portal.state, TOP_WATCH.id);
    const seat = mustPlayer(watch.state, P1);
    const shot = seat.hand.find((id) => watch.state.instances[id]?.cardId === SHOT.id)!;
    const state: GameState = {
      ...watch.state,
      players: watch.state.players.map((p) =>
        p.playerId === P1 ? { ...p, hand: seat.hand.filter((id) => id !== shot), deck: [shot, ...seat.deck] } : p,
      ),
    };
    return { state, shot, double, watch: watch.id };
  }
  const playTop = (shot: InstanceId, double: InstanceId): Command => ({
    type: "playCard",
    playerId: P1,
    cardInstanceId: shot,
    payment: [{ fromHand: double }],
    attachToInstanceId: null,
  });

  it("played from the deck top with [physical] named as paid: asked, and the overpaid [energy] does not answer", () => {
    const { state: base, shot, double, watch } = deckTop();
    const { asked, pick } = picker(double, { physical: 1 });
    const { state, events } = run(base, [playTop(shot, double)], pick);
    expect(asked).toContain("choosePaidResources");
    expect(mustInstance(state, watch).counters["salvage"] ?? 0).toBe(0);
    expect(paidForEvents(events)).toEqual([]);
  });

  it("with [energy] named as paid: the response resolves on an event from the deck top, counted as from the hand", () => {
    const { state: base, shot, double, watch } = deckTop();
    const { pick } = picker(double, { energy: 1 });
    const { state, events } = run(base, [playTop(shot, double)], pick);
    expect(mustInstance(state, watch).counters["salvage"]).toBe(1);
    expect(paidForEvents(events)[0]).toMatchObject({ from: "deckTop", countsAsFrom: "hand", paidTypes: ["energy"] });
  });

  it("pricing with no origin given reads it from the card's permission (the window's play): the reader is found", () => {
    const { state, shot, double } = deckTop();
    const priced = pricePlay(createCtx(state, deps), P1, shot, undefined, [{ fromHand: double }], {});
    expect("code" in priced).toBe(false);
    if ("code" in priced) return;
    expect(priced.types?.undeclared?.reads).toEqual([{ types: ["energy"] }]);
  });
});
