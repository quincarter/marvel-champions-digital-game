/**
 * The `?screen=board&fixture=molecular-decay` dev jump (`scenes/boot-dev-jump.ts`, issue #1098): a real Scarlet Witch
 * game against Rhino, paused on Chaos Control's interrupt as Molecular Decay counts the boost icons on the two cards it
 * discarded, so the sheet's list of those cards can be seen and shot. Played forward on the engine's own commands from
 * a stacked setup: Scarlet Witch's Crest and Molecular Decay in the starting hand with Energy, Genius and Strength to pay
 * for both, Advance (0 icons), Caught Off Guard (1) and Shadow of the Past (2) on top of the encounter deck. The Crest
 * is played first, so the window offers both interrupts.
 */
import type { Command, GameState } from "@mc/engine";
import { appSession } from "../session.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const MOLECULAR_DECAY = "15005";
const CREST = "15009";

/** True while the open choice is an interrupt window to a card effect's boost count. */
export function atBoostCountWindow(game: GameState | null): boolean {
  const prompt = game?.pendingChoice?.prompt;
  return prompt?.kind === "chooseTriggers" && prompt.event.kind === "boostIconsCounting";
}

/**
 * Plays a Scarlet Witch game to the turn Molecular Decay is played on, the Crest already in play, and returns the
 * command that plays it (or null). Shared with the view test, which plays it on variants of that state.
 */
export async function toMolecularDecayTurn(store: SessionStore): Promise<Command | null> {
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "scw-justice" }],
    seed: 1,
    stack: {
      players: { 0: ids(CREST, MOLECULAR_DECAY, "15020", "15021", "15022", "15004") },
      encounter: ids("01186", "01188", "01190"),
    },
  });
  let turn = await nextTurn(store);
  const flip = turn?.legal.find((entry) => entry.action.kind === "changeForm");
  if (flip) {
    await store.dispatch(flip.example);
    turn = await nextTurn(store);
  }
  const playable = (code: string) =>
    turn?.legal.find(
      (entry) => entry.action.kind === "playCard" && codeOf(store.state.game!, entry.action.instanceId) === code,
    );
  const crest = playable(CREST);
  if (crest) {
    await store.dispatch(crest.example);
    turn = await nextTurn(store);
  }
  const game = store.state.game!;
  const decay = turn?.legal.find(
    (entry) => entry.action.kind === "playCard" && codeOf(game, entry.action.instanceId) === MOLECULAR_DECAY,
  );
  return decay?.example ?? null;
}

/** Plays a Scarlet Witch game up to the first boost-count window of Molecular Decay. Shared with the view test. */
export async function playToMolecularDecayWindow(store: SessionStore): Promise<void> {
  const decay = await toMolecularDecayTurn(store);
  if (!decay) return;
  await store.dispatch(decay);
  // The enemy to attack and the payment, each answered with its first legal pick, until the count's window opens.
  for (let guard = 0; guard < 20; guard++) {
    const actions = store.state.legal?.actions;
    if (atBoostCountWindow(store.state.game) || actions?.kind !== "choice") return;
    const { options, minSelections } = actions.choice;
    await store.resolveChoice(options.slice(0, Math.max(1, minSelections)).map((option) => option.optionId));
  }
}

export async function startDevMolecularDecayGame(): Promise<void> {
  await playToMolecularDecayWindow(appSession().store);
}
