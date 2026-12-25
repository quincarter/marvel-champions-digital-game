/**
 * `AbilityCost.giveStatuses` (#1217): "Hero Action: Give your hero a tough status card. Then, stun and confuse your
 * hero → discard this card." (Stolen Unstable Molecules, community pack `ff-annihilus-dh`), with synthetic cards.
 *
 * Sources: RRG 1.8 "Cost" (p. 13): several costs are paid simultaneously; (p. 14): "A player cannot pay the original
 * cost or any of the additional costs individually; if they cannot pay for all of the costs at once, then they do not
 * pay any of the costs"; "Status Cards" (p. 41): a character cannot have more than one status card of each type.
 */

import type { KeywordInstance } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { cardsInPlay } from "./select.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, StatusName } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubEvent, stubSupport } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const YOUR_IDENTITY = { kind: "identityOf", player: { kind: "controller" } } as const;
const n = (value: number) => ({ kind: "const", value }) as const;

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
    // The card whose cost it is gave each of them.
    const givers = events.flatMap((e) => (e.type === "statusGiven" ? [e.sourceInstanceId] : []));
    expect(givers).toEqual([t.card, t.card, t.card]);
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

/** The ability's effect in the window tests: "place 1 resolved counter on this card", read to see it resolved. */
const RESOLVED: EffectSpec = { kind: "addCounters", target: { kind: "self" }, counterType: "resolved", amount: n(1) };

/**
 * An ally with `keyword` whose "Action: give this card these status cards → [nothing]" pays the cost on itself, so the
 * recipient's keywords are the ally's own. `extra`: more keywords, abilities and effects (an id `suffix` keeps the
 * card's id apart).
 */
function allyGiving(
  keyword: "steady" | "stalwart" | "vulnerable",
  statuses: readonly StatusName[],
  extra: {
    readonly suffix?: string;
    readonly keywords?: readonly KeywordInstance[];
    readonly abilities?: readonly ReturnType<typeof stubAbility>[];
    readonly effects?: readonly EffectSpec[];
  } = {},
) {
  const id = `${keyword}-${statuses.join("-")}${extra.suffix ?? ""}`;
  const ability = stubAbility(`${id}.action`, {
    trigger: { kind: "action" },
    cost: { giveStatuses: statuses.map((status) => ({ status, to: { kind: "self" } as const })) },
    effects: extra.effects ?? [],
  });
  const card = stubAlly({
    id,
    cost: 0,
    atk: 1,
    thw: 1,
    hp: 3,
    keywords: [{ name: keyword }, ...(extra.keywords ?? [])],
    abilities: [ability.ref, ...(extra.abilities ?? []).map((a) => a.ref)],
  });
  const allyDeps = depsOf(ability, ...(extra.abilities ?? []));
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

describe("`AbilityCost.giveStatuses` and vulnerable's discard that fails (#1217 review)", () => {
  // RRG 1.8 "Vulnerable" (p. 48) is a Forced Interrupt whose discard is attempted (RRG 1.8 "Discard", p. 16) and fails
  // on a card that cannot leave play ("'Cannot'", p. 11): the card stays and can take the cost's next status card.
  it("a vulnerable recipient under 'cannot leave play' takes stunned then confused and stays", () => {
    const stays = stubAbility("stays.constant", {
      trigger: { kind: "constant", rules: [{ kind: "cannotLeavePlay", target: { self: true } }] },
      effects: [],
    });
    const t = allyGiving("vulnerable", ["stunned", "confused"], { suffix: "-stays", abilities: [stays] });
    expect(t.isOffered(t.state)).toBe(true);
    const after = t.pay(t.state);
    expect(cardsInPlay(after)).toContain(t.id);
    expect(mustInstance(after, t.id).statuses).toMatchObject({ stunned: 1, confused: 1 });
  });

  it("a permanent vulnerable recipient takes both and stays, as vulnerable's own discard leaves it", () => {
    const permanent: KeywordInstance = { name: "permanent" };
    const t = allyGiving("vulnerable", ["stunned", "confused"], { suffix: "-permanent", keywords: [permanent] });
    expect(t.isOffered(t.state)).toBe(true);
    const after = t.pay(t.state);
    expect(cardsInPlay(after)).toContain(t.id);
    expect(mustInstance(after, t.id).statuses).toMatchObject({ stunned: 1, confused: 1 });
  });
});

describe("`AbilityCost.giveStatuses` through the 'would be given' window (#1217 review)", () => {
  // RRG 1.8 "Initiating Abilities" (p. 24, step 5): interrupts to a cost resolve before it is paid. The owner's
  // decision (#1217, 2026-12-05, A; FFG ruling April 2025, Target Spotter): a replaced card leaves it unpaid.
  const counters = (state: GameState, id: InstanceId, type: string): number =>
    mustInstance(state, id).counters[type] ?? 0;
  const bump = (counterType: string): EffectSpec => ({
    kind: "addCounters",
    target: { kind: "self" },
    counterType,
    amount: n(1),
  });

  it("an interrupt that replaces the stunned card: tough lands, stunned does not, the effect does not resolve", () => {
    const shield = stubAbility("shield.forced-interrupt", {
      trigger: {
        kind: "interrupt",
        forced: true,
        would: true,
        on: { on: "statusBeingGiven", selfIs: "target", eventIs: { status: "stunned" } },
      },
      effects: [{ kind: "replaceTriggeringEvent", with: [bump("shield")] }],
    });
    const t = allyGiving("steady", ["tough", "stunned"], {
      suffix: "-shield",
      abilities: [shield],
      effects: [RESOLVED],
    });
    expect(t.isOffered(t.state)).toBe(true);
    const after = t.pay(t.state);
    expect(mustInstance(after, t.id).statuses).toMatchObject({ tough: 1, stunned: 0 });
    expect(counters(after, t.id, "shield")).toBe(1);
    expect(counters(after, t.id, "resolved")).toBe(0);
  });

  it("an interrupt that only watches: every card lands and the effect resolves after it", () => {
    const watch = stubAbility("watch.forced-interrupt", {
      trigger: {
        kind: "interrupt",
        forced: true,
        on: { on: "statusBeingGiven", selfIs: "target", eventIs: { status: "stunned" } },
      },
      effects: [bump("seen")],
    });
    const t = allyGiving("steady", ["tough", "stunned"], { suffix: "-watch", abilities: [watch], effects: [RESOLVED] });
    const after = t.pay(t.state);
    expect(mustInstance(after, t.id).statuses).toMatchObject({ tough: 1, stunned: 1 });
    expect(counters(after, t.id, "seen")).toBe(1);
    expect(counters(after, t.id, "resolved")).toBe(1);
  });
});

describe("a lone `AbilityCost.giveStatus` through the 'would be given' window (#1217 review)", () => {
  const STUN_YOUR_HERO = { giveStatus: { status: "stunned", to: YOUR_IDENTITY } } satisfies AbilityCost;
  const CONFUSE_YOUR_HERO: EffectSpec = { kind: "giveStatus", target: YOUR_IDENTITY, status: "confused" };
  // "Forced Interrupt: When a character would gain a stunned status card, place 1 shield counter here instead."
  const SHIELD_INTERRUPT = stubAbility("lone-shield.forced-interrupt", {
    trigger: {
      kind: "interrupt",
      forced: true,
      would: true,
      on: { on: "statusBeingGiven", eventIs: { status: "stunned" } },
    },
    effects: [
      {
        kind: "replaceTriggeringEvent",
        with: [{ kind: "addCounters", target: { kind: "self" }, counterType: "shield", amount: n(1) }],
      },
    ],
  });
  const SHIELD = stubSupport({ id: "lone-shield", cost: 0, abilities: [SHIELD_INTERRUPT.ref] });
  // "Action: Stun your hero → place 1 resolved counter on this card."
  const LONE_ACTION = stubAbility("lone.action", {
    trigger: { kind: "action" },
    cost: STUN_YOUR_HERO,
    effects: [RESOLVED],
  });
  const LONE = stubSupport({ id: "lone", cost: 0, abilities: [LONE_ACTION.ref] });
  // An event: "Stun your hero → confuse your hero."
  const LONE_EVENT_ACTION = stubAbility("lone-event.action", {
    trigger: { kind: "action" },
    cost: STUN_YOUR_HERO,
    effects: [CONFUSE_YOUR_HERO],
  });
  const LONE_EVENT = stubEvent({ id: "lone-event", cost: 0, abilities: [LONE_EVENT_ACTION.ref] });
  const loneDeps = depsOf(SHIELD_INTERRUPT, LONE_ACTION, LONE_EVENT_ACTION);
  const LONE_CARDS = [SHIELD, LONE, LONE_EVENT];

  function loneTable(shielded: boolean) {
    const start = gameAtFirstTurn({ cards: LONE_CARDS, deps: loneDeps, deck: LONE_CARDS.map((c) => c.id) });
    const lone = playerCardIntoPlay(start, LONE.id);
    if (!shielded) return { state: lone.state, lone: lone.id, shield: null };
    const shield = playerCardIntoPlay(lone.state, SHIELD.id);
    return { state: shield.state, lone: lone.id, shield: shield.id };
  }
  const run = (state: GameState, command: Command): GameState => {
    const { session } = driveSession(startSession(state), loneDeps, [command]);
    const replayed = replay(session.log, loneDeps);
    expect(replayed.ok && replayed.state).toEqual(session.state);
    return session.state;
  };
  const counter = (state: GameState, id: InstanceId, type: string): number =>
    mustInstance(state, id).counters[type] ?? 0;

  it("an ability: the stunned card replaced leaves the cost unpaid and the effect unresolved; unreplaced, it resolves", () => {
    const shielded = loneTable(true);
    const after = run(shielded.state, use(shielded.lone, LONE_ACTION.ref.id));
    expect(mustInstance(after, heroOf(after)).statuses.stunned).toBe(0);
    expect(counter(after, shielded.shield!, "shield")).toBe(1);
    expect(counter(after, shielded.lone, "resolved")).toBe(0);

    const plain = loneTable(false);
    const paid = run(plain.state, use(plain.lone, LONE_ACTION.ref.id));
    expect(mustInstance(paid, heroOf(paid)).statuses.stunned).toBe(1);
    expect(counter(paid, plain.lone, "resolved")).toBe(1);
  });

  it("an event: the stunned card replaced, the event is still discarded and its effect does not resolve", () => {
    for (const isShielded of [true, false]) {
      const t = loneTable(isShielded);
      const given = giveCard(t.state, P1, LONE_EVENT.id);
      const after = run(given.state, {
        type: "playCard",
        playerId: P1,
        cardInstanceId: given.id,
        payment: [],
        attachToInstanceId: null,
      });
      expect(mustPlayer(after, P1).discard).toContain(given.id);
      const hero = mustInstance(after, heroOf(after));
      expect(hero.statuses).toMatchObject(isShielded ? { stunned: 0, confused: 0 } : { stunned: 1, confused: 1 });
    }
  });
});
