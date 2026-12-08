import { printsBoostAbility, type GameEvent } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { startCardAttackDevGame, STAMPEDE, TIGER_SHARK } from "./dev-card-attack-game.js";
import { codeOf } from "./dev-game-steps.js";
import { SessionStore } from "./session-store.js";

class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

describe("the villain-card-attack dev game (#1342)", () => {
  test("turns up Tiger Shark as Rhino's boost, then reveals Stampede, whose attack asks for a defender", async () => {
    const store = new SessionStore(new LocalEngineHost());
    const events: GameEvent[] = [];
    store.subscribe((state) => events.push(...(state.lastEvents ?? [])));
    const endTurn = await startCardAttackDevGame(store);
    expect(store.state.game!.players[0]!.identity.form).toBe("hero");
    await endTurn();
    // Rhino's own attack waits on a defender first: decline it, and the phase goes on to Stampede.
    for (let step = 0; step < 10; step++) {
      const actions = store.state.legal?.actions;
      if (actions?.kind !== "choice") break;
      const revealed = events.some((e) => e.type === "encounterCardRevealed");
      if (revealed && actions.choice.prompt.kind === "declareDefender") break;
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
    }
    const game = store.state.game!;
    const flipped = events.flatMap((e) => (e.type === "boostCardFlipped" ? [e.instanceId] : []));
    expect(flipped.map((id) => codeOf(game, id))).toContain(TIGER_SHARK);
    expect(printsBoostAbility(game, flipped[0]!)).toBe(true);
    // The store hands the same command's events to every update it sends, so a card can be listed more than once.
    const revealed = [...new Set(events.flatMap((e) => (e.type === "encounterCardRevealed" ? [e.instanceId] : [])))];
    expect(revealed.map((id) => codeOf(game, id))).toEqual([STAMPEDE]);
    expect(store.state.legal?.actions.kind === "choice" && store.state.legal.actions.choice.prompt.kind).toBe(
      "declareDefender",
    );
  });
});
