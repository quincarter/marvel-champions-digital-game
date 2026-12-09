/**
 * The per-state memos behind the hot selectors (#1365, `state-memo.ts`): one answer per state object, a fresh one for
 * a new state, and no memo at all while a re-entrancy guard is up, unless the selector is structural.
 */

import { describe, expect, it } from "vitest";
import { modifiersFor } from "./modifiers.js";
import { activeRules, cardsInPlay } from "./select.js";
import { DEFAULT_DEPS } from "./abilities.js";
import type { GameState } from "./state.js";
import { holdStateMemos, releaseStateMemos, setStateMemosEnabled, stateMemo } from "./state-memo.js";
import { newGame } from "./testing/scenario.js";

const fakeState = (): GameState => ({}) as GameState;

describe("stateMemo", () => {
  it("answers once per state, scope and key", () => {
    const memo = stateMemo<string, number>();
    const state = fakeState();
    const scope = {};
    let runs = 0;
    const compute = () => ++runs;
    expect(memo.read(state, scope, "a", compute)).toBe(1);
    expect(memo.read(state, scope, "a", compute)).toBe(1);
    expect(memo.read(state, scope, "b", compute)).toBe(2);
    expect(memo.read(state, {}, "a", compute)).toBe(3);
    expect(memo.read(fakeState(), scope, "a", compute)).toBe(4);
    // Back to the first state after asking about others: still its own answer.
    expect(memo.read(state, scope, "a", compute)).toBe(1);
  });

  it("keeps an undefined or null answer", () => {
    const memo = stateMemo<string, number | undefined>();
    const state = fakeState();
    let runs = 0;
    const compute = () => {
      runs++;
      return undefined;
    };
    memo.read(state, state, "x", compute);
    memo.read(state, state, "x", compute);
    expect(runs).toBe(1);
  });

  it("neither reads nor fills while a re-entrancy guard is up", () => {
    const memo = stateMemo<string, number>();
    const state = fakeState();
    let runs = 0;
    const compute = () => ++runs;
    holdStateMemos();
    try {
      expect(memo.read(state, state, "a", compute)).toBe(1);
      expect(memo.read(state, state, "a", compute)).toBe(2);
    } finally {
      releaseStateMemos();
    }
    // Nothing was kept under the guard, and an answer kept before it is not read under it.
    expect(memo.read(state, state, "a", compute)).toBe(3);
    holdStateMemos();
    try {
      expect(memo.read(state, state, "a", compute)).toBe(4);
    } finally {
      releaseStateMemos();
    }
    expect(memo.read(state, state, "a", compute)).toBe(3);
  });

  it("a structural memo stays on under a guard", () => {
    const memo = stateMemo<string, number>({ structural: true });
    const state = fakeState();
    let runs = 0;
    const compute = () => ++runs;
    holdStateMemos();
    try {
      expect(memo.read(state, state, "a", compute)).toBe(1);
      expect(memo.read(state, state, "a", compute)).toBe(1);
    } finally {
      releaseStateMemos();
    }
  });

  it("turned off, no memo reads or fills, structural ones included", () => {
    const memo = stateMemo<string, number>({ structural: true });
    const state = fakeState();
    let runs = 0;
    const compute = () => ++runs;
    expect(memo.read(state, state, "a", compute)).toBe(1);
    setStateMemosEnabled(false);
    try {
      expect(memo.read(state, state, "a", compute)).toBe(2);
      expect(memo.read(state, state, "b", compute)).toBe(3);
    } finally {
      setStateMemosEnabled(true);
    }
    expect(memo.read(state, state, "a", compute)).toBe(1);
    expect(memo.read(state, state, "b", compute)).toBe(4);
  });
});

describe("memoized selectors", () => {
  it("give the same frozen answer for one state, and the same content for an equal copy", () => {
    const state = newGame();
    const inPlay = cardsInPlay(state);
    expect(cardsInPlay(state)).toBe(inPlay);
    expect(Object.isFrozen(inPlay)).toBe(true);
    const copy = structuredClone(state);
    expect(cardsInPlay(copy)).not.toBe(inPlay);
    expect(cardsInPlay(copy)).toEqual(inPlay);

    const villain = state.villains[0]!.instanceId;
    const modifiers = modifiersFor(state, DEFAULT_DEPS, villain, "atk");
    expect(modifiersFor(state, DEFAULT_DEPS, villain, "atk")).toBe(modifiers);
    expect(Object.isFrozen(modifiers)).toBe(true);
    const rules = activeRules(state, DEFAULT_DEPS, "cannotAttack");
    expect(activeRules(state, DEFAULT_DEPS, "cannotAttack")).toBe(rules);
  });

  it("are worked out afresh while a guard is up", () => {
    const state = newGame();
    const villain = state.villains[0]!.instanceId;
    const outside = modifiersFor(state, DEFAULT_DEPS, villain, "atk");
    holdStateMemos();
    try {
      const inside = modifiersFor(state, DEFAULT_DEPS, villain, "atk");
      expect(inside).not.toBe(outside);
      expect(inside).toEqual(outside);
    } finally {
      releaseStateMemos();
    }
  });
});
