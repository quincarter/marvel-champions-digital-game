import { describe, expect, test } from "vitest";
import type { PlayerId } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { boardModel } from "../view/board-model.js";
import { shownHandVisibility } from "../view/seat-peek.js";
import { perilReached, startPerilGame } from "./dev-peril-game.js";
import { SessionStore } from "./session-store.js";

/**
 * Peril on the table, from a real game (#1237): Blind Side's "Choose one" is the revealing seat's alone, so while it is
 * open the other seat's hand is face down when viewed and its play area still shows (RRG v1.8 Peril p. 32, Table Talk
 * p. 42); a device that does not decide, the deciding seat itself and a replay keep every hand up; once the decision is
 * answered, hands show again. Only where the table hides hands under Peril (`Settings` / `LobbySettings.perilHidesHands`).
 */
describe("the Peril dev game", () => {
  test("a real Peril decision hides only the other seat's hand, until it is answered", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startPerilGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    expect(perilReached(store)).toBe(true);
    expect(game.step.phase).toBe("villain");
    const decider = game.pendingChoice!.playerId;
    const teammate = game.players.find((player) => player.playerId !== decider)!.playerId as PlayerId;
    const here = { privacyVisible: true, replay: false, decidesHere: () => true, perilHides: true };

    const peril = shownHandVisibility(game, teammate, here);
    expect(peril).toBe("peril");
    expect(shownHandVisibility(game, decider, here)).toBe(true);
    expect(shownHandVisibility(game, teammate, { ...here, decidesHere: () => false })).toBe(true);
    expect(shownHandVisibility(game, teammate, { ...here, replay: true })).toBe(true);
    expect(shownHandVisibility(game, teammate, { ...here, privacyVisible: false })).toBe(false);
    // The setting off (a single-player default, or a host who switched it off): every hand shows under Peril too.
    expect(shownHandVisibility(game, teammate, { ...here, perilHides: false })).toBe(true);

    const open = boardModel(game, teammate, gameDeps(), null, "played", null, true);
    const hidden = boardModel(game, teammate, gameDeps(), null, "played", null, peril);
    expect(open.hand.length).toBeGreaterThan(0);
    expect(hidden.hand).toEqual([]);
    expect(hidden.handHiddenByPeril).toBe(true);
    expect(hidden.handLimit).toBe(open.handLimit);
    expect(hidden.myPlayArea).toEqual(open.myPlayArea);
    expect(hidden.me).toEqual(open.me);

    const choice = store.state.legal?.actions;
    if (choice?.kind !== "choice") throw new Error("the Peril decision is not this seat's to answer");
    await store.resolveChoice(choice.choice.options.slice(0, choice.choice.minSelections).map((o) => o.optionId));
    expect(store.state.game!.pendingChoice?.soleDecider ?? false).toBe(false);
    expect(shownHandVisibility(store.state.game, teammate, here)).toBe(true);
  }, 120_000);
});
