/**
 * #1365: the per-state selector memos (`@mc/engine` `state-memo.ts`) must not change anything the engine does. Each
 * game (`legal-actions-memo.test.ts`, Core Ultron, the issue's board; `legal-actions-memo-hammerhead.test.ts`;
 * `legal-actions-memo-purple-man.test.ts`) is played twice from its own fresh setup by the greedy driver, once with
 * every memo off (`setStateMemosEnabled(false)`: the engine as it was before them) and once with them on. Neither run
 * sees a state the other made. Before each command both runs read every player's legal actions; then they must pick
 * the same command, and it must succeed or fail the same way, with the same events and the same next state (pending
 * choices included). The first step where they differ is named. Both runs must play the game to its outcome, with no
 * command refused (its index is named if one is) and the command limit not reached.
 *
 * Benchmark note (Node 24 on the Windows rig, 2026-12-08), Ultron, three heroes, seed 2:
 * - on the most crowded board (command 186, 5 to 7 cards in each play area) the active player's `legalActions` took
 *   about 950 ms before the memos and about 125 ms with them; reading every player's legal actions after each of the
 *   game's 207 commands went from 13.8 s to 2.3 s;
 * - memory (heap after a full GC, the game replayed several times alternating memos off and on, steady passes): with
 *   all 207 states held and every player's legal actions read on each, the memos added about 1 MB; once those states
 *   were dropped the heap was the same with the memos on as off (within 0.1 MB): they are keyed weakly by state, and
 *   only each memo's last-read state stays reachable until the next read.
 */

import {
  applyCommand,
  cardsInPlay,
  createGame,
  legalActions,
  setStateMemosEnabled,
  type EngineDeps,
  type GameSetupConfig,
} from "@mc/engine";
import { expect } from "vitest";
import { driverCommand, driverMemory } from "./driver.js";

interface Step {
  readonly legal: string;
  readonly command: string;
  readonly result: string;
  /** Whether the card the game is chosen for (`watched`) is in play after the command. */
  readonly watched: boolean;
}

/** A 53-bit hash of the value's JSON (cyrb53): a fingerprint, so the runs need not keep every state's text. */
function digest(value: unknown): string {
  const text = JSON.stringify(value) ?? "";
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${text.length}:${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)}`;
}

/** How a run stopped: the game's outcome, a command the engine refused (and its index), or the command limit. */
type End =
  | { readonly kind: "outcome"; readonly outcome: unknown }
  | { readonly kind: "refused"; readonly index: number; readonly error: string }
  | { readonly kind: "limit" };

interface Run {
  readonly steps: readonly Step[];
  readonly end: End;
}

/** One game from a fresh setup: per command, every player's legal actions, the command, and what applying it did. */
function play(
  config: GameSetupConfig,
  deps: EngineDeps,
  memos: boolean,
  maxCommands: number,
  watched: string | null,
): Run {
  setStateMemosEnabled(memos);
  try {
    const created = createGame(config, deps);
    if (!created.ok) throw new Error(`setup failed: ${created.error.message}`);
    let state = created.state;
    const memory = driverMemory();
    const steps: Step[] = [];
    while (!state.outcome && steps.length < maxCommands) {
      const legal = state.players.map((player) => legalActions(state, player.playerId, deps));
      const command = driverCommand(state, deps, memory);
      const result = applyCommand(state, command, deps);
      steps.push({
        legal: digest(legal),
        command: JSON.stringify(command),
        result: result.ok ? digest([result.events, result.state]) : digest(result.error),
        watched:
          result.ok &&
          watched !== null &&
          cardsInPlay(result.state).some((id) => result.state.instances[id]?.cardId === watched),
      });
      if (!result.ok) {
        const error = `${result.error.code}: ${result.error.message}`;
        return { steps, end: { kind: "refused", index: steps.length - 1, error } };
      }
      state = result.state;
    }
    return { steps, end: state.outcome ? { kind: "outcome", outcome: state.outcome } : { kind: "limit" } };
  } finally {
    setStateMemosEnabled(true);
  }
}

export function expectSameGame(
  config: GameSetupConfig,
  deps: EngineDeps,
  maxCommands: number,
  watched: string | null = null,
): void {
  const { steps: off, end: offEnd } = play(config, deps, false, maxCommands, watched);
  const { steps: on, end: onEnd } = play(config, deps, true, maxCommands, watched);
  // Each run plays its game to the end: no command refused (the index says which, if one was), no command limit hit.
  expect(offEnd.kind === "outcome" ? offEnd.kind : offEnd).toBe("outcome");
  expect(onEnd.kind === "outcome" ? onEnd.kind : onEnd).toBe("outcome");
  expect(onEnd).toEqual(offEnd);
  const firstDifference = off.findIndex(
    (step, index) =>
      on[index]?.legal !== step.legal || on[index]?.command !== step.command || on[index]?.result !== step.result,
  );
  expect({ firstDifference, commands: on.length }).toEqual({ firstDifference: -1, commands: off.length });
  // Long enough to reach crowded boards, and with the card the game is chosen for in play for a good part of it.
  expect(off.length).toBeGreaterThan(80);
  if (watched !== null) expect(on.filter((step) => step.watched).length).toBeGreaterThan(50);
}
