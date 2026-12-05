/**
 * `AbilityCost.giveStatuses` (#1217): "Hero Action: Give your hero a tough status card. Then, stun and confuse your
 * hero → discard this card." (Stolen Unstable Molecules, community pack `ff-annihilus-dh`), with synthetic cards.
 *
 * Sources: RRG 1.8 "Cost" (p. 13): several costs are paid simultaneously; (p. 14): "A player cannot pay the original
 * cost or any of the additional costs individually; if they cannot pay for all of the costs at once, then they do not
 * pay any of the costs"; "Status Cards" (p. 41): a character cannot have more than one status card of each type.
 */

import { describe, expect, it } from "vitest";
import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { cardsInPlay } from "./select.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { StatusName } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const YOUR_IDENTITY = { kind: "identityOf", player: { kind: "controller" } } as const;

/** "Hero Action: Give your hero a tough status card. Then, stun and confuse your hero → discard this card." */
const MOLECULES_ACTION = stubAbility("molecules.action", {
  trigger: { kind: "action" },
  cost: {
    giveStatuses: (["tough", "stunned", "confused"] as const).map((status) => ({ status, to: YOUR_IDENTITY })),
  } satisfies AbilityCost,
  effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
});
const MOLECULES = stubSupport({ id: "molecules", cost: 0, abilities: [MOLECULES_ACTION.ref] });
/** "Action: Stun your hero twice → discard this card": two of one type, which only a steady character holds. */
const TWICE_ACTION = stubAbility("twice.action", {
  trigger: { kind: "action" },
  cost: {
    giveStatus: { status: "stunned", to: YOUR_IDENTITY },
    giveStatuses: [{ status: "stunned", to: YOUR_IDENTITY }],
  },
  effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
});
const TWICE = stubSupport({ id: "twice", cost: 0, abilities: [TWICE_ACTION.ref] });

const deps: EngineDeps = depsOf(MOLECULES_ACTION, TWICE_ACTION);
const CARDS = [MOLECULES, TWICE];

function table(card = MOLECULES) {
  const start = gameAtFirstTurn({ cards: CARDS, deps, deck: CARDS.map((c) => c.id) });
  const put = playerCardIntoPlay(start, card.id);
  return { state: put.state, card: put.id };
}
const heroOf = (state: GameState): InstanceId => mustPlayer(state, P1).identity.instanceId;
const withStatus = (state: GameState, status: StatusName): GameState => {
  const id = heroOf(state);
  const hero = mustInstance(state, id);
  return {
    ...state,
    instances: { ...state.instances, [id]: { ...hero, statuses: { ...hero.statuses, [status]: 1 } } },
  };
};
const use = (card: InstanceId, abilityId: string): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: abilityId as never,
  payment: [],
});
function offered(state: GameState, card: InstanceId): boolean {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
  return actions.legal.some((entry) => entry.action.kind === "useAbility" && entry.action.instanceId === card);
}

describe("`AbilityCost.giveStatuses`: several status cards given as one cost (#1217)", () => {
  it("the hero takes tough, then stunned, then confused before the effect, and the card is discarded; replays", () => {
    const t = table();
    expect(offered(t.state, t.card)).toBe(true);
    const { session, events } = driveSession(startSession(t.state), deps, [use(t.card, MOLECULES_ACTION.ref.id)]);
    const replayed = replay(session.log, deps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
    const hero = mustInstance(session.state, heroOf(session.state));
    expect(hero.statuses).toMatchObject({ tough: 1, stunned: 1, confused: 1 });
    expect(cardsInPlay(session.state)).not.toContain(t.card);
    // Given in the printed order, all before the ability's effect resolves.
    const given = events.flatMap((e, i) => (e.type === "statusGiven" ? [[e.status, i] as const] : []));
    expect(given.map(([status]) => status)).toEqual(["tough", "stunned", "confused"]);
    const resolvedAt = events.findIndex((e) => e.type === "abilityResolved");
    expect(given.every(([, i]) => i < resolvedAt)).toBe(true);
  });

  for (const held of ["tough", "stunned", "confused"] as const) {
    it(`a hero already holding a ${held} status card cannot pay it: not offered, refused, nothing given`, () => {
      const t = table();
      const state = withStatus(t.state, held);
      expect(offered(state, t.card)).toBe(false);
      const refused = applyCommand(state, use(t.card, MOLECULES_ACTION.ref.id), deps);
      expect(refused.ok).toBe(false);
      if (refused.ok) throw new Error("unreachable");
      expect(refused.error.code).toBe("no_valid_target");
      expect(refused.error.message).toContain(held);
    });
  }

  it("two stunned cards to one hero are counted together: a hero with no steady cannot hold both", () => {
    const t = table(TWICE);
    expect(offered(t.state, t.card)).toBe(false);
    const refused = applyCommand(t.state, use(t.card, TWICE_ACTION.ref.id), deps);
    expect(refused.ok).toBe(false);
    expect(mustInstance(t.state, heroOf(t.state)).statuses.stunned).toBe(0);
  });
});

/**
 * An ally with `keyword` whose "Action: give this card these status cards → [nothing]" pays the cost on itself, so the
 * recipient's keywords are the ally's own.
 */
function allyGiving(keyword: "steady" | "stalwart" | "vulnerable", statuses: readonly StatusName[]) {
  const id = `${keyword}-${statuses.join("-")}`;
  const ability = stubAbility(`${id}.action`, {
    trigger: { kind: "action" },
    cost: { giveStatuses: statuses.map((status) => ({ status, to: { kind: "self" } as const })) },
    effects: [],
  });
  const card = stubAlly({
    id,
    cost: 0,
    atk: 1,
    thw: 1,
    hp: 3,
    keywords: [{ name: keyword }],
    abilities: [ability.ref],
  });
  const allyDeps = depsOf(ability);
  const start = gameAtFirstTurn({ cards: [card], deps: allyDeps, deck: [card.id] });
  const put = playerCardIntoPlay(start, card.id);
  const command = use(put.id, ability.ref.id);
  const isOffered = (state: GameState): boolean => {
    const actions = legalActions(state, P1, allyDeps);
    if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
    return actions.legal.some((entry) => entry.action.kind === "useAbility" && entry.action.instanceId === put.id);
  };
  const pay = (state: GameState): GameState => {
    const { session } = driveSession(startSession(state), allyDeps, [command]);
    const replayed = replay(session.log, allyDeps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
    return session.state;
  };
  const refused = (state: GameState): boolean => !applyCommand(state, command, allyDeps).ok;
  const stunnedOnce = (state: GameState): GameState => {
    const ally = mustInstance(state, put.id);
    return {
      ...state,
      instances: { ...state.instances, [put.id]: { ...ally, statuses: { ...ally.statuses, stunned: 1 } } },
    };
  };
  return { state: put.state, id: put.id, isOffered, pay, refused, stunnedOnce };
}

describe("`AbilityCost.giveStatuses` and the recipient's keywords (#1217 review)", () => {
  it("steady: two stunned cards are payable and both land; with one stunned already held, refused", () => {
    const t = allyGiving("steady", ["stunned", "stunned"]);
    expect(t.isOffered(t.state)).toBe(true);
    expect(mustInstance(t.pay(t.state), t.id).statuses.stunned).toBe(2);
    const held = t.stunnedOnce(t.state);
    expect(t.isOffered(held)).toBe(false);
    expect(t.refused(held)).toBe(true);
  });

  it("stalwart: tough then stunned is refused, since it cannot take the stunned card", () => {
    const t = allyGiving("stalwart", ["tough", "stunned"]);
    expect(t.isOffered(t.state)).toBe(false);
    expect(t.refused(t.state)).toBe(true);
    expect(mustInstance(t.state, t.id).statuses.tough).toBe(0);
  });

  it("vulnerable: stunned then confused is refused (the first would discard it); confused alone is paid, then discarded", () => {
    // Engine reading (given-statuses-cost.ts): a card discarded part-way could not take the rest of the cost.
    const both = allyGiving("vulnerable", ["stunned", "confused"]);
    expect(both.isOffered(both.state)).toBe(false);
    expect(both.refused(both.state)).toBe(true);
    const alone = allyGiving("vulnerable", ["confused"]);
    expect(alone.isOffered(alone.state)).toBe(true);
    const after = alone.pay(alone.state);
    expect(cardsInPlay(after)).not.toContain(alone.id);
  });
});
