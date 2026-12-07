import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { optionStatusesOf } from "../view/choice-tile-notes.js";
import { gameDeps } from "../content/game-deps.js";
import { targetingPanelOf } from "../view/targeting-panel.js";
import { sandmanOf, shockerOf, startStatusAttackGame, startStatusTargetGame } from "./dev-status-target-game.js";
import { SessionStore } from "./session-store.js";

describe("the status-target dev game (issue #1243)", () => {
  test("stops on Repulsor Blast's enemy pick with a tough Sandman, a stunned Shocker and Rhino", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startStatusTargetGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    const actions = store.state.legal?.actions;
    expect(actions?.kind).toBe("choice");
    const choice = (actions as Extract<typeof actions, { kind: "choice" }>)!.choice;
    const rhino = game.villains[0]!.instanceId;
    const sandman = sandmanOf(game)!;
    const shocker = shockerOf(game)!;
    const optionOf = (id: string) =>
      choice.options.find((option) => "instanceId" in option.ref && option.ref.instanceId === id)!.optionId;
    const statuses = optionStatusesOf(game, choice);
    expect(statuses.get(optionOf(sandman))).toEqual([{ status: "tough", count: 1 }]);
    expect(statuses.get(optionOf(shocker))).toEqual([{ status: "stunned", count: 1 }]);
    expect(statuses.has(optionOf(rhino))).toBe(false);
  }, 120_000);
});

describe("the status-attack dev game (issue #1277)", () => {
  test("a basic attack's target picker shows the tough Sandman and the stunned Shocker, and nothing on Rhino", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startStatusAttackGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    const turn = store.state.legal?.actions;
    expect(turn?.kind).toBe("turn");
    const ironMan = game.players[0]!.identity.instanceId;
    const attack = (turn as Extract<typeof turn, { kind: "turn" }>)!.legal.find(
      (entry) => entry.action.kind === "basicAttack" && entry.action.instanceId === ironMan,
    );
    if (!attack || attack.example.type !== "basicAttack") throw new Error("expected Iron Man's basic attack");
    const example = attack.example;
    const panel = targetingPanelOf(
      game,
      attack,
      { label: "Attack", name: "Iron Man", instanceId: ironMan },
      (target) => ({ ...example, targetInstanceId: target }),
      gameDeps(),
    );
    const statusesOn = (id: string | undefined) => panel.options.find((option) => option.instanceId === id)?.statuses;
    const rhino = game.villains[0]!.instanceId;
    expect(panel.options.map((option) => option.instanceId)).toEqual(
      expect.arrayContaining([rhino, sandmanOf(game), shockerOf(game)]),
    );
    expect(statusesOn(sandmanOf(game))).toEqual([{ status: "tough", count: 1 }]);
    expect(statusesOn(shockerOf(game))).toEqual([{ status: "stunned", count: 1 }]);
    expect(statusesOn(rhino)).toBeUndefined();
  }, 120_000);
});
