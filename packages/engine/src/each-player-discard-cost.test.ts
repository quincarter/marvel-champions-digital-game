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
import {
  EACH_PLAYER_DISCARD_JUDGE_CAP,
  EACH_PLAYER_DISCARD_SLOT,
  eachPlayerDiscardSearch,
} from "./each-player-cost.js";
import { applyCommand, replay, sessionApply, startSession, type GameSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import {
  firstLegalTrial,
  handCardRoles,
  legalActions,
  searchReasonOf,
  unverifiedVerdict,
  type IllegalAction,
  type LegalAction,
} from "./legal.js";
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
    // `handCardRoles`: under the rule, P2's [mental] is a payment source and pays; without the upgrade attached, P2's
    // hand is no payment source for P1's cost, so every card of it is inert.
    const helpedCost = allDeps.abilities[HELPED_ACTION.ref.id]?.cost;
    const helpedRoles = handCardRoles(state, allDeps, P1, scheme.id, helpedCost, [], true);
    expect(helpedRoles(theirs.ids[0]!)).toEqual({ kind: "pays", pool: { physical: 0, mental: 1, energy: 0, wild: 0 } });
    const detached: GameState = {
      ...state,
      instances: {
        ...state.instances,
        [help.id]: { ...mustInstance(state, help.id), attachedTo: null },
        [scheme.id]: { ...mustInstance(state, scheme.id), attachments: [] },
      },
    };
    expect(handCardRoles(detached, allDeps, P1, scheme.id, helpedCost, [], true)(theirs.ids[0]!)).toEqual({
      kind: "inert",
    });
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

  describe("a complete search: every pick that could pay is judged, within a bound (#1242)", () => {
    /** "Action: Spend 2 [physical] resources and each player discards 2 cards from hand → [nothing]." */
    const PAIR_ACTION = stubAbility("pair.action", {
      trigger: { kind: "action" },
      cost: { resources: { physical: 2 }, eachPlayer: { discardFromHand: 2 } } satisfies AbilityCost,
      effects: [],
    });
    const PAIR = stubSupport({ id: "pair", cost: 0, abilities: [PAIR_ACTION.ref] });
    /** "Action: Spend 2 [physical], 2 [mental] and an [energy] resource and each player discards 5 cards → [nothing]." */
    const BIG_ACTION = stubAbility("big.action", {
      trigger: { kind: "action" },
      cost: {
        resources: { physical: 2, mental: 2, energy: 1 },
        eachPlayer: { discardFromHand: 5 },
      } satisfies AbilityCost,
      effects: [],
    });
    const BIG = stubSupport({ id: "big", cost: 0, abilities: [BIG_ACTION.ref] });
    /** Cards printing one [mental] or one [physical] each, every one its own card (no two share a code). */
    const minds = Array.from({ length: 60 }, (_, i) =>
      stubEvent({ id: `mind-${i}`, cost: 9, resourceIcons: { mental: 1 } }),
    );
    const brawns = Array.from({ length: 60 }, (_, i) =>
      stubEvent({ id: `brawn-${i}`, cost: 9, resourceIcons: { physical: 1 } }),
    );
    /** "Interrupt: When you spend this card → generate an [energy] resource." */
    const SPARK_SPENT = stubAbility("spark.spent", {
      trigger: { kind: "resource", whenSpent: true },
      generates: { energy: 1 },
      effects: [],
    } satisfies AbilityDefinition);
    /** One printed [energy] and the interrupt: 2 [energy] spent with it. */
    const SPARK = stubResource({ id: "spark", icons: 0, produces: { energy: 1 }, abilities: [SPARK_SPENT.ref] });
    /** Two printed [physical] and the same interrupt: 2 [physical] and an [energy] spent with it. */
    const DUD = stubResource({ id: "dud", icons: 0, produces: { physical: 2 }, abilities: [SPARK_SPENT.ref] });
    /** "Action: Spend 2 [energy] resources and each player discards 1 card from hand → [nothing]." */
    const POWER_ACTION = stubAbility("power.action", {
      trigger: { kind: "action" },
      cost: { resources: { energy: 2 }, eachPlayer: { discardFromHand: 1 } } satisfies AbilityCost,
      effects: [],
    });
    const POWER = stubSupport({ id: "power", cost: 0, abilities: [POWER_ACTION.ref] });
    /** "Action: Either spend 44 [energy] resources or exhaust your hero, and each player discards 2 cards → [nothing]." */
    const SURGE_ACTION = stubAbility("surge.action", {
      trigger: { kind: "action" },
      cost: {
        either: [{ resources: { energy: 44 } }, { exhaustIdentity: true }],
        eachPlayer: { discardFromHand: 2 },
      } satisfies AbilityCost,
      effects: [],
    });
    const SURGE = stubSupport({ id: "surge", cost: 0, abilities: [SURGE_ACTION.ref] });
    /** "You can only spend [physical] resources to pay for this card." beside "Action: Spend 1 resource and each player
     * discards 1 card from hand → [nothing]." */
    const ONLY_PHYSICAL = stubAbility("only-physical.constant", {
      trigger: { kind: "constant", paymentOnly: ["physical"] },
      effects: [],
    } satisfies AbilityDefinition);
    const STRICT_ACTION = stubAbility("strict.action", {
      trigger: { kind: "action" },
      cost: { resources: 1, eachPlayer: { discardFromHand: 1 } } satisfies AbilityCost,
      effects: [],
    });
    const STRICT = stubSupport({ id: "strict", cost: 0, abilities: [STRICT_ACTION.ref, ONLY_PHYSICAL.ref] });
    const extra = [PAIR, BIG, SPARK, DUD, POWER, SURGE, STRICT, ...minds, ...brawns];
    const bigDeps: EngineDeps = {
      ...allDeps,
      abilities: {
        ...allDeps.abilities,
        ...depsOf(PAIR_ACTION, BIG_ACTION, SPARK_SPENT, POWER_ACTION, SURGE_ACTION, ONLY_PHYSICAL, STRICT_ACTION)
          .abilities,
      },
    };

    /** Solo, `inPlay` in P1's play area and P1 holding exactly `cards`, in that order. */
    function holdingAmong(inPlay: CardId, cards: readonly string[]) {
      const start = gameAtFirstTurn({
        players: 1,
        cards: [...CARDS, ...own, ...extra],
        deps: bigDeps,
        deck: [...[...CARDS, ...own, ...extra].map((c) => c.id), ...cards.map((c) => c as CardId)],
      });
      const put = playerCardIntoPlay(start, inPlay);
      const given = giveCards(put.state, P1, ...cards);
      return { state: withHand(given.state, P1, given.ids), card: put.id, ids: given.ids };
    }
    const offeredHere = (state: GameState, card: InstanceId) => {
      const actions = legalActions(state, P1, bigDeps);
      if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
      const matches = (entry: { readonly action: LegalAction["action"] }) =>
        entry.action.kind === "useAbility" && entry.action.instanceId === card;
      return { legal: actions.legal.find(matches), illegal: actions.illegal.find(matches) };
    };
    it("a payable pick the old caps missed is offered: the discard is 2 of 40 [mental] cards, each its own card", () => {
      // The two [physical] lead the hand, so they are the default discard. Under the old search every pick tried after
      // the defaults (fewest resources first, then hand order, 32 at most) held back a [physical] beside a [mental],
      // since no two [mental] cards share a code: the cost read as unpayable.
      const hand = [PHYSICAL.id, PHYSICAL.id, ...minds.slice(0, 40).map((c) => c.id)];
      const t = holdingAmong(PAIR.id, hand);
      const { legal } = offeredHere(t.state, t.card);
      if (!legal) throw new Error("not offered");
      expect(legal.costUnverified).toBeUndefined();
      const result = applyCommand(t.state, legal.example, bigDeps);
      if (!result.ok) throw new Error(result.error.message);
      // The example spends both [physical]; P1 then picks 2 of the 40 [mental] cards as the cost is paid.
      expect(result.state.pendingChoice?.playerId).toBe(P1);
      expect(result.state.pendingChoice?.options).toHaveLength(40);
    });

    it("an unpayable one is still hidden, with the reason: one [physical] short", () => {
      const t = holdingAmong(PAIR.id, [PHYSICAL.id, ...minds.slice(0, 40).map((c) => c.id)]);
      const { legal, illegal } = offeredHere(t.state, t.card);
      expect(legal).toBeUndefined();
      expect(illegal?.reason).toBe("insufficient_resources");
    });

    it("a hand of 121 cards of 121 codes, discarding 5: a handful of trials, the search exhaustive", () => {
      // [energy] first, then 60 [mental] and 60 [physical]: the defaults hold back the [energy] and 4 [mental].
      const hand = [ENERGY.id, ...minds.map((c) => c.id), ...brawns.map((c) => c.id)];
      const t = holdingAmong(BIG.id, hand);
      expect(handOf(t.state, P1)).toHaveLength(121);
      const search = eachPlayerDiscardSearch(t.state, bigDeps, t.card, 5, new Set(), () => (id) => {
        const card = mustInstance(t.state, id).cardId;
        if (card.startsWith("mind")) return { kind: "pays", pool: { physical: 0, mental: 1, energy: 0, wild: 0 } };
        if (card.startsWith("brawn")) return { kind: "pays", pool: { physical: 1, mental: 0, energy: 0, wild: 0 } };
        return { kind: "pays", pool: { physical: 0, mental: 0, energy: 1, wild: 0 } };
      });
      const more = search.more?.();
      if (!more) throw new Error("no search");
      // Three classes ([energy] of 1 card, [mental], [physical]), none below another: 11 ways to spread 5 over them,
      // less the defaults'.
      expect(more.exhaustive).toBe(true);
      expect([...more.trials]).toHaveLength(11 - 1);
    });

    it("the same three classes in a hand of 11, discarding 5: the defaults are short, another pick is offered and pays", () => {
      // [energy] first, then 6 [mental] and 4 [physical]: the defaults hold back the [energy] and 4 [mental], leaving no
      // [energy] to spend. Holding back 5 of the others leaves [energy], 2 [mental] and 2 [physical] to pay.
      const hand = [ENERGY.id, ...minds.slice(0, 6).map((c) => c.id), ...brawns.slice(0, 4).map((c) => c.id)];
      const t = holdingAmong(BIG.id, hand);
      const { legal } = offeredHere(t.state, t.card);
      if (!legal) throw new Error("not offered");
      expect(legal.costUnverified).toBeUndefined();
      const result = applyCommand(t.state, legal.example, bigDeps);
      if (!result.ok) throw new Error(result.error.message);
      expect(result.state.pendingChoice?.playerId).toBe(P1);
    });

    it("cards that pay nothing are the only discard tried, however many cards pay", () => {
      const hand = [...minds.slice(0, 30).map((c) => c.id), PLAIN.id, PLAIN.id, PLAIN.id];
      const t = holdingAmong(PAIR.id, hand);
      const search = eachPlayerDiscardSearch(
        t.state,
        bigDeps,
        t.card,
        2,
        new Set(),
        () => (id) =>
          mustInstance(t.state, id).cardId === PLAIN.id
            ? { kind: "inert" }
            : { kind: "pays", pool: { physical: 0, mental: 1, energy: 0, wild: 0 } },
      );
      const trials = [...(search.more?.().trials ?? [])];
      expect(trials).toHaveLength(1);
      expect(trials[0]!.map((id) => mustInstance(t.state, id).cardId)).toEqual([PLAIN.id, PLAIN.id]);
    });

    it("a card paying no more in any type is held back before one paying more: one [mental] before a wild and a [mental]", () => {
      // Three cards whose roles are made up for the search: the first pays a [mental] and a wild, the others a [mental].
      const t = holding(MENTAL.id, ENERGY.id, BLANK);
      const [mentalAndWild, oneMental, otherMental] = t.ids;
      const pools = new Map([
        [mentalAndWild!, { physical: 0, mental: 1, energy: 0, wild: 1 }],
        [oneMental!, { physical: 0, mental: 1, energy: 0, wild: 0 }],
        [otherMental!, { physical: 0, mental: 1, energy: 0, wild: 0 }],
      ]);
      const search = eachPlayerDiscardSearch(t.state, allDeps, t.card, 1, new Set(), () => (id) => ({
        kind: "pays",
        pool: pools.get(id)!,
      }));
      // The two single [mental] cards are one class, below the other: the one pick is one of them.
      expect([...(search.more?.().trials ?? [])]).toEqual([[oneMental]]);
    });

    describe("what each hand card adds to the payment (`handCardRoles`), with real cards", () => {
      const rolesOf = (state: GameState, card: InstanceId, abilityId: string, keyworded = true) =>
        handCardRoles(state, bigDeps, P1, card, bigDeps.abilities[abilityId as never]?.cost, [], keyworded);
      const pool = (typed: Partial<Record<"physical" | "mental" | "energy" | "wild", number>>) => ({
        physical: 0,
        mental: 0,
        energy: 0,
        wild: 0,
        ...typed,
      });

      it('a "When you spend this card" card is special, and its plain twin is the discard held back', () => {
        // Held back by default, the Spark leaves 1 [energy]; held back instead, the plain [energy] leaves the Spark's 2.
        const t = holdingAmong(POWER.id, [SPARK.id, ENERGY.id]);
        const [spark, energy] = t.ids;
        const roles = rolesOf(t.state, t.card, POWER_ACTION.ref.id);
        expect(roles(spark!)).toEqual({ kind: "special" });
        expect(roles(energy!)).toEqual({ kind: "pays", pool: pool({ energy: 1 }) });
        const { legal } = offeredHere(t.state, t.card);
        if (!legal) throw new Error("not offered");
        expect(legal.costUnverified).toBeUndefined();
        const result = applyCommand(t.state, legal.example, bigDeps);
        if (!result.ok) throw new Error(result.error.message);
        expect(handOf(result.state, P1)).toEqual([]);
        expect(mustPlayer(result.state, P1).discard).toEqual(expect.arrayContaining([spark!, energy!]));
      });

      it('a card a "Spend N Focus resources" cost does not take is inert; the Focus card pays', () => {
        const t = holdingWith(FOCUSED.id, FOCUS_CARD.id, ENERGY_CARD.id);
        const [focus, plain] = t.ids;
        const roles = handCardRoles(t.state, allDeps, P1, t.card, FOCUSED_ACTION.definition.cost, [], true);
        expect(roles(focus!)).toEqual({ kind: "pays", pool: pool({ energy: 1 }) });
        expect(roles(plain!)).toEqual({ kind: "inert" });
      });

      it('a card the card being paid for refuses ("can only spend [physical]") is inert; a [physical] pays', () => {
        const t = holdingAmong(STRICT.id, [MENTAL.id, PHYSICAL.id, PHYSICAL.id]);
        const [mental, physical] = t.ids;
        const roles = rolesOf(t.state, t.card, STRICT_ACTION.ref.id);
        expect(roles(mental!)).toEqual({ kind: "inert" });
        expect(roles(physical!)).toEqual({ kind: "pays", pool: pool({ physical: 1 }) });
        expect(offeredHere(t.state, t.card).legal).toBeDefined();
      });

      it("legalActions' unverified verdict: offered, needing payment, the short branch only; a paying command is accepted", () => {
        // 22 Sparks and 2 Duds, all special: C(24, 2) picks, past the search's caps, and only holding back both Duds
        // leaves the 44 [energy] (22 Sparks at 2 each). The hero is exhausted, so branch 1 is refused for that, not for
        // the payment.
        const t = holdingAmong(SURGE.id, [...Array.from({ length: 22 }, () => SPARK.id), DUD.id, DUD.id]);
        const identity = mustPlayer(t.state, P1).identity.instanceId;
        const state: GameState = {
          ...t.state,
          instances: { ...t.state.instances, [identity]: { ...mustInstance(t.state, identity), exhausted: true } },
        };
        const { legal } = offeredHere(state, t.card);
        if (!legal) throw new Error("hidden");
        expect(legal.costUnverified).toBe(true);
        expect(legal.needsPayment).toBe(true);
        expect(legal.targets).toEqual([]);
        expect(legal.costBranches).toEqual([0]);
        // The example pays nothing, so the engine refuses it; a command that spends every Spark is accepted, and the
        // two Duds left are the forced discard.
        expect(applyCommand(state, legal.example, bigDeps).ok).toBe(false);
        const sparks = t.ids.slice(0, 22);
        const paying: Command = {
          type: "useAbility",
          playerId: P1,
          cardInstanceId: t.card,
          abilityId: SURGE_ACTION.ref.id,
          payment: sparks.map((id) => ({ fromHand: id, whenSpent: { abilityId: SPARK_SPENT.ref.id } })),
          costSelection: { branch: 0 },
        };
        const result = applyCommand(state, paying, bigDeps);
        if (!result.ok) throw new Error(result.error.message);
        expect(handOf(result.state, P1)).toEqual([]);
      });
    });

    describe("Codex review of PR #1285: no variant settled, no pick pruned, on what another trial could change", () => {
      it("a variant's refusals across wallets: open when any wallet was only short or left without its discard", () => {
        // The first wallet clashes with an exhaust cost (no trial changes that), the hand-only one is short: another
        // pick of discards may cover the second, so the variant reads short (open), not refused.
        expect(searchReasonOf(["already_exhausted", "insufficient_resources"])).toBe("insufficient_resources");
        expect(searchReasonOf(["insufficient_resources", "card_not_in_zone"])).toBe("card_not_in_zone");
        expect(searchReasonOf(["already_exhausted", "wrong_form"])).toBe("already_exhausted");
        expect(searchReasonOf([])).toBe("insufficient_resources");
      });

      it("twin hand cards one variant names: each its own class, so holding back either is tried", () => {
        // Distinct cards priced as twins: the first and the last both pay one [mental], the middle one [energy].
        const t = holding(MENTAL.id, ENERGY.id, BLANK);
        const [first, , twin] = t.ids as [InstanceId, InstanceId, InstanceId];
        const mental = { kind: "pays" as const, pool: { physical: 0, mental: 1, energy: 0, wild: 0 } };
        const energy = { kind: "pays" as const, pool: { physical: 0, mental: 0, energy: 1, wild: 0 } };
        const roles = () => (id: InstanceId) => (id === t.ids[1] ? energy : mental);
        const trialsOf = (named?: ReadonlySet<InstanceId>) => {
          const search = eachPlayerDiscardSearch(t.state, allDeps, t.card, 1, new Set(), roles, undefined, named);
          return { defaults: search.defaults, trials: [...(search.more?.().trials ?? [])] };
        };
        // Twins merged: holding back the first [mental] stands for holding back either, so the twin is never tried.
        const merged = trialsOf();
        expect(merged.defaults).toEqual([first]);
        expect(merged.trials).not.toContainEqual([twin]);
        // The twin named by a variant (picked by another cost choice, kept out of that variant's payment): tried alone.
        expect(trialsOf(new Set([twin])).trials).toContainEqual([twin]);
      });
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
      const typed = (id: InstanceId) => {
        const [mental, energy] = t.ids;
        const pool = { physical: 0, mental: id === mental ? 1 : 0, energy: id === energy ? 1 : 0, wild: 0 };
        return pool.mental + pool.energy === 0 ? { kind: "inert" as const } : { kind: "pays" as const, pool };
      };
      const searchOf = (roles = vi.fn(() => typed)) => ({
        roles,
        search: eachPlayerDiscardSearch(t.state, allDeps, t.card, 1, new Set(), roles),
      });
      const unverified = vi.fn(() => pays());

      it("a cost the defaults pay in full is judged once, and the hand cards are never priced", () => {
        const judge = vi.fn(() => pays());
        const { roles, search } = searchOf();
        expect("legal" in firstLegalTrial(search, judge, 0, unverified)).toBe(true);
        expect(judge).toHaveBeenCalledTimes(1);
        expect(roles).not.toHaveBeenCalled();
      });

      it("a branch left unpaid is searched for over the picks that could pay, merging what each trial pays", () => {
        const judge = vi.fn((_held: readonly InstanceId[]) => pays([0]));
        const merged = firstLegalTrial(searchOf().search, judge, 2, unverified);
        // The defaults hold back the [mental]; the other closed pick holds back the blank card (the [energy] is above it).
        expect(judge.mock.calls.map(([held]) => held)).toEqual([[t.ids[0]], [t.ids[2]]]);
        expect("legal" in merged && merged.legal.costBranches).toEqual([0]);
      });

      it("target A pays only under one trial's branch 0, target B only under another's branch 1: combos list those pairs", () => {
        const [a, , b] = t.ids as [InstanceId, InstanceId, InstanceId];
        // The defaults hold back the [mental] (A on branch 0); the other closed pick holds back the blank (B on branch 1).
        const judge = vi.fn((held: readonly InstanceId[]) => {
          const { legal } = pays(held[0] === t.ids[0] ? [0] : [1]);
          return { legal: { ...legal, targets: [held[0] === t.ids[0] ? a : b] } };
        });
        const merged = firstLegalTrial(searchOf().search, judge, 2, unverified);
        if (!("legal" in merged)) throw new Error("hidden");
        expect(merged.legal.targets).toEqual([a, b]);
        expect(merged.legal.costBranches).toEqual([0, 1]);
        expect(merged.legal.combos).toEqual([
          { target: a, branch: 0 },
          { target: b, branch: 1 },
        ]);
      });

      /** A judged variant: its choices, and a command no test sends. */
      const variant = (target: InstanceId | null, branch?: number, payer?: PlayerId) => ({
        target,
        ...(branch === undefined ? {} : { branch }),
        ...(payer ? { partPayers: { damageSelf: payer } } : {}),
        build: () => use(t.card, TYPED_ACTION.ref.id),
      });
      type Judged = ReturnType<typeof variant>;
      /** How a trial judged every variant (`tried`): `paid` with a wallet, the rest refused for `reason`. */
      const triedOf = (all: readonly Judged[], paid: readonly Judged[], reason = "insufficient_resources" as const) =>
        all.map((v) =>
          paid.includes(v)
            ? { variant: v, wallet: [], failure: null }
            : { variant: v, wallet: null, failure: { reason } },
        );

      it("every target and branch listed by the defaults, a pairing missing: searched on, and a later trial adds it", () => {
        const [a, , b] = t.ids as [InstanceId, InstanceId, InstanceId];
        const [a0, a1, b0, b1] = [variant(a, 0), variant(a, 1), variant(b, 0), variant(b, 1)];
        const all = [a0, a1, b0, b1];
        // The defaults pay A on branch 0 and B on branch 1; the other pick pays A on branch 1.
        const judge = vi.fn((held: readonly InstanceId[]) => {
          if (held[0] === t.ids[0]) {
            const { legal } = pays([0, 1]);
            return {
              legal: {
                ...legal,
                targets: [a, b],
                combos: [
                  { target: a, branch: 0 },
                  { target: b, branch: 1 },
                ],
              },
              tried: triedOf(all, [a0, b1]),
            };
          }
          const { legal } = pays([1]);
          return { legal: { ...legal, targets: [a] }, tried: triedOf(all, [a1]) };
        });
        const merged = firstLegalTrial(searchOf().search, judge, 2, unverified);
        if (!("legal" in merged)) throw new Error("hidden");
        expect(judge).toHaveBeenCalledTimes(2);
        expect(merged.legal.combos).toEqual([
          { target: a, branch: 0 },
          { target: b, branch: 1 },
          { target: a, branch: 1 },
        ]);
      });

      it("a helper who pays only under another pick: searched on, and the helper is offered", () => {
        const [a] = t.ids as [InstanceId];
        const [mine, theirs] = [variant(a, undefined, P1), variant(a, undefined, P2)];
        const judge = vi.fn((held: readonly InstanceId[]) => {
          const paid = held[0] === t.ids[0] ? mine : theirs;
          const { legal } = pays();
          return {
            legal: {
              ...legal,
              targets: [a],
              costHelp: [{ part: "damageSelf" as const, payers: [paid.partPayers!.damageSelf] }],
            },
            tried: triedOf([mine, theirs], [paid]),
          };
        });
        const merged = firstLegalTrial(searchOf().search, judge, 0, unverified);
        if (!("legal" in merged)) throw new Error("hidden");
        expect(judge).toHaveBeenCalledTimes(2);
        expect(merged.legal.costHelp).toEqual([{ part: "damageSelf", payers: [P1, P2] }]);
      });

      it("a branch refused for a reason no pick changes settles it: judged once", () => {
        const [a] = t.ids as [InstanceId];
        const [a0, a1] = [variant(a, 0), variant(a, 1)];
        const judge = vi.fn(() => ({
          ...pays([0]),
          tried: [...triedOf([a0], [a0]), ...triedOf([a1], [], "already_exhausted" as never)],
        }));
        expect("legal" in firstLegalTrial(searchOf().search, judge, 2, unverified)).toBe(true);
        expect(judge).toHaveBeenCalledTimes(1);
      });

      it("short defaults that fail for another reason are judged once", () => {
        const exhausted = { illegal: { ...short.illegal, reason: "already_exhausted" as const } };
        const other = vi.fn(() => exhausted);
        expect(firstLegalTrial(searchOf().search, other, 0, unverified)).toBe(exhausted);
        expect(other).toHaveBeenCalledTimes(1);
      });

      it("an exhaustive search that finds nothing: the defaults' verdict, so the action is hidden", () => {
        const judge = vi.fn(() => short);
        expect(firstLegalTrial(searchOf().search, judge, 0, unverified)).toBe(short);
        expect(judge).toHaveBeenCalledTimes(2);
        expect(unverified).not.toHaveBeenCalled();
      });

      /** 40 cards taken as special (a "When you spend this card" use, say) compare with nothing: C(40, 2) picks. */
      const cutShort = () => {
        const hand = holdingAmong(
          PAIR.id,
          minds.slice(0, 40).map((c) => c.id),
        );
        return eachPlayerDiscardSearch(hand.state, allDeps, hand.card, 2, new Set(), () => () => ({ kind: "special" }));
      };
      /** Short under every pick; with nothing held back, refused for the discard (`card_not_in_zone`), settling nothing. */
      const shortButWidest = (held: readonly InstanceId[]) =>
        held.length > 0 ? short : { illegal: { ...short.illegal, reason: "card_not_in_zone" as const } };

      it("cut short with a pairing still open: no combos and unverified, so the client narrows nothing", () => {
        const [a, , b] = t.ids as [InstanceId, InstanceId, InstanceId];
        const [a0, a1, b0, b1] = [variant(a, 0), variant(a, 1), variant(b, 0), variant(b, 1)];
        const all = [a0, a1, b0, b1];
        let calls = 0;
        const judge = vi.fn(() => {
          if (calls++ > 0)
            return { ...short, failures: all.map((v) => ({ variant: v, reason: "insufficient_resources" as const })) };
          const { legal } = pays([0, 1]);
          const combos = [
            { target: a, branch: 0 },
            { target: b, branch: 1 },
          ];
          return { legal: { ...legal, targets: [a, b], combos }, tried: triedOf(all, [a0, b1]) };
        });
        const merged = firstLegalTrial(cutShort(), judge, 2, unverified);
        if (!("legal" in merged)) throw new Error("hidden");
        expect(merged.legal.targets).toEqual([a, b]);
        expect(merged.legal.costBranches).toEqual([0, 1]);
        expect(merged.legal.combos).toBeUndefined();
        expect(merged.legal.costUnverified).toBe(true);
      });

      it("cut short, target A paying under the defaults and target B under no trial judged: B offered unverified", () => {
        // Codex review of PR #1285: B's first paying pick lies past the cap, so dropping it would hide a legal choice.
        const [a, , b] = t.ids as [InstanceId, InstanceId, InstanceId];
        const [va, vb, vc] = [variant(a), variant(b), variant(t.ids[1]!)];
        const all = [va, vb, vc];
        const blockedB = { instanceId: b, reason: "insufficient_resources" as const, message: "short" };
        const judge = vi.fn((held: readonly InstanceId[]) => {
          // Nothing held back: B is refused for the discard (settling nothing), the third target for its wallet.
          if (held.length === 0)
            return {
              illegal: { ...short.illegal, reason: "card_not_in_zone" as const },
              failures: [
                { variant: va, reason: "card_not_in_zone" as const },
                { variant: vb, reason: "card_not_in_zone" as const },
                { variant: vc, reason: "insufficient_resources" as const },
              ],
            };
          if (judge.mock.calls.length > 1)
            return { ...short, failures: all.map((v) => ({ variant: v, reason: "insufficient_resources" as const })) };
          const { legal } = pays();
          return { legal: { ...legal, targets: [a], blockedTargets: [blockedB] }, tried: triedOf(all, [va]) };
        });
        const merged = firstLegalTrial(cutShort(), judge, 0, unverified);
        if (!("legal" in merged)) throw new Error("hidden");
        // The defaults, every other pick up to the cap, then the widest wallet.
        expect(judge).toHaveBeenCalledTimes(EACH_PLAYER_DISCARD_JUDGE_CAP + 1);
        expect(judge).toHaveBeenLastCalledWith([]);
        expect(merged.legal.targets).toEqual([a, b]);
        expect(merged.legal.blockedTargets).toEqual([]);
        expect(merged.legal.costUnverified).toBe(true);
        expect(merged.legal.combos).toBeUndefined();
      });

      it("cut short, the widest wallet legal: a target it still leaves short is not offered", () => {
        // Review of the fix above: the widest wallet pays A, refuses B for the discard (settling nothing) and C for its
        // wallet. With nothing held back C is short, so every pick is too: offering it would only be refused.
        const [a, c, b] = t.ids as [InstanceId, InstanceId, InstanceId];
        const [va, vb, vc] = [variant(a), variant(b), variant(c)];
        const all = [va, vb, vc];
        const blockedC = { instanceId: c, reason: "insufficient_resources" as const, message: "short" };
        const judge = vi.fn((held: readonly InstanceId[]) => {
          const { legal } = pays();
          if (held.length === 0)
            return {
              legal: { ...legal, targets: [a], blockedTargets: [blockedC] },
              tried: [
                ...triedOf([va], [va]),
                ...triedOf([vb], [], "card_not_in_zone" as never),
                { variant: vc, wallet: null, failure: null },
              ],
            };
          if (judge.mock.calls.length > 1)
            return { ...short, failures: all.map((v) => ({ variant: v, reason: "insufficient_resources" as const })) };
          return { legal: { ...legal, targets: [a] }, tried: triedOf(all, [va]) };
        });
        const merged = firstLegalTrial(cutShort(), judge, 0, unverified);
        if (!("legal" in merged)) throw new Error("hidden");
        expect(judge).toHaveBeenLastCalledWith([]);
        expect(merged.legal.targets).toEqual([a, b]);
        expect(merged.legal.blockedTargets).toEqual([blockedC]);
        expect(merged.legal.costUnverified).toBe(true);
      });

      it("cut short with no trial paying, a variant needing a helper: the helpers are offered in costHelp", () => {
        // Codex review of PR #1285: the board asks who pays from `costHelp`, so a kept variant's payer must be listed.
        const [a] = t.ids as [InstanceId];
        const [mine, theirs] = [variant(a, undefined, P1), variant(a, undefined, P2)];
        const offer = (illegal: IllegalAction, keep: (v: Judged) => boolean) =>
          unverifiedVerdict(illegal, [mine, theirs], keep as never);
        /** Short under every pick; with nothing held back, `widest` says how each payer fares. */
        const judgeWith =
          (widest: readonly ("insufficient_resources" | "card_not_in_zone")[]) => (held: readonly InstanceId[]) => ({
            ...short,
            failures: [mine, theirs].map((v, i) => ({
              variant: v,
              reason: held.length > 0 ? ("insufficient_resources" as const) : widest[i]!,
            })),
          });
        // Neither shown short with nothing held back: the user and the helper are both offered.
        const both = firstLegalTrial(
          cutShort(),
          judgeWith(["card_not_in_zone", "card_not_in_zone"]),
          0,
          offer as never,
        );
        if (!("legal" in both)) throw new Error("hidden");
        expect(both.legal.costUnverified).toBe(true);
        expect(both.legal.costHelp).toEqual([{ part: "damageSelf", payers: [P1, P2] }]);
        // The user short even with nothing held back: only the helper might pay, and only the helper is offered.
        const helper = firstLegalTrial(
          cutShort(),
          judgeWith(["insufficient_resources", "card_not_in_zone"]),
          0,
          offer as never,
        );
        if (!("legal" in helper)) throw new Error("hidden");
        expect(helper.legal.costHelp).toEqual([{ part: "damageSelf", payers: [P2] }]);
      });

      it("the defaults refused for the discard (card_not_in_zone), a later pick paying: searched on, and verified", () => {
        const [a] = t.ids as [InstanceId];
        const va = variant(a);
        const judge = vi.fn((held: readonly InstanceId[]) =>
          held[0] === t.ids[0]
            ? { ...short, failures: [{ variant: va, reason: "card_not_in_zone" as const }] }
            : { legal: { ...pays().legal, targets: [a] }, tried: triedOf([va], [va]) },
        );
        const merged = firstLegalTrial(searchOf().search, judge, 0, unverified);
        if (!("legal" in merged)) throw new Error("hidden");
        expect(judge).toHaveBeenCalledTimes(2);
        expect(merged.legal.targets).toEqual([a]);
        expect(merged.legal.costUnverified).toBeUndefined();
      });

      it("cut short, the defaults refused for the discard and only a pick past the cap paying: offered unverified", () => {
        // Codex review of PR #1285: `card_not_in_zone` is trial-dependent like a short wallet, so a variant refused so
        // under every pick judged stays open, and the action is not hidden. B is short even with nothing held back, so
        // every pick is too: not offered.
        const [a, , b] = t.ids as [InstanceId, InstanceId, InstanceId];
        const [va, vb] = [variant(a), variant(b)];
        const judge = vi.fn((held: readonly InstanceId[]) => ({
          ...short,
          failures: [
            { variant: va, reason: "card_not_in_zone" as const },
            {
              variant: vb,
              reason: held.length > 0 ? ("card_not_in_zone" as const) : ("insufficient_resources" as const),
            },
          ],
        }));
        const offer = (illegal: IllegalAction, keep: (v: Judged) => boolean) =>
          unverifiedVerdict(illegal, [va, vb], keep as never);
        const verdict = firstLegalTrial(cutShort(), judge, 0, offer as never);
        if (!("legal" in verdict)) throw new Error("hidden");
        expect(judge).toHaveBeenCalledTimes(EACH_PLAYER_DISCARD_JUDGE_CAP + 1);
        expect(judge).toHaveBeenLastCalledWith([]);
        expect(verdict.legal.costUnverified).toBe(true);
        expect(verdict.legal.targets).toEqual([a]);
      });

      describe("two cost picks sharing a listed target (Codex review of PR #1285)", () => {
        // "Deal 1 damage to a friendly character" beside the target: one variant per character picked, both aimed at A.
        const [a, x, y] = t.ids as [InstanceId, InstanceId, InstanceId];
        const picking = (hurt: InstanceId) => ({ ...variant(a), costChoices: { hurt: [hurt] } });
        const [byX, byY] = [picking(x), picking(y)];
        /** Pays the variants in `paid`, the other short; with nothing held back, the other refused for the discard. */
        const trial = (paid: readonly Judged[], held: readonly InstanceId[]) =>
          paid.length > 0
            ? { legal: { ...pays().legal, targets: [a] }, tried: triedOf([byX, byY], paid) }
            : {
                ...short,
                failures: [byX, byY].map((v) => ({
                  variant: v,
                  reason: held.length > 0 ? ("insufficient_resources" as const) : ("card_not_in_zone" as const),
                })),
              };

        it("one pick paying does not settle the other: the search goes on until a trial pays it", () => {
          const judge = vi.fn((held: readonly InstanceId[]) => trial(held[0] === t.ids[0] ? [byX] : [byY], held));
          const merged = firstLegalTrial(searchOf().search, judge, 0, unverified);
          if (!("legal" in merged)) throw new Error("hidden");
          expect(judge).toHaveBeenCalledTimes(2);
          expect(merged.legal.targets).toEqual([a]);
          expect(merged.legal.costUnverified).toBeUndefined();
        });

        it("cut short with the other pick still open: offered unverified, not settled by the first pick", () => {
          const judge = vi.fn((held: readonly InstanceId[]) => trial(judge.mock.calls.length === 1 ? [byX] : [], held));
          const merged = firstLegalTrial(cutShort(), judge, 0, unverified);
          if (!("legal" in merged)) throw new Error("hidden");
          expect(judge).toHaveBeenCalledTimes(EACH_PLAYER_DISCARD_JUDGE_CAP + 1);
          expect(merged.legal.targets).toEqual([a]);
          expect(merged.legal.costUnverified).toBe(true);
        });
      });

      it("cut short, a target listed twice by the widest wallet, short in one area and left without its discard in the other: offered", () => {
        // A play judged into its own area and into another (`judgePlay`) lists a variant once per area: it is short only
        // when every listing together reads short (`searchReasonOf`).
        const [a, , b] = t.ids as [InstanceId, InstanceId, InstanceId];
        const [va, vb] = [variant(a), variant(b)];
        const judge = vi.fn((held: readonly InstanceId[]) => {
          const { legal } = pays();
          if (held.length === 0)
            return {
              legal: { ...legal, targets: [a] },
              tried: [
                ...triedOf([va], [va]),
                { variant: vb, wallet: null, failure: null, searchReason: "insufficient_resources" as const },
                { variant: vb, wallet: null, failure: null, searchReason: "card_not_in_zone" as const },
              ],
            };
          if (judge.mock.calls.length > 1)
            return {
              ...short,
              failures: [va, vb].map((v) => ({ variant: v, reason: "insufficient_resources" as const })),
            };
          return { legal: { ...legal, targets: [a] }, tried: triedOf([va, vb], [va]) };
        });
        const merged = firstLegalTrial(cutShort(), judge, 0, unverified);
        if (!("legal" in merged)) throw new Error("hidden");
        expect(merged.legal.targets).toEqual([a, b]);
        expect(merged.legal.costUnverified).toBe(true);
      });

      it("a search that settles every variant before its cap: verified, B not added", () => {
        const [a, , b] = t.ids as [InstanceId, InstanceId, InstanceId];
        const [va, vb] = [variant(a), variant(b)];
        const judge = vi.fn(() => {
          const { legal } = pays();
          return {
            legal: { ...legal, targets: [a] },
            tried: [...triedOf([va], [va]), ...triedOf([vb], [], "no_valid_target" as never)],
          };
        });
        const merged = firstLegalTrial(cutShort(), judge, 0, unverified);
        if (!("legal" in merged)) throw new Error("hidden");
        expect(judge).toHaveBeenCalledTimes(1);
        expect(merged.legal.targets).toEqual([a]);
        expect(merged.legal.costUnverified).toBeUndefined();
      });

      it("a search cut short at its cap that finds nothing offers the action unverified rather than hide it", () => {
        const search = cutShort();
        expect(search.more?.().exhaustive).toBe(false);
        const judge = vi.fn(shortButWidest);
        const offer = vi.fn((_illegal: IllegalAction, _keep: unknown) => pays());
        const verdict = firstLegalTrial(search, judge, 0, offer);
        // The defaults, 31 other picks, then the widest wallet.
        expect(judge).toHaveBeenCalledTimes(EACH_PLAYER_DISCARD_JUDGE_CAP + 1);
        expect(judge).toHaveBeenLastCalledWith([]);
        expect(offer).toHaveBeenCalledWith(short.illegal, expect.any(Function));
        expect(verdict).toEqual(pays());
      });

      it("cut short, and short with nothing held back: every pick is short too, so the action is hidden", () => {
        const judge = vi.fn(() => short);
        // A stand-in variant: with no `failures` to read, a verdict's own reason covers every variant.
        const variant = { target: null, build: () => use(t.card, TYPED_ACTION.ref.id) };
        const keeps: boolean[] = [];
        const offer = (illegal: IllegalAction, keep: (v: typeof variant) => boolean) => {
          keeps.push(keep(variant));
          return keeps.at(-1) ? pays() : { illegal };
        };
        expect(firstLegalTrial(cutShort(), judge, 0, offer)).toBe(short);
        expect(keeps).toEqual([false]);
      });

      it("cut short, and accepted with nothing held back: that verdict, a real one", () => {
        const widest = pays([1]);
        const judge = vi.fn((held: readonly InstanceId[]) => (held.length > 0 ? short : widest));
        expect(firstLegalTrial(cutShort(), judge, 0, unverified)).toBe(widest);
      });
    });
  });
});
