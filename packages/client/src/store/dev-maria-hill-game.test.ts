import { expect, test } from "vitest";
import { applyCommand, cardsInPlay, legalActions } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import {
  beginPayment,
  cardTapOption,
  exhaustPickTiles,
  paymentCardState,
  paymentView,
  sourceCardsOf,
  togglePayment,
} from "../view/payment-model.js";
import { mariaState } from "./dev-maria-hill-game.js";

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

test("eleven cards to exhaust: every card stays reachable, three for each copy", async () => {
  const play = "50022 50016 50008 50018 50017 50019 50020 50021 50023 50013 50012".split(" ");
  const { game } = await mariaState({ hand: ["50014", "50009", "50014"], play });
  const me = game.players[0]!;
  const legal = legalActions(game, me.playerId, POOL_DEPS);
  if (legal.kind !== "turn") throw new Error("expected a turn");
  const iliad = me.hand.find((id) => (game.instances[id]?.cardId as string) === "50009")!;
  const entry = legal.legal.find((e) => e.action.kind === "playCard" && e.action.instanceId === iliad)!;
  let payment = beginPayment(game, me.playerId, entry.action, null, POOL_DEPS)!;
  // From the last card back: the order a list cut short would have left out.
  const last = [...play]
    .reverse()
    .map((code) => me.playArea.find((id) => (game.instances[id]?.cardId as string) === code)!);
  for (const card of last.slice(0, 6)) {
    payment = togglePayment(payment, exhaustPickTiles(game, payment).find((t) => t.instanceId === card)!.optionId);
  }
  const tiles = exhaustPickTiles(game, payment);
  expect(tiles).toHaveLength(11);
  expect(
    tiles
      .filter((tile) => tile.spent)
      .map((tile) => tile.instanceId)
      .sort(),
  ).toEqual(last.slice(0, 6).sort());
  expect(tiles.find((tile) => !tile.spent)!.lockedReason).toBe("exhausts up to 3 cards");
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
  expect(payment.query.sources.flatMap((source, _, all) => sourceCardsOf(source, all))).toContain(team);
  expect(paymentCardState(payment, team)).toBe("rest");
  payment = togglePayment(payment, cardTapOption(payment, team)!);
  expect(paymentCardState(payment, team)).toBe("selected");
  // The copy's own resource, and Command Team's.
  expect(paymentView(game, me.playerId, payment, "The Iliad", POOL_DEPS).paid).toBe(2);
}, 60_000);
