/**
 * The `?screen=board&fixture=ally-attachments` dev jump (`scenes/boot-dev-jump.ts`): attachments on cards drawn
 * card-shaped (#1655). Ant-Man's Stinger holds Power Gloves and Reinforced Suit, and a Hydra Mercenary engaged with him
 * carries Spider-Man's Spider-Tracer. `dev-ally-attachments-game.test.ts` proves it reaches the state.
 *
 * Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state
 * edit, so it replays byte for byte like any saved game. Ant-Man flips to hero form (Stinger needs an Avenger
 * identity).
 */
import type { GameState } from "@mc/engine";
import type { SessionConfig } from "../engine/host.js";
import { codeOf, ids, nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

export const STINGER = "12014";
export const POWER_GLOVES = "12017";
export const REINFORCED_SUIT = "12018";
export const SPIDER_TRACER = "01007";
export const HYDRA_MERCENARY = "01101";

export const ALLY_ATTACHMENTS_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "ant-leadership" }, { starterDeckId: "core-spider-man-justice" }],
  seed: 5,
  stack: {
    players: {
      0: ids(STINGER, POWER_GLOVES, REINFORCED_SUIT, "12021", "12022", "12023"),
      1: ids(SPIDER_TRACER, "01088", "01089", "01090"),
    },
    // Two boosts with no icons, then one reveal per seat: the Mercenary to Ant-Man.
    encounter: ids("01104", "01105", HYDRA_MERCENARY, "01106"),
  },
};

const find = (game: GameState, code: string) => Object.values(game.instances).find((i) => i.cardId === code);

/** True once Stinger holds both upgrades and the Mercenary carries the tracer. */
export function allyAttachmentsReached(game: GameState): boolean {
  const worn = (host: string, attached: readonly string[]): boolean => {
    const holder = find(game, host);
    return !!holder && attached.every((code) => holder.attachments.some((id) => codeOf(game, id) === code));
  };
  return worn(STINGER, [POWER_GLOVES, REINFORCED_SUIT]) && worn(HYDRA_MERCENARY, [SPIDER_TRACER]);
}

/** Plays `code` from the active seat's hand, paying with as few other hand cards as the engine accepts. */
async function play(store: SessionStore, code: string): Promise<void> {
  const turn = await nextTurn(store);
  const game = store.state.game;
  if (!turn || !game) return;
  const entry = turn.legal.find(
    (candidate) => candidate.action.kind === "playCard" && codeOf(game, candidate.action.instanceId) === code,
  );
  if (!entry || entry.action.kind !== "playCard" || entry.example.type !== "playCard") return;
  const seat = game.players.find((player) => player.playerId === store.state.legal?.playerId);
  const wanted = [STINGER, POWER_GLOVES, REINFORCED_SUIT, SPIDER_TRACER];
  const payWith = (seat?.hand ?? []).filter((id) => !wanted.includes(codeOf(game, id)));
  for (let count = 0; count <= payWith.length; count++) {
    await store.dispatch({ ...entry.example, payment: payWith.slice(0, count).map((id) => ({ fromHand: id })) });
    if (!store.state.error) return;
  }
}

async function endTurn(store: SessionStore): Promise<void> {
  const turn = await nextTurn(store);
  const end = turn?.legal.find((entry) => entry.action.kind === "endTurn");
  if (end) await store.dispatch(end.example);
}

export async function startAllyAttachmentsGame(store: SessionStore): Promise<void> {
  await store.start(ALLY_ATTACHMENTS_CONFIG);
  const first = await nextTurn(store);
  const flip = first?.legal.find((entry) => entry.action.kind === "changeForm");
  if (flip) await store.dispatch(flip.example);
  for (const code of [STINGER, POWER_GLOVES, REINFORCED_SUIT]) await play(store, code);
  // Both seats end their turn (the villain phase reveals the Mercenary); Spider-Man starts round 2, tags it and passes.
  await endTurn(store);
  await endTurn(store);
  await play(store, SPIDER_TRACER);
  // Ant-Man's turn again, so his play area (Stinger) is the one on the table.
  await endTurn(store);
  await nextTurn(store);
}
