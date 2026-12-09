/**
 * #1365 Part 2: `legalActions` with `basicPowerTargets: "first"` checks a basic attack or thwart only up to its first
 * legal target, and `legalTargets` fills in the whole entry for one of them. On every board of two real games (Core
 * Ultron with three heroes, and Art Museum Heist against Hammerhead with every pack's abilities), for every player:
 *
 * - the fast list has the same kind, the same illegal entries, and the same legal actions in the same order as the
 *   full list;
 * - an entry not marked `targetsPending` is the full list's entry exactly; one that is marked aims its example at the
 *   full entry's first target, and only basic attacks and thwarts are ever marked;
 * - `legalTargets` for each basic attack and thwart the full list names, legal or not, is the full list's entry.
 */

import {
  applyCommand,
  createGame,
  legalActions,
  legalTargets,
  type BasicPowerRef,
  type EngineDeps,
  type GameSetupConfig,
  type GameState,
  type IllegalAction,
  type LegalAction,
} from "@mc/engine";
import { CORE_DEPS, coreScenario } from "./core/index.js";
import { PLAYABLE_DEPS, playableScenario } from "./playable/index.js";
import { playToOutcome } from "./testing/driver.js";

function boards(config: GameSetupConfig, deps: EngineDeps): readonly GameState[] {
  const created = createGame(config, deps);
  if (!created.ok) throw new Error(`setup failed: ${created.error.message}`);
  const played = playToOutcome(created.state, deps, { maxCommands: 400 });
  const states: GameState[] = [created.state];
  let state = created.state;
  for (const [index, command] of played.session.log.commands.entries()) {
    const next = applyCommand(state, command, deps);
    if (!next.ok) throw new Error(`replay refused command ${index}`);
    state = next.state;
    states.push(state);
  }
  return states;
}

const isBasicPower = (
  entry: LegalAction | IllegalAction,
): entry is (LegalAction | IllegalAction) & {
  readonly action: BasicPowerRef;
} => entry.action.kind === "basicAttack" || entry.action.kind === "basicThwart";

/** How many entries were marked `targetsPending` on these boards. */
function expectSameAnswers(states: readonly GameState[], deps: EngineDeps): number {
  let pending = 0;
  for (const state of states) {
    for (const { playerId } of state.players) {
      const full = legalActions(state, playerId, deps);
      const fast = legalActions(state, playerId, deps, { basicPowerTargets: "first" });
      expect(fast.kind).toBe(full.kind);
      if (full.kind !== "turn" || fast.kind !== "turn") {
        expect(fast).toEqual(full);
        continue;
      }
      expect(fast.illegal).toEqual(full.illegal);
      expect(fast.legal.map((entry) => entry.action)).toEqual(full.legal.map((entry) => entry.action));
      for (const [index, entry] of fast.legal.entries()) {
        const whole = full.legal[index]!;
        if (!entry.targetsPending) {
          expect(entry).toEqual(whole);
          continue;
        }
        pending++;
        expect(isBasicPower(entry)).toBe(true);
        expect(entry.targets).toEqual([whole.targets[0]]);
        // Incomplete, never wrong: everything but the target lists is the full entry's.
        const { targetsPending: _pending, ...rest } = entry;
        expect({ ...rest, targets: whole.targets, blockedTargets: whole.blockedTargets }).toEqual(whole);
        // The blocked ones are those refused before the first legal target, and something really was left unchecked.
        expect(whole.blockedTargets.slice(0, entry.blockedTargets.length)).toEqual(entry.blockedTargets);
        expect(whole.targets.length > 1 || whole.blockedTargets.length > entry.blockedTargets.length).toBe(true);
      }
      for (const entry of [...full.legal, ...full.illegal].filter(isBasicPower)) {
        expect(legalTargets(state, playerId, entry.action, deps)).toEqual(entry);
      }
    }
  }
  return pending;
}

test("Core Ultron, three heroes: the fast list and legalTargets give the full list's answers", () => {
  const config = coreScenario("ultron", {
    players: [
      { starterDeckId: "core-captain-marvel-leadership" },
      { starterDeckId: "core-iron-man-aggression" },
      { starterDeckId: "core-black-panther-protection" },
    ],
    seed: 2,
  });
  expect(expectSameAnswers(boards(config, CORE_DEPS), CORE_DEPS)).toBeGreaterThan(50);
}, 600_000);

test("Hammerhead with every pack's abilities: the fast list and legalTargets give the full list's answers", () => {
  const config = playableScenario("art-museum-heist", {
    villainSetId: "hammerhead",
    players: [
      { starterDeckId: "jj-justice" },
      { starterDeckId: "falcon-leadership" },
      { starterDeckId: "fne-daredevil-justice" },
    ],
    seed: 6,
  });
  expect(expectSameAnswers(boards(config, PLAYABLE_DEPS), PLAYABLE_DEPS)).toBeGreaterThan(20);
}, 600_000);

test("legalTargets is null for an action that is not the player's to list right now", () => {
  const config = coreScenario("rhino", { players: [{ starterDeckId: "core-spider-man-justice" }], seed: 3 });
  const created = createGame(config, CORE_DEPS);
  if (!created.ok) throw new Error(created.error.message);
  const played = playToOutcome(created.state, CORE_DEPS, { maxCommands: 400 });
  let state = created.state;
  let checked = 0;
  for (const command of played.session.log.commands) {
    const next = applyCommand(state, command, CORE_DEPS);
    if (!next.ok) throw new Error("replay refused a command");
    state = next.state;
    const player = state.players[0]!;
    const attack: BasicPowerRef = { kind: "basicAttack", instanceId: player.identity.instanceId };
    const listed = legalActions(state, player.playerId, CORE_DEPS);
    if (listed.kind !== "turn") {
      expect(legalTargets(state, player.playerId, attack, CORE_DEPS)).toBeNull();
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(10);
  // A card that is not one of the player's characters (the villain) has no basic power to list.
  const villain: BasicPowerRef = { kind: "basicAttack", instanceId: created.state.villains[0]!.instanceId };
  expect(legalTargets(created.state, created.state.players[0]!.playerId, villain, CORE_DEPS)).toBeNull();
}, 600_000);
