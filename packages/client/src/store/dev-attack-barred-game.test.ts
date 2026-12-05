import type { AbilityId } from "@mc/content";
import { attackTargetBars } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { attackBarTagsOf } from "../view/attack-bar-tag.js";
import { attackTargetNoteOf } from "../view/choice-tile-notes.js";
import { highlights } from "../view/highlights.js";
import { inspectModel } from "../view/inspect-model.js";
import { startAttackBarredGame, startAttackBarredHandGame } from "./dev-attack-barred-game.js";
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

  test("after Crossfire falls, the second Vibranium Arrow is refused and its tag names Face the Past (issue #1241)", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startAttackBarredHandGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    const actions = store.state.legal!.actions;
    expect(actions.kind).toBe("turn");
    const arrow = game.players[0]!.hand.find((id) => game.instances[id]!.cardId === "04009");
    expect(arrow).toBeDefined();
    const { unplayable } = highlights(actions);
    expect(unplayable.get(arrow!)?.message).toBe("this event has no valid target");
    const tags = attackBarTagsOf(game, gameDeps(), game.players[0]!.playerId, game.players[0]!.hand, unplayable);
    expect(tags.get(arrow!)).toBe("Face the Past");
    expect([...tags.keys()]).toEqual([arrow]);
    // Inspect says why in a sentence of its own.
    expect(
      inspectModel(game, arrow!, store.state.legal!.actions, game.players[0]!.playerId, gameDeps()).status.message,
    ).toBe("Face the Past prevents this attack: it bars every enemy this event could target.");
    // The bars are read for the event's own choice: a minion-only attack (Relentless Assault) has no minion to ask
    // about, so its refusal is not blamed on Face the Past.
    const deps = gameDeps();
    const playerId = game.players[0]!.playerId;
    const relentless = deps.abilities["01053.relentless-assault-action" as AbilityId];
    expect(attackTargetBars(game, deps, relentless, arrow!, playerId)).toEqual([]);
    const vibranium = deps.abilities["04009.vibranium-arrow-action" as AbilityId];
    const bars = attackTargetBars(game, deps, vibranium, arrow!, playerId);
    expect(bars?.map((bar) => bar?.kind)).toEqual(["rule"]);
  }, 120_000);
});
