/**
 * Issue #1608's game: Rocket Raccoon against On the Run (NeXt Evolution), with Titanium Exoskeleton (40091) stacked on
 * the encounter deck. The first villain phase reveals it onto the enemy with the fewest remaining hit points (Harpoon on
 * this seed); that enemy is then stunned and confused, so the Hero Action's either/or cost ("spend 3 resources of any
 * type or remove a confused or stunned status card from attached enemy") offers its status branches on the red
 * cost-choice bar (`scenes/board/cost-choice-bar.ts`). Played on the engine's own commands, the two status cards
 * through Manual adjust (`Command adjust`), never a state edit. Kept out of `boot.ts`;
 * `dev-titanium-exoskeleton-game.test.ts` proves it reaches that state.
 */
import type { InstanceId } from "@mc/engine";
import type { SessionConfig } from "../engine/host.js";
import { ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const TITANIUM_EXOSKELETON_CARD = "40091";
export const TITANIUM_EXOSKELETON_ACTION = "40091.titanium-exoskeleton-action";

export const TITANIUM_EXOSKELETON_CONFIG: SessionConfig = {
  scenarioId: "on-the-run",
  difficulty: "standard",
  players: [{ starterDeckId: "rocket-raccoon-aggression" }],
  seed: 3,
  stack: { encounter: ids(TITANIUM_EXOSKELETON_CARD) },
};

/** Titanium Exoskeleton's instance in `store`'s game, once it is in play. */
export function titaniumExoskeletonOf(store: SessionStore): InstanceId | null {
  const game = store.state.game;
  const found = game
    ? Object.values(game.instances).find(
        (instance) => (instance.cardId as string) === TITANIUM_EXOSKELETON_CARD && instance.attachedTo !== null,
      )
    : undefined;
  return found?.instanceId ?? null;
}

/**
 * Starts the game and plays it to the player's second turn: Titanium Exoskeleton attached to an enemy holding a stunned
 * and a confused status card, and the hero in hero form, so its Hero Action is legal.
 */
export async function startTitaniumExoskeletonDevGame(store: SessionStore): Promise<void> {
  await store.start(TITANIUM_EXOSKELETON_CONFIG);
  const first = await nextTurn(store);
  const end = first?.legal.find((entry) => entry.action.kind === "endTurn");
  if (!end) throw new Error("expected the first turn to end");
  await store.dispatch(end.example);
  let turn = await nextTurn(store);
  const titanium = titaniumExoskeletonOf(store);
  const host = titanium ? store.state.game!.instances[titanium]!.attachedTo : null;
  if (!turn || !host) throw new Error("expected Titanium Exoskeleton attached to an enemy on the second turn");
  const playerId = store.state.perspectiveId!;
  for (const status of ["stunned", "confused"] as const) {
    await store.dispatch({
      type: "adjust",
      playerId,
      adjustment: { kind: "status", instanceId: host, status, present: true },
    });
  }
  turn = await nextTurn(store);
  const flip = turn?.legal.find((entry) => entry.action.kind === "changeForm");
  const me = store.state.game!.players.find((player) => player.playerId === playerId)!;
  if (me.identity.form !== "hero" && flip) {
    await store.dispatch(flip.example);
    await nextTurn(store);
  }
}
