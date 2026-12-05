/**
 * `AbilityCost.eachPlayer.discardFromHand` (#1218): "Hero Action: Each hero discards 2 cards from hand → discard this
 * card." (Atlantis, community pack `ff-namor-dh`), with synthetic cards. Each player picks their own cards, named up
 * front in `costChoices["cost.eachPlayer.discard"]`.
 *
 * Sources: RRG 1.8 "Cost" (p. 13): several costs are paid simultaneously; (p. 14): "A player cannot pay the original
 * cost or any of the additional costs individually; if they cannot pay for all of the costs at once, then they do not
 * pay any of the costs".
 */

import { describe, expect, it } from "vitest";
import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { Command, CostChoices } from "./commands.js";
import { EACH_PLAYER_DISCARD_SLOT } from "./each-player-cost.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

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

const deps: EngineDeps = depsOf(ATLANTIS_ACTION, BOTH_ACTION, HEROES_ACTION, HERO_EXHAUST_ACTION, HERO_DAMAGE_ACTION);
const CARDS = [ATLANTIS, BOTH, HEROES, HERO_EXHAUST, HERO_DAMAGE];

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
    // Not the first cards of each hand (the engine's default), to show the players' own picks are what is discarded.
    const mine = handOf(t.state, P1).slice(-2);
    const theirs = handOf(t.state, P2).slice(-2);
    const command = use(t.card, ATLANTIS_ACTION.ref.id, { [EACH_PLAYER_DISCARD_SLOT]: [...theirs, ...mine] });
    const { session, events } = driveSession(startSession(t.state), deps, [command]);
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

  it("with no picks named, legalActions' example names 2 cards from each hand and is accepted", () => {
    const t = table(2);
    const legal = offered(t.state, t.card);
    if (!legal || !("example" in legal) || !legal.example) throw new Error("no example command");
    const picks = (legal.example as { costChoices?: CostChoices }).costChoices?.[EACH_PLAYER_DISCARD_SLOT] ?? [];
    expect(picks.filter((id) => handOf(t.state, P1).includes(id))).toHaveLength(2);
    expect(picks.filter((id) => handOf(t.state, P2).includes(id))).toHaveLength(2);
    expect(applyCommand(t.state, legal.example, deps).ok).toBe(true);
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
    // Several candidates and no picks: the choice is each player's, so it is not made for them.
    expect(applyCommand(t.state, use(t.card, ATLANTIS_ACTION.ref.id), deps).ok).toBe(false);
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
    const apart = use(t.card, BOTH_ACTION.ref.id, { discard: [own!], [EACH_PLAYER_DISCARD_SLOT]: [other!, theirs] });
    expect(applyCommand(t.state, apart, deps).ok).toBe(true);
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
    const example = (legal.example as { costChoices?: CostChoices }).costChoices?.[EACH_PLAYER_DISCARD_SLOT] ?? [];
    expect(example.filter((id) => handOf(state, P2).includes(id))).toEqual([]);
    const { session } = driveSession(startSession(state), deps, [legal.example]);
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
