/**
 * The `?screen=board&fixture=hand-drag` dev jump (`scenes/boot-dev-jump.ts`, issue #1800): Carol Danvers' second turn,
 * with one of each kind of card to drag out of the hand. Maria Hill (exhausted) and Hawkeye are beside her, so Inspired
 * has two allies to go on; Get Ready is free; Mockingbird has a price; Crisis Interdiction needs her other form.
 *
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state edit.
 */
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const MARIA_HILL = "01067";
export const HAWKEYE = "01066";
/** An upgrade for an ally: two on the table to choose from. */
export const INSPIRED = "01074";
/** An event with no cost: "Ready an ally". */
export const GET_READY = "01069";
export const MOCKINGBIRD = "01083";
/** A Hero Action, which Carol Danvers cannot play. */
export const CRISIS_INTERDICTION = "01012";
const [ENERGY, GENIUS, STRENGTH] = ["01088", "01089", "01090"] as const;
/** Three energy on one card. */
const ENERGY_ABSORPTION = "01014";

export const HAND_DRAG_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-captain-marvel-leadership" }],
  seed: 7,
  stack: {
    players: {
      0: ids(
        ...[MARIA_HILL, GENIUS, HAWKEYE, ENERGY_ABSORPTION, INSPIRED, GET_READY],
        ...[MOCKINGBIRD, CRISIS_INTERDICTION, ENERGY, STRENGTH],
      ),
    },
    // Boosts with no icons, so the scheme creeps slowly and the allies are left alone.
    encounter: ids("01104", "01105", "01104", "01105"),
  },
};

async function play(store: SessionStore, code: string, payWith: readonly string[]): Promise<void> {
  const turn = await nextTurn(store);
  const game = store.state.game;
  if (!turn || !game) return;
  const hand = game.players[0]!.hand;
  for (const { action, example } of turn.legal) {
    if (action.kind !== "playCard" || example.type !== "playCard" || codeOf(game, action.instanceId) !== code) continue;
    const payment = payWith.map((paid) => ({ fromHand: hand.find((id) => codeOf(game, id) === paid)! }));
    await store.dispatch({ ...example, payment });
    return;
  }
}

export async function startHandDragGame(store: SessionStore): Promise<void> {
  await store.start(HAND_DRAG_CONFIG);
  await play(store, MARIA_HILL, [GENIUS]);
  await play(store, HAWKEYE, [ENERGY_ABSORPTION]);
  const first = await nextTurn(store);
  const end = first?.legal.find((entry) => entry.action.kind === "endTurn");
  if (end) await store.dispatch(end.example);
  const second = await nextTurn(store);
  const { game } = store.state;
  const thwart = second?.legal.find(
    ({ action }) => action.kind === "basicThwart" && codeOf(game!, action.instanceId) === MARIA_HILL,
  );
  if (thwart) await store.dispatch(thwart.example);
  await nextTurn(store);
}
