import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { retarget } from "../scenes/board/selection.js";
import { cardName } from "../view/names.js";
import { targetingPanelOf } from "../view/targeting-panel.js";
import { startVillainousTargetGame } from "./dev-villainous-target-game.js";
import { SessionStore } from "./session-store.js";

describe("the villainous-target dev game (issue #1414)", () => {
  test("Elektra's attack picker shows '+ ?' for her facedown boost card, never the hit points it would leave", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startVillainousTargetGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    const turn = store.state.legal?.actions;
    expect(turn?.kind).toBe("turn");
    if (turn?.kind !== "turn") return;
    const elektra = game.players[0]!.identity.instanceId;
    const attack = turn.legal.find(
      (entry) => entry.action.kind === "basicAttack" && entry.action.instanceId === elektra,
    );
    expect(attack).toBeDefined();
    const panel = targetingPanelOf(
      game,
      attack!,
      { label: "Elektra — Attack", name: "Elektra", instanceId: elektra },
      (target) => retarget(game, attack!.example, target),
      gameDeps(),
    );
    const names = panel.options.map((option) => cardName(game, option.instanceId));
    expect(names).toContain("Melter");
    for (const option of panel.options) {
      // Nothing about where the attack would leave the target: that depends on the facedown card.
      expect(option.lines.some((line) => /HP → /.test(line))).toBe(false);
      expect(option.lines).toContain("ATK 1 + ? for this attack.");
      expect(option.lines).toContain("? = what a facedown boost card adds: its icons, any Boost ability, amplify.");
      expect(option.lines).toContain("Depends on hidden cards.");
    }
  }, 120_000);
});
