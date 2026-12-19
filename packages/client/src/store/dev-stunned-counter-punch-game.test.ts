/** The `stunned-counter-punch` dev jump's game reaches Counter-Punch's window with the hero stunned (#1591). */
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { statusCancelWarningOf } from "../view/status-cancel-warning.js";
import {
  counterPunchWindowReached,
  playToCounterPunchWindow,
  STUNNED_COUNTER_PUNCH_CONFIG,
} from "./dev-stunned-counter-punch-game.js";
import { SessionStore } from "./session-store.js";

describe("the stunned-counter-punch fixture", () => {
  test("opens Counter-Punch's window with the hero stunned, and picking it warns", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start(STUNNED_COUNTER_PUNCH_CONFIG);
    for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
      const { choice } = store.state.legal.actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
    }
    const legal = store.state.legal?.actions;
    const flip = legal?.kind === "turn" ? legal.legal.find((entry) => entry.action.kind === "changeForm") : undefined;
    await store.dispatch(flip!.example);
    const window = playToCounterPunchWindow(store.state.game!)!;
    expect(counterPunchWindowReached(window)).toBe(true);
    const choice = window.pendingChoice!;
    const pick = choice.options.find((option) => option.ref.kind === "ability")!.optionId;
    const warning = statusCancelWarningOf(window, POOL_DEPS, {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: [pick],
    });
    expect(warning?.title).toMatch(/is stunned$/);
  }, 120_000);
});
