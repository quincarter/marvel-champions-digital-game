/**
 * docs/phase7-wave5.md §3.28: looking at the top card of the encounter deck at any time. A synthetic event shaped like
 * Sector Scan ("Until the end of the round, you may look at the top card of the encounter deck at any time").
 *
 * Sources: RRG 1.8 "Look, Looked-At" (p. 27): "only the player who is resolving the ability can look at those cards";
 * MC56 p. 16 (with two teams, each side of the table has its own encounter deck).
 */

import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { applyCommand, replay } from "./engine.js";
import { activeEncounterDeck } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent } from "./testing/fixtures.js";
import { DEFAULT_DECK, defaultPick, settle } from "./testing/scenario.js";
import { competitiveGame } from "./testing/team.js";
import { gameAtFirstTurn, P1, P2, playFree } from "./testing/wave3.js";
import { faceVisible, playersWhoMayLookAt, zoneHidden } from "./visibility.js";

const SCAN_ACTION = stubAbility("scan.action", {
  trigger: { kind: "action" },
  effects: [
    {
      kind: "applyRuleUntil",
      rule: { kind: "mayLookAtTopOfEncounterDeck", player: { kind: "controller" } },
      until: "endOfRound",
    },
  ],
});
const SCAN = stubEvent({ id: "scan", cost: 0, abilities: [SCAN_ACTION.ref] });
const deps: EngineDeps = depsOf(SCAN_ACTION);

const start = (): GameState => gameAtFirstTurn({ cards: [SCAN], deps, players: 2, deck: [SCAN.id] });
const top = (state: GameState) => activeEncounterDeck(state).deck[0]!;
const second = (state: GameState) => activeEncounterDeck(state).deck[1]!;
const sees = (state: GameState, id: string, viewer: typeof P1) => faceVisible(state, id as never, { viewer, deps });

describe("§3.28 'you may look at the top card of the encounter deck at any time'", () => {
  it("only the resolving player sees the top card, nothing else moves, replay deep-equal", () => {
    const before = start();
    expect(sees(before, top(before), P1)).toBe(false);

    const { session, state } = playFree(before, deps, SCAN.id, P1);
    expect(sees(state, top(state), P1)).toBe(true);
    // Another player, the table-wide answer and `preview()`'s truncation rule do not see it.
    expect(sees(state, top(state), P2)).toBe(false);
    expect(faceVisible(state, top(state))).toBe(false);
    expect(zoneHidden(state, top(state))).toBe(true);
    expect(playersWhoMayLookAt(state, deps, top(state))).toEqual([P1]);
    expect(playersWhoMayLookAt(before, deps, top(before))).toEqual([]);
    expect(playersWhoMayLookAt(state, deps, second(state))).toEqual([]);
    // Only the top card, and the deck is untouched.
    expect(sees(state, second(state), P1)).toBe(false);
    expect(activeEncounterDeck(state).deck).toEqual(activeEncounterDeck(before).deck);
    expect(
      state.lastingEffects.some((e) => e.kind === "ruleGrant" && e.rule.kind === "mayLookAtTopOfEncounterDeck"),
    ).toBe(true);

    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(state);
  });

  it("is each player's who played one, when two have", () => {
    const first = playFree(start(), deps, SCAN.id, P1);
    const turnTwo = driveSession(first.session, deps, [{ type: "endTurn", playerId: P1 }]).session.state;
    const { state } = playFree(turnTwo, deps, SCAN.id, P2);
    expect(playersWhoMayLookAt(state, deps, top(state))).toEqual([P1, P2]);
  });

  it("is the top of the looking player's own side's deck with two teams, whichever team is active (MC56 p. 16)", () => {
    const game = competitiveGame({ deps, extraCards: [SCAN], deck: [...DEFAULT_DECK, SCAN.id] });
    const lookers = (state: GameState) =>
      game.villains.map((leader) =>
        playersWhoMayLookAt(state, deps, state.encounterDecks[leader.encounterDeckId]!.deck[0]!),
      );
    const { state } = playFree(game, deps, SCAN.id, P1);
    expect(lookers(state)).toEqual([[P1], []]);
    const ended = applyCommand(state, { type: "endTurn", playerId: P1 }, deps);
    if (!ended.ok) throw new Error(ended.error.message);
    const otherSide = settle(ended.state, defaultPick, deps);
    expect(otherSide.activeTeamId).not.toBe(state.activeTeamId);
    expect(lookers(otherSide)).toEqual([[P1], []]);
  });

  it('holds through another player\'s turn ("at any time") and ends with the round', () => {
    const { session, state } = playFree(start(), deps, SCAN.id, P1);
    // P2's turn: still P1's to look at. Then the villain phase deals off the top and the round ends.
    const endedP1 = driveSession(session, deps, [{ type: "endTurn", playerId: P1 }]);
    const midRound = endedP1.session.state;
    expect(sees(midRound, top(midRound), P1)).toBe(true);
    const ended = driveSession(endedP1.session, deps, [{ type: "endTurn", playerId: P2 }]).session.state;
    expect(ended.round).toBe(state.round + 1);
    expect(ended.lastingEffects.some((e) => e.kind === "ruleGrant")).toBe(false);
    expect(sees(ended, top(ended), P1)).toBe(false);
  });
});
