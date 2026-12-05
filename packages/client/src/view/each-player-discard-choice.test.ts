/**
 * The each-player hand-discard question (#1218), over a synthetic "Each hero discards 2 cards from hand →" support
 * built with the engine's test scaffolding (loaded with `import.meta.glob`, as `counted-pick-cost.test.ts` does). The
 * property that matters: every command built here is one `applyCommand` accepts or refuses on its own.
 */

import { beforeAll, describe, expect, test } from "vitest";
import {
  applyCommand,
  legalActions,
  type AbilityCost,
  type Command,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalAction,
  type PlayerId,
} from "@mc/engine";
import {
  advanceEachPlayerDiscard,
  beginEachPlayerDiscardChoice,
  eachPlayerCostChoices,
  eachPlayerDiscardCount,
  eachPlayerDiscardView,
  isLastSeat,
  seatAnswered,
  withEachPlayerPicks,
} from "./each-player-discard-choice.js";

const TESTING = import.meta.glob("../../../engine/src/testing/{wave3,abilities,fixtures}.ts");
// The scaffolding's own types are not part of the client's surface: loaded loosely.
/* eslint-disable @typescript-eslint/no-explicit-any */
let T: { wave3: any; abilities: any; fixtures: any };
beforeAll(async () => {
  const load = async (name: string): Promise<any> => {
    const entry = Object.entries(TESTING).find(([path]) => path.endsWith(`/${name}.ts`));
    return entry![1]();
  };
  T = { wave3: await load("wave3"), abilities: await load("abilities"), fixtures: await load("fixtures") };
});

interface Table {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly card: InstanceId;
  readonly entry: LegalAction;
}

function table(players: 1 | 2, cost: AbilityCost): Table {
  const ability = T.abilities.stubAbility("each.action", {
    trigger: { kind: "action" },
    cost,
    effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
  });
  const support = T.fixtures.stubSupport({ id: "each-card", cost: 0, abilities: [ability.ref] });
  const deps: EngineDeps = T.abilities.depsOf(ability);
  const start: GameState = T.wave3.gameAtFirstTurn({ players, cards: [support], deps, deck: ["each-card"] });
  const put = T.wave3.playerCardIntoPlay(start, "each-card");
  const legal = legalActions(put.state, T.wave3.P1, deps);
  if (legal.kind !== "turn") throw new Error("not a turn");
  const entry = legal.legal.find((e) => e.action.kind === "useAbility" && e.action.instanceId === put.id)!;
  return { state: put.state, deps, card: put.id, entry };
}

const handOf = (state: GameState, id: PlayerId): readonly InstanceId[] =>
  state.players.find((p) => p.playerId === id)!.hand;

describe("each-player discard choice", () => {
  test("asks one player at a time, in player order, and builds the slot the engine accepts", () => {
    const t = table(2, { eachPlayer: { discardFromHand: 2 } });
    expect(eachPlayerDiscardCount(t.state, t.deps, T.wave3.P1, t.entry.action)).toBe(2);
    let choice = beginEachPlayerDiscardChoice(t.state, t.deps, t.entry)!;
    expect(choice.seats.map((s) => s.playerId)).toEqual([T.wave3.P1, T.wave3.P2]);
    expect(isLastSeat(choice)).toBe(false);
    expect(eachPlayerDiscardView(t.state, choice).step).toEqual({ index: 0, total: 2 });
    const mine = handOf(t.state, T.wave3.P1).slice(-2);
    choice = withEachPlayerPicks(choice, [mine[0]!]);
    expect(seatAnswered(choice)).toBe(false);
    expect(advanceEachPlayerDiscard(choice)).toBe(choice);
    choice = advanceEachPlayerDiscard(withEachPlayerPicks(choice, mine));
    expect(choice.index).toBe(1);
    const theirs = handOf(t.state, T.wave3.P2).slice(-2);
    choice = withEachPlayerPicks(choice, [...theirs, "not-in-hand"]);
    expect(isLastSeat(choice)).toBe(true);
    const costChoices = eachPlayerCostChoices(choice);
    const command: Command = { ...(t.entry.example as Command & { type: "useAbility" }), costChoices };
    expect(applyCommand(t.state, command, t.deps).ok).toBe(true);
    // Only a candidate counts: a card from the other hand is not taken as this player's pick.
    expect(withEachPlayerPicks(choice, handOf(t.state, T.wave3.P1)).picks[T.wave3.P2]).toEqual([]);
  });

  test("a player with exactly the count of candidates is filled in, not asked", () => {
    const t = table(2, { eachPlayer: { discardFromHand: 2 } });
    const trimmed: GameState = {
      ...t.state,
      players: t.state.players.map((p) =>
        p.playerId === T.wave3.P2 ? { ...p, hand: p.hand.slice(0, 2), discard: [...p.discard, ...p.hand.slice(2)] } : p,
      ),
    };
    const legal = legalActions(trimmed, T.wave3.P1, t.deps);
    if (legal.kind !== "turn") throw new Error("not a turn");
    const entry = legal.legal.find((e) => e.action.kind === "useAbility")!;
    const choice = beginEachPlayerDiscardChoice(trimmed, t.deps, entry)!;
    expect(choice.seats.map((s) => s.asked)).toEqual([true, false]);
    expect(isLastSeat(choice)).toBe(true);
    const done = withEachPlayerPicks(choice, handOf(trimmed, T.wave3.P1).slice(-2));
    const slot = Object.values(eachPlayerCostChoices(done))[0]!;
    expect(slot.slice(2)).toEqual(handOf(trimmed, T.wave3.P2));
    const command = {
      ...(entry.example as Command & { type: "useAbility" }),
      costChoices: eachPlayerCostChoices(done),
    };
    expect(applyCommand(trimmed, command, t.deps).ok).toBe(true);
  });

  test("a cost with no each-player discard, and a solo hand of choices", () => {
    const none = table(1, { exhaustSelf: true });
    expect(beginEachPlayerDiscardChoice(none.state, none.deps, none.entry)).toBeNull();
    const solo = table(1, { eachPlayer: { discardFromHand: 1 } });
    const choice = beginEachPlayerDiscardChoice(solo.state, solo.deps, solo.entry)!;
    expect(choice.seats).toHaveLength(1);
    expect(isLastSeat(choice)).toBe(true);
  });

  test("heroesOnly leaves out a player in alter-ego form", () => {
    const t = table(2, { eachPlayer: { discardFromHand: 2, heroesOnly: true } });
    const alter: GameState = {
      ...t.state,
      players: t.state.players.map((p) => ({
        ...p,
        identity: { ...p.identity, form: p.playerId === T.wave3.P2 ? ("alterEgo" as const) : ("hero" as const) },
      })),
    };
    const choice = beginEachPlayerDiscardChoice(alter, t.deps, t.entry)!;
    expect(choice.seats.map((s) => s.playerId)).toEqual([T.wave3.P1]);
  });
});
