/**
 * The `?screen=board&fixture=caught-off-guard` dev jump (`scenes/boot-dev-jump.ts`): She-Hulk (the first player) and
 * Spider-Man against Rhino, stopped on Caught Off Guard's (01188) pick after Spider-Man reveals it, so the first player
 * is asked which of Spider-Man's upgrades or supports to discard (RRG 1.8 "First Player", p. 19; issue #1357).
 * `dev-caught-off-guard-game.test.ts` proves it.
 *
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state
 * edit. Spider-Man plays Aunt May and Web-Shooter on the first turn; the villain phase deals She-Hulk Advance and
 * Spider-Man Caught Off Guard.
 */
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const AUNT_MAY = "01006";
const WEB_SHOOTER = "01008";
/** The card's own question (`packages/cards/src/core/modular/standard.ts`). */
export const CAUGHT_OFF_GUARD_PROMPT = "choicePrompt.discardYourUpgradeOrSupport";

export const CAUGHT_OFF_GUARD_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-she-hulk-aggression" }, { starterDeckId: "core-spider-man-justice" }],
  seed: 7,
  stack: {
    players: { 1: ids(AUNT_MAY, WEB_SHOOTER) },
    // Two boosts with no icons, then She-Hulk's card (Advance) and Spider-Man's (Caught Off Guard).
    encounter: ids("01104", "01104", "01186", "01188"),
  },
};

/** Starts the game and plays it forward to Caught Off Guard's pick. */
export async function startCaughtOffGuardGame(store: SessionStore): Promise<void> {
  await store.start(CAUGHT_OFF_GUARD_CONFIG);
  for (let step = 0; step < 80; step++) {
    const game = store.state.game;
    const actions = store.state.legal?.actions;
    if (!game || game.outcome || !actions) return;
    if (actions.kind === "choice") {
      const { choice } = actions;
      if (choice.prompt.kind === "chooseTarget" && choice.prompt.title === CAUGHT_OFF_GUARD_PROMPT) return;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
      continue;
    }
    if (actions.kind !== "turn") return;
    const spidey = game.players[1]!;
    if (store.state.legal?.playerId === spidey.playerId) {
      const play = actions.legal.find(
        (entry) =>
          entry.action.kind === "playCard" &&
          entry.example.type === "playCard" &&
          [AUNT_MAY, WEB_SHOOTER].includes(codeOf(game, entry.action.instanceId)),
      );
      if (play && play.action.kind === "playCard") {
        const played = play.action.instanceId;
        const keep = new Set(spidey.hand.filter((id) => [AUNT_MAY, WEB_SHOOTER].includes(codeOf(game, id))));
        const payWith = spidey.hand.filter((id) => id !== played && !keep.has(id));
        let paid = false;
        for (let count = 0; count <= payWith.length && !paid; count++) {
          await store.dispatch({
            ...play.example,
            payment: payWith.slice(0, count).map((id) => ({ fromHand: id })),
          } as never);
          if (!store.state.error) paid = true;
        }
        if (paid) continue;
      }
    }
    const end = actions.legal.find((entry) => entry.action.kind === "endTurn");
    if (!end) return;
    await store.dispatch(end.example);
  }
}
