import { locateCard, type FrameId, type GameEvent, type InstanceId, type ZoneId } from "@mc/engine";
import { expect, test } from "vitest";
import { CARD_BACKS } from "../art/art-source.js";
import { flyoutHost, startFlyout } from "../store/dev-flyout-game.js";
import { SessionStore } from "../store/session-store.js";
import { askerAfter, askerOf, shufflesShownOf } from "./deck-shuffles.js";

test("a searched deck is shown shuffled when its search ends, and never for a step not told yet", async () => {
  const store = new SessionStore(await flyoutHost("patrol"));
  await startFlyout(store, "patrol");
  const [me, other] = store.state.game!.players;
  const encounterDeck = store.state.game!.pendingChoice!.options.map(({ ref }) =>
    ref.kind === "card" ? locateCard(store.state.game!, ref.instanceId) : null,
  )[0]!;
  const seat = me!.playerId;
  // Each of the two players searches, and then the deck is shuffled.
  for (const ends of [false, true]) {
    const { choiceId, playerId, options } = store.state.game!.pendingChoice!;
    const asked = askerOf(store.state.game!, store.state.game!.pendingChoice!);
    const selectedOptionIds = [options[0]!.optionId];
    await store.dispatch({ type: "resolveChoice", playerId, choiceId, selectedOptionIds });
    const { lastEvents, game } = store.state;
    const shown = [{ zone: encounterDeck, back: CARD_BACKS.encounter }];
    expect(shufflesShownOf(lastEvents, lastEvents, game!, seat, null)).toEqual(ends ? shown : []);
    // In the villain phase it is the answer's own.
    expect(shufflesShownOf(lastEvents, null, game!, seat, asked)).toEqual(ends ? shown : []);
    expect(shufflesShownOf(lastEvents, null, game!, seat, null)).toEqual([]);
  }

  const game = store.state.game!;
  const deck = (of: typeof me): ZoneId => ({ kind: "deck", playerId: of!.playerId });
  const event = (zone: ZoneId, order: readonly InstanceId[]): GameEvent => ({ type: "deckShuffled", zone, order });
  const mine = event(deck(me), me!.deck);
  const both = [mine, event(deck(other), other!.deck), mine];
  expect(shufflesShownOf(both, both, game, seat, null), "another player's deck is not on this table").toEqual([
    { zone: deck(me), back: CARD_BACKS.player },
  ]);
  const asked = { frameId: "f1" as FrameId };
  const popped = (frameId: string): GameEvent => ({ type: "framePopped", frameId, frame: "effects" }) as GameEvent;
  const theirs = event({ kind: "encounterDeck", deckId: "other" } as unknown as ZoneId, me!.deck);
  expect(shufflesShownOf([theirs], [theirs], game, seat, null), "an encounter deck not on this table").toEqual([]);
  const shownIn = (events: readonly GameEvent[]) => shufflesShownOf(events, null, game, seat, asked);
  expect(shownIn([popped("f2"), mine, popped("f1")]), "after an effect inside it").toHaveLength(1);
  // A card the search reveals asks a question of its own, which is over before the search shuffles.
  expect(askerAfter([popped("f2")], asked)).toBe(asked);
  expect(askerAfter([popped("f1")], asked)).toBeNull();
  const named = (name: string): GameEvent => event({ kind: "scenarioDeck", name }, me!.deck);
  expect(shownIn([named("one"), named("two")]), "two side decks").toHaveLength(2);
  expect(shownIn([popped("f1"), mine]), "after the effect that asked").toEqual([]);
  expect(shownIn([{ type: "stepChanged" } as GameEvent, mine]), "a later step's").toEqual([]);
  // End turn: the phase it opens shuffles, and the table's own events stop before it.
  expect(shufflesShownOf([mine], [], game, seat, asked)).toEqual([]);
}, 120_000);
