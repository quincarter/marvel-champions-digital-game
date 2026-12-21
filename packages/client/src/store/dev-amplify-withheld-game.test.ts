/** The `amplify-withheld` dev jump's game: Ninja Stars, Rhino's boost card, adds no amplify icon (#1538). */
import { describe, expect, test } from "vitest";
import { applyCommand, legalActions, type GameEvent, type GameState } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { AMPLIFY_WITHHELD_CONFIG, playToHeroForm, stageAmplifyWithheld } from "./dev-amplify-withheld-game.js";
import { SessionStore } from "./session-store.js";

/** Ends the turn and answers every choice with its fewest picks, Elektra defending, through the villain phase. */
function villainPhase(game: GameState): readonly GameEvent[] {
  const seat = game.players[0]!.playerId;
  const actions = legalActions(game, seat, POOL_DEPS);
  const end = actions.kind === "turn" ? actions.legal.find((e) => e.action.kind === "endTurn") : undefined;
  let result = applyCommand(game, end!.example, POOL_DEPS);
  const events: GameEvent[] = [];
  const hero = game.players[0]!.identity.instanceId;
  let villainPhaseSeen = false;
  for (let step = 0; step < 60 && result.ok; step++) {
    events.push(...result.events);
    const state = result.state;
    const choice = state.pendingChoice;
    if (state.step.phase === "villain") villainPhaseSeen = true;
    if (!choice || (villainPhaseSeen && state.step.phase === "player")) break;
    const defend =
      choice.prompt.kind === "declareDefender"
        ? choice.options.find((o) => o.ref.kind === "card" && o.ref.instanceId === hero)
        : undefined;
    const picks = defend ? [defend] : choice.options.slice(0, choice.minSelections);
    result = applyCommand(
      state,
      {
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: picks.map((o) => o.optionId),
      },
      POOL_DEPS,
    );
  }
  return events;
}

describe("the amplify-withheld fixture", () => {
  test("Ninja Stars flips with the amplify icon, and the count leaves it out", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start(AMPLIFY_WITHHELD_CONFIG);
    await playToHeroForm(store);
    expect(store.state.game!.players[0]!.identity.form).toBe("hero");
    const staged = stageAmplifyWithheld(store.state.game!)!;
    const events = villainPhase(staged.state);
    const villain = staged.state.villains[0]!.instanceId;
    expect(events).toContainEqual({
      type: "boostCardFlipped",
      enemyInstanceId: villain,
      instanceId: staged.ninja,
      boostIcons: 1,
    });
    expect(events).toContainEqual({
      type: "boostAmplifyWithheld",
      holderInstanceId: villain,
      instanceId: staged.ninja,
      icons: 1,
    });
  }, 120_000);
});
