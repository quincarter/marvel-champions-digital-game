import { cardOf, printedResources, type InstanceId, type PendingChoice } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { codeOf } from "../store/dev-game-steps.js";
import { startDeadpoolQaGame } from "../store/dev-qa-deadpool-game.js";
import { SessionStore } from "../store/session-store.js";
import { payableForType, SPEND_TYPES, spendTypeOf } from "./typed-spend.js";

describe("Blackout's payment (issue #1655)", () => {
  test.each(SPEND_TYPES)("%s: only what pays the type picked is offered, and the engine takes it", async (type) => {
    const store = new SessionStore(new LocalEngineHost());
    await startDeadpoolQaGame(store, "blackout");
    const act = async (kind: string): Promise<void> => {
      const actions = store.state.legal!.actions;
      if (actions.kind !== "turn") throw new Error("not a turn");
      const entry = actions.legal.find(({ example }) => {
        const command = example as unknown as { type: string; cardInstanceId: string };
        return command.type === kind && codeOf(store.state.game!, command.cardInstanceId) === "44053";
      })!;
      expect(await store.dispatch(entry.example)).toBe(true);
    };
    const pending = (): PendingChoice => store.state.game!.pendingChoice!;
    await act("playCard");
    await act("useAbility");
    const option = pending().options.find(({ label }) => label.includes(`[${type}]`));
    const pays = (id: string): boolean => {
      const pool = printedResources(cardOf(store.state.game!, id as InstanceId)!);
      return pool[type] > 0 || pool.wild > 0;
    };
    const hand = store.state.game!.players[0]!.hand;
    // A type nothing in hand pays is not offered to begin with.
    expect(option !== undefined).toBe(hand.some(pays));
    if (!option) return;
    expect(spendTypeOf(store.state.game!, pending())).toBeNull();
    await store.resolveChoice([option.optionId]);

    expect(spendTypeOf(store.state.game!, pending())).toBe(type);
    const shown = payableForType(store.state.game!, pending(), gameDeps());
    expect(shown.options.map(({ optionId }) => optionId)).toEqual(hand.filter(pays).map((id) => `hand:${id}`));
    expect(shown.options.length, "the hand holds cards of other types too").toBeLessThan(pending().options.length);
    await store.resolveChoice([shown.options[0]!.optionId]);
    expect(pending().prompt.kind).toBe("chooseTarget");
  });
});
