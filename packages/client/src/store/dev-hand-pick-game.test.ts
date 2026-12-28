import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { heldKindOf } from "../view/held-pick.js";
import { advancedSuitState, payAdvancedSuit, startGeorgeStacyPick } from "./dev-hand-pick-game.js";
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

  test("Advanced Suit's Response asks which card of the hand pays for it", async () => {
    const store = new SessionStore(new DevStateHost(await advancedSuitState(), POOL_DEPS));
    await payAdvancedSuit(store);
    const { kind, offered, hand } = asked(store);
    expect(kind).toBe("cost");
    expect(offered).toBe(hand);
    expect(hand).toBeGreaterThan(1);

    // One suit, so its Response is offered once: the card paid, the turn goes on.
    await store.resolveChoice([store.state.game!.pendingChoice!.options[0]!.optionId]);
    expect(store.state.error).toBeFalsy();
    expect(store.state.game!.pendingChoice).toBeNull();
  }, 120_000);
});
