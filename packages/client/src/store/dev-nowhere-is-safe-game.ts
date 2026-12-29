/**
 * The `?screen=board&fixture=nowhere-is-safe` dev jump: Daredevil against Rhino with Standard III, stopped in the villain
 * phase on Nowhere is Safe's discard with Foggy Nelson and Karen Page in play, for the docked decision's choices.
 * Played forward through the store with `SessionConfig.stack` and the engine's example commands, never a state edit.
 */
import { encounterSetId } from "@mc/content";
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const FOGGY_NELSON = "60013";
const KAREN_PAGE = "60014";
const WANTED = [FOGGY_NELSON, KAREN_PAGE];

export const NOWHERE_IS_SAFE_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  difficultySets: { standard: encounterSetId("standard_iii") },
  players: [{ starterDeckId: "fne-daredevil-justice" }],
  seed: 7,
  stack: {
    players: { 0: ids(...WANTED) },
    // A boost card with no icons, then Nowhere is Safe.
    encounter: ids("01104", "45079"),
  },
};

/** Plays both supports on the first turn; the returned function ends the turn, which reveals the treachery. */
export async function startNowhereIsSafeGame(store: SessionStore): Promise<() => Promise<void>> {
  await store.start(NOWHERE_IS_SAFE_CONFIG);
  for (let step = 0; step < 40; step++) {
    const game = store.state.game;
    const actions = store.state.legal?.actions;
    if (!game || game.outcome || !actions) break;
    if (actions.kind === "choice") {
      const { choice } = actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
      continue;
    }
    if (actions.kind !== "turn") break;
    const player = game.players[0]!;
    const play = actions.legal.find(
      (entry) => entry.action.kind === "playCard" && WANTED.includes(codeOf(game, entry.action.instanceId)),
    );
    if (!play || play.action.kind !== "playCard") break;
    const played = play.action.instanceId;
    const spare = player.hand.filter((id) => id !== played && !WANTED.includes(codeOf(game, id)));
    for (let count = 0; count <= spare.length; count++) {
      await store.dispatch({
        ...play.example,
        payment: spare.slice(0, count).map((id) => ({ fromHand: id })),
      } as never);
      if (!store.state.error) break;
    }
  }
  return async () => {
    const turn = store.state.legal?.actions;
    const end = turn?.kind === "turn" ? turn.legal.find((entry) => entry.action.kind === "endTurn") : undefined;
    if (end) await store.dispatch(end.example);
    for (let step = 0; step < 10; step++) {
      const game = store.state.game;
      const actions = store.state.legal?.actions;
      if (!game || actions?.kind !== "choice" || game.step.phase === "villain") return;
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
    }
  };
}
