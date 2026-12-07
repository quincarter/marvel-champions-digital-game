/**
 * A real one-seat game stopped on Jessica Drew's "Look at the top card of any deck" (issue #1289): Spider-Woman
 * against Red Skull, whose side-scheme deck is one of the decks offered. Played forward through the store with the
 * engine's own example commands, never a state edit. `?screen=board&fixture=jessica-peek`; the look-at-choice test
 * plays the same game.
 */
import type { PendingChoice } from "@mc/engine";
import type { SessionStore } from "./session-store.js";

export const JESSICA_PEEK_DEV_CONFIG = {
  scenarioId: "red-skull",
  difficulty: "standard",
  players: [{ starterDeckId: "spider-woman-aggression-justice" }],
  seed: 11,
} as const;

/** Keeps the opening choices, then initiates Jessica Drew's action: the board opens on the deck to look at. */
export async function startJessicaPeekDevGame(store: SessionStore): Promise<void> {
  await store.start(JESSICA_PEEK_DEV_CONFIG);
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions as { choice: PendingChoice };
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
  }
  const legal = store.state.legal?.actions;
  if (legal?.kind !== "turn") return;
  const look = legal.legal.find(
    (e) => e.action.kind === "useAbility" && e.action.abilityId === "04031b.jessica-drew-action",
  );
  if (look) await store.dispatch(look.example);
}
