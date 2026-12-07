/**
 * `spendCover` tells a search cut short at its caps apart from one that found no payment (#1290, Codex): a shortfall's
 * cover asks the payer on `cutShort`, and leaves the cost unpaid only on `none` (owner ruling B, #1235).
 */
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command, Payment } from "./commands.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { canPaySpend, spendCover } from "./payable.js";
import { mustInstance, mustPlayer } from "./query.js";
import { poolTotal, type ResourcePool } from "./resources.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubAlly, stubEvent, stubResource, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCards } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

/** One printed [energy], and "Interrupt: When you spend this card → generate an [energy]": two options per card. */
const SPARK_SPENT = stubAbility("cover-spark.spent", {
  trigger: { kind: "resource", whenSpent: true },
  generates: { energy: 1 },
  effects: [],
});
const SPARK = stubResource({ id: "cover-spark", icons: 0, produces: { energy: 1 }, abilities: [SPARK_SPENT.ref] });
const YOUR_IDENTITY = { categories: ["identity"], controller: "you" } as const;
/** "Resource: Exhaust this card and take 1 damage → generate 25 [wild]": a Grim Resolve that pays a whole cost. */
const MEGA_RESOURCE = stubAbility("cover-mega.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true, damageSelf: 1 },
  generates: { kind: "amount", resource: "wild", amount: { kind: "const", value: 25 } },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const MEGA = stubSupport({ id: "cover-mega", cost: 0, abilities: [MEGA_RESOURCE.ref] });
/** "Forced Interrupt: when your identity would take damage, prevent all of it": the Mega's cost fails. */
const WALL_ABILITY = stubAbility("cover-wall.interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: YOUR_IDENTITY } },
  effects: [{ kind: "preventDamage" }],
});
const WALL = stubSupport({ id: "cover-wall", cost: 0, abilities: [WALL_ABILITY.ref] });
/** A resource card: "Interrupt: When you spend this card, give your hero a tough status card → generate a [wild]." */
const WARD_SPENT = stubAbility("cover-ward.when-spent", {
  trigger: { kind: "resource", whenSpent: true },
  cost: { giveStatus: { status: "tough", to: { kind: "identityOf", player: { kind: "controller" } } } },
  generates: { wild: 1 },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const WARD = stubResource({ id: "cover-ward", icons: 0, abilities: [WARD_SPENT.ref] });
const MARK: EffectSpec = {
  kind: "addCounters",
  target: { kind: "identityOf", player: { kind: "controller" } },
  counterType: "resolved",
  amount: { kind: "const", value: 1 },
};
const MARK_ACTION = stubAbility("cover-mark.action", { trigger: { kind: "action" }, effects: [MARK] });
/** A 25-cost event. */
const BIG = stubEvent({ id: "cover-big", cost: 25, abilities: [MARK_ACTION.ref] });
const deps: EngineDeps = depsOf(SPARK_SPENT, MEGA_RESOURCE, WALL_ABILITY, WARD_SPENT, MARK_ACTION);

/** P1 holding `count` Sparks and nothing else. */
function holding(count: number): GameState {
  const sparks = Array.from({ length: count }, () => SPARK.id);
  const start = gameAtFirstTurn({ cards: [SPARK], deps, deck: sparks });
  const given = giveCards(start, P1, ...sparks);
  return {
    ...given.state,
    players: given.state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [...given.ids] } : p)),
  };
}

describe("a cover search cut short is not proof that nothing covers (`spendCover`)", () => {
  it("a judge only a payment of nine options passes, among 28 options: past the caps, so cut short", () => {
    // Every size below nine is listed first (sizes 4 and up only in part, `MAX_SUBSETS` each), so the search runs past
    // its 8000 in all before it reaches nine. `canPaySpend` read that as "nothing pays", and the shortfall left the
    // cost unpaid without asking the payer.
    const state = holding(14);
    const judge = (_pool: ResourcePool, payment: readonly Payment[]) => payment.length === 9;
    expect(spendCover(state, deps, P1, { generic: 1 }, 0, null, judge)).toBe("cutShort");
    expect(canPaySpend(state, deps, P1, { generic: 1 }, 0, null, judge)).toBe(false);
  });

  it("a judge nothing passes, over a hand small enough to list whole: none", () => {
    const state = holding(3);
    expect(spendCover(state, deps, P1, { generic: 1 }, 0, null, () => false)).toBe("none");
  });

  it("a judge a small payment passes: pays", () => {
    const state = holding(14);
    const judge = (_pool: ResourcePool, payment: readonly Payment[]) => payment.length === 2;
    expect(spendCover(state, deps, P1, { generic: 1 }, 0, null, judge)).toBe("pays");
  });
});

describe("a shortfall whose only cover lies past the search's caps (`Ledger.short`, #1235 ruling B)", () => {
  // The Mega's 25 [wild] are lost (the wall prevents its damage), so the 25-cost event is 25 short. P1 holds 12 Sparks
  // (1 [energy], or 2 spent with their use) and 2 Wards (0, or a [wild] for a tough status card, of which the hero
  // holds one). Everything plain makes 12; every card spent its best way gives two tough cards, which no payment can
  // pay; the cover is the twelve Sparks' uses and one Ward's (25), thirteen of 28 options, far past the caps. Read as
  // "nothing covers", the event was abandoned without asking; the payer is asked, and only their answer decides.
  function setUp() {
    const hand = [...Array.from({ length: 12 }, () => SPARK.id), WARD.id, WARD.id, BIG.id];
    let state = gameAtFirstTurn({
      cards: [SPARK, MEGA, WALL, WARD, BIG],
      deps,
      deck: [MEGA.id, WALL.id, ...hand],
    });
    const mega = playerCardIntoPlay(state, MEGA.id);
    state = playerCardIntoPlay(mega.state, WALL.id).state;
    const given = giveCards(state, P1, ...hand);
    state = {
      ...given.state,
      players: given.state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [...given.ids] } : p)),
    };
    const card = given.ids[14]!;
    const play: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: card,
      payment: [{ ability: { instanceId: mega.id, abilityId: MEGA_RESOURCE.ref.id } }],
      attachToInstanceId: null,
    };
    return { state, card, play, sparks: given.ids.slice(0, 12), ward: given.ids[12]! };
  }
  const resolved = (state: GameState): number =>
    mustInstance(state, mustPlayer(state, P1).identity.instanceId).counters["resolved"] ?? 0;
  const ofType = <T extends GameEvent["type"]>(events: readonly GameEvent[], type: T) =>
    events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
  function run(answer: (state: GameState, t: ReturnType<typeof setUp>) => readonly string[]) {
    const t = setUp();
    const asked: number[] = [];
    const pick = (current: GameState): readonly string[] => {
      const choice = current.pendingChoice;
      if (choice?.prompt.kind === "spendResources" && choice.prompt.shortfall) {
        asked.push(1);
        return answer(current, t);
      }
      return defaultPick(current);
    };
    return { t, asked, ...runCommandsPicking(t.state, deps, pick, t.play) };
  }
  const usesOf = (state: GameState, ids: readonly InstanceId[]): string[] =>
    (state.pendingChoice?.options ?? []).flatMap((o) =>
      o.ref?.kind === "ability" && ids.includes(o.ref.instanceId) ? [o.optionId] : [],
    );

  it("the payer is asked; the covering answer pays and the event resolves", () => {
    const { asked, state, events, t } = run((s, t) => [...usesOf(s, t.sparks), usesOf(s, [t.ward])[0]!]);
    expect(asked).toEqual([1]);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(resolved(state)).toBe(1);
    // What the event finally paid, logged for the readers of the log (`playPaymentSettled`): the Mega's 25 lost, the
    // 24 [energy] and the [wild] of the cover in their place. `cardPlayed` had logged the 25 [wild] as priced.
    expect(ofType(events, "cardPlayed")).toEqual([expect.objectContaining({ resourcesPaid: 25 })]);
    const [settled] = ofType(events, "playPaymentSettled");
    expect(settled).toMatchObject({ instanceId: t.card, playerId: P1 });
    expect(settled && poolTotal(settled.paid) + poolTotal(settled.overpaid)).toBe(25);
  });

  it("the payer is asked; an empty answer leaves the event unpaid", () => {
    const { asked, state, events, t } = run(() => []);
    expect(asked).toEqual([1]);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: false })]);
    expect(ofType(events, "playCostNotPaid")).toEqual([expect.objectContaining({ instanceId: t.card })]);
    expect(resolved(state)).toBe(0);
  });
});

describe("a shortfall's cover leaves a hand discard still owed its cards (#1290 review, Codex)", () => {
  // "Resource: Exhaust this card and take 1 damage → generate a [wild]", prevented by the wall: the payment is 1 short.
  const GRIM_RESOURCE = stubAbility("cover-grim.resource", {
    trigger: { kind: "resource" },
    cost: { exhaustSelf: true, damageSelf: 1 },
    generates: { kind: "amount", resource: "wild", amount: { kind: "const", value: 1 } },
    effects: [],
  } as Omit<AbilityDefinition, "id">);
  const GRIM = stubSupport({ id: "cover-grim", cost: 0, abilities: [GRIM_RESOURCE.ref] });
  /** The same, generating 2 [wild], for a 2-cost play: 2 short. */
  const GRIM_TWO_RESOURCE = stubAbility("cover-grim-two.resource", {
    trigger: { kind: "resource" },
    cost: { exhaustSelf: true, damageSelf: 1 },
    generates: { kind: "amount", resource: "wild", amount: { kind: "const", value: 2 } },
    effects: [],
  } as Omit<AbilityDefinition, "id">);
  const GRIM_TWO = stubSupport({ id: "cover-grim-two", cost: 0, abilities: [GRIM_TWO_RESOURCE.ref] });
  /** A cost-1 ally: "As an additional cost to play this card, each player discards 1 card from hand." */
  const TAXED_COST = stubAbility("cover-taxed.constant", {
    trigger: { kind: "constant", additionalCostToPlay: {} },
    cost: { eachPlayer: { discardFromHand: 1 } },
    effects: [],
  } as Omit<AbilityDefinition, "id">);
  const TAXED = stubAlly({ id: "cover-taxed", cost: 1, atk: 1, thw: 1, hp: 2, abilities: [TAXED_COST.ref] });
  /** "As an additional cost to play this card, each hero discards 1 card from hand" (heroes only; Atlantis, #1218). */
  const HERO_TAX_COST = stubAbility("cover-hero-tax.constant", {
    trigger: { kind: "constant", additionalCostToPlay: {} },
    cost: { eachPlayer: { discardFromHand: 1, heroesOnly: true } },
    effects: [],
  } as Omit<AbilityDefinition, "id">);
  const HERO_TAXED = stubAlly({
    id: "cover-hero-taxed",
    cost: 1,
    atk: 1,
    thw: 1,
    hp: 2,
    abilities: [HERO_TAX_COST.ref],
  });
  const TAXED_TWO = stubAlly({ id: "cover-taxed-two", cost: 2, atk: 1, thw: 1, hp: 2, abilities: [TAXED_COST.ref] });
  const SPARE = stubResource({ id: "cover-spare", icons: 1, produces: { energy: 1 } });
  const local: EngineDeps = depsOf(GRIM_RESOURCE, GRIM_TWO_RESOURCE, WALL_ABILITY, TAXED_COST, HERO_TAX_COST);

  /** Two players: P1 holds the ally and `spares` Spares, P2 two Spares (a choice, so the discard is asked). */
  function setUp(spares: number, two = false, heroesOnly = false) {
    const cards = [GRIM, GRIM_TWO, WALL, TAXED, TAXED_TWO, HERO_TAXED, SPARE];
    let state = gameAtFirstTurn({
      cards,
      deps: local,
      players: 2,
      deck: [...cards.map((c) => c.id), SPARE.id, SPARE.id, SPARE.id],
    });
    const grim = playerCardIntoPlay(state, (two ? GRIM_TWO : GRIM).id);
    state = playerCardIntoPlay(grim.state, WALL.id).state;
    const played = heroesOnly ? HERO_TAXED : two ? TAXED_TWO : TAXED;
    const mine = giveCards(state, P1, played.id, ...Array.from({ length: spares }, () => SPARE.id));
    const theirs = giveCards(mine.state, P2, SPARE.id, SPARE.id);
    state = {
      ...theirs.state,
      players: theirs.state.players.map((p) =>
        p.playerId === P1 ? { ...p, hand: [...mine.ids] } : p.playerId === P2 ? { ...p, hand: [...theirs.ids] } : p,
      ),
    };
    const card = mine.ids[0]!;
    const play: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: card,
      payment: [{ ability: { instanceId: grim.id, abilityId: (two ? GRIM_TWO_RESOURCE : GRIM_RESOURCE).ref.id } }],
      attachToInstanceId: null,
    };
    return { state, card, play, spares: mine.ids.slice(1) };
  }
  function run(spares: number, two = false, heroesOnly = false, edit: (state: GameState) => GameState = (x) => x) {
    const set = setUp(spares, two, heroesOnly);
    const t = { ...set, state: edit(set.state) };
    const asked: string[] = [];
    const pick = (current: GameState): readonly string[] => {
      const choice = current.pendingChoice;
      if (choice?.prompt.kind === "spendResources" && choice.prompt.shortfall) {
        asked.push(choice.options.map((o) => o.optionId).join(","));
        return choice.options.slice(0, 1).map((o) => o.optionId);
      }
      return defaultPick(current);
    };
    return { t, asked, ...runCommandsPicking(t.state, local, pick, t.play) };
  }
  const ofType = <T extends GameEvent["type"]>(events: readonly GameEvent[], type: T) =>
    events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

  it("P1's only Spare, the one card the discard can take: not offered as the cover, so the ally is not played", () => {
    const { asked, events, t, state } = run(1);
    expect(asked).toEqual([]);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: false })]);
    expect(ofType(events, "playCostNotPaid")).toEqual([expect.objectContaining({ instanceId: t.card })]);
    // The Spare was not spent to cover the shortfall: nothing joined the payment.
    expect(ofType(events, "playPaymentSettled")).toEqual([]);
    expect(mustPlayer(state, P1).hand).not.toContain(t.card);
  });

  it("two Spares: one covers the shortfall, the other is discarded, and the ally is played", () => {
    const { asked, events, t } = run(2);
    expect(asked).toHaveLength(1);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(ofType(events, "playCostNotPaid")).toEqual([]);
    expect(ofType(events, "cardPlayed")).toEqual([expect.objectContaining({ instanceId: t.card })]);
  });

  it("2 short with two Spares: covering takes both and leaves the discard none, so it is not offered", () => {
    // P1 has a choice for the discard (two Spares), so nothing is named; the only cover spends both.
    const { asked, events, t } = run(2, true);
    expect(asked).toEqual([]);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: false })]);
    expect(ofType(events, "playCostNotPaid")).toEqual([expect.objectContaining({ instanceId: t.card })]);
  });

  it("an alter-ego payer beside an 'each hero discards' cost: the hero-only discard asks nothing of them, so the cover is taken", () => {
    // P1 is in alter-ego form and pays; the discard asks only P2, a hero. P1's only Spare covers the shortfall.
    const alterEgo = (state: GameState): GameState => ({
      ...state,
      players: state.players.map((p) => ({
        ...p,
        identity: { ...p.identity, form: p.playerId === P1 ? ("alterEgo" as const) : ("hero" as const) },
      })),
    });
    const { asked, events, t, state } = run(1, false, true, alterEgo);
    expect(asked).toHaveLength(1);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
    expect(ofType(events, "playCostNotPaid")).toEqual([]);
    expect(mustPlayer(state, P1).hand).toEqual([]);
    expect(mustPlayer(state, P2).hand).toHaveLength(1);
    expect(ofType(events, "cardPlayed")).toEqual([expect.objectContaining({ instanceId: t.card })]);
  });

  it("a nested payment's cover: an unrelated play's pending discard below it does not hold back its cards", () => {
    // As the alter-ego test above, with an outer play's each-player discard still owed beneath the stack: it names
    // P1's only Spare, but it pays for another frame, so the cover of this play may spend the Spare.
    const outerOwed = (state: GameState): GameState => {
      const spare = mustPlayer(state, P1).hand[1]!;
      const outer: GameState["stack"][number] = {
        kind: "effects",
        frameId: "outer-play-cost",
        answer: null,
        effects: [
          {
            kind: "payEachPlayerDiscard",
            count: 1,
            players: [P1],
            named: [spare],
            abilityId: TAXED_COST.ref.id,
            paidFor: "outer-play",
          },
        ],
        cursor: 0,
        selfInstanceId: "outer-card",
        controllerId: P1,
        bindings: {},
        vars: {},
        scopedPlayerId: null,
      } as unknown as GameState["stack"][number];
      return { ...state, stack: [...state.stack, outer] };
    };
    const alterEgo = (state: GameState): GameState =>
      outerOwed({
        ...state,
        players: state.players.map((p) => ({
          ...p,
          identity: { ...p.identity, form: p.playerId === P1 ? ("alterEgo" as const) : ("hero" as const) },
        })),
      });
    const { asked, events } = run(1, false, true, alterEgo);
    expect(asked).toHaveLength(1);
    expect(ofType(events, "paymentShortfallSettled")).toEqual([expect.objectContaining({ covered: true })]);
  });
});
