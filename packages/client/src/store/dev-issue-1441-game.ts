/**
 * Dev-only (`__MC_TEST_HOOKS__`; never imported by production code): issue #1441's reporter's game at the start of their
 * round 8 turn, for `view/spdr-recover-undo-1441.test.ts` and `e2e/spdr-recover-undo-1441.spec.ts`.
 *
 * Their log no longer replays as it stands. They played Spider-Man (31022) and used its Response to ready an upgrade that
 * was already ready, which drew them a card; a ready now needs an exhausted card (#1461, RRG v1.8 "Target", p. 43), so the
 * Response is no longer offered and their next choice is refused. The upgrade they picked is exhausted just before they
 * play Spider-Man, so the Response is offered, draws the same card, and the upgrade ends ready, as it did in their game.
 */
import { applyCommands, type Command, type EngineDeps, type GameState, type InstanceId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { SAVE_SCHEMA } from "../engine/game-storage.js";
import type { SessionConfig } from "../engine/host.js";
import { IdbGameStorage } from "../engine/idb-game-storage.js";

const SPIDER_MAN_ALLY = "i30" as InstanceId;

/** Plays the reporter's `commands` from `initial`, with the one change above. Throws at the first command refused. */
export function replayIssue1441(
  initial: GameState,
  commands: readonly Command[],
  deps: EngineDeps = POOL_DEPS,
): GameState {
  let state = initial;
  for (const [at, command] of commands.entries()) {
    if (command.type === "playCard" && command.cardInstanceId === SPIDER_MAN_ALLY) {
      // The command after next is their pick of the upgrade to ready.
      const pick = commands[at + 2];
      const upgrade = (pick?.type === "resolveChoice" ? pick.selectedOptionIds[0] : undefined) as
        | InstanceId
        | undefined;
      const card = upgrade === undefined ? undefined : state.instances[upgrade];
      if (!card) throw new Error(`replay command ${at}: no upgrade picked for Spider-Man's Response`);
      state = { ...state, instances: { ...state.instances, [upgrade!]: { ...card, exhausted: true } } };
    }
    const result = applyCommands(state, [command], deps);
    if (!result.ok) throw new Error(`replay command ${at} was refused (${result.error.message})`);
    state = result.state;
  }
  return state;
}

/**
 * Opens the reporter's game at their round 8 turn on the app's own session: their setup from `config`, played through
 * `commands` (`replayIssue1441`), kept as a saved game that starts there, then resumed like any other. The game is the
 * app's real one from that point, so a change of form goes through the engine host and Undo can take it back.
 */
export async function openIssue1441Game(config: SessionConfig, commands: readonly Command[]): Promise<void> {
  // Loaded here, so the unit test's import of `replayIssue1441` doesn't start the app's session.
  const { appSession } = await import("../session.js");
  const store = appSession().store;
  if (!(await store.start(config))) throw new Error(`the reporter's game did not start (${store.state.error})`);
  const state = replayIssue1441((await store.save()).initialState, commands);
  const { cardPool: _cardPool, ...withoutPool } = state;
  const gameId = crypto.randomUUID();
  const at = Date.now();
  await new IdbGameStorage().create(
    {
      id: gameId,
      schema: SAVE_SCHEMA,
      config,
      createdAt: at,
      updatedAt: at,
      status: "active",
      round: state.round,
      commandCount: 0,
      outcome: state.outcome,
      campaignId: null,
      campaignNodeId: null,
    },
    withoutPool,
  );
  if (!(await store.resume(gameId, { sync: false }))) {
    throw new Error(`the reporter's round 8 did not open (${store.state.error})`);
  }
}
