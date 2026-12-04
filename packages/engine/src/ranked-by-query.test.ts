/**
 * `TargetQuery.rankedBy`: a constant whose target is the one card in play ranking lowest (or highest) by a stat. "The
 * minion in play with the lowest SCH gets +1 ATK and +1 SCH" (community pack `the-thing-dh`, Pulling The Strings, a
 * nemesis side scheme; issue #1181). Stub cards only.
 *
 * Sources: RRG 1.8 "Modifiers" (p. 29: recalculated each time it is checked); "First Player" (p. 19: the first player
 * breaks the tie). Engine interim until a constant can ask a question: the first tied card in play order.
 */
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { InstanceId } from "./ids.js";
import { characterStat, mustPlayer } from "./query.js";
import { matchesQuery, type EffectContext } from "./select.js";
import type { TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubMinion, stubSideScheme, stubTreachery } from "./testing/fixtures.js";
import { copiesOf, encounterCardInVillainArea, gameAtFirstTurn, minionEngagedWith, P1 } from "./testing/wave3.js";

const LOWEST_SCH_MINION: TargetQuery = { categories: ["minion"], rankedBy: { order: "lowest", stat: "sch" } };
const PULLING = stubAbility("pulling.constant", {
  trigger: {
    kind: "constant",
    modifiers: [
      { stat: "atk", amount: 1, target: LOWEST_SCH_MINION },
      { stat: "sch", amount: 1, target: LOWEST_SCH_MINION },
    ],
  },
  effects: [],
} satisfies AbilityDefinition);
const deps = depsOf(PULLING);

const SCHEME = stubSideScheme({ id: "pulling", startingThreat: 3, abilities: [PULLING.ref] });
const ONE = stubMinion({ id: "one", atk: 1, sch: 1, hp: 3 });
const ALSO_ONE = stubMinion({ id: "also-one", atk: 2, sch: 1, hp: 3 });
const TWO = stubMinion({ id: "two", atk: 1, sch: 2, hp: 3 });
const ZERO = stubMinion({ id: "zero", atk: 1, sch: 0, hp: 3 });
const FILLER = stubTreachery({ id: "filler", boostIcons: 0 });

function game(): GameState {
  const base = gameAtFirstTurn({
    cards: [SCHEME, ONE, ALSO_ONE, TWO, ZERO, FILLER],
    deps,
    encounter: [SCHEME.id, ONE.id, ALSO_ONE.id, TWO.id, ZERO.id, ...copiesOf(FILLER.id, 20)],
  });
  return encounterCardInVillainArea(base, SCHEME.id).state;
}

/** Engages each card in order; returns the state and the instance ids, in the same order. */
function engage(state: GameState, ...cards: readonly string[]): { state: GameState; ids: InstanceId[] } {
  const ids: InstanceId[] = [];
  for (const card of cards) {
    const next = minionEngagedWith(state, card as never);
    state = next.state;
    ids.push(next.id);
  }
  return { state, ids };
}

const stats = (state: GameState, id: InstanceId) => ({
  atk: characterStat(state, id, "atk", deps),
  sch: characterStat(state, id, "sch", deps),
});

/** Test surgery: takes `id` out of P1's play area (it leaves play). */
function leavePlay(state: GameState, id: InstanceId): GameState {
  const seat = mustPlayer(state, P1);
  return {
    ...state,
    players: state.players.map((p) =>
      p.playerId === P1 ? { ...p, playArea: seat.playArea.filter((other) => other !== id) } : p,
    ),
  };
}

describe("`TargetQuery.rankedBy` in a constant's target", () => {
  it("the single lowest-SCH minion gets +1 ATK and +1 SCH; the others get nothing", () => {
    const { state, ids } = engage(game(), TWO.id, ONE.id);
    const [two, one] = ids as [InstanceId, InstanceId];
    expect(stats(state, one)).toEqual({ atk: 2, sch: 2 });
    expect(stats(state, two)).toEqual({ atk: 1, sch: 2 });
  });

  it("its own +1 SCH does not move it off lowest (ranked without this card's constants)", () => {
    // One goes 1 → 2, level with Two: still One, not Two, and no oscillation or recursion.
    const { state, ids } = engage(game(), ONE.id, TWO.id);
    const [one, two] = ids as [InstanceId, InstanceId];
    for (let read = 0; read < 3; read++) {
      expect(stats(state, one)).toEqual({ atk: 2, sch: 2 });
      expect(stats(state, two)).toEqual({ atk: 1, sch: 2 });
    }
  });

  it("a tie goes to one minion only: the first tied in play order (interim for the first player's choice)", () => {
    const { state, ids } = engage(game(), ONE.id, ALSO_ONE.id, TWO.id);
    const [one, alsoOne] = ids as [InstanceId, InstanceId];
    expect(stats(state, one)).toEqual({ atk: 2, sch: 2 });
    expect(stats(state, alsoOne)).toEqual({ atk: 2, sch: 1 });
  });

  // Known gap (stopgap): a tie goes to the first tied card in play order, recomputed on every read. The ruling of
  // 2025-03-16 (Thunderbolt Backup) has the first player choose, and the choice may stay while still tied: a tie
  // that forms later with a minion earlier in play order moves the bonus here, where the first player could keep it.
  it("a tie goes to the first tied minion in play order, and moves on when it leaves play", () => {
    const { state, ids } = engage(game(), ONE.id, ALSO_ONE.id);
    const [one, alsoOne] = ids as [InstanceId, InstanceId];
    // Another minion arriving with a higher SCH, and damage on the chosen one, change nothing.
    const later = engage(state, TWO.id).state;
    const hurt = { ...later, instances: { ...later.instances, [one]: { ...later.instances[one]!, damage: 2 } } };
    expect(stats(hurt, one)).toEqual({ atk: 2, sch: 2 });
    expect(stats(hurt, alsoOne)).toEqual({ atk: 2, sch: 1 });
    const gone = leavePlay(hurt, one);
    expect(stats(gone, alsoOne)).toEqual({ atk: 3, sch: 2 });
  });

  it("only minions in play are ranked: a lower-SCH minion still in the encounter deck does not count", () => {
    const { state, ids } = engage(game(), ONE.id);
    const [one] = ids as [InstanceId];
    expect(stats(state, one)).toEqual({ atk: 2, sch: 2 });
    const inDeck = Object.values(state.instances).find((instance) => instance.cardId === ZERO.id)!.instanceId;
    const context: EffectContext = { selfInstanceId: null, controllerId: P1, event: null, bindings: {}, deps };
    expect(matchesQuery(state, inDeck, LOWEST_SCH_MINION, context)).toBe(false);
    // Once it is in play, it is the lowest.
    const { state: withZero, ids: zeroIds } = engage(state, ZERO.id);
    expect(stats(withZero, zeroIds[0]!)).toEqual({ atk: 2, sch: 1 });
    expect(stats(withZero, one)).toEqual({ atk: 1, sch: 1 });
  });

  it("highest ranks the other way", () => {
    const { state, ids } = engage(game(), ONE.id, TWO.id);
    const [one, two] = ids as [InstanceId, InstanceId];
    const scheme = Object.values(state.instances).find((instance) => instance.cardId === SCHEME.id)!.instanceId;
    // Asked as the scheme asks it, so its own +1 SCH on One is left out: Two (2) over One (1).
    const context: EffectContext = { selfInstanceId: scheme, controllerId: P1, event: null, bindings: {}, deps };
    const highest: TargetQuery = { categories: ["minion"], rankedBy: { order: "highest", stat: "sch" } };
    expect(matchesQuery(state, two, highest, context)).toBe(true);
    expect(matchesQuery(state, one, highest, context)).toBe(false);
  });
});

describe("`rankedBy` leaves out only its own card's ranked constants", () => {
  /** The same card also gives One +2 SCH, a constant that does not rank: it counts while ranking. */
  const BOOST_ONE = stubAbility("boost-one.constant", {
    trigger: {
      kind: "constant",
      modifiers: [{ stat: "sch", amount: 2, target: { categories: ["minion"], titled: { names: ["one"] } } }],
    },
    effects: [],
  } satisfies AbilityDefinition);
  const both = depsOf(PULLING, BOOST_ONE);
  const BOTH = stubSideScheme({ id: "both", startingThreat: 3, abilities: [PULLING.ref, BOOST_ONE.ref] });

  it("an unrelated +2 SCH from the same card moves One off lowest, so Two gets the bonus", () => {
    const base = gameAtFirstTurn({
      cards: [BOTH, ONE, TWO, FILLER],
      deps: both,
      encounter: [BOTH.id, ONE.id, TWO.id, ...copiesOf(FILLER.id, 20)],
    });
    let state = encounterCardInVillainArea(base, BOTH.id).state;
    const one = minionEngagedWith(state, ONE.id);
    const two = minionEngagedWith(one.state, TWO.id);
    state = two.state;
    // One: 1 + 2 = 3 SCH, above Two's 2, so Two is the lowest and gets +1 ATK and +1 SCH.
    expect(characterStat(state, one.id, "sch", both)).toBe(3);
    expect(characterStat(state, one.id, "atk", both)).toBe(1);
    expect(characterStat(state, two.id, "sch", both)).toBe(3);
    expect(characterStat(state, two.id, "atk", both)).toBe(2);
  });
});
