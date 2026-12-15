/**
 * The `?screen=board&fixture=killer-instinct` dev jump (`scenes/boot-dev-jump.ts`): the game from issue #1414 played
 * on to Elektra's round-2 basic attack on Klaw, whose villainous boost card is turned faceup and offers Killer Instinct
 * ("When a boost card given to Elektra is turned faceup, cancel its 'Boost' ability. Then, that card gains [boost].").
 * The prompt must show that boost card, not Elektra (issue #1511). `dev-killer-instinct-game.test.ts` proves it.
 *
 * Played forward through the store with the reported game's own commands (its replay), never a state edit.
 */
import type { SessionStore } from "./session-store.js";
import { VILLAINOUS_TARGET_COMMANDS, VILLAINOUS_TARGET_CONFIG } from "./dev-villainous-target-game.js";

/** The replay up to and including Elektra's basic attack on Klaw, which opens the Killer Instinct window (its `c7`). */
const UP_TO_KILLER_INSTINCT = VILLAINOUS_TARGET_COMMANDS.slice(
  0,
  VILLAINOUS_TARGET_COMMANDS.findIndex((command) => command.type === "resolveChoice" && command.choiceId === "c7"),
);

/** Starts the game and plays it forward to the Killer Instinct offer on Elektra's turned-up boost card. */
export async function startKillerInstinctGame(store: SessionStore): Promise<void> {
  await store.start(VILLAINOUS_TARGET_CONFIG);
  for (const command of UP_TO_KILLER_INSTINCT) await store.dispatch(command);
}
