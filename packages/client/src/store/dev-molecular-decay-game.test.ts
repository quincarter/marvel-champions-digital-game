import type { InstanceId, PendingChoice, TriggerEvent } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { boostCountCardsOf, triggerWindowContextOf } from "../view/trigger-window-context.js";
import { atBoostCountWindow, playToMolecularDecayWindow } from "./dev-molecular-decay-game.js";
import { SessionStore } from "./session-store.js";

const abilityOption = (choice: PendingChoice, abilityId: string) =>
  choice.options.find((option) => option.ref.kind === "ability" && option.ref.abilityId === abilityId);

// Issue #1098: Chaos Control and Scarlet Witch's Crest are offered one card at a time, so the sheet lists every card
// Molecular Decay discarded, with the icons each will count, before the player decides.
describe("the Molecular Decay dev game", () => {
  test("names the cards Molecular Decay discarded, follows Chaos Control's replacement, and marks counted cards", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await playToMolecularDecayWindow(store);
    const context = () => {
      const game = store.state.game!;
      return triggerWindowContextOf(game, game.pendingChoice!, game.players[0]!.playerId, POOL_DEPS)!;
    };
    expect(atBoostCountWindow(store.state.game)).toBe(true);
    expect(context().headline).toBe("Counting the boost icons on Advance");
    expect(context().whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance (0 boost icons) and Caught Off Guard (1 boost icon)",
    );
    // Shadow of the Past is still facedown on the encounter deck: a count of it names nothing.
    const game = store.state.game!;
    const shadow = Object.keys(game.instances).find((id) => game.instances[id]!.cardId === "01190")! as InstanceId;
    const prompt = game.pendingChoice!.prompt;
    const event = prompt.kind === "chooseTriggers" ? prompt.event : null;
    expect(boostCountCardsOf(game, { ...event, cardInstanceId: shadow } as TriggerEvent, POOL_DEPS)).toBeNull();

    // Chaos Control discards Shadow of the Past and counts it instead; the Crest is offered again for that count.
    const chaos = abilityOption(store.state.game!.pendingChoice!, "15001a.chaos-control");
    expect(chaos).toBeDefined();
    await store.resolveChoice([chaos!.optionId]);
    expect(atBoostCountWindow(store.state.game)).toBe(true);
    expect(context().headline).toBe("Counting the boost icons on Shadow of the Past instead of Advance");
    expect(context().whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance → Shadow of the Past (2 boost icons) and Caught Off Guard (1 boost icon)",
    );

    // Declined: Advance is counted (2, Shadow of the Past's), and the Crest is offered for Caught Off Guard.
    await store.resolveChoice([]);
    expect(atBoostCountWindow(store.state.game)).toBe(true);
    expect(context().headline).toBe("Counting the boost icons on Caught Off Guard");
    expect(context().whyNow).toBe(
      "Molecular Decay counts the boost icons on Advance (counted) and Caught Off Guard (1 boost icon). Counted so far: 2 boost icons",
    );
  }, 60_000);
});
