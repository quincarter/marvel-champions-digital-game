import type { GameEvent, InstanceId, ZoneId } from "@mc/engine";
import { expect, test } from "vitest";
import { CARD_BACKS } from "../art/art-source.js";
import { flyoutHost, startFlyout } from "../store/dev-flyout-game.js";
import { SessionStore } from "../store/session-store.js";
import { shuffledPilesOf } from "./deck-shuffles.js";

test("a searched deck is shown shuffled, and another player's never", async () => {
  const store = new SessionStore(await flyoutHost("patrol"));
  await startFlyout(store, "patrol");
  const game = store.state.game!;
  const [me, other] = game.players;
  // Each of the two players searches, and then the deck is shuffled.
  for (const ends of [false, true]) {
    const { choiceId, playerId, options } = store.state.game!.pendingChoice!;
    const selectedOptionIds = [options[0]!.optionId];
    await store.dispatch({ type: "resolveChoice", playerId, choiceId, selectedOptionIds });
    expect(shuffledPilesOf(store.state.lastEvents, store.state.game!, me!.playerId)).toHaveLength(ends ? 1 : 0);
  }
  const shuffled = shuffledPilesOf(store.state.lastEvents, store.state.game!, me!.playerId);
  expect(shuffled.map(({ zone, back }) => [zone.kind, back.key])).toContainEqual([
    "encounterDeck",
    CARD_BACKS.encounter.key,
  ]);

  const deck = (seat: typeof me): ZoneId => ({ kind: "deck", playerId: seat!.playerId });
  const event = (zone: ZoneId, order: readonly InstanceId[]): GameEvent => ({ type: "deckShuffled", zone, order });
  const both = [event(deck(me), me!.deck), event(deck(other), other!.deck), event(deck(me), me!.deck)];
  expect(shuffledPilesOf(both, game, me!.playerId)).toEqual([{ zone: deck(me), back: CARD_BACKS.player }]);
  expect(shuffledPilesOf(both, game, me!.playerId, [{ kind: "victoryDisplay" }])).toEqual([]);
  expect(shuffledPilesOf([event(deck(me), me!.deck.slice(0, 1))], game, me!.playerId)).toEqual([]);
}, 120_000);
