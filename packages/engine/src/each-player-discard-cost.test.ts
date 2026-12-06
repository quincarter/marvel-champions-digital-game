/**
 * `AbilityCost.eachPlayer.discardFromHand` (#1218): "Hero Action: Each hero discards 2 cards from hand → discard this
 * card." (Atlantis, community pack `ff-namor-dh`), with synthetic cards. Each player picks their own cards: named up
 * front in `costChoices["cost.eachPlayer.discard"]`, or, without them, each asked by the engine as the cost is paid (a
 * `chooseCostCards` choice that player makes; #1218 review), on a player's turn and in a trigger window alike.
 *
 * Sources: RRG 1.8 "Cost" (p. 13): several costs are paid simultaneously; (p. 14): "A player cannot pay the original
 * cost or any of the additional costs individually; if they cannot pay for all of the costs at once, then they do not
 * pay any of the costs".
 */

import type { CardId } from "@mc/content";
import { describe, expect, it, vi } from "vitest";
import type { AbilityCost, AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command, CostChoices } from "./commands.js";
import { addsToNoWallet, EACH_PLAYER_DISCARD_SLOT, eachPlayerDiscardWitnesses } from "./each-player-cost.js";
import { applyCommand, replay, sessionApply, startSession, type GameSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { firstLegalTrial, legalActions, narrowLegalAction, type LegalAction } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubResource, stubSideScheme, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { giveCard, giveCards, TREACHERY } from "./testing/scenario.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import { copiesOf, encounterCardInVillainArea, gameAtFirstTurn, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

/** "Hero Action: Each hero discards 2 cards from hand → discard this card." */
const ATLANTIS_ACTION = stubAbility("atlantis.action", {
  trigger: { kind: "action" },
  cost: { eachPlayer: { discardFromHand: 2 } } satisfies AbilityCost,
  effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
});
const ATLANTIS = stubSupport({ id: "atlantis", cost: 0, abilities: [ATLANTIS_ACTION.ref] });
/** "Action: Discard 1 card from your hand and each player discards 1 card from hand → discard this card." */
const BOTH_ACTION = stubAbility("both.action", {
  trigger: { kind: "action" },
  cost: { discardFromHand: { min: 1, max: 1 }, eachPlayer: { discardFromHand: 1 } } satisfies AbilityCost,
  effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
});
const BOTH = stubSupport({ id: "both", cost: 0, abilities: [BOTH_ACTION.ref] });
/** Atlantis as printed: "Each hero discards 2 cards from hand →", only players in hero form (`heroesOnly`). */
const HEROES_ACTION = stubAbility("heroes.action", {
  trigger: { kind: "action" },
  cost: { eachPlayer: { discardFromHand: 2, heroesOnly: true } } satisfies AbilityCost,
  effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
});
const HEROES = stubSupport({ id: "heroes", cost: 0, abilities: [HEROES_ACTION.ref] });

/** "Action: Each hero exhausts → [nothing]" and "Action: Each hero takes 1 damage → [nothing]" (`heroesOnly`). */
const HERO_EXHAUST_ACTION = stubAbility("heroExhaust.action", {
  trigger: { kind: "action" },
  cost: { eachPlayer: { exhaustIdentity: true, heroesOnly: true } } satisfies AbilityCost,
  effects: [],
});
const HERO_EXHAUST = stubSupport({ id: "heroExhaust", cost: 0, abilities: [HERO_EXHAUST_ACTION.ref] });
const HERO_DAMAGE_ACTION = stubAbility("heroDamage.action", {
  trigger: { kind: "action" },
  cost: { eachPlayer: { damageSelf: 1, heroesOnly: true } } satisfies AbilityCost,
  effects: [],
});
const HERO_DAMAGE = stubSupport({ id: "heroDamage", cost: 0, abilities: [HERO_DAMAGE_ACTION.ref] });

/**
 * "Action: [nothing]." beside "Forced Response: After you use this card's action, each player discards 1 card from
 * hand → place 1 charge counter here." The P2 regression of the #1218 review: a forced response's each-player discard,
 * paid in a trigger window with no picks named.
 */
const PING_ACTION = stubAbility("ping.action", {
  trigger: { kind: "action" },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "ping", amount: { kind: "const", value: 1 } },
  ],
});
const PING_FORCED = stubAbility("ping.forced", {
  trigger: {
    kind: "response",
    forced: true,
    on: { on: "abilityResolved", eventIs: { abilityId: PING_ACTION.ref.id } },
  },
  cost: { eachPlayer: { discardFromHand: 1 } },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "charge", amount: { kind: "const", value: 1 } },
  ],
} satisfies AbilityDefinition);
const PING = stubSupport({ id: "ping", cost: 0, abilities: [PING_ACTION.ref, PING_FORCED.ref] });

const charge = (target: TargetRef): EffectSpec => ({
  kind: "addCounters",
  target,
  counterType: "charge",
  amount: { kind: "const", value: 1 },
});
/** "Response: After you use this card's action, each player discards 1 card from hand → place 1 charge counter here." */
const PONG_ACTION = stubAbility("pong.action", {
  trigger: { kind: "action" },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "pong", amount: { kind: "const", value: 1 } },
  ],
});
const PONG_OPTIONAL = stubAbility("pong.optional", {
  trigger: {
    kind: "response",
    forced: false,
    on: { on: "abilityResolved", eventIs: { abilityId: PONG_ACTION.ref.id } },
  },
  cost: { eachPlayer: { discardFromHand: 1 } },
  effects: [charge({ kind: "self" })],
} satisfies AbilityDefinition);
const PONG = stubSupport({ id: "pong", cost: 0, abilities: [PONG_ACTION.ref, PONG_OPTIONAL.ref] });
/** An event in hand: "Response: After [Beep]'s action resolves, each player discards 1 card from hand → place 1 charge
 * counter on [Beep]." */
const BEEP_ACTION = stubAbility("beep.action", {
  trigger: { kind: "action" },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "beep", amount: { kind: "const", value: 1 } },
  ],
});
const BEEP = stubSupport({ id: "beep", cost: 0, abilities: [BEEP_ACTION.ref] });
const ZAP_RESPONSE = stubAbility("zap.response", {
  trigger: {
    kind: "response",
    forced: false,
    on: { on: "abilityResolved", eventIs: { abilityId: BEEP_ACTION.ref.id } },
  },
  cost: { eachPlayer: { discardFromHand: 1 } },
  effects: [charge({ kind: "eventSource" })],
} satisfies AbilityDefinition);
const ZAP = stubEvent({ id: "zap", cost: 0, abilities: [ZAP_RESPONSE.ref] });
/** An action event: "Hero Action: Each player discards 1 card from hand → draw 1 card." */
const BLAST_ACTION = stubAbility("blast.action", {
  trigger: { kind: "action" },
  cost: { eachPlayer: { discardFromHand: 1 } },
  effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
} satisfies AbilityDefinition);
const BLAST = stubEvent({ id: "blast", cost: 0, abilities: [BLAST_ACTION.ref] });
/**
 * "Action: Take 1 damage and each player discards 1 card from hand → place 1 charge counter here", beside P2's "Forced
 * Response: After damage is dealt, discard your hand": the damage is a cost step above the each-player discard, so P2's
 * hand is gone by the time the discard is paid.
 */
const SPEND_ACTION = stubAbility("spend.action", {
  trigger: { kind: "action" },
  cost: { damageSelf: 1, eachPlayer: { discardFromHand: 1 } },
  effects: [charge({ kind: "self" })],
} satisfies AbilityDefinition);
const SPEND = stubSupport({ id: "spend", cost: 0, abilities: [SPEND_ACTION.ref] });
const SHRED_FORCED = stubAbility("shred.forced", {
  trigger: { kind: "response", forced: true, on: { on: "dealDamage" } },
  effects: [{ kind: "discardFromHand", player: { kind: "controller" }, amount: { kind: "const", value: 99 } }],
} satisfies AbilityDefinition);
const SHRED = stubSupport({ id: "shred", cost: 0, abilities: [SHRED_FORCED.ref] });

const deps: EngineDeps = depsOf(
  ATLANTIS_ACTION,
  BOTH_ACTION,
  HEROES_ACTION,
  HERO_EXHAUST_ACTION,
  HERO_DAMAGE_ACTION,
  PING_ACTION,
  PING_FORCED,
  PONG_ACTION,
  PONG_OPTIONAL,
  BEEP_ACTION,
  ZAP_RESPONSE,
  BLAST_ACTION,
  SPEND_ACTION,
  SHRED_FORCED,
);
const CARDS = [ATLANTIS, BOTH, HEROES, HERO_EXHAUST, HERO_DAMAGE, PING, PONG, BEEP, ZAP, BLAST, SPEND, SHRED];

function table(players: 1 | 2, card = ATLANTIS) {
  const start = gameAtFirstTurn({ players, cards: CARDS, deps, deck: CARDS.map((c) => c.id) });
  const put = playerCardIntoPlay(start, card.id);
  return { state: put.state, card: put.id };
}
const handOf = (state: GameState, player: PlayerId): readonly InstanceId[] => mustPlayer(state, player).hand;
/** Test surgery: `player` keeps only their first `keep` hand cards; the rest go to their discard pile. */
const trimHand = (state: GameState, player: PlayerId, keep: number): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.playerId === player ? { ...p, hand: p.hand.slice(0, keep), discard: [...p.discard, ...p.hand.slice(keep)] } : p,
  ),
});
/** Test surgery: `player`'s identity is in alter-ego form and every other player's in hero form. */
const alterEgo = (state: GameState, player: PlayerId): GameState => ({
  ...state,
  players: state.players.map((p) => ({
    ...p,
    identity: { ...p.identity, form: p.playerId === player ? "alterEgo" : "hero" },
  })),
});
const use = (card: InstanceId, abilityId: string, costChoices?: CostChoices): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: abilityId as never,
  payment: [],
  ...(costChoices ? { costChoices } : {}),
});
function offered(state: GameState, card: InstanceId) {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
  return actions.legal.find((entry) => entry.action.kind === "useAbility" && entry.action.instanceId === card);
}

describe("`AbilityCost.eachPlayer.discardFromHand`: each player discards from their own hand (#1218)", () => {
  it("two players: each discards the 2 cards they chose before the effect, then the card is discarded; replays", () => {
    const t = table(2);
    expect(handOf(t.state, P1).length).toBeGreaterThan(2);
    expect(handOf(t.state, P2).length).toBeGreaterThan(2);
    expect(offered(t.state, t.card)).toBeDefined();
    // Not the first cards of each hand (the engine's default), to show the players' own picks are what is discarded:
    // P1's named up front with the command, P2's answered by P2 (`answerEach` picks a hand's last cards).
    const mine = handOf(t.state, P1).slice(-2);
    const theirs = handOf(t.state, P2).slice(-2);
    const command = use(t.card, ATLANTIS_ACTION.ref.id, { [EACH_PLAYER_DISCARD_SLOT]: mine });
    const { session, events, asked } = answerEach(startSession(t.state), command);
    expect(asked).toEqual([P2]);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
    const state = session.state;
    for (const [player, picked] of [
      [P1, mine],
      [P2, theirs],
    ] as const) {
      expect(handOf(state, player).length).toBe(handOf(t.state, player).length - 2);
      for (const id of picked) {
        expect(handOf(state, player)).not.toContain(id);
        expect(mustPlayer(state, player).discard).toContain(id);
      }
    }
    expect(cardsInPlay(state)).not.toContain(t.card);
    // Discarded as a cost, in player order, before the ability's effect resolves.
    const discarded = events.flatMap((e, i) => (e.type === "cardDiscardedFromHand" ? [[e, i] as const] : []));
    expect(discarded.map(([e]) => e.instanceId)).toEqual([...mine, ...theirs]);
    const resolvedAt = events.findIndex((e) => e.type === "abilityResolved");
    expect(discarded.every(([, i]) => i < resolvedAt)).toBe(true);
  });

  it("legalActions' example names no player's picks, and is accepted: the engine asks each player", () => {
    const t = table(2);
    const legal = offered(t.state, t.card);
    if (!legal || !("example" in legal) || !legal.example) throw new Error("no example command");
    expect((legal.example as { costChoices?: CostChoices }).costChoices?.[EACH_PLAYER_DISCARD_SLOT]).toBeUndefined();
    const result = applyCommand(t.state, legal.example, deps);
    expect(result.ok && result.state.pendingChoice?.playerId).toBe(P1);
  });

  it("a player with fewer than 2 cards in hand: not offered, refused naming them, and nobody discards", () => {
    const t = table(2);
    const state = trimHand(t.state, P2, 1);
    expect(offered(state, t.card)).toBeUndefined();
    const refused = applyCommand(state, use(t.card, ATLANTIS_ACTION.ref.id), deps);
    expect(refused.ok).toBe(false);
    if (refused.ok) throw new Error("unreachable");
    expect(refused.error.code).toBe("card_not_in_zone");
  });

  it("refuses picks that are not exactly 2 from each player's own hand", () => {
    const t = table(2);
    const p1 = handOf(t.state, P1);
    const p2 = handOf(t.state, P2);
    const bad: readonly (readonly InstanceId[])[] = [
      [p1[0]!, p1[1]!, p1[2]!, p2[0]!], // three of one hand, one of the other
      [p1[0]!, p1[1]!, p2[0]!], // one short
      [p1[0]!, p1[0]!, p2[0]!, p2[1]!], // a card twice
      [p1[0]!, p1[1]!, p2[0]!, t.card], // a card not in a hand
    ];
    for (const picks of bad) {
      const refused = applyCommand(
        t.state,
        use(t.card, ATLANTIS_ACTION.ref.id, { [EACH_PLAYER_DISCARD_SLOT]: picks }),
        deps,
      );
      expect(refused.ok).toBe(false);
    }
    // Several candidates and no picks: the choice is each player's, so the engine asks them rather than refusing.
    const asked = applyCommand(t.state, use(t.card, ATLANTIS_ACTION.ref.id), deps);
    expect(asked.ok && asked.state.pendingChoice?.prompt.kind).toBe("chooseCostCards");
  });

  it("with exactly 2 cards in every hand the picks are forced and may be omitted", () => {
    const t = table(2);
    const state = trimHand(trimHand(t.state, P1, 2), P2, 2);
    const after = driveSession(startSession(state), deps, [use(t.card, ATLANTIS_ACTION.ref.id)]).session.state;
    expect(handOf(after, P1)).toEqual([]);
    expect(handOf(after, P2)).toEqual([]);
  });

  it("solo: the one player discards 2", () => {
    const t = table(1);
    const picks = handOf(t.state, P1).slice(0, 2);
    const after = driveSession(startSession(t.state), deps, [
      use(t.card, ATLANTIS_ACTION.ref.id, { [EACH_PLAYER_DISCARD_SLOT]: picks }),
    ]).session.state;
    expect(handOf(after, P1).length).toBe(handOf(t.state, P1).length - 2);
  });

  it("beside the cost's own hand discard: one card cannot pay both parts", () => {
    const t = table(2, BOTH);
    const [own, other] = handOf(t.state, P1);
    const theirs = handOf(t.state, P2)[0]!;
    const twice = use(t.card, BOTH_ACTION.ref.id, { discard: [own!], [EACH_PLAYER_DISCARD_SLOT]: [own!, theirs] });
    expect(applyCommand(t.state, twice, deps).ok).toBe(false);
    const apart = use(t.card, BOTH_ACTION.ref.id, { discard: [own!], [EACH_PLAYER_DISCARD_SLOT]: [other!] });
    const paid = answerEach(startSession(t.state), apart);
    expect(paid.asked).toEqual([P2]);
    expect(mustPlayer(paid.session.state, P1).discard).toEqual(expect.arrayContaining([own!, other!]));
    // A hand of exactly one card cannot pay both: not offered.
    expect(offered(trimHand(t.state, P1, 1), t.card)).toBeUndefined();
  });
});

describe('`eachPlayer.heroesOnly`: "each hero" means players in hero form (#1218 rules)', () => {
  // "Each hero" = players whose identity is in hero form only; alter-ego players neither pay nor block the cost (RRG
  // v1.8 "Form, Change Form" p. 20; "Identity" p. 22).
  it("an alter-ego player with an empty hand does not block it; the hero discards 2", () => {
    const t = table(2, HEROES);
    const state = trimHand(alterEgo(t.state, P2), P2, 0);
    expect(offered(state, t.card)).toBeDefined();
    const picks = handOf(state, P1).slice(0, 2);
    const after = driveSession(startSession(state), deps, [
      use(t.card, HEROES_ACTION.ref.id, { [EACH_PLAYER_DISCARD_SLOT]: picks }),
    ]).session.state;
    expect(handOf(after, P1).length).toBe(handOf(state, P1).length - 2);
    expect(cardsInPlay(after)).not.toContain(t.card);
  });

  it("an alter-ego player is not asked to discard: their hand is untouched, and their cards are no pick", () => {
    const t = table(2, HEROES);
    const state = alterEgo(t.state, P2);
    const legal = offered(state, t.card);
    if (!legal || !("example" in legal) || !legal.example) throw new Error("no example command");
    const { session, asked } = answerEach(startSession(state), legal.example);
    expect(asked).toEqual([P1]);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
    expect(handOf(session.state, P2)).toEqual(handOf(state, P2));
    expect(handOf(session.state, P1).length).toBe(handOf(state, P1).length - 2);
    // Naming one of their cards is refused.
    const theirs = [...handOf(state, P1).slice(0, 2), handOf(state, P2)[0]!];
    expect(
      applyCommand(state, use(t.card, HEROES_ACTION.ref.id, { [EACH_PLAYER_DISCARD_SLOT]: theirs }), deps).ok,
    ).toBe(false);
  });

  it("without heroesOnly every player pays: an alter-ego player with an empty hand blocks it", () => {
    const t = table(2);
    const state = trimHand(alterEgo(t.state, P2), P2, 0);
    expect(offered(state, t.card)).toBeUndefined();
  });
});

describe("`eachPlayer.heroesOnly` narrows the exhaust and the damage too (#1218 review)", () => {
  const identityOf = (state: GameState, player: PlayerId) =>
    mustInstance(state, mustPlayer(state, player).identity.instanceId);
  const patchIdentity = (state: GameState, player: PlayerId, patch: { exhausted?: boolean; tough?: number }) => {
    const id = mustPlayer(state, player).identity.instanceId;
    const instance = mustInstance(state, id);
    return {
      ...state,
      instances: {
        ...state.instances,
        [id]: {
          ...instance,
          ...(patch.exhausted === undefined ? {} : { exhausted: patch.exhausted }),
          statuses: { ...instance.statuses, ...(patch.tough === undefined ? {} : { tough: patch.tough }) },
        },
      },
    };
  };
  function payWith(state: GameState, card: InstanceId, abilityId: string) {
    const { session, events } = driveSession(startSession(state), deps, [use(card, abilityId)]);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
    return { state: session.state, events };
  }

  it("an alter-ego player already exhausted does not block an each-hero exhaust, and stays exhausted", () => {
    const t = table(2, HERO_EXHAUST);
    const state = patchIdentity(alterEgo(t.state, P2), P2, { exhausted: true });
    expect(offered(state, t.card)).toBeDefined();
    const after = payWith(state, t.card, HERO_EXHAUST_ACTION.ref.id).state;
    expect(identityOf(after, P1).exhausted).toBe(true);
    expect(identityOf(after, P2).exhausted).toBe(true);
  });

  it("an alter-ego player takes no damage from an each-hero damage cost; the settled amount counts heroes only", () => {
    const t = table(2, HERO_DAMAGE);
    const state = alterEgo(t.state, P2);
    const { state: after, events } = payWith(state, t.card, HERO_DAMAGE_ACTION.ref.id);
    expect(identityOf(after, P1).damage).toBe(1);
    expect(identityOf(after, P2).damage).toBe(0);
    expect(events).toContainEqual(
      expect.objectContaining({ type: "costDamageSettled", amount: 1, taken: 1, paid: true }),
    );
  });

  it("an alter-ego player holding a tough status card does not block an each-hero damage cost, and keeps it", () => {
    const t = table(2, HERO_DAMAGE);
    const state = patchIdentity(alterEgo(t.state, P2), P2, { tough: 1 });
    expect(offered(state, t.card)).toBeDefined();
    const after = payWith(state, t.card, HERO_DAMAGE_ACTION.ref.id).state;
    expect(identityOf(after, P2).statuses.tough).toBe(1);
    expect(identityOf(after, P1).damage).toBe(1);
  });
});

/**
 * Applies `command`, then answers every pending choice through the session, each by the player it names: an each-player
 * discard question with that player's last cards (not the engine's first ones), anything else with `defaultPick`'s
 * first option. Returns the session and the players asked an each-player discard question, in order.
 */
function answerEach(session: GameSession, command: Command) {
  const asked: PlayerId[] = [];
  const events: GameEvent[] = [];
  const apply = (current: GameSession, next: Command): GameSession => {
    const result = sessionApply(current, next, deps);
    if (!result.ok) throw new Error(`${next.type} rejected: ${result.error.message}`);
    events.push(...result.events);
    return result.session;
  };
  let current = apply(session, command);
  for (let guard = 0; current.state.pendingChoice; guard++) {
    if (guard > 20) throw new Error("choices did not settle");
    const choice = current.state.pendingChoice;
    const own = choice.prompt.kind === "chooseCostCards" && choice.prompt.slot === EACH_PLAYER_DISCARD_SLOT;
    if (own) {
      asked.push(choice.playerId);
      // Every option is a card in the asked player's own hand.
      const hand = handOf(current.state, choice.playerId);
      expect(choice.options.every((o) => hand.includes(o.optionId as InstanceId))).toBe(true);
    }
    // An optional interrupt or response (or a hand event) offered is used: every one offered is picked.
    const selectedOptionIds = own
      ? choice.options.slice(-choice.minSelections).map((o) => o.optionId)
      : choice.prompt.kind === "chooseTriggers"
        ? choice.options.map((o) => o.optionId)
        : choice.options.slice(0, Math.max(choice.minSelections, 0)).map((o) => o.optionId);
    current = apply(current, {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds,
    });
  }
  return { session: current, asked, events };
}

describe("the engine asks each player for their own each-player discard (#1218 review)", () => {
  it("an action with no picks named: each player chooses in player order, then all discard and the effect resolves", () => {
    const t = table(2);
    const before1 = handOf(t.state, P1);
    const before2 = handOf(t.state, P2);
    const first = applyCommand(t.state, use(t.card, ATLANTIS_ACTION.ref.id), deps);
    if (!first.ok) throw new Error(first.error.message);
    // P1 is asked first, for their own cards; nothing is discarded while the players choose.
    const choice = first.state.pendingChoice;
    expect(choice?.playerId).toBe(P1);
    expect(choice?.prompt).toEqual({
      kind: "chooseCostCards",
      instanceId: t.card,
      abilityId: ATLANTIS_ACTION.ref.id,
      slot: EACH_PLAYER_DISCARD_SLOT,
      mode: "discardFromHand",
    });
    expect(choice?.minSelections).toBe(2);
    expect(choice?.maxSelections).toBe(2);
    expect(handOf(first.state, P1)).toEqual(before1);
    // Another player cannot answer it.
    const wrong = applyCommand(
      first.state,
      { type: "resolveChoice", playerId: P2, choiceId: choice!.choiceId, selectedOptionIds: before1.slice(-2) },
      deps,
    );
    expect(wrong.ok).toBe(false);

    const { session, asked } = answerEach(startSession(t.state), use(t.card, ATLANTIS_ACTION.ref.id));
    expect(asked).toEqual([P1, P2]);
    const state = session.state;
    for (const [player, hand] of [
      [P1, before1],
      [P2, before2],
    ] as const) {
      expect(handOf(state, player)).toEqual(hand.slice(0, -2));
      for (const id of hand.slice(-2)) expect(mustPlayer(state, player).discard).toContain(id);
    }
    expect(cardsInPlay(state)).not.toContain(t.card);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
  });

  it("a player with no real choice is not asked: their cards go with the others' picks", () => {
    const t = table(2);
    const state = trimHand(t.state, P2, 2);
    const theirs = handOf(state, P2);
    const { session, asked } = answerEach(startSession(state), use(t.card, ATLANTIS_ACTION.ref.id));
    expect(asked).toEqual([P1]);
    expect(handOf(session.state, P2)).toEqual([]);
    for (const id of theirs) expect(mustPlayer(session.state, P2).discard).toContain(id);
    expect(cardsInPlay(session.state)).not.toContain(t.card);
  });

  it("heroesOnly: an alter-ego player is skipped, the hero asked", () => {
    const t = table(2, HEROES);
    const state = alterEgo(t.state, P1);
    const { session, asked } = answerEach(startSession(state), use(t.card, HEROES_ACTION.ref.id));
    expect(asked).toEqual([P2]);
    expect(handOf(session.state, P1)).toEqual(handOf(state, P1));
    expect(handOf(session.state, P2)).toEqual(handOf(state, P2).slice(0, -2));
  });

  it("a forced response with the cost in a trigger window: each player chooses, then the effect resolves", () => {
    const t = table(2, PING);
    const before1 = handOf(t.state, P1);
    const before2 = handOf(t.state, P2);
    const { session, asked } = answerEach(startSession(t.state), use(t.card, PING_ACTION.ref.id));
    expect(asked).toEqual([P1, P2]);
    expect(handOf(session.state, P1)).toEqual(before1.slice(0, -1));
    expect(handOf(session.state, P2)).toEqual(before2.slice(0, -1));
    expect(mustInstance(session.state, t.card).counters.charge).toBe(1);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
  });

  it("the command's player may name their own picks up front: only the others are asked, with the same result", () => {
    const t = table(2);
    const mine = handOf(t.state, P1).slice(-2);
    const named = answerEach(
      startSession(t.state),
      use(t.card, ATLANTIS_ACTION.ref.id, { [EACH_PLAYER_DISCARD_SLOT]: mine }),
    );
    expect(named.asked).toEqual([P2]);
    const all = answerEach(startSession(t.state), use(t.card, ATLANTIS_ACTION.ref.id));
    expect(all.asked).toEqual([P1, P2]);
    expect(handOf(named.session.state, P1)).toEqual(handOf(all.session.state, P1));
    expect(handOf(named.session.state, P2)).toEqual(handOf(all.session.state, P2));
  });

  it("naming another player's cards up front is refused while that player has a choice, allowed for a forced hand", () => {
    const t = table(2);
    const mine = handOf(t.state, P1).slice(-2);
    const theirs = handOf(t.state, P2).slice(-2);
    for (const picks of [theirs, [...mine, ...theirs]]) {
      const refused = applyCommand(
        t.state,
        use(t.card, ATLANTIS_ACTION.ref.id, { [EACH_PLAYER_DISCARD_SLOT]: picks }),
        deps,
      );
      expect(refused.ok).toBe(false);
      if (refused.ok) throw new Error("unreachable");
      expect(refused.error.code).toBe("invalid_choice");
    }
    // P2 holds exactly 2: nothing to choose, so naming them changes nothing and is accepted without a question.
    const forced = trimHand(t.state, P2, 2);
    const both = [...mine, ...handOf(forced, P2)];
    const accepted = applyCommand(
      forced,
      use(t.card, ATLANTIS_ACTION.ref.id, { [EACH_PLAYER_DISCARD_SLOT]: both }),
      deps,
    );
    expect(accepted.ok && accepted.state.pendingChoice).toBeNull();
    if (!accepted.ok) throw new Error("unreachable");
    expect(handOf(accepted.state, P2)).toEqual([]);
  });
});

describe("the asked each-player discard in other windows and plays (#1218 review)", () => {
  it("an optional response with the cost: used, each player chooses, then the effect resolves", () => {
    const t = table(2, PONG);
    const before1 = handOf(t.state, P1);
    const before2 = handOf(t.state, P2);
    const { session, asked } = answerEach(startSession(t.state), use(t.card, PONG_ACTION.ref.id));
    expect(asked).toEqual([P1, P2]);
    expect(handOf(session.state, P1)).toEqual(before1.slice(0, -1));
    expect(handOf(session.state, P2)).toEqual(before2.slice(0, -1));
    expect(mustInstance(session.state, t.card).counters.charge).toBe(1);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
  });

  it("a response event played from hand: the prompt names the event's triggered ability; each chooses; it resolves", () => {
    const t = table(2, BEEP);
    const given = giveCard(t.state, P1, ZAP.id);
    const before1 = handOf(given.state, P1).filter((id) => id !== given.id);
    const before2 = handOf(given.state, P2);
    const { session, asked, events } = answerEach(startSession(given.state), use(t.card, BEEP_ACTION.ref.id));
    expect(asked).toEqual([P1, P2]);
    const prompts = events.flatMap((e) =>
      e.type === "choiceRequested" && e.choice.prompt.kind === "chooseCostCards" ? [e.choice.prompt] : [],
    );
    expect(prompts.map((prompt) => prompt.kind === "chooseCostCards" && prompt.abilityId)).toEqual([
      ZAP_RESPONSE.ref.id,
      ZAP_RESPONSE.ref.id,
    ]);
    // The event itself is no candidate: it was played.
    expect(handOf(session.state, P1)).toEqual(before1.slice(0, -1));
    expect(handOf(session.state, P2)).toEqual(before2.slice(0, -1));
    expect(mustInstance(session.state, t.card).counters.charge).toBe(1);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
  });

  it("an action event played with the cost: each player chooses, then the event resolves", () => {
    const t = table(2);
    const given = giveCard(t.state, P1, BLAST.id);
    const before2 = handOf(given.state, P2);
    const play: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: given.id,
      payment: [],
      attachToInstanceId: null,
    };
    const { session, asked, events } = answerEach(startSession(given.state), play);
    expect(asked).toEqual([P1, P2]);
    expect(handOf(session.state, P2)).toEqual(before2.slice(0, -1));
    expect(mustPlayer(session.state, P1).discard).toContain(given.id);
    // Paid, so the draw resolved: P1 lost the event and 1 discard, and drew 1.
    expect(handOf(session.state, P1).length).toBe(handOf(given.state, P1).length - 1);
    expect(events.some((e) => e.type === "cardDrawn")).toBe(true);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
  });

  it("not paid: a cost step above it empties a payer's hand, so nobody discards and the effect does not resolve", () => {
    const t = table(2, SPEND);
    const shred = playerCardIntoPlay(t.state, SHRED.id, P2);
    const state = shred.state;
    const before1 = handOf(state, P1);
    const { session, asked } = answerEach(startSession(state), use(t.card, SPEND_ACTION.ref.id));
    // P1 is asked and answers; P2's hand was discarded by the forced response to the cost damage, so P2 cannot pay.
    expect(asked).toEqual([P1]);
    expect(handOf(session.state, P2)).toEqual([]);
    expect(handOf(session.state, P1)).toEqual(before1);
    expect(mustInstance(session.state, t.card).counters.charge ?? 0).toBe(0);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
  });
});

describe("legalActions finds a discard pick that leaves the resources the cost needs (#1218 review)", () => {
  /** "Action: Spend a [mental] and an [energy] resource and each player discards 1 card from hand → [nothing]." */
  const TYPED_ACTION = stubAbility("typed.action", {
    trigger: { kind: "action" },
    cost: { resources: { mental: 1, energy: 1 }, eachPlayer: { discardFromHand: 1 } } satisfies AbilityCost,
    effects: [],
  });
  const TYPED = stubSupport({ id: "typed", cost: 0, abilities: [TYPED_ACTION.ref] });
  /** An event costing 2: "Hero Action: Each player discards 1 card from hand → draw 1 card." */
  const PRICED = stubEvent({ id: "priced", cost: 2, abilities: [BLAST_ACTION.ref] });
  const MENTAL = stubResource({ id: "mental", icons: 0, produces: { mental: 1 } });
  const ENERGY = stubResource({ id: "energy", icons: 0, produces: { energy: 1 } });
  /** The default deck's resource card: 1 wild resource. */
  const WILD = "res";
  /** A card with no resource on it (`ATLANTIS` prints none), to be the discard. */
  const BLANK = ATLANTIS.id;
  /** "Action: Spend a [physical], a [mental] and an [energy] resource and each player discards 3 cards → [nothing]." */
  const TRIPLE_ACTION = stubAbility("triple.action", {
    trigger: { kind: "action" },
    cost: {
      resources: { physical: 1, mental: 1, energy: 1 },
      eachPlayer: { discardFromHand: 3 },
    } satisfies AbilityCost,
    effects: [],
  });
  const TRIPLE = stubSupport({ id: "triple", cost: 0, abilities: [TRIPLE_ACTION.ref] });
  const PHYSICAL = stubResource({ id: "physical", icons: 0, produces: { physical: 1 } });
  /** A card with no resource and no ability, dealt 7 times. */
  const PLAIN = stubSupport({ id: "plain", cost: 0 });
  /** "Action: Either spend a [mental] or spend an [energy] resource, and each player discards 1 card → [nothing]." */
  const EITHER_ACTION = stubAbility("either.action", {
    trigger: { kind: "action" },
    cost: {
      either: [{ resources: { mental: 1 } }, { resources: { energy: 1 } }],
      eachPlayer: { discardFromHand: 1 },
    } satisfies AbilityCost,
    effects: [],
  });
  const EITHER = stubSupport({ id: "either", cost: 0, abilities: [EITHER_ACTION.ref] });
  /** "Action: Spend 1 Focus resource and each player discards 1 card from hand → [nothing]." */
  const FOCUSED_ACTION = stubAbility("focused.action", {
    trigger: { kind: "action" },
    cost: { resources: 1, resourcesWithKeyword: "focus", eachPlayer: { discardFromHand: 1 } } satisfies AbilityCost,
    effects: [],
  });
  const FOCUSED = stubSupport({ id: "focused", cost: 0, abilities: [FOCUSED_ACTION.ref] });
  /** One [energy] each, one printed with Focus: the same printed resources, but only one pays a Focus cost. */
  const FOCUS_CARD = stubEvent({
    id: "focus-card",
    cost: 9,
    resourceIcons: { energy: 1 },
    keywords: [{ name: "focus" }],
  });
  const ENERGY_CARD = stubEvent({ id: "energy-card", cost: 9, resourceIcons: { energy: 1 } });
  /** "While paying costs on attached card, any player may help pay those costs." (`costsPayableByAnyPlayer`) */
  const HELP_RULE = stubAbility("help.constant", {
    trigger: { kind: "constant", rules: [{ kind: "costsPayableByAnyPlayer", card: { hostOfSelf: true } }] },
    effects: [],
  } satisfies AbilityDefinition);
  const HELP = stubUpgrade({ id: "help", cost: 0, abilities: [HELP_RULE.ref] });
  /** A side scheme: "Action: Spend a [mental] resource and each player discards 1 card from hand → [nothing]." */
  const HELPED_ACTION = stubAbility("helped.action", {
    trigger: { kind: "action" },
    cost: { resources: { mental: 1 }, eachPlayer: { discardFromHand: 1 } } satisfies AbilityCost,
    effects: [],
  });
  const HELPED = stubSideScheme({ id: "helped", startingThreat: 3, boostIcons: 0, abilities: [HELPED_ACTION.ref] });
  const own = [TYPED, PRICED, MENTAL, ENERGY, TRIPLE, PHYSICAL, PLAIN, EITHER, HELP, FOCUSED, FOCUS_CARD, ENERGY_CARD];
  const allDeps: EngineDeps = {
    ...deps,
    abilities: {
      ...deps.abilities,
      ...depsOf(TYPED_ACTION, TRIPLE_ACTION, EITHER_ACTION, HELP_RULE, HELPED_ACTION, FOCUSED_ACTION).abilities,
    },
  };
  /** Test surgery: `player` holds exactly `ids`, in that order; the rest of their hand goes to their discard pile. */
  const withHand = (state: GameState, player: PlayerId, ids: readonly InstanceId[]): GameState => ({
    ...state,
    players: state.players.map((p) =>
      p.playerId === player
        ? { ...p, hand: [...ids], discard: [...p.discard, ...p.hand.filter((id) => !ids.includes(id))] }
        : p,
    ),
  });

  /**
   * Solo, with `inPlay` in P1's play area and P1 holding exactly `cards` in that order (the first are the engine's
   * default discard picks).
   */
  function holdingWith(inPlay: CardId, ...cards: readonly string[]) {
    const start = gameAtFirstTurn({
      players: 1,
      cards: [...CARDS, ...own],
      deps: allDeps,
      deck: [...CARDS, ...own, ...Array.from({ length: 6 }, () => PLAIN)].map((c) => c.id),
    });
    const put = playerCardIntoPlay(start, inPlay);
    const given = giveCards(put.state, P1, ...cards);
    const player = mustPlayer(given.state, P1);
    const rest = player.hand.filter((id) => !given.ids.includes(id));
    const state: GameState = {
      ...given.state,
      players: given.state.players.map((p) =>
        p.playerId === P1 ? { ...p, hand: [...given.ids], discard: [...p.discard, ...rest] } : p,
      ),
    };
    return { state, card: put.id, ids: given.ids };
  }
  const holding = (...cards: readonly string[]) => holdingWith(TYPED.id, ...cards);
  function judged(state: GameState, id: InstanceId, kind: "useAbility" | "playCard") {
    const actions = legalActions(state, P1, allDeps);
    if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
    const matches = (entry: { readonly action: LegalAction["action"] }) =>
      entry.action.kind === kind && "instanceId" in entry.action && entry.action.instanceId === id;
    return { legal: actions.legal.find(matches), illegal: actions.illegal.find(matches) };
  }
  type Kind = "useAbility" | "playCard";
  const legalFor = (state: GameState, id: InstanceId, kind: Kind) => judged(state, id, kind).legal;
  /** Not offered, and listed as illegal for a short wallet. */
  function expectShort(state: GameState, id: InstanceId, kind: "useAbility" | "playCard") {
    const { legal, illegal } = judged(state, id, kind);
    expect(legal).toBeUndefined();
    expect(illegal?.reason).toBe("insufficient_resources");
  }

  it("the default pick holds back the only [mental]: another card is discarded instead, so it is offered and pays", () => {
    const t = holding(MENTAL.id, ENERGY.id, BLANK);
    const [mental, energy, blank] = t.ids;
    const legal = legalFor(t.state, t.card, "useAbility");
    if (!legal || !("example" in legal) || !legal.example) throw new Error("not offered");
    // The example spends both resources, which leaves only the blank card to discard: a forced pick, so nobody is asked.
    const result = applyCommand(t.state, legal.example, allDeps);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.pendingChoice).toBeNull();
    expect(handOf(result.state, P1)).toEqual([]);
    expect(mustPlayer(result.state, P1).discard).toEqual(expect.arrayContaining([mental!, energy!, blank!]));
  });

  it("no pick leaves both resources: not offered", () => {
    const t = holding(MENTAL.id, ENERGY.id);
    expectShort(t.state, t.card, "useAbility");
  });

  it("a big hand whose needed cards lead it: the cards with no resource are tried as the discard first", () => {
    // 10 cards, discard 3, the three typed resources at positions 0-2: in plain hand order the first pick that leaves
    // them comes after 85 others, past the trial cap; tried fewest resources first, it is the first after the defaults.
    const t = holdingWith(TRIPLE.id, PHYSICAL.id, MENTAL.id, ENERGY.id, ...Array.from({ length: 7 }, () => PLAIN.id));
    expect(handOf(t.state, P1)).toHaveLength(10);
    const legal = legalFor(t.state, t.card, "useAbility");
    if (!legal || !("example" in legal) || !legal.example) throw new Error("not offered");
    const result = applyCommand(t.state, legal.example, allDeps);
    if (!result.ok) throw new Error(result.error.message);
    // The example spends the three resources; P1 then picks 3 of the 7 plain cards as the cost is paid.
    expect(result.state.pendingChoice?.playerId).toBe(P1);
    // Two plain cards only: every pick of 3 holds back a resource.
    const short = holdingWith(TRIPLE.id, PHYSICAL.id, MENTAL.id, ENERGY.id, PLAIN.id, PLAIN.id);
    expectShort(short.state, short.card, "useAbility");
  });

  it("a card play: the default pick holds back a resource the printed cost needs; another card is discarded instead", () => {
    const t = holding(PRICED.id, WILD, WILD, BLANK);
    const [event, first, second, blank] = t.ids;
    const legal = legalFor(t.state, event!, "playCard");
    if (!legal || !("example" in legal) || !legal.example) throw new Error("not offered");
    const result = applyCommand(t.state, legal.example, allDeps);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.pendingChoice).toBeNull();
    expect(mustPlayer(result.state, P1).discard).toEqual(expect.arrayContaining([event!, first!, second!, blank!]));
    // Without the blank card, every pick holds back one of the two resources.
    const short = holding(PRICED.id, WILD, WILD);
    expectShort(short.state, short.ids[0]!, "playCard");
  });

  it("an either/or cost: a branch that pays only under one pick and one that pays only under another are both offered", () => {
    // Holding back the [mental] (the default pick) leaves branch 1 ([energy]); holding back the [energy], branch 0.
    const t = holdingWith(EITHER.id, MENTAL.id, ENERGY.id);
    const legal = legalFor(t.state, t.card, "useAbility");
    if (!legal) throw new Error("not offered");
    expect(legal.costBranches).toEqual([0, 1]);
    // The example is the first payable trial's: branch 1, spending the [energy].
    expect(applyCommand(t.state, legal.example, allDeps).ok).toBe(true);
    // The merged branch is accepted too: branch 0, spending the [mental], the [energy] left to discard.
    const [mental, energy] = t.ids;
    const branch0: Command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: t.card,
      abilityId: EITHER_ACTION.ref.id,
      payment: [{ fromHand: mental! }],
      costSelection: { branch: 0 },
    };
    const paid = applyCommand(t.state, branch0, allDeps);
    if (!paid.ok) throw new Error(paid.error.message);
    expect(mustPlayer(paid.state, P1).discard).toEqual(expect.arrayContaining([mental!, energy!]));
    // Each branch pays under its own pick, and the action says so (#1242).
    expect(legal.costCombos?.map((combo) => combo.costBranches)).toEqual([[1], [0]]);
    expect(narrowLegalAction(legal, { branch: 0 }).costBranches).toEqual([0]);
  });

  it("two cards with the same printed resources that the cost tells apart are each tried as the discard", () => {
    // Both print one [energy]; only the Focus card pays "Spend 1 Focus resource". The default pick holds it back.
    const t = holdingWith(FOCUSED.id, FOCUS_CARD.id, ENERGY_CARD.id);
    const legal = legalFor(t.state, t.card, "useAbility");
    if (!legal) throw new Error("not offered");
    const result = applyCommand(t.state, legal.example, allDeps);
    if (!result.ok) throw new Error(result.error.message);
    expect(handOf(result.state, P1)).toEqual([]);
  });

  it("a cost any player may help pay: the helper's default pick is the only [mental], another of their cards goes", () => {
    const start = gameAtFirstTurn({
      players: 2,
      cards: [...CARDS, ...own, HELPED],
      deps: allDeps,
      deck: [...CARDS, ...own].map((c) => c.id),
      encounter: [HELPED.id, ...copiesOf(TREACHERY.id, 10)],
    });
    const scheme = encounterCardInVillainArea(start, HELPED.id, 3);
    // The rule's upgrade, P1's, attached to the scheme (surgery: no play, no attach check).
    const help = playerCardIntoPlay(scheme.state, HELP.id, P1);
    const attached: GameState = {
      ...help.state,
      instances: {
        ...help.state.instances,
        [help.id]: { ...mustInstance(help.state, help.id), attachedTo: scheme.id },
        [scheme.id]: {
          ...mustInstance(help.state, scheme.id),
          attachments: [...mustInstance(help.state, scheme.id).attachments, help.id],
        },
      },
    };
    const mine = giveCards(attached, P1, PLAIN.id);
    const theirs = giveCards(mine.state, P2, MENTAL.id, PLAIN.id);
    const state = withHand(withHand(theirs.state, P1, mine.ids), P2, theirs.ids);
    const legal = legalFor(state, scheme.id, "useAbility");
    if (!legal) throw new Error("not offered");
    // The example spends P2's [mental]; each hand is then left one card, discarded without a question.
    const result = applyCommand(state, legal.example, allDeps);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.pendingChoice).toBeNull();
    expect(handOf(result.state, P1)).toEqual([]);
    expect(handOf(result.state, P2)).toEqual([]);
    // Without the helper's second card, their [mental] is their discard: nobody can pay.
    const short = withHand(state, P2, [theirs.ids[0]!]);
    expectShort(short, scheme.id, "useAbility");
  });

  describe("how many trials are judged (`firstLegalTrial`)", () => {
    const t = holding(MENTAL.id, ENERGY.id, BLANK);
    const action: LegalAction["action"] = { kind: "useAbility", instanceId: t.card, abilityId: TYPED_ACTION.ref.id };
    const pays = (costBranches?: readonly number[]) => ({
      legal: {
        action,
        example: use(t.card, TYPED_ACTION.ref.id),
        targets: [],
        blockedTargets: [],
        needsPayment: true,
        ...(costBranches ? { costBranches } : {}),
      } satisfies LegalAction,
    });
    const short = {
      illegal: { action, reason: "insufficient_resources" as const, message: "short", blockedTargets: [] },
    };
    const trials = t.ids.map((id) => [id]);

    it("a cost the defaults pay in full is judged once, and the hands funding it are never worked out", () => {
      const judge = vi.fn(() => pays());
      const funds = vi.fn(() => true);
      const witnesses = eachPlayerDiscardWitnesses(t.state, allDeps, t.card, 1, new Set(), funds);
      expect("legal" in firstLegalTrial(witnesses, judge, 0, () => false)).toBe(true);
      expect(judge).toHaveBeenCalledTimes(1);
      expect(funds).not.toHaveBeenCalled();
    });

    it("a branch left unpaid is searched for, unless the defaults hold back nothing a wallet uses", () => {
      const judge = vi.fn(() => pays([0]));
      firstLegalTrial(trials, judge, 2, () => true);
      expect(judge).toHaveBeenCalledTimes(1);
      // Branch 1 pays only with nothing held back: no trial can pay it, so the search stops at that bound (#1242).
      const bounded = vi.fn((held: readonly InstanceId[]) => pays(held.length === 0 ? [0, 1] : [0]));
      const merged = firstLegalTrial(trials, bounded, 2, () => false);
      expect(bounded).toHaveBeenCalledTimes(trials.length + 1);
      expect("legal" in merged && merged.legal.costBranches).toEqual([0]);
      // Nothing held back pays branch 0 alone either: the defaults pay all there is, and nothing else is judged.
      judge.mockClear();
      firstLegalTrial(trials, judge, 2, () => false);
      expect(judge).toHaveBeenCalledTimes(2);
    });

    it("the branches different picks pay are merged, and which pay together is kept (#1242)", () => {
      const [, second] = trials;
      const judge = vi.fn((held: readonly InstanceId[]) =>
        pays(held.length === 0 ? [0, 1] : held[0] === second![0] ? [1] : [0]),
      );
      const found = firstLegalTrial(trials, judge, 2, () => false);
      if (!("legal" in found)) throw new Error("not legal");
      expect(found.legal.costBranches).toEqual([0, 1]);
      expect(found.legal.costCombos?.map((combo) => combo.costBranches)).toEqual([[0], [1]]);
      // Defaults, the bound, then the second trial, which pays branch 1: the bound is reached and the search stops.
      expect(judge).toHaveBeenCalledTimes(3);
    });

    it("short defaults that hold back nothing a wallet uses, or that fail for another reason, are judged once", () => {
      const judge = vi.fn(() => short);
      expect(firstLegalTrial(trials, judge, 0, () => true)).toBe(short);
      expect(judge).toHaveBeenCalledTimes(1);
      const exhausted = { illegal: { ...short.illegal, reason: "already_exhausted" as const } };
      const other = vi.fn(() => exhausted);
      expect(firstLegalTrial(trials, other, 0, () => false)).toBe(exhausted);
      expect(other).toHaveBeenCalledTimes(1);
      // Short with nothing held back too, no trial can pay (#1242): the defaults and that bound are all that is judged.
      judge.mockClear();
      firstLegalTrial(trials, judge, 0, () => false);
      expect(judge).toHaveBeenCalledTimes(2);
      // Paid with nothing held back, every trial is judged.
      const open = vi.fn((held: readonly InstanceId[]) => (held.length === 0 ? pays() : short));
      firstLegalTrial(trials, open, 0, () => false);
      expect(open).toHaveBeenCalledTimes(trials.length + 1);
    });

    it("`addsToNoWallet`: a card with a resource or an ability may add to a wallet; one with neither does not", () => {
      const [mental, , blank] = t.ids;
      expect(addsToNoWallet(t.state, allDeps, mental!)).toBe(false);
      // `ATLANTIS` prints no resource but has an ability, so it is never taken as adding nothing.
      expect(addsToNoWallet(t.state, allDeps, blank!)).toBe(false);
      const plain = holding(PLAIN.id);
      expect(addsToNoWallet(plain.state, allDeps, plain.ids[0]!)).toBe(true);
    });
  });
});
