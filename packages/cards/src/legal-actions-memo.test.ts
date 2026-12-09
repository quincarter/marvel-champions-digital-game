/**
 * #1365: the per-state selector memos (`@mc/engine` `state-memo.ts`) must not change what the engine answers. A real
 * Core game (Ultron, three heroes, seed 2), played by the greedy driver to its end, has its legal actions read for
 * every player on a run of late, crowded boards twice: once with the memos paused (each selector worked out afresh, as
 * before the memos; only the structural `cardsInPlay` walk stays memoized) and once with them on, on fresh copies so
 * each read starts cold. The two must be equal.
 *
 * Benchmark note (Node 24 on the Windows rig, 2026-12-08): on this game's most crowded board (command 186, 5 to 7 cards
 * in each play area) the active player's `legalActions` took about 950 ms before the memos and about 125 ms with them;
 * reading every player's legal actions after each of the game's 207 commands went from 13.8 s to 2.3 s.
 */

import { applyCommand, createGame, holdStateMemos, legalActions, releaseStateMemos, type GameState } from "@mc/engine";
import { CORE_DEPS, coreScenario } from "./core/index.js";
import { playToOutcome } from "./testing/driver.js";

function crowdedBoards(): readonly GameState[] {
  const config = coreScenario("ultron", {
    players: [
      { starterDeckId: "core-captain-marvel-leadership" },
      { starterDeckId: "core-iron-man-aggression" },
      { starterDeckId: "core-black-panther-protection" },
    ],
    seed: 2,
  });
  const created = createGame(config, CORE_DEPS);
  if (!created.ok) throw new Error(created.error.message);
  const played = playToOutcome(created.state, CORE_DEPS, { maxCommands: 3000 });
  const boards: GameState[] = [];
  let state = created.state;
  for (const [index, command] of played.session.log.commands.entries()) {
    const next = applyCommand(state, command, CORE_DEPS);
    if (!next.ok) throw new Error(`replay failed at command ${index}`);
    state = next.state;
    if (index >= 150 && index % 3 === 0) boards.push(state);
  }
  return boards;
}

test("legal actions are the same with the state memos on as with them paused", () => {
  const boards = crowdedBoards();
  expect(boards.length).toBeGreaterThan(10);
  const readAll = (board: GameState) => board.players.map((p) => legalActions(board, p.playerId, CORE_DEPS));
  holdStateMemos();
  let uncached: ReturnType<typeof readAll>[];
  try {
    uncached = boards.map((board) => readAll(structuredClone(board)));
  } finally {
    releaseStateMemos();
  }
  const cached = boards.map((board) => readAll(structuredClone(board)));
  expect(cached.some((answers) => answers.some((answer) => answer.kind === "turn"))).toBe(true);
  expect(cached).toEqual(uncached);
}, 300_000);
