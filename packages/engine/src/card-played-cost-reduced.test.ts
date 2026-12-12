/**
 * `cardPlayed.costReduced` (#1424, the stats' cheapest plays): the printed cost less the resources the cost took, logged
 * only when a play came in under its printed cost. Informational; the engine never reads it back.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubSupport } from "./testing/fixtures.js";
import { ALLY, giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

// Shaped like Star-Lord's "What could go wrong?" (`play-cost-reduction.test.ts`): reduce the cost to play a card by 3.
const REDUCE_BY_3: AbilityDefinition = {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 3, fromHand: true },
  cost: { dealEncounterCards: 1 },
  limit: { count: 1, period: "round" },
  effects: [],
};
const REDUCER_ABILITY = stubAbility("reducer.cost", REDUCE_BY_3);
const REDUCER = stubSupport({ id: "reducer", cost: 0, abilities: [REDUCER_ABILITY.ref] });
const deps: EngineDeps = depsOf(REDUCER_ABILITY);

function start(): { state: GameState; reducer: InstanceId; ally: InstanceId } {
  const base = gameAtFirstTurn({ cards: [REDUCER], deps, deck: [REDUCER.id, ...copiesOf(ALLY.id, 2)] });
  const placed = playerCardIntoPlay(base, REDUCER.id);
  const given = giveCard(placed.state, P1, ALLY.id, []);
  return { state: given.state, reducer: placed.id, ally: given.id };
}

const played = (events: readonly GameEvent[]) =>
  events.find((event): event is Extract<GameEvent, { type: "cardPlayed" }> => event.type === "cardPlayed");

describe("cardPlayed.costReduced (#1424)", () => {
  it("a play the reduction makes free carries its whole printed cost", () => {
    const { state, reducer, ally } = start();
    const play: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: ally,
      payment: [],
      attachToInstanceId: null,
      costReductionAbilities: [{ instanceId: reducer, abilityId: REDUCER_ABILITY.ref.id }],
    };
    const { session, events } = driveSession(startSession(state), deps, [play]);
    expect(mustPlayer(session.state, P1).playArea).toContain(ally);
    // The ally costs 2; a reduction of 3 takes the cost to 0, never below (RRG 1.8 "Modifiers", p. 29).
    expect(played(events)).toMatchObject({ instanceId: ally, resourcesPaid: 0, costReduced: 2 });
  });

  it("a play paid at its printed cost logs none", () => {
    const { state, ally } = start();
    const actions = legalActions(state, P1, deps);
    if (actions.kind !== "turn") throw new Error(`expected p1's turn, got ${actions.kind}`);
    const offer = actions.legal.find(
      (entry) =>
        entry.action.kind === "playCard" &&
        entry.action.instanceId === ally &&
        !("costReductionAbilities" in entry.example && entry.example.costReductionAbilities),
    );
    if (!offer) throw new Error("expected a full-price play of the ally");
    const { events } = driveSession(startSession(state), deps, [offer.example]);
    const event = played(events);
    expect(event).toBeDefined();
    expect(event!.resourcesPaid).toBeGreaterThanOrEqual(2);
    expect(event).not.toHaveProperty("costReduced");
  });
});
