/**
 * The `?screen=board&fixture=villain-pay` dev jump: Ms. Marvel against Klaw, stopped in the villain phase on the payment
 * for Preemptive Strike, played on his attack's first boost card, for a payment asked while the phase is told (#1829).
 * Played forward through the store with `SessionConfig.stack` and the engine's example commands, never a state edit.
 */
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const PREEMPTIVE_STRIKE = "05014";

const CONFIG: SessionConfig = {
  scenarioId: "klaw",
  difficulty: "standard",
  players: [{ starterDeckId: "msm-protection" }],
  seed: 11,
  stack: { players: { 0: ids(PREEMPTIVE_STRIKE) } },
};

/** Goes to hero form; the returned function ends the turn, which Klaw answers with an attack. */
export async function startVillainPayGame(store: SessionStore): Promise<() => Promise<void>> {
  await store.start(CONFIG);
  const flip = (await nextTurn(store))?.legal.find(({ action }) => action.kind === "changeForm");
  if (flip) await store.dispatch(flip.example);
  const end = (await nextTurn(store))?.legal.find(({ action }) => action.kind === "endTurn");
  return async () => {
    if (end) await store.dispatch(end.example);
    for (let step = 0; step < 10; step++) {
      const game = store.state.game;
      const choice = game?.pendingChoice;
      if (!game || !choice || choice.prompt.kind === "payForCard") return;
      // The strike is kept and played; nobody defends.
      const strike = ({ optionId, ref }: (typeof choice.options)[number]) =>
        ref.kind !== "none" && "instanceId" in ref
          ? codeOf(game, ref.instanceId) === PREEMPTIVE_STRIKE
          : optionId.includes(PREEMPTIVE_STRIKE);
      const picks =
        choice.prompt.kind === "declareDefender"
          ? choice.options.filter(({ optionId }) => optionId === "decline")
          : choice.prompt.kind === "chooseTriggers"
            ? choice.options.filter(strike)
            : choice.options.filter((option) => !strike(option)).slice(0, choice.minSelections);
      await store.resolveChoice(picks.map(({ optionId }) => optionId));
      if (store.state.error) return;
    }
  };
}
