/**
 * "Until the end of the player phase" with two teams (#970 review). Made in a team's villain phase it lasts through
 * that team's next player phase (FFG's answer on Take a Stand, December 2026), and each team plays its own phases
 * (MC56 pp. 16, 20 + N8, as for "until the next villain phase begins" in `team-villain-phase-skips.test.ts`), so the
 * other team's player phase, which comes first in the round, does not end it.
 */

import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { sessionApply, startSession, type GameSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import { playerId, type PlayerId } from "./ids.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubSupport } from "./testing/fixtures.js";
import { DEFAULT_DECK, defaultPick } from "./testing/scenario.js";
import { competitiveGame, TEAM_ONE, TEAM_TWO } from "./testing/team.js";
import { playerCardIntoPlay } from "./testing/wave3.js";

const [P1, P2] = ["p1", "p2"].map(playerId) as [PlayerId, PlayerId];

/**
 * "Forced Interrupt: When the villain phase begins, your hero gets +1 ATK until the end of the player phase, then
 * remove this card from the game" (standing in for Take a Stand after a villain-phase defense).
 */
const RALLY_ABILITY = stubAbility("rally.interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "phaseBeginning", eventIs: { phase: "villain" } } },
  effects: [
    {
      kind: "modifyStatUntil",
      stat: "atk",
      amount: { kind: "const", value: 1 },
      target: { kind: "identityOf", player: { kind: "controller" } },
      until: "endOfPlayerPhase",
    },
    { kind: "moveCards", cards: { kind: "ref", ref: { kind: "self" } }, to: "removedFromGame" },
  ],
});
const RALLY = stubSupport({ id: "rally", cost: 0, abilities: [RALLY_ABILITY.ref] });
const deps: EngineDeps = depsOf(RALLY_ABILITY);

/** A 1v1 game (P1 team one, P2 team two) at team one's first turn, team two with the rally card in play. */
function game(): GameState {
  const state = competitiveGame({ sizes: [1, 1], deps, extraCards: [RALLY], deck: [...DEFAULT_DECK, RALLY.id] });
  return playerCardIntoPlay(state, RALLY.id, P2).state;
}

/** Ends turns (answering every choice by default) until `done` holds; returns every event on the way. */
function advance(state: GameState, done: (state: GameState) => boolean) {
  let session: GameSession = startSession(state);
  const events: GameEvent[] = [];
  for (let guard = 0; !done(session.state); guard++) {
    if (guard > 400) throw new Error("the game did not get there");
    const s = session.state;
    const choice = s.pendingChoice;
    const result = sessionApply(
      session,
      choice
        ? {
            type: "resolveChoice",
            playerId: choice.playerId,
            choiceId: choice.choiceId,
            selectedOptionIds: defaultPick(s),
          }
        : { type: "endTurn", playerId: (s.step as { activePlayerId: PlayerId }).activePlayerId },
      deps,
    );
    if (!result.ok) throw new Error(result.error.message);
    session = result.session;
    events.push(...result.events);
  }
  return { state: session.state, events };
}

const turnOf = (player: PlayerId, round: number) => (s: GameState) =>
  s.round === round && s.step.kind === "turn" && s.step.activePlayerId === player && !s.pendingChoice;
const rallies = (state: GameState) =>
  state.lastingEffects.filter((effect) => effect.duration.kind === "endOfPlayerPhase");
const handoverTo = (events: readonly GameEvent[], team: string, phase: "player" | "villain") =>
  events.findIndex((event) => event.type === "activeTeamChanged" && event.teamId === team && event.phase === phase);

describe("'until the end of the player phase' made in team two's villain phase", () => {
  const round2 = advance(game(), turnOf(P2, 2));
  const [rally] = rallies(round2.state);

  it("belongs to team two, and outlasts team one's player phase", () => {
    expect(rally?.duration).toEqual({ kind: "endOfPlayerPhase", teamId: TEAM_TWO });
    // Team one's player phase of round two has ended: the round has handed over to team two's.
    expect(handoverTo(round2.events, TEAM_ONE, "player")).toBeGreaterThan(-1);
  });

  it("ends as team two's next player phase ends, before team one's villain phase", () => {
    const { events } = advance(round2.state, turnOf(P1, 3));
    const ended = events.findIndex((event) => event.type === "lastingEffectEnded" && event.id === rally!.id);
    expect(ended).toBeGreaterThan(-1);
    expect(ended).toBeLessThan(handoverTo(events, TEAM_ONE, "villain"));
  });
});
