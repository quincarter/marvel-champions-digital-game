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
import { stubEvent, stubResource, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCards } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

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
