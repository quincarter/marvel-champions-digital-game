import { expect, test } from "vitest";
import { applyCommand, cardsInPlay, legalActions, type ActionRef } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import {
  beginPayment,
  cardTapOption,
  exhaustPickTiles,
  offerPick,
  paymentCardState,
  paymentView,
  setPaymentX,
  severalWaysCards,
  sourceCardsOf,
  togglePayment,
} from "./payment-model.js";
import { mariaState } from "../store/dev-maria-hill-game.js";

test("two Organizational Supports exhaust four cards between them, and the engine takes the payment", async () => {
  const { game } = await mariaState({
    hand: ["50014", "50009", "50014"],
    play: ["50022", "50016", "50008", "50018"],
  });
  const me = game.players[0]!;
  const code = (id: string) => game.instances[id]?.cardId as string;
  const iliad = me.hand.find((id) => code(id) === "50009")!;
  const legal = legalActions(game, me.playerId, POOL_DEPS);
  if (legal.kind !== "turn") throw new Error("expected a turn");
  const entry = legal.legal.find((e) => e.action.kind === "playCard" && e.action.instanceId === iliad)!;
  let payment = beginPayment(game, me.playerId, entry.action, null, POOL_DEPS)!;
  const view = () => paymentView(game, me.playerId, payment, "The Iliad", POOL_DEPS);
  // The Iliad costs 6: each copy's own resource, and one from each card exhausted.
  for (const card of view().tableSources.filter((tile) => tile.exhaustFor)) {
    const tile = view().tableSources.find((t) => t.exhaustFor && t.instanceId === card.instanceId)!;
    payment = togglePayment(payment, tile.optionId);
  }
  expect(view().paid).toBe(6);
  const result = applyCommand(game, view().command!, POOL_DEPS);
  if (!result.ok) throw new Error(result.error.message);
  const after = result.state;
  expect(cardsInPlay(after).map(code)).toContain("50009");
  expect(["50022", "50016", "50008", "50018"].map((c) => cardsInPlay(after).find((id) => code(id) === c)!)).toSatisfy(
    (ids: string[]) => ids.every((id) => after.instances[id]!.exhausted),
  );
  expect(after.players[0]!.hand).toEqual([]);
}, 60_000);

// Fourteen cards make 469 sets of up to three, more than the engine lists: a set it left out is priced on the tap.
test.each(["from the first", "from the last"])(
  "fourteen cards to exhaust, picked %s: three for each copy",
  async (order) => {
    const play = "50022 50016 50008 50018 50017 50019 50020 50021 50023 50013 50012 50016 50017 50019".split(" ");
    const { game } = await mariaState({ hand: ["50014", "50009", "50014"], play });
    const me = game.players[0]!;
    const iliad = me.hand.find((id) => (game.instances[id]?.cardId as string) === "50009")!;
    let payment = beginPayment(game, me.playerId, { kind: "playCard", instanceId: iliad }, null, POOL_DEPS)!;
    const all = exhaustPickTiles(game, payment).map((tile) => tile.instanceId);
    expect(all).toHaveLength(14);
    const cards = order === "from the first" ? all : [...all].reverse();
    for (const card of cards.slice(0, 6)) {
      const tile = exhaustPickTiles(game, payment).find((t) => t.instanceId === card)!;
      expect(tile.lockedReason).toBeNull();
      payment = togglePayment(offerPick(game, me.playerId, payment, tile.optionId, POOL_DEPS), tile.optionId);
    }
    const tiles = exhaustPickTiles(game, payment);
    expect(new Set(tiles.filter((tile) => tile.spent).map((tile) => tile.instanceId))).toEqual(
      new Set(cards.slice(0, 6)),
    );
    expect(tiles.find((tile) => !tile.spent)!.lockedReason).toBe("exhausts up to 3 cards");
    // Each copy's own resource and at least one from each card.
    const view = paymentView(game, me.playerId, payment, "The Iliad", POOL_DEPS);
    expect(view.paid).toBeGreaterThanOrEqual(8);
    expect(view.command).not.toBeNull();
  },
  60_000,
);

test("raising X keeps a picked set the engine did not list", async () => {
  // Lethal Intent (22010) costs X.
  const play = "50022 50016 50008 50018 50017 50019 50020 50021 50023 50013 50012 50016 50017 50019".split(" ");
  const { game } = await mariaState({ hand: ["22010", "50014"], play });
  const me = game.players[0]!;
  const action = { kind: "playCard", instanceId: me.hand[0]! } as const;
  let payment = beginPayment(game, me.playerId, action, null, POOL_DEPS)!;
  const last = exhaustPickTiles(game, payment).slice(-3);
  for (const { optionId } of last) {
    payment = togglePayment(offerPick(game, me.playerId, payment, optionId, POOL_DEPS), optionId);
  }
  const raised = setPaymentX(game, me.playerId, payment, payment.x! + 1, POOL_DEPS);
  expect(raised.x).toBe(payment.x! + 1);
  expect(raised.picked).toEqual(payment.picked);
  const spent = exhaustPickTiles(game, raised).filter((tile) => tile.spent);
  expect(spent.map((tile) => tile.instanceId)).toEqual(last.map((tile) => tile.instanceId));
}, 60_000);

test.each([8, 9, 14])(
  "two copies count for eight resources with %i cards ready",
  async (ready) => {
    const cards = "50022 50016 50008 50018 50017 50019 50020 50021 50023 50013 50012 50016 50017 50019".split(" ");
    // Lethal Intent (22010) costs X: each copy's own resource and three cards' worth.
    const { game } = await mariaState({ hand: ["22010", "50014", "50014"], play: cards.slice(0, ready) });
    const me = game.players[0]!;
    const action = { kind: "playCard", instanceId: me.hand[0]! } as const;
    const payment = beginPayment(game, me.playerId, action, null, POOL_DEPS)!;
    expect(exhaustPickTiles(game, payment)).toHaveLength(ready);
    expect(payment.xRange!.max).toBeGreaterThanOrEqual(8);
  },
  60_000,
);

test("a card a cost only names can still be exhausted for a resource", async () => {
  // Energy Transfer (38007) attaches Touched (38002) to a character: naming Grant Ward takes nothing from him.
  const { game } = await mariaState({ hand: ["38007", "50014", "38002"], play: ["50022", "50016"] });
  const me = game.players[0]!;
  const [ward, team] = ["50022", "50016"].map((code) => me.playArea.find((id) => game.instances[id]?.cardId === code)!);
  const action = { kind: "playCard", instanceId: me.hand[0]! } as const;
  const { slot } =
    POOL_DEPS.abilities[Object.keys(POOL_DEPS.abilities).find((id) => id.startsWith("38007."))!]!.cost!.attach!.to;
  const payment = beginPayment(game, me.playerId, action, null, POOL_DEPS, undefined, undefined, { [slot]: [ward!] })!;
  expect(exhaustPickTiles(game, payment).map((tile) => tile.instanceId)).toEqual([ward, team]);
}, 60_000);

test("a card whose own cost exhausts it is not offered to Organizational Support as well", async () => {
  // Cloak (60020): "Exhaust Cloak and spend [energy] [energy] →". RRG 1.8 "Cost", p. 13: one card can't pay two costs.
  const { game } = await mariaState({ hand: ["50014"], play: ["60020", "50016"] });
  const me = game.players[0]!;
  const [cloak, team] = ["60020", "50016"].map((code) =>
    me.playArea.find((id) => game.instances[id]?.cardId === code)!,
  );
  const { legal } = legalActions(game, me.playerId, POOL_DEPS) as { legal: readonly { action: ActionRef }[] };
  const { illegal } = legalActions(game, me.playerId, POOL_DEPS) as { illegal: readonly { action: ActionRef }[] };
  const { action } = [...legal, ...illegal].find(
    (entry) => entry.action.kind === "useAbility" && entry.action.instanceId === cloak,
  )!;
  const payment = beginPayment(game, me.playerId, action, null, POOL_DEPS)!;
  expect(exhaustPickTiles(game, payment).map((tile) => tile.instanceId)).toEqual([team]);
  expect(cardTapOption(payment, cloak!)).toBeNull();
}, 60_000);

test("an ally paying for its own attack is not offered to Organizational Support", async () => {
  // Divided Loyalties (50173) adds a resource to an ally's attack. RRG 1.8 "Cost", p. 13.
  const { game } = await mariaState({ hand: ["50014"], play: ["50173", "50022", "50016"] });
  const me = game.players[0]!;
  const [ward, team] = ["50022", "50016"].map((code) => me.playArea.find((id) => game.instances[id]?.cardId === code)!);
  const action = { kind: "basicAttack", instanceId: ward! } as const;
  const payment = beginPayment(game, me.playerId, action, game.villains[0]!.instanceId, POOL_DEPS)!;
  expect(exhaustPickTiles(game, payment).map((tile) => tile.instanceId)).toEqual([team]);
}, 60_000);

test("an ally the other half of an either/or cost would exhaust can still pay the half picked", async () => {
  // Mystic Incursion (60177): "spend a [mental] resource or exhaust a character you control". Spending exhausts nobody.
  const { game } = await mariaState({ hand: ["50014"], play: ["60177", "50022", "50016"] });
  const me = game.players[0]!;
  const [incursion, ward, team] = ["60177", "50022", "50016"].map((code) =>
    me.playArea.find((id) => game.instances[id]?.cardId === code)!,
  );
  const abilityId = Object.keys(POOL_DEPS.abilities).find((id) => id === "60177.mystic-incursion-action")!;
  const branch = POOL_DEPS.abilities[abilityId]!.cost!.either!.findIndex((half) => half.resources !== undefined);
  const action = { kind: "useAbility", instanceId: incursion!, abilityId } as ActionRef;
  const payment = beginPayment(game, me.playerId, action, null, POOL_DEPS, undefined, { branch })!;
  expect(exhaustPickTiles(game, payment).map((tile) => tile.instanceId)).toEqual([ward, team]);
}, 60_000);

test("an ally the cost only damages can still be exhausted for a resource", async () => {
  // Thwip Thwip! (31017) deals 1 damage to a character you control as its cost; Spider-Woman (27041) can be both.
  const { game } = await mariaState({ hand: ["31017", "50014"], play: ["27041"] });
  const me = game.players[0]!;
  const action = { kind: "playCard", instanceId: me.hand[0]! } as const;
  const { slot } = [
    POOL_DEPS.abilities[Object.keys(POOL_DEPS.abilities).find((id) => id.startsWith("31017."))!]!.cost!.damageCards!,
  ].flat()[0]!;
  const ally = me.playArea.find((id) => game.instances[id]?.cardId === "27041")!;
  const payment = beginPayment(game, me.playerId, action, null, POOL_DEPS, undefined, undefined, { [slot]: [ally] })!;
  expect(exhaustPickTiles(game, payment).map((tile) => tile.instanceId)).toEqual([ally]);
}, 60_000);

test("Support Staff has two ways to pay, so each of its tiles is a stop of its own", async () => {
  const { game } = await mariaState({ hand: ["50014", "50009"], play: ["50016", "50008"] });
  const me = game.players[0]!;
  const byCode = (ids: readonly string[], code: string) => ids.find((id) => game.instances[id]?.cardId === code)!;
  const iliad = byCode(me.hand, "50009") as (typeof me.hand)[number];
  const payment = beginPayment(game, me.playerId, { kind: "playCard", instanceId: iliad }, null, POOL_DEPS)!;
  const view = paymentView(game, me.playerId, payment, "The Iliad", POOL_DEPS);
  const staff = byCode(me.playArea, "50008") as (typeof me.playArea)[number];
  expect(severalWaysCards(view)).toEqual(new Set([staff]));

  // She exhausts for one cost only, so picking either way takes her out of the other.
  const org = byCode(me.hand, "50014");
  const press = (from: typeof payment, optionId: string) =>
    togglePayment(offerPick(game, me.playerId, from, optionId, POOL_DEPS), optionId);
  const own = payment.query.sources.find((source) => source.instanceId === staff)!.optionId;
  const exhaustStaff = exhaustPickTiles(game, payment).find((tile) => tile.instanceId === staff)!.optionId;
  const exhaustTeam = exhaustPickTiles(game, payment).find((tile) => tile.instanceId !== staff)!.optionId;
  const clear = { ...payment, picked: [] };
  const both = press(press(press(clear, own), exhaustTeam), exhaustStaff);
  expect(both.picked).toHaveLength(1);
  expect(exhaustPickTiles(game, both).every((tile) => tile.spent)).toBe(true);
  const back = press(both, own);
  expect(back.picked).toContain(own);
  expect(exhaustPickTiles(game, back).filter((tile) => tile.spent)).toHaveLength(1);
  // With only her to exhaust, the hand card goes back to paying plainly.
  expect(press(press(clear, exhaustStaff), own).picked).toEqual([`hand:${org}`, own]);
}, 60_000);

test("a teammate's Organizational Support exhausts the teammate's cards", async () => {
  // Strength in Diversity (53019) is an alliance card: any player may help pay for it.
  const { game } = await mariaState({
    hand: ["53019"],
    play: ["50016"],
    mates: [{ deck: "nick-fury-justice", hand: ["50014", "01088"], play: ["50022", "50018"] }],
  });
  const [me, mate] = game.players as [(typeof game.players)[number], (typeof game.players)[number]];
  const action = { kind: "playCard", instanceId: me.hand[0]! } as const;
  let payment = beginPayment(game, me.playerId, action, null, POOL_DEPS)!;
  const tiles = exhaustPickTiles(game, payment);
  const theirs = mate.playArea.filter((id) => ["50022", "50018"].includes(game.instances[id]?.cardId as string));
  expect(tiles.length).toBeGreaterThan(0);
  expect(theirs).toEqual(expect.arrayContaining(tiles.map((tile) => tile.instanceId)));
  payment = togglePayment(payment, tiles[0]!.optionId);
  const view = paymentView(game, me.playerId, payment, "Strength in Diversity", POOL_DEPS);
  expect(view.blockedBy ?? "").not.toMatch(/you control/);
  // Their other card has one tile and no place in this player's hand row: one stop.
  expect(severalWaysCards(view)).toEqual(new Set());
}, 60_000);

test("a single card to exhaust is one tile, one stop and one tap, with either copy", async () => {
  // The engine names no pick when there is no choice to make, so the card used to be no part of the payment.
  const { game } = await mariaState({ hand: ["50014", "50009", "50014"], play: ["50016"] });
  const me = game.players[0]!;
  const byCode = (ids: readonly string[], code: string) => ids.find((id) => game.instances[id]?.cardId === code)!;
  const team = byCode(me.playArea, "50016") as (typeof me.playArea)[number];
  const iliad = byCode(me.hand, "50009") as (typeof me.hand)[number];
  let payment = beginPayment(game, me.playerId, { kind: "playCard", instanceId: iliad }, null, POOL_DEPS)!;
  expect(exhaustPickTiles(game, payment).map((tile) => tile.instanceId)).toEqual([team]);
  expect(payment.query.sources.flatMap(sourceCardsOf)).toContain(team);
  expect(paymentCardState(payment, team)).toBe("rest");
  payment = togglePayment(payment, cardTapOption(payment, team)!);
  expect(paymentCardState(payment, team)).toBe("selected");
  // The copy's own resource, and Command Team's.
  expect(paymentView(game, me.playerId, payment, "The Iliad", POOL_DEPS).paid).toBe(2);
}, 60_000);
