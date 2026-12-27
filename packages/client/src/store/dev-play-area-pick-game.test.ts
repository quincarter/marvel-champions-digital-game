import { describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { boardModel } from "../view/board-model.js";
import { playSheetItems } from "../view/play-sheet-cards.js";
import { boardQuestion, choiceNeedsPlaySheet, isInPlayPick, playSheetMayOpen } from "../view/play-sheet.js";
import { TWENTY_FIVE, PLAY_AREA_FULL_CONFIG } from "./dev-play-area-full-game.js";
import { playAreaPickState, playToCaughtOffGuard, playToDefend } from "./dev-play-area-pick-game.js";
import { SessionStore } from "./session-store.js";

describe("the Caught Off Guard pick over a full play area (#659)", () => {
  it("is a pick of cards in play that opens the sheet once any answer is out of sight", async () => {
    const store = new SessionStore(new DevStateHost(await playAreaPickState(TWENTY_FIVE), POOL_DEPS));
    await store.start(PLAY_AREA_FULL_CONFIG);
    await playToCaughtOffGuard(store);
    const game = store.state.game!;
    const choice = game.pendingChoice!;
    const me = game.players[0]!.playerId;
    const items = playSheetItems(game, boardModel(game, me, POOL_DEPS));
    // Every one of the 25 is listed on its own, copies included.
    expect(items).toHaveLength(25);
    // 14 upgrades and 7 supports, none of the four allies.
    expect(choice.options).toHaveLength(21);
    expect(isInPlayPick(choice, new Set(items.map((item) => item.id)))).toBe(true);

    const seen = items.map(({ id, ownPlace }) => ({ id, ownPlace, tiled: false }));
    const spots = new Map(seen.map((card, index) => [card.id, { x: index * 110, y: 0, width: 100, height: 140 }]));
    expect(choiceNeedsPlaySheet(choice, seen, spots)).toBe(false);
    const offered = choice.options[0]!.ref;
    if (offered.kind !== "card") throw new Error("expected a card");
    spots.delete(offered.instanceId);
    expect(choiceNeedsPlaySheet(choice, seen, spots)).toBe(true);
  }, 120_000);
});

describe("a defense asked first, then the pick (#659)", () => {
  it("reaches the pick from the attack on decisions alone, in the villain phase that holds the table read-only", async () => {
    const store = new SessionStore(new DevStateHost(await playAreaPickState(TWENTY_FIVE), POOL_DEPS));
    await store.start(PLAY_AREA_FULL_CONFIG);
    await playToDefend(store);
    expect(store.state.game!.pendingChoice!.prompt.kind).toBe("declareDefender");
    expect(store.state.game!.step.phase).toBe("villain");

    await playToCaughtOffGuard(store);
    const game = store.state.game!;
    expect(game.step.phase).toBe("villain");
    const choice = game.pendingChoice!;
    expect(choice.prompt.kind).toBe("chooseTarget");
    const hold = { replay: false, leaving: false, heldElsewhere: false, villainPhaseOpen: true };
    const question = boardQuestion(hold, { pending: choice, local: null });
    expect(playSheetMayOpen({ question, guided: false, answering: false, openedFor: null })).toBe(true);
  }, 120_000);
});
