/**
 * The `?screen=board&fixture=retaliate-order` dev jump (#1827): Black Panther (Retaliate 1) in hero form against Rhino
 * with two Hydra Mercenaries engaged, as Gang-Up (01189) finishes being revealed. One of the minions could be defeated,
 * so the first player orders the three retaliates that waited for it. Only the encounter deck is stacked: the game is
 * played forward through the store with the engine's own commands, never a state edit.
 */
import type { SessionConfig } from "../engine/host.js";
import { ids } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const RETALIATE_ORDER_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-black-panther-protection" }],
  seed: 11,
  // Each round a boost card and the card dealt: a minion, the other minion (whose attack takes a boost first), Gang-Up.
  stack: { encounter: ids("01186", "01101", "01186", "01101", "01098", "01189") },
};

/** The round in which he changes to hero form: early enough that the first minion is hurt by the time Gang-Up comes. */
const HERO_FROM_ROUND = 2;

/** One command: the pending choice's answer, the change to hero form when it is due, or the end of the turn. */
async function step(store: SessionStore): Promise<boolean> {
  const { game, legal } = store.state;
  const actions = legal?.actions;
  if (!game || game.outcome || !actions) return false;
  if (actions.kind === "choice") {
    const { choice } = actions;
    // He defends whenever he can, to live until Gang-Up.
    const defender = choice.prompt.kind === "declareDefender" && choice.options.find(({ ref }) => ref.kind === "card");
    const picks = defender ? [defender] : choice.options.slice(0, choice.minSelections);
    await store.resolveChoice(picks.map((option) => option.optionId));
    return true;
  }
  if (actions.kind !== "turn") return false;
  const wanted = game.round >= HERO_FROM_ROUND && game.players[0]!.identity.form !== "hero" ? "changeForm" : "endTurn";
  const entry = actions.legal.find(({ action }) => action.kind === wanted);
  if (!entry) return false;
  await store.dispatch(entry.example);
  return true;
}

/** Plays to the last turn before Gang-Up; the returned function ends that turn, up to the order of the retaliates. */
export async function startRetaliateOrderGame(store: SessionStore): Promise<() => Promise<void>> {
  await store.start(RETALIATE_ORDER_CONFIG);
  const beforeGangUp = (): boolean => store.state.game?.round === 3 && store.state.legal?.actions.kind === "turn";
  for (let count = 0; count < 200 && !beforeGangUp(); count++) if (!(await step(store))) break;
  return async () => {
    for (let count = 0; count < 100; count++) {
      if (store.state.game?.pendingChoice?.prompt.kind === "orderKeywords" || !(await step(store))) return;
    }
  };
}
