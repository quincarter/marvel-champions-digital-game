/**
 * The `?screen=concussive-blast` dev jump (`scenes/boot-dev-jump.ts`, issue #1712): a real solo Rhino game with
 * the Under Attack set (Ultron's setup shuffles the encounter deck, which would undo the stack) whose villain phase draws Concussive Blast (01154, "[star] Boost: Deal 1 damage to each character you
 * control") as Rhino's boost card with Tigra and Mockingbird in play, so the recap has allies' damage to report.
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state edit.
 */
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const TIGRA = "01051";
const MOCKINGBIRD = "01083";
const ALLIES = new Set([TIGRA, MOCKINGBIRD]);

export const CONCUSSIVE_BLAST_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  modularSetIds: ["under_attack"],
  difficulty: "standard",
  players: [{ starterDeckId: "core-iron-man-aggression" }],
  seed: 1,
  stack: {
    players: { 0: ids(TIGRA, MOCKINGBIRD, "01088", "01089", "01090", "01055") },
    // Rhino's boost card, then the card revealed (Hard to Keep Down).
    encounter: ids("01154", "01104"),
  },
};

/** Plays both allies and flips to hero form, leaving End turn (and the villain phase it opens) to the caller. */
export async function playConcussiveBlastGame(store: SessionStore): Promise<void> {
  await store.start(CONCUSSIVE_BLAST_CONFIG);
  for (let step = 0; step < 20; step++) {
    const turn = await nextTurn(store);
    const game = store.state.game;
    if (!turn || !game) return;
    const me = game.players[0]!;
    const ally = turn.legal.find(
      (entry) =>
        entry.action.kind === "playCard" &&
        entry.example.type === "playCard" &&
        ALLIES.has(codeOf(game, entry.action.instanceId)),
    );
    if (ally?.example.type === "playCard") {
      const payWith = me.hand.filter((id) => !ALLIES.has(codeOf(game, id)));
      let played = false;
      for (let count = 0; count <= payWith.length && !played; count++) {
        await store.dispatch({ ...ally.example, payment: payWith.slice(0, count).map((id) => ({ fromHand: id })) });
        played = !store.state.error;
      }
      if (played) continue;
    }
    const flip = me.identity.form === "alterEgo" && turn.legal.find((entry) => entry.action.kind === "changeForm");
    if (!flip) return;
    await store.dispatch(flip.example);
  }
}
