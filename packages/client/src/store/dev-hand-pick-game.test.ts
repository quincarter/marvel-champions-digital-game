import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { heldEnough, heldKindOf } from "../view/held-pick.js";
import {
  advancedSuitState,
  payAdvancedSuit,
  startBunkerDiscard,
  startExperimentalResearch,
  startGeorgeStacyPick,
  startMeditationDiscard,
  twiceMeditationHost,
  twoCardSuitDeps,
} from "./dev-hand-pick-game.js";
import { SessionStore } from "./session-store.js";

/** The pending question, and which cards of the hand it offers. */
function asked(store: SessionStore) {
  const game = store.state.game!;
  const choice = game.pendingChoice!;
  const hand = game.players[0]!.hand;
  const offered = choice.options.flatMap(({ ref }) => (ref.kind === "card" ? [ref.instanceId] : []));
  for (const id of offered) expect(hand).toContain(id);
  return { kind: heldKindOf(choice.prompt), offered: offered.length, hand: hand.length };
}

describe("the hand pick dev games", () => {
  test("George Stacy asks for one of the events in hand, not for every card of it", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startGeorgeStacyPick(store);
    const { kind, offered, hand } = asked(store);
    expect(kind).toBe("cards");
    expect(offered).toBeGreaterThan(1);
    expect(offered).toBeLessThan(hand);
  }, 120_000);

  test("done twice, Spiritual Meditation asks again as soon as the first card is discarded", async () => {
    const store = new SessionStore(await twiceMeditationHost());
    await startMeditationDiscard(store);
    const first = store.state.game!.pendingChoice!;
    await store.resolveChoice([first.options[0]!.optionId]);
    const { lastEvents, game } = store.state;
    expect(lastEvents.some((event) => event.type === "cardMoved" && event.to.kind === "discard")).toBe(true);
    expect(game!.pendingChoice!.choiceId).not.toBe(first.choiceId);
    expect(asked(store).kind).toBe("discardPick");
  }, 120_000);

  test.each([
    ["Experimental Research", startExperimentalResearch, "chooseCards", 1],
    ["Spiritual Meditation", startMeditationDiscard, "chooseTarget", 1],
    ["the Champions Mobile Bunker", startBunkerDiscard, "chooseTarget", 2],
  ] as const)(
    "%s asks which cards of the hand are discarded",
    async (_name, start, prompt, count) => {
      const store = new SessionStore(new LocalEngineHost());
      await start(store);
      const choice = store.state.game!.pendingChoice!;
      expect(choice.prompt.kind).toBe(prompt);
      expect(asked(store).kind).toBe("discardPick");
      expect([choice.minSelections, choice.maxSelections]).toEqual([count, count]);
    },
    120_000,
  );

  test("Advanced Suit's Response asks which card of the hand pays for it", async () => {
    const store = new SessionStore(new DevStateHost(await advancedSuitState(), POOL_DEPS));
    await payAdvancedSuit(store);
    const { kind, offered, hand } = asked(store);
    expect(kind).toBe("discardPick");
    expect(offered).toBe(hand);
    expect(hand).toBeGreaterThan(1);

    // One suit, so its Response is offered once: the card paid, the turn goes on.
    await store.resolveChoice([store.state.game!.pendingChoice!.options[0]!.optionId]);
    expect(store.state.error).toBeFalsy();
    expect(store.state.game!.pendingChoice).toBeNull();
  }, 120_000);

  test("the two-card suit asks a cost that says it takes two, and takes fewer only to back out", async () => {
    const store = new SessionStore(new DevStateHost(await advancedSuitState(), twoCardSuitDeps()));
    await payAdvancedSuit(store);
    const choice = store.state.game!.pendingChoice!;
    expect(choice.prompt).toMatchObject({ kind: "chooseCostCards", atLeast: 2 });
    expect([choice.minSelections, choice.maxSelections]).toEqual([0, 2]);
    expect(heldEnough(choice, 1)).toBe(false);
    expect(heldEnough(choice, 2)).toBe(true);
  }, 120_000);
});
