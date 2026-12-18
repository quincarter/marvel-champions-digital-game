/**
 * `labelStatusesCancelling`, the read-only half of `labelCancels` a client warns with before a labelled play is paid for
 * (#1589): which character's status cards a use reads, and which of them cancel it (RRG 1.8 "Labeled Ability", p. 26).
 * An ally's own labelled ability reads the ally (owner decision 2026-12-05, PR #1210); every other source reads the
 * player's identity.
 */
import { describe, expect, it } from "vitest";
import type { InstanceId } from "./ids.js";
import { mustPlayer } from "./query.js";
import { labelStatusesCancelling } from "./resolve/ability.js";
import type { GameState } from "./state.js";
import { depsOf } from "./testing/abilities.js";
import { stubAlly } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const ALLY = stubAlly({ id: "label-status-test-ally", cost: 0, atk: 1, thw: 1, hp: 3 });
const deps = depsOf();

function withStatuses(state: GameState, id: InstanceId, stunned: number, confused: number): GameState {
  const instance = state.instances[id]!;
  return {
    ...state,
    instances: { ...state.instances, [id]: { ...instance, statuses: { ...instance.statuses, stunned, confused } } },
  };
}

function setup(): { state: GameState; identity: InstanceId; ally: InstanceId } {
  const base = gameAtFirstTurn({ cards: [ALLY], deps, deck: [ALLY.id] });
  const { state, id } = playerCardIntoPlay(base, ALLY.id);
  return { state, identity: mustPlayer(state, P1).identity.instanceId, ally: id };
}

describe("labelStatusesCancelling", () => {
  it("reads the identity for a card that is not an ally, in the engine's order", () => {
    const { state, identity } = setup();
    const both = withStatuses(state, identity, 1, 1);
    expect(labelStatusesCancelling(both, deps, P1, ["attack"], null)).toEqual({
      characterId: identity,
      statuses: ["stunned"],
    });
    expect(labelStatusesCancelling(both, deps, P1, ["attack", "thwart"], null).statuses).toEqual([
      "stunned",
      "confused",
    ]);
    expect(labelStatusesCancelling(both, deps, P1, ["defense"], null).statuses).toEqual([]);
  });

  it("reads an ally's own status for its own labelled ability, not the identity's", () => {
    const { state, identity, ally } = setup();
    const heroStunned = withStatuses(state, identity, 1, 0);
    expect(labelStatusesCancelling(heroStunned, deps, P1, ["attack"], ally)).toEqual({
      characterId: ally,
      statuses: [],
    });
    expect(labelStatusesCancelling(withStatuses(state, ally, 1, 0), deps, P1, ["attack"], ally).statuses).toEqual([
      "stunned",
    ]);
  });

  it("is a pure read: the status cards stay", () => {
    const { state, identity } = setup();
    const stunned = withStatuses(state, identity, 1, 0);
    labelStatusesCancelling(stunned, deps, P1, ["attack"], null);
    expect(stunned.instances[identity]!.statuses.stunned).toBe(1);
  });
});
