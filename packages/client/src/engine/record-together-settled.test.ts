/**
 * `multiPayerPlays` reads who paid for a card from the settled payment (#1235, #1290 review): a resource ability whose
 * own cost failed (`resourceCostNotPaid`) paid nothing, and a shortfall's cover (logged after the `cardPlayed`) is a
 * payer. Driven by the real engine, on the engine's own test board (loaded with `import.meta.glob`, as
 * `shortfall-payment-sheet.test.ts` does).
 */

import { beforeAll, describe, expect, test } from "vitest";
import type { AbilityDefinition, Command, EngineDeps, GameEvent, GameState, InstanceId, PlayerId } from "@mc/engine";
import { initActor, type RecordFoldContext } from "./record-actor.js";
import { togetherFold } from "./record-together.js";

const MODULES = import.meta.glob(["../../../engine/src/testing/{abilities,fixtures,wave3,scenario,drive}.ts"]);

interface Stub {
  readonly ref: { readonly id: string };
}
interface Kit {
  stubAbility: (id: string, definition: AbilityDefinition) => Stub;
  depsOf: (...abilities: Stub[]) => EngineDeps;
  stubSupport: (spec: object) => { id: string };
  stubEvent: (spec: object) => { id: string };
  stubResource: (spec: object) => { id: string };
  gameAtFirstTurn: (options: { cards: object[]; deps: EngineDeps; deck: string[]; players: number }) => GameState;
  playerCardIntoPlay: (state: GameState, card: string, player: PlayerId) => { state: GameState; id: InstanceId };
  giveCards: (state: GameState, player: PlayerId, ...cards: string[]) => { state: GameState; ids: InstanceId[] };
  giveCard: (state: GameState, player: PlayerId, card: string) => { state: GameState; id: InstanceId };
  defaultPick: (state: GameState) => readonly string[];
  runCommandsPicking: (
    state: GameState,
    deps: EngineDeps,
    pick: (state: GameState) => readonly string[],
    ...commands: Command[]
  ) => { state: GameState; events: readonly GameEvent[] };
  P1: PlayerId;
  P2: PlayerId;
}

let kit: Kit;
let deps: EngineDeps;
const IDS = { grim: "tg-grim", wall: "tg-wall", allied: "tg-allied", spare: "tg-spare", lever: "tg-lever" };

beforeAll(async () => {
  const merged: Record<string, unknown> = {};
  for (const load of Object.values(MODULES)) Object.assign(merged, await load());
  kit = merged as unknown as Kit;
  const grim = kit.stubAbility("tg-grim.resource", {
    trigger: { kind: "resource" },
    cost: { exhaustSelf: true, damageSelf: 1 },
    generates: { kind: "amount", resource: "wild", amount: { kind: "const", value: 1 } },
    effects: [],
  } as Omit<AbilityDefinition, "id"> as AbilityDefinition);
  const wall = kit.stubAbility("tg-wall.interrupt", {
    trigger: {
      kind: "interrupt",
      forced: true,
      on: { on: "dealDamage", targetIs: { categories: ["identity"], controller: "you" } },
    },
    effects: [{ kind: "preventDamage" }],
  } as AbilityDefinition);
  const mark = kit.stubAbility("tg-mark.action", { trigger: { kind: "action" }, effects: [] } as AbilityDefinition);
  const lever = kit.stubAbility("tg-lever.action", {
    trigger: { kind: "action" },
    cost: { resources: 1 },
    effects: [],
  } as AbilityDefinition);
  LEVER_USE = lever.ref.id;
  deps = kit.depsOf(grim, wall, mark, lever);
  CARDS = [
    kit.stubSupport({ id: IDS.grim, cost: 0, abilities: [grim.ref] }),
    kit.stubSupport({ id: IDS.wall, cost: 0, abilities: [wall.ref] }),
    kit.stubEvent({ id: IDS.allied, cost: 2, keywords: [{ name: "alliance" }], abilities: [mark.ref] }),
    kit.stubSupport({ id: IDS.lever, cost: 1, keywords: [{ name: "alliance" }], abilities: [lever.ref] }),
    kit.stubResource({ id: IDS.spare, icons: 1, produces: { energy: 1 } }),
  ];
  GRIM_USE = grim.ref.id;
});
let CARDS: { id: string }[];
let GRIM_USE: string;
let LEVER_USE: string;

/** Two players with nothing in hand; the Grim (and the wall that makes its cost fail, unless `wall` is false) in play. */
function board(grimOwner: PlayerId, wall: boolean) {
  const deck = [...CARDS.map((c) => c.id), IDS.lever, IDS.grim, IDS.spare, IDS.spare];
  let state = kit.gameAtFirstTurn({ cards: CARDS, deps, deck, players: 2 });
  state = { ...state, players: state.players.map((p) => ({ ...p, hand: [], deck: [...p.hand, ...p.deck] })) };
  const grim = kit.playerCardIntoPlay(state, IDS.grim, grimOwner);
  state = grim.state;
  if (wall) state = kit.playerCardIntoPlay(state, IDS.wall, grimOwner).state;
  const card = kit.giveCard(state, kit.P1, IDS.allied);
  return { state: card.state, grim: grim.id, card: card.id };
}

function play(card: InstanceId, payment: readonly object[]): Command {
  return { type: "playCard", playerId: kit.P1, cardInstanceId: card, payment, attachToInstanceId: null } as Command;
}

const grimUse = (grim: InstanceId) => ({ ability: { instanceId: grim, abilityId: GRIM_USE } });

/** Folds the run's events (each against the state after the command, as the record does) and reads the counts. */
function multiPayerPlays(state: GameState, events: readonly GameEvent[]): Record<string, number> {
  let together = togetherFold.init();
  for (const event of events) {
    const ctx: RecordFoldContext = {
      actor: null,
      actorBefore: null,
      tracker: initActor(),
      state,
      round: 1,
      cardIdAt: (instance) => state.instances[instance]?.cardId ?? "",
    };
    together = togetherFold.step(together, event, ctx);
  }
  const counts = togetherFold.finish(together);
  return { p1: counts[kit.P1]?.multiPayerPlays ?? 0, p2: counts[kit.P2]?.multiPayerPlays ?? 0 };
}

describe("multiPayerPlays reads the settled payment (#1235)", () => {
  test("a shortfall covered by a second player's hand card credits both players", () => {
    // The cost is 2: P1 pays a hand card and a Grim whose cost fails (the wall prevents its damage), so P1 is alone and
    // short by 1; P2 pays only in the cover, logged after the `cardPlayed`.
    const t = board(kit.P1, true);
    const own = kit.giveCard(t.state, kit.P1, IDS.spare);
    const spare = kit.giveCard(own.state, kit.P2, IDS.spare);
    const pick = (current: GameState): readonly string[] => {
      const choice = current.pendingChoice;
      if (choice?.prompt.kind === "spendResources" && choice.prompt.shortfall) return [`hand:${spare.id}`];
      return kit.defaultPick(current);
    };
    const { state, events } = kit.runCommandsPicking(
      spare.state,
      deps,
      pick,
      play(t.card, [grimUse(t.grim), { fromHand: own.id }]),
    );
    expect(events.map((e) => e.type)).toContain("paymentShortfallSettled");
    expect(multiPayerPlays(state, events)).toEqual({ p1: 1, p2: 1 });
  });

  test("a second player's resource ability whose cost fails, and who pays nothing else, is no payer", () => {
    const t = board(kit.P2, true);
    const given = kit.giveCards(t.state, kit.P1, IDS.spare, IDS.spare);
    const [spare, more] = given.ids as [InstanceId, InstanceId];
    const { state, events } = kit.runCommandsPicking(
      given.state,
      deps,
      kit.defaultPick,
      play(t.card, [grimUse(t.grim), { fromHand: spare }, { fromHand: more }]),
    );
    expect(events.map((e) => e.type)).toContain("resourceCostNotPaid");
    expect(multiPayerPlays(state, events)).toEqual({ p1: 0, p2: 0 });
  });

  test("the same payment with the second player's resource ability paid counts for both", () => {
    const t = board(kit.P2, false);
    const spare = kit.giveCard(t.state, kit.P1, IDS.spare);
    const { state, events } = kit.runCommandsPicking(
      spare.state,
      deps,
      kit.defaultPick,
      play(t.card, [grimUse(t.grim), { fromHand: spare.id }]),
    );
    expect(multiPayerPlays(state, events)).toEqual({ p1: 1, p2: 1 });
  });
});

describe("a shortfall's cover by resource abilities (#1290 review)", () => {
  const shortfall = (state: GameState) => {
    const choice = state.pendingChoice;
    return choice?.prompt.kind === "spendResources" && choice.prompt.shortfall ? true : false;
  };

  test("a cover made only of another player's resource ability credits both players", () => {
    // P1: a hand card and a Grim whose cost fails (short by 1). P2 covers with a resource ability alone, which logs
    // `resourcesGenerated` but no `paymentCommitted`.
    const t = board(kit.P1, true);
    const own = kit.giveCard(t.state, kit.P1, IDS.spare);
    const theirs = kit.playerCardIntoPlay(own.state, IDS.grim, kit.P2);
    const pick = (current: GameState): readonly string[] =>
      shortfall(current) ? [`ability:${theirs.id}:${GRIM_USE}`] : kit.defaultPick(current);
    const { state, events } = kit.runCommandsPicking(
      theirs.state,
      deps,
      pick,
      play(t.card, [grimUse(t.grim), { fromHand: own.id }]),
    );
    expect(events).toContainEqual(expect.objectContaining({ type: "paymentShortfallSettled", covered: true }));
    expect(multiPayerPlays(state, events)).toEqual({ p1: 1, p2: 1 });
  });

  test("a cover whose own cost fails is no payer; the cover that follows is", () => {
    // P2's Grim (behind P2's wall) fails as the first cover; P1's second hand card then covers: P2 paid nothing.
    const t = board(kit.P1, true);
    const given = kit.giveCards(t.state, kit.P1, IDS.spare, IDS.spare);
    const [first, second] = given.ids as [InstanceId, InstanceId];
    const grim = kit.playerCardIntoPlay(given.state, IDS.grim, kit.P2);
    const wall = kit.playerCardIntoPlay(grim.state, IDS.wall, kit.P2);
    let asked = 0;
    const pick = (current: GameState): readonly string[] => {
      if (!shortfall(current)) return kit.defaultPick(current);
      asked += 1;
      return asked === 1 ? [`ability:${grim.id}:${GRIM_USE}`] : [`hand:${second}`];
    };
    const { state, events } = kit.runCommandsPicking(
      wall.state,
      deps,
      pick,
      play(t.card, [grimUse(t.grim), { fromHand: first }]),
    );
    expect(events.filter((e) => e.type === "resourceCostNotPaid")).toHaveLength(2);
    expect(multiPayerPlays(state, events)).toEqual({ p1: 0, p2: 0 });
  });

  test("a failed cover followed by another player's resource ability cover credits only the one that paid", () => {
    // P1 has the wall and two Grims; P1's first fails initially, the cover by P1's second fails too, and P2's
    // (unwalled) Grim then covers.
    const t = board(kit.P1, true);
    const own = kit.giveCard(t.state, kit.P1, IDS.spare);
    const second = kit.playerCardIntoPlay(own.state, IDS.grim, kit.P1);
    const theirs = kit.playerCardIntoPlay(second.state, IDS.grim, kit.P2);
    let asked = 0;
    const pick = (current: GameState): readonly string[] => {
      if (!shortfall(current)) return kit.defaultPick(current);
      asked += 1;
      return asked === 1 ? [`ability:${second.id}:${GRIM_USE}`] : [`ability:${theirs.id}:${GRIM_USE}`];
    };
    const { state, events } = kit.runCommandsPicking(
      theirs.state,
      deps,
      pick,
      play(t.card, [grimUse(t.grim), { fromHand: own.id }]),
    );
    expect(events.filter((e) => e.type === "resourceCostNotPaid")).toHaveLength(2);
    expect(multiPayerPlays(state, events)).toEqual({ p1: 1, p2: 1 });
  });
});

describe("a play's payment closes once settled (#1290 review)", () => {
  const spent = (spenderId: string, payingFor: string) =>
    ({
      type: "paymentCommitted",
      playerId: "p1",
      payingForInstanceId: payingFor,
      fromHand: [{ instanceId: "x", cardId: "x", spenderId, resources: {} }],
    }) as unknown as GameEvent;
  const played = (instanceId: string) =>
    ({
      type: "cardPlayed",
      playerId: "p1",
      instanceId,
      cardId: "c",
      resourcesPaid: 1,
      paid: {},
    }) as unknown as GameEvent;
  const resourceUse = {
    type: "resourcesGenerated",
    playerId: "p1",
    instanceId: "g",
    abilityId: "a",
    amount: 1,
    pool: {},
  } as unknown as GameEvent;
  const state = { players: [], instances: {}, cardPool: {} } as unknown as GameState;
  const run = (events: GameEvent[]) => multiPayerPlays(state, events);

  test("a card played alone and later used with another player's hand card (its action's payment) is no joint play", () => {
    // `useAbility` names the ability's own card as the card paid for.
    expect(run([spent("p1", "s1"), played("s1"), spent("p2", "s1")])).toEqual({ p1: 0, p2: 0 });
  });

  test("a card played twice in a turn keeps the first joint play's credit and counts the second on its own", () => {
    const joint = [{ ...resourceUse, playerId: "p2" } as GameEvent, spent("p1", "s1"), played("s1")];
    expect(run([...joint, played("s1")])).toEqual({ p1: 1, p2: 1 });
    const settled = {
      type: "playPaymentSettled",
      playerId: "p1",
      instanceId: "s1",
      paid: {},
      overpaid: {},
    } as unknown as GameEvent;
    expect(run([...joint, settled, ...joint])).toEqual({ p1: 2, p2: 2 });
  });

  test("a resource ability used for another play while a cover's costs resolve is not the covered play's", () => {
    // Hand-built (the real engine's interrupt window here needs a card the test board lacks): P1 pays s1 with a hand
    // card and a Grim whose cost fails, P2's Grim covers it, and an interrupt s2 is paid by P1's Grim and P2's hand.
    const use = (playerId: string, instanceId: string, payingFor?: string) =>
      ({ ...resourceUse, playerId, instanceId, ...(payingFor ? { payingForInstanceId: payingFor } : {}) }) as GameEvent;
    const failed = {
      type: "resourceCostNotPaid",
      playerId: "p1",
      instanceId: "g",
      abilityId: "a",
      lost: {},
      payingForInstanceId: "s1",
      stillCovered: false,
      spentFromHand: false,
    } as unknown as GameEvent;
    const covered = {
      type: "paymentShortfallSettled",
      playerId: "p1",
      payingForInstanceId: "s1",
      covered: true,
      pool: {},
    } as unknown as GameEvent;
    const events = [
      use("p1", "g"),
      spent("p1", "s1"),
      played("s1"),
      failed,
      covered,
      use("p2", "h", "s1"),
      use("p1", "g2", "s2"),
      spent("p2", "s2"),
      played("s2"),
    ];
    expect(run(events)).toEqual({ p1: 2, p2: 2 });
  });

  test("a support paid with an ordinary resource ability, then used with another player's hand card, is no joint play", () => {
    // No resource cost fails, so the engine logs no `playPaymentSettled`; the action's payment names the support.
    const t = board(kit.P1, false);
    const lever = kit.giveCard(t.state, kit.P1, IDS.lever);
    const theirs = kit.giveCard(lever.state, kit.P2, IDS.spare);
    const first = kit.runCommandsPicking(theirs.state, deps, kit.defaultPick, play(lever.id, [grimUse(t.grim)]));
    const use = {
      type: "useAbility",
      playerId: kit.P1,
      cardInstanceId: lever.id,
      abilityId: LEVER_USE,
      payment: [{ fromHand: theirs.id }],
    } as unknown as Command;
    const second = kit.runCommandsPicking(first.state, deps, kit.defaultPick, use);
    const events = [...first.events, ...second.events];
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "paymentCommitted",
        payingForInstanceId: lever.id,
        fromHand: [expect.objectContaining({ spenderId: kit.P2 })],
      }),
    );
    expect(events.map((e) => e.type)).not.toContain("playPaymentSettled");
    expect(multiPayerPlays(second.state, events)).toEqual({ p1: 0, p2: 0 });
  });
});
