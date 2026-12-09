import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { POOL_DEPS } from "../content/pool.js";
import { promptTitleOf } from "../view/choice-source.js";
import { seatFormName } from "../view/names.js";
import { CAUGHT_OFF_GUARD_PROMPT, startCaughtOffGuardGame } from "./dev-caught-off-guard-game.js";
import { SessionStore } from "./session-store.js";

describe("the Caught Off Guard dev game (issue #1357)", () => {
  test("stops on the first player's pick among Spider-Man's upgrade and support, titled for it", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startCaughtOffGuardGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    const choice = store.state.legal?.actions.kind === "choice" ? store.state.legal.actions.choice : null;
    expect(choice?.prompt).toMatchObject({ kind: "chooseTarget", title: CAUGHT_OFF_GUARD_PROMPT });
    const [first, second] = game.players;
    // RRG 1.8 "First Player" (p. 19): She-Hulk's player picks, among Spider-Man's two cards.
    expect(choice?.playerId).toBe(first!.playerId);
    expect(choice?.options).toHaveLength(2);
    expect(promptTitleOf(choice!.prompt, POOL_DEPS, choice!, game)).toBe(
      `First player: discard which of ${seatFormName(game, second!.playerId)}'s upgrades or supports?`,
    );
  }, 120_000);
});
