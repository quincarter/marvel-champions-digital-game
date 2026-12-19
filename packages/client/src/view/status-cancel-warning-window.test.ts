/**
 * The "<hero> is stunned" warning on a trigger window's pick (#1591), against a real Core Set game: a stunned Black
 * Panther defends Rhino's attack with Counter-Punch (01077) in hand, and the engine's own `chooseTriggers` window
 * offers it (played there by the dev fixture's own walk, `store/dev-stunned-counter-punch-game.ts`). The warning names
 * it, and the engine then cancels it whole once it is paid for (RRG 1.8 "Labeled Ability", p. 26).
 */
import { describe, expect, test } from "vitest";
import { applyCommand, getPlayer, type Command, type GameState, type PendingChoice } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import {
  COUNTER_PUNCH,
  playToCounterPunchWindow,
  STUNNED_COUNTER_PUNCH_CONFIG,
} from "../store/dev-stunned-counter-punch-game.js";
import { SessionStore } from "../store/session-store.js";
import { statusCancelWarningOf } from "./status-cancel-warning.js";

/** The fixture's game in hero form on the player's first turn. */
async function heroTurn(): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start(STUNNED_COUNTER_PUNCH_CONFIG);
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
  }
  const legal = store.state.legal?.actions;
  const flip = legal?.kind === "turn" ? legal.legal.find((entry) => entry.action.kind === "changeForm") : undefined;
  await store.dispatch(flip!.example);
  return store.state.game!;
}

const answer = (choice: PendingChoice, ids: readonly string[]): Command =>
  ({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: ids }) as Command;

function apply(state: GameState, command: Command): GameState {
  const result = applyCommand(state, command, POOL_DEPS);
  if (!result.ok) throw new Error(`refused: ${JSON.stringify(result)}`);
  return result.state;
}

describe("a stunned hero's Counter-Punch in the defend window (#1591)", () => {
  test("is warned before the pick, and the engine cancels it whole and spends the stunned card", async () => {
    const window = playToCounterPunchWindow(await heroTurn())!;
    const choice = window.pendingChoice!;
    const pick = choice.options.find(
      (option) => option.ref.kind === "ability" && window.instances[option.ref.instanceId]?.cardId === COUNTER_PUNCH,
    )!.optionId;
    const hero = getPlayer(window, choice.playerId)!.identity.instanceId;
    expect(window.instances[hero]!.statuses.stunned).toBe(1);

    const warning = statusCancelWarningOf(window, POOL_DEPS, answer(choice, [pick]));
    expect(warning?.status).toBe("stunned");
    expect(warning?.cardName).toBe("Counter-Punch");
    expect(warning?.sentence).toContain("Counter-Punch would still be played and paid for");
    expect(statusCancelWarningOf(window, POOL_DEPS, answer(choice, []))).toBeNull();

    // The engine agrees: picked and paid for, Counter-Punch deals Rhino nothing and the stunned card goes.
    const villain = window.activeVillainId;
    const damageBefore = window.instances[villain]!.damage;
    let after = apply(window, answer(choice, [pick]));
    for (let step = 0; step < 20 && after.pendingChoice; step++) {
      const open = after.pendingChoice;
      after = apply(
        after,
        answer(
          open,
          open.options.slice(0, open.minSelections).map((o) => o.optionId),
        ),
      );
    }
    expect(after.instances[hero]!.statuses.stunned).toBe(0);
    expect(after.instances[villain]!.damage).toBe(damageBefore);
  }, 120_000);
});
