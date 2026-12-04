/**
 * The Focus keyword (community pack `brainstorm-dh`; issue #1169), proven with synthetic cards:
 *
 * - "Cards in your hand with the Tactic trait gain Focus." (Brainstorming): a keyword grant to hand cards
 *   (`TargetQuery.inHandOf`).
 * - "(If you pay for a card using only Focus resources, reduce its resource cost by 1.)": a Focus resource is one from
 *   a card with Focus; a play paid only with them costs 1 less (`pricePlay`), and `Predicate paidWithOnlyKeyword` reads
 *   the same payment.
 * - "Alter-Ego Action: Spend 3 Focus resources → discard this obligation." (Strained Relationships):
 *   `AbilityCost.resourcesWithKeyword`, refused with any other source and offered by `legalActions` only when the
 *   Focus sources can pay it.
 *
 * Not an FFG keyword: the reminder text is its only definition (`keyword-resources.ts`).
 */

import { flat, trait, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand } from "./engine.js";
import { playerId, type InstanceId } from "./ids.js";
import { hasKeyword } from "./keywords.js";
import { legalActions } from "./legal.js";
import { mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import { createGame } from "./setup.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubTreachery, stubUpgrade, stubVillain } from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, giveCard, HERO, seatIdentities } from "./testing/scenario.js";

const p1 = playerId("p1");
const TACTIC = trait("TACTIC");
const copies = (id: CardId, n: number): readonly CardId[] => Array.from({ length: n }, () => id);

const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const QUIET_VILLAIN = stubVillain({ id: "quiet", stages: [{ hp: flat(50), atk: 0, sch: 0 }] });
const LONG_SCHEME = stubMainScheme({
  id: "long",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0) }],
});

/** A card printed with Focus, and a plain one: one [mental] resource each. */
const FOCUS_CARD = stubEvent({
  id: "focus-card",
  cost: 9,
  resourceIcons: { mental: 1 },
  keywords: [{ name: "focus" }],
});
const PLAIN_CARD = stubEvent({ id: "plain-card", cost: 9, resourceIcons: { mental: 1 } });
/** A Tactic card with one [wild] resource, which gains Focus in hand while Brainstorming is in play. */
const TACTIC_CARD = stubUpgrade({ id: "tactic-card", traits: [TACTIC], cost: 0, resources: 1 });

const GRANT = stubAbility("brainstorming.constant", {
  trigger: {
    kind: "constant",
    keywordGrants: [{ keyword: { name: "focus" }, target: { trait: TACTIC, inHandOf: { kind: "controller" } } }],
  },
  effects: [],
});
const BRAINSTORMING = stubUpgrade({ id: "brainstorming", cost: 0, abilities: [GRANT.ref] });

/** A cost-2 event: "If you paid for this card using only Focus resources, draw 1 card." */
const PRICEY_ACTION = stubAbility("pricey.action", {
  trigger: { kind: "action" },
  effects: [
    {
      kind: "if",
      condition: { kind: "paidWithOnlyKeyword", keyword: "focus" },
      then: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
    },
  ],
});
const PRICEY = stubEvent({ id: "pricey", cost: 2, abilities: [PRICEY_ACTION.ref] });
const CHEAP = stubEvent({ id: "cheap", cost: 1, abilities: [PRICEY_ACTION.ref] });
const DEAR = stubEvent({ id: "dear", cost: 3, abilities: [PRICEY_ACTION.ref] });

/** "Action: Spend 2 Focus resources → draw 1 card." */
const SPEND_ACTION = stubAbility("spender.action", {
  trigger: { kind: "action" },
  cost: { resources: 2, resourcesWithKeyword: "focus" },
  effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
});
const SPENDER = stubUpgrade({ id: "spender", cost: 0, abilities: [SPEND_ACTION.ref] });

const deps: EngineDeps = depsOf(GRANT, PRICEY_ACTION, SPEND_ACTION);
const PLAYER_CARDS = [FOCUS_CARD, PLAIN_CARD, TACTIC_CARD, BRAINSTORMING, PRICEY, CHEAP, DEAR, SPENDER];
const PLAYER_DECK = [...PLAYER_CARDS.map((c) => c.id), FOCUS_CARD.id, PLAIN_CARD.id, TACTIC_CARD.id];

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
        deck: [...DEFAULT_DECK, ...PLAYER_DECK],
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

/** `cards` given to p1's hand, in order, each a fresh copy. */
function withHand(state: GameState, ...cards: readonly CardId[]): { state: GameState; ids: InstanceId[] } {
  let current = state;
  const ids: InstanceId[] = [];
  for (const card of cards) {
    const given = giveCard(current, p1, card, ids);
    current = given.state;
    ids.push(given.id);
  }
  return { state: current, ids };
}

/** Plays `card` paid with `payWith`: the error message, or the hand size afterward. */
function play(
  card: CardId,
  payWith: readonly CardId[],
  setup: (state: GameState) => GameState = (s) => s,
): { readonly error?: string; readonly handBefore: number; readonly handAfter?: number } {
  const given = withHand(setup(game()), card, ...payWith);
  const [cardId, ...payment] = given.ids;
  const handBefore = mustPlayer(given.state, p1).hand.length;
  const result = applyCommand(given.state, playCard(cardId!, payment), deps);
  if (!result.ok) return { error: result.error.message, handBefore };
  const settled = runCommands(result.state, deps).state;
  return { handBefore, handAfter: mustPlayer(settled, p1).hand.length };
}

const inPlay = (state: GameState, card: CardId): GameState => {
  const given = giveCard(state, p1, card);
  return runCommands(given.state, deps, playCard(given.id)).state;
};

describe("Focus: a card paid for with only Focus resources costs 1 less", () => {
  it("one Focus resource pays a cost of 2, and the payment reads as only Focus (the card draws 1)", () => {
    const { error, handBefore, handAfter } = play(PRICEY.id, [FOCUS_CARD.id]);
    expect(error).toBeUndefined();
    // The event and the Focus card left the hand; `paidWithOnlyKeyword` drew 1.
    expect(handAfter).toBe(handBefore - 2 + 1);
  });

  it("one plain resource does not: the cost stays 2", () => {
    expect(play(PRICEY.id, [PLAIN_CARD.id]).error).toMatch(/Needs 2/);
  });

  it("a Focus and a plain resource: the Focus one pays the reduced cost and the plain one is overpaid (still only Focus)", () => {
    // Overpaid resources are not "paid for" the cost (RRG v1.8 "Cost" p. 13; FFG ruling May 16, 2024 #187).
    const { error, handBefore, handAfter } = play(PRICEY.id, [FOCUS_CARD.id, PLAIN_CARD.id]);
    expect(error).toBeUndefined();
    expect(handAfter).toBe(handBefore - 3 + 1);
  });

  it("two plain resources pay the full cost: not only Focus (no draw)", () => {
    const { error, handBefore, handAfter } = play(PRICEY.id, [PLAIN_CARD.id, PLAIN_CARD.id]);
    expect(error).toBeUndefined();
    expect(handAfter).toBe(handBefore - 3);
  });

  it("a Focus part too small for the reduced cost: the plain ones pay too, so the full cost is due and it is not only Focus", () => {
    const { error, handBefore, handAfter } = play(DEAR.id, [FOCUS_CARD.id, PLAIN_CARD.id, PLAIN_CARD.id]);
    expect(error).toBeUndefined();
    expect(handAfter).toBe(handBefore - 4);
    expect(play(DEAR.id, [FOCUS_CARD.id, PLAIN_CARD.id]).error).toMatch(/Needs 3/);
  });

  it("a cost of 1 still needs a Focus resource spent: nothing paid is not paid with only Focus", () => {
    expect(play(CHEAP.id, []).error).toMatch(/Needs 1/);
    const { error, handBefore, handAfter } = play(CHEAP.id, [FOCUS_CARD.id]);
    expect(error).toBeUndefined();
    expect(handAfter).toBe(handBefore - 2 + 1);
  });
});

describe("gaining Focus in hand (Brainstorming: `inHandOf`)", () => {
  it("a Tactic card in hand has Focus while Brainstorming is in play, and pays a cost of 2 alone", () => {
    const state = inPlay(game(), BRAINSTORMING.id);
    const tactic = giveCard(state, p1, TACTIC_CARD.id);
    expect(hasKeyword(tactic.state, tactic.id, "focus", deps)).toBe(true);
    const without = giveCard(game(), p1, TACTIC_CARD.id);
    expect(hasKeyword(without.state, without.id, "focus", deps)).toBe(false);
    const { error, handBefore, handAfter } = play(PRICEY.id, [TACTIC_CARD.id], (s) => inPlay(s, BRAINSTORMING.id));
    expect(error).toBeUndefined();
    expect(handAfter).toBe(handBefore - 2 + 1);
  });

  it("a Tactic card in play does not have Focus: the grant is to cards in hand only", () => {
    const state = inPlay(inPlay(game(), BRAINSTORMING.id), TACTIC_CARD.id);
    const tactic = cardsInPlay(state).find((id) => state.instances[id]?.cardId === TACTIC_CARD.id);
    expect(tactic).toBeDefined();
    expect(hasKeyword(state, tactic!, "focus", deps)).toBe(false);
  });
});

describe("Spend N Focus resources → (`resourcesWithKeyword`)", () => {
  const useSpender = (state: GameState, spenderId: InstanceId, payment: readonly InstanceId[]): Command => ({
    type: "useAbility",
    playerId: p1,
    cardInstanceId: spenderId,
    abilityId: SPEND_ACTION.ref.id,
    payment: payment.map((fromHand) => ({ fromHand })),
  });
  const spenderIn = (state: GameState): InstanceId =>
    cardsInPlay(state).find((id) => state.instances[id]?.cardId === SPENDER.id)!;

  it("paid with two Focus resources it resolves; a plain resource among them is refused", () => {
    const base = inPlay(game(), SPENDER.id);
    const given = withHand(base, FOCUS_CARD.id, FOCUS_CARD.id, PLAIN_CARD.id);
    const [focusA, focusB, plain] = given.ids;
    const spender = spenderIn(given.state);
    const mixed = applyCommand(given.state, useSpender(given.state, spender, [focusA!, plain!]), deps);
    expect(mixed.ok).toBe(false);
    if (!mixed.ok) expect(mixed.error.message).toMatch(/only focus resources/);
    const paid = applyCommand(given.state, useSpender(given.state, spender, [focusA!, focusB!]), deps);
    expect(paid.ok).toBe(true);
    // A plain resource the Focus ones do not need is overpaid, not spent on the cost.
    const overpaid = applyCommand(given.state, useSpender(given.state, spender, [focusA!, focusB!, plain!]), deps);
    expect(overpaid.ok).toBe(true);
  });

  it("legalActions offers it, paying with Focus sources only, when they can pay; otherwise not", () => {
    const find = (state: GameState) => {
      const actions = legalActions(state, p1, deps);
      if (actions.kind !== "turn") throw new Error(`not p1's turn: ${actions.kind}`);
      const matches = (ref: { kind: string; abilityId?: string }) =>
        ref.kind === "useAbility" && ref.abilityId === SPEND_ACTION.ref.id;
      return {
        legal: actions.legal.find((entry) => matches(entry.action as never)),
        illegal: actions.illegal.find((entry) => matches(entry.action as never)),
      };
    };
    const base = inPlay(game(), SPENDER.id);
    const two = withHand(base, FOCUS_CARD.id, FOCUS_CARD.id);
    const offered = find(two.state).legal;
    expect(offered).toBeDefined();
    const example = offered!.example as Command & { type: "useAbility" };
    expect(example.payment.map((p) => ("fromHand" in p ? p.fromHand : null)).sort()).toEqual([...two.ids].sort());

    const one = withHand(base, FOCUS_CARD.id);
    expect(find(one.state).legal).toBeUndefined();
    expect(find(one.state).illegal).toBeDefined();
  });
});
