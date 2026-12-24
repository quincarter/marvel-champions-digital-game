import { cardOf, printedResources, type PendingChoice } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { codeOf } from "../store/dev-game-steps.js";
import { startDeadpoolQaGame } from "../store/dev-qa-deadpool-game.js";
import { SessionStore } from "../store/session-store.js";
import { payableForType, spendTypeOf, type SpendType } from "./typed-spend.js";

/** Blackout in play and used, through the store: stopped on the resource type. */
async function used(): Promise<SessionStore> {
  const store = new SessionStore(new LocalEngineHost());
  await startDeadpoolQaGame(store, "blackout");
  for (const kind of ["playCard", "useAbility"]) {
    const actions = store.state.legal!.actions;
    if (actions.kind !== "turn") throw new Error("not a turn");
    const entry = actions.legal.find(({ example }) => {
      const command = example as unknown as { type: string; cardInstanceId: string };
      return command.type === kind && codeOf(store.state.game!, command.cardInstanceId) === "44053";
    })!;
    expect(await store.dispatch(entry.example)).toBe(true);
  }
  return store;
}
const pendingOf = (store: SessionStore): PendingChoice => store.state.game!.pendingChoice!;
const optionFor = (store: SessionStore, type: SpendType) =>
  pendingOf(store).options.find(({ label }) => label.includes(`[${type}]`));
/** The cards in hand that print `type` or a wild. */
const payers = (store: SessionStore, type: SpendType): readonly string[] =>
  store.state.game!.players[0]!.hand.filter((id) => {
    const pool = printedResources(cardOf(store.state.game!, id)!);
    return pool[type] > 0 || pool.wild > 0;
  });

describe("Blackout's payment (issue #1655)", () => {
  test.each(["energy", "physical"] as const)(
    "%s: only what pays it is offered, and the engine takes it",
    async (type) => {
      const store = await used();
      expect(spendTypeOf(store.state.game!, pendingOf(store))).toBeNull();
      const paying = payers(store, type);
      expect(paying.length).toBeGreaterThan(0);
      await store.resolveChoice([optionFor(store, type)!.optionId]);

      expect(spendTypeOf(store.state.game!, pendingOf(store))).toBe(type);
      const shown = payableForType(store.state.game!, pendingOf(store), gameDeps());
      expect(shown.options.map(({ optionId }) => optionId)).toEqual(paying.map((id) => `hand:${id}`));
      expect(shown.options.length, "the hand holds cards of other types too").toBeLessThan(
        pendingOf(store).options.length,
      );
      await store.resolveChoice([shown.options[0]!.optionId]);
      expect(pendingOf(store).prompt.kind).toBe("chooseTarget");
    },
  );

  test("a type nothing in hand pays cannot be picked", async () => {
    const store = await used();
    expect(payers(store, "mental")).toEqual([]);
    expect(optionFor(store, "mental")).toBeUndefined();
  });
});
