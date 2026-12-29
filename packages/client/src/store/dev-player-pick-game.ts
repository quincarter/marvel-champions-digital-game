/**
 * Real Ultron and Rhino games stopped on a question that picks players, kept out of `boot.ts`;
 * `dev-player-pick-game.test.ts` proves each reaches the state it claims.
 *
 * - `"order"`: Assault on NORAD 2B's "each player must choose ...", whose order the first player decides. The main scheme
 *   is moved to its second stage by one state edit before the game starts (`DevStateHost`), then every seat ends its turn.
 *   The question is asked in the villain phase.
 * - `"one"`: Captain Marvel uses Commander ("Choose a player to draw 1 card"), a one-player pick on the hero's own turn.
 *   No state edit.
 * - `"manifold"`: Black Panther plays Manifold and is offered his Response first, so the pick of a player comes after
 *   another decision in the same command. No state edit (`SessionConfig.stack` sets the opening hand).
 * - `"mission"`: a campaign battle on its first turn, so the mission card opens beside the table; Commander (`useCommander`)
 *   then asks for a player. No state edit.
 */
import type { GameState } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { SessionConfig } from "../engine/host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { appSession, campaignService, useDevHost } from "../session.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import { SessionStore } from "./session-store.js";

export const PLAYER_PICKS = ["order", "one", "manifold", "mission"] as const;
export const MANIFOLD = "51014";
export type PlayerPickDev = (typeof PLAYER_PICKS)[number];

const DECKS = [
  "core-captain-marvel-leadership",
  "core-spider-man-justice",
  "core-iron-man-aggression",
  "core-she-hulk-aggression",
] as const;

const seatsOf = (seats: number): SessionConfig["players"] =>
  DECKS.slice(0, Math.min(DECKS.length, Math.max(2, seats))).map((starterDeckId) => ({ starterDeckId }));

export const norConfig = (seats: number): SessionConfig => ({
  scenarioId: "ultron",
  difficulty: "standard",
  players: seatsOf(seats),
  seed: 1,
});

export const commanderConfig = (seats: number): SessionConfig => ({
  scenarioId: "rhino",
  difficulty: "standard",
  players: seatsOf(seats),
  seed: 1,
});

export const manifoldConfig = (): SessionConfig => ({
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "bp-justice" }, { starterDeckId: "core-spider-man-justice" }],
  seed: 1,
  stack: { players: { 0: ids(MANIFOLD) } },
});

const missing = (step: string): never => {
  throw new Error(`player pick dev game: ${step}`);
};

/** The Ultron table as it is set up, its main scheme already at stage 2 (Assault on NORAD). */
export async function assaultOnNoradState(seats: number): Promise<GameState> {
  const probe = new SessionStore(new LocalEngineHost());
  await probe.start(norConfig(seats));
  const game = probe.state.game!;
  return { ...game, mainScheme: { ...game.mainScheme, stageIndex: 1 } };
}

/** Ends every seat's turn until the first player is asked for an order of the players. */
export async function playToOrder(store: SessionStore): Promise<void> {
  for (let step = 0; step < 60; step++) {
    const game = store.state.game;
    const actions = store.state.legal?.actions;
    if (!game || game.outcome || !actions) break;
    if (game.pendingChoice?.prompt.kind === "orderPlayers") return;
    if (actions.kind === "choice") {
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
      continue;
    }
    if (actions.kind !== "turn") break;
    const end = actions.legal.find((entry) => entry.action.kind === "endTurn");
    if (!end) break;
    await store.dispatch(end.example);
  }
  missing("Assault on NORAD never asked for an order");
}

/** The first seat uses Commander, which asks which player draws. */
export async function useCommander(store: SessionStore): Promise<void> {
  await nextTurn(store);
  const turn = (await nextTurn(store)) ?? missing("no first turn");
  const game = store.state.game!;
  const commander =
    turn.legal.find(({ action }) => action.kind === "useAbility" && codeOf(game, action.instanceId) === "01010a") ??
    missing("Commander is not legal");
  await store.dispatch(commander.example);
  if (store.state.game?.pendingChoice?.prompt.kind !== "choosePlayer") missing("Commander asked for no player");
}

/** Black Panther plays Manifold, and stops on the offer of his Response: the decision before the pick of a player. */
export async function playManifold(store: SessionStore): Promise<void> {
  const turn = (await nextTurn(store)) ?? missing("no first turn");
  const game = store.state.game!;
  const entry = turn.legal.find(
    (each) => each.action.kind === "playCard" && codeOf(game, each.action.instanceId) === MANIFOLD,
  );
  if (entry?.example.type !== "playCard") return missing("Manifold cannot be played");
  const played = entry.example.cardInstanceId;
  const filler = game.players[0]!.hand.filter((id) => id !== played);
  for (let paid = 0; paid <= filler.length; paid++) {
    await store.dispatch({ ...entry.example, payment: filler.slice(0, paid).map((fromHand) => ({ fromHand })) });
    if (!store.state.error) break;
  }
  if (!store.state.game?.pendingChoice) missing("Manifold's Response was not offered");
}

export async function startPlayerPickDevGame(which: PlayerPickDev, seats: number): Promise<void> {
  if (which === "mission") {
    const { seedPickRun } = await import("../campaign/dev-fixtures.js");
    const service = campaignService();
    await appSession().store.start(service.launchConfig(await seedPickRun(service)));
    await nextTurn(appSession().store);
    return;
  }
  if (which === "manifold") {
    await appSession().store.start(manifoldConfig());
    return playManifold(appSession().store);
  }
  if (which === "one") {
    await appSession().store.start(commanderConfig(seats));
    return useCommander(appSession().store);
  }
  useDevHost(new DevStateHost(await assaultOnNoradState(seats), POOL_DEPS));
  await appSession().store.start(norConfig(seats));
  await playToOrder(appSession().store);
}
