/**
 * Questions asked while the villain phase is told, whose cards come out over the table (#1829).
 * `?screen=board&fixture=`:
 * - `villain-pay`: Ms. Marvel against Klaw, on the payment for Preemptive Strike, played on his attack's first boost
 *   card.
 * - `villain-search`: Get Nasty (40117) searches the encounter deck for a NASTY BOY minion, then shuffles it.
 * Played forward through the store with `SessionConfig.stack` and the engine's example commands, never a state edit.
 */
import type { ChoiceOption, GameState, PendingChoice } from "@mc/engine";
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const PREEMPTIVE_STRIKE = "05014";

const missing = (step: string): never => {
  throw new Error(`villain phase dev game: ${step}`);
};

/** The command that ends the turn the game is in. */
const endOfTurn = async (store: SessionStore) =>
  (await nextTurn(store))?.legal.find(({ action }) => action.kind === "endTurn")?.example ??
  missing("the turn cannot end");

/** Ends the turn and answers what comes up with `picks`, until the game asks for `wanted`. */
async function playTo(
  store: SessionStore,
  end: Awaited<ReturnType<typeof endOfTurn>>,
  wanted: PendingChoice["prompt"]["kind"],
  picks: (game: GameState, choice: PendingChoice) => readonly ChoiceOption[],
): Promise<void> {
  await store.dispatch(end);
  for (let step = 0; step < 10; step++) {
    if (store.state.error) missing(store.state.error);
    const { game } = store.state;
    const choice = game?.pendingChoice ?? missing(`over before ${wanted}`);
    if (choice.prompt.kind === wanted) return;
    await store.resolveChoice(picks(game!, choice).map(({ optionId }) => optionId));
  }
  missing(`never asked for ${wanted}`);
}

const SEARCH: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  modularSetIds: ["nasty_boys"],
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 3,
  // A boost card with no icons, then Get Nasty.
  stack: { encounter: ids("01104", "40117") },
};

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
  await store.dispatch(flip?.example ?? missing("no change of form"));
  const end = await endOfTurn(store);
  return () =>
    playTo(store, end, "payForCard", (game, { prompt, options, minSelections }) => {
      // The strike is kept and played; nobody defends.
      const strike = ({ optionId, ref }: ChoiceOption) =>
        ref.kind !== "none" && "instanceId" in ref
          ? codeOf(game, ref.instanceId) === PREEMPTIVE_STRIKE
          : optionId.includes(PREEMPTIVE_STRIKE);
      if (prompt.kind === "declareDefender") return options.filter(({ optionId }) => optionId === "decline");
      if (prompt.kind === "chooseTriggers") return options.filter(strike);
      return options.filter((option) => !strike(option)).slice(0, minSelections);
    });
}

/** Starts the game; the returned function ends the turn, which reveals Get Nasty. */
export async function startVillainSearchGame(store: SessionStore): Promise<() => Promise<void>> {
  await store.start(SEARCH);
  const end = await endOfTurn(store);
  return () =>
    playTo(store, end, "chooseCards", (_game, { options, minSelections }) => options.slice(0, minSelections));
}
