import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import type { InstanceId, TriggerEvent } from "@mc/engine";
import { cardName } from "../view/names.js";
import { boostCountCardsOf, triggerHeadlineOf, triggerWindowContextOf } from "../view/trigger-window-context.js";
import { atBoostCountWindow, playToMolecularDecayWindow } from "./dev-molecular-decay-game.js";
import { SessionStore } from "./session-store.js";

// Issue #1098: Chaos Control and Scarlet Witch's Crest are offered one card at a time, so the sheet lists every card
// Molecular Decay discarded, with its icons, before the player decides.
describe("the Molecular Decay dev game", () => {
  test("pauses on the boost count's interrupt, naming both discarded cards and their icons", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await playToMolecularDecayWindow(store);
    const game = store.state.game!;
    expect(atBoostCountWindow(game)).toBe(true);
    const context = triggerWindowContextOf(game, game.pendingChoice!, game.players[0]!.playerId, POOL_DEPS)!;
    expect(context.headline).toBe("Counting the boost icons on Advance");
    expect(context.whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance (0 boost icons) and Caught Off Guard (1 boost icon)",
    );

    // Chaos Control's replacement is named with the card it replaced; a card still facedown on the deck is not listed.
    const event = game.pendingChoice!.prompt.kind === "chooseTriggers" ? game.pendingChoice!.prompt.event : null;
    const shadow = Object.keys(game.instances).find((id) => game.instances[id]!.cardId === "01190")! as InstanceId;
    const replaced = { ...event, countFrom: shadow } as TriggerEvent;
    expect(triggerHeadlineOf(game, replaced, "interrupt", game.players[0]!.playerId)).toBe(
      `Counting the boost icons on ${cardName(game, shadow)} instead of Advance`,
    );
    const onDeck = { ...event, cardInstanceId: shadow } as TriggerEvent;
    expect(boostCountCardsOf(game, onDeck, POOL_DEPS)).toBeNull();
  }, 60_000);
});
