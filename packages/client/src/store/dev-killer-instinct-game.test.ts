import type { PendingChoice } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { choiceSourcePanelOf } from "../view/choice-source-panel.js";
import { cardName } from "../view/names.js";
import { triggerSubjectPanelOf } from "../view/trigger-window-context.js";
import { startKillerInstinctGame } from "./dev-killer-instinct-game.js";
import { SessionStore } from "./session-store.js";

describe("the killer-instinct dev game (issue #1511)", () => {
  test("Killer Instinct's decision shows the boost card being turned up, not Elektra", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startKillerInstinctGame(store);
    expect(store.state.error).toBeNull();
    const game = store.state.game!;
    const choice = game.pendingChoice!;
    expect(choice.prompt.kind).toBe("chooseTriggers");
    if (choice.prompt.kind !== "chooseTriggers" || choice.prompt.event.kind !== "boostCardTurnedFaceup") {
      throw new Error("expected the Killer Instinct window on a turned-up boost card");
    }
    const elektra = game.players[0]!.identity.instanceId;
    expect(choice.options.map((option) => option.ref)).toContainEqual(
      expect.objectContaining({ kind: "ability", instanceId: elektra, abilityId: "63001a.killer-instinct" }),
    );
    const viewer = choice.playerId;
    // The card the sheet used to show: the ability's own, which the option card shows already.
    expect(choiceSourcePanelOf(game, choice, viewer, gameDeps())?.instanceId).toBe(elektra);

    const boost = choice.prompt.event.boostInstanceId;
    const panel = triggerSubjectPanelOf(game, choice, viewer, gameDeps());
    expect(panel?.instanceId).toBe(boost);
    expect(panel?.name).toBe(cardName(game, boost));
    expect(panel?.name).toBe("Weapons Runner");
    expect(panel?.caption).toBe("BOOST CARD");
    expect(panel?.abilityLine).toBe("Being turned up as a boost card · 0 boost icons");
    expect(panel?.art, "the card's picture, for the panel and its hover").not.toBeNull();
    expect(panel?.rulesText).toContain("Boost");
  }, 120_000);

  test("the boost card shows only in a window on a boost card turned faceup, and only while it can be seen", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startKillerInstinctGame(store);
    const game = store.state.game!;
    const choice = game.pendingChoice!;
    if (choice.prompt.kind !== "chooseTriggers") throw new Error("expected a trigger window");
    const other: PendingChoice = {
      ...choice,
      prompt: {
        ...choice.prompt,
        event: { kind: "placeThreat", schemeInstanceId: choice.options[0]!.optionId, amount: 1 },
      },
    } as PendingChoice;
    expect(triggerSubjectPanelOf({ ...game, stack: [] }, other, choice.playerId, gameDeps())).toBeNull();
    // A boost card still facedown is not shown: its name and text are hidden information.
    if (choice.prompt.event.kind !== "boostCardTurnedFaceup") throw new Error("expected a turned-up boost card");
    const boost = choice.prompt.event.boostInstanceId;
    const facedown = {
      ...game,
      instances: { ...game.instances, [boost]: { ...game.instances[boost]!, faceup: false } },
    };
    expect(triggerSubjectPanelOf(facedown, choice, choice.playerId, gameDeps())).toBeNull();
    // A response after the card was turned up says so in the past tense.
    const response = { ...choice, prompt: { ...choice.prompt, timing: "response" as const } };
    expect(triggerSubjectPanelOf(game, response, choice.playerId, gameDeps())?.abilityLine).toBe(
      "Turned up as a boost card · 0 boost icons",
    );
  }, 120_000);
});
