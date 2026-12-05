import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { attackTargetNoteOf } from "../view/choice-tile-notes.js";
import { startAttackBarredGame } from "./dev-attack-barred-game.js";
import { SessionStore } from "./session-store.js";

describe("the attack-barred dev game (issue #1236)", () => {
  test("stops on Vibranium Arrow's choose-an-enemy with only Crossfire, and the sheet says Face the Past stops Rhino", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startAttackBarredGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    const choice = store.state.legal?.actions.kind === "choice" ? store.state.legal.actions.choice : null;
    expect(choice?.prompt.kind).toBe("chooseTarget");
    expect(choice!.options.map((option) => option.label)).toEqual(["Crossfire"]);
    expect(attackTargetNoteOf(game, choice!, gameDeps())).toBe("Rhino can't be attacked: Face the Past stops it.");
  }, 120_000);
});
