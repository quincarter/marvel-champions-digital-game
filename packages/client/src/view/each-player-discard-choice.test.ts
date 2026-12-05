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
  EACH_PLAYER_DISCARD_SLOT,
} from "@mc/engine";
import { beginDiscardChoice, discardChoiceView, toggleDiscardChoice } from "./discard-choice-model.js";
import {
  advanceEachPlayerDiscard,
  beginEachPlayerDiscardChoice,
  eachPlayerCostChoices,
  eachPlayerDiscardCount,
  eachPlayerDiscardView,
  isLastSeat,
  seatAnswered,
  withEachPlayerPicks,
  withFreshEachPlayerSlot,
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

  test("a cost with its own hand discard too: those picks are carried in, and every player is still asked", () => {
    const t = table(2, { discardFromHand: { min: 1 }, eachPlayer: { discardFromHand: 1 } });
    const own = handOf(t.state, T.wave3.P1)[0]!;
    const open = beginEachPlayerDiscardChoice(t.state, t.deps, t.entry, { discard: [own] })!;
    expect(open.seats.map((s) => s.playerId)).toEqual([T.wave3.P1, T.wave3.P2]);
    expect(open.seats.every((s) => s.asked)).toBe(true);
    // The card already discarded for the cost's own part is not offered again.
    expect(open.seats[0]!.candidates).not.toContain(own);
    expect(open.seats[1]!.candidates).toEqual(handOf(t.state, T.wave3.P2));
    let choice = withEachPlayerPicks(open, [handOf(t.state, T.wave3.P1)[1]!]);
    choice = withEachPlayerPicks(advanceEachPlayerDiscard(choice), [handOf(t.state, T.wave3.P2)[2]!]);
    expect(isLastSeat(choice)).toBe(true);
    const command = {
      ...(t.entry.example as Command & { type: "useAbility" }),
      costChoices: { discard: [own], ...eachPlayerCostChoices(choice) },
    };
    expect(applyCommand(t.state, command, t.deps).ok).toBe(true);
  });

  test("picking the card the example's each-player default would take still gives a valid own discard", () => {
    const t = table(1, { discardFromHand: { min: 1 }, eachPlayer: { discardFromHand: 1 } });
    const hand = handOf(t.state, T.wave3.P1);
    let own = beginDiscardChoice(t.state, T.wave3.P1, t.entry, t.deps)!;
    expect(own).not.toBeNull();
    // The example's each-player pick for P1; choosing it as the own discard must not break the probe.
    const example = t.entry.example as Command & { type: "useAbility" };
    const taken = Object.values(example.costChoices ?? {}).flat() as InstanceId[];
    const pick = taken.find((id) => id !== example.costChoices?.discard?.[0] && hand.includes(id)) ?? hand[1]!;
    own = toggleDiscardChoice(own, pick);
    const view = discardChoiceView(t.state, own, t.deps);
    expect(view.blockedBy).toBeNull();
    expect(view.command).not.toBeNull();
    const choice = beginEachPlayerDiscardChoice(t.state, t.deps, t.entry, { discard: [...own.picked] })!;
    expect(choice.seats[0]!.candidates).not.toContain(pick);
  });

  test("the rebuilt each-player slot leaves out the cards the example command pays with", () => {
    const t = table(1, { discardFromHand: { min: 1, max: 2 }, eachPlayer: { discardFromHand: 1 } });
    const hand = handOf(t.state, T.wave3.P1).filter((id) => id !== t.card);
    const example = t.entry.example as Command & { type: "useAbility" };
    const paying = {
      ...t.entry,
      example: { ...example, payment: [{ fromHand: hand[2]! }] },
    } as unknown as LegalAction;
    const slot = withFreshEachPlayerSlot(t.state, t.deps, paying, { discard: [hand[0]!, hand[1]!] });
    const cards = slot[EACH_PLAYER_DISCARD_SLOT]!;
    expect(cards).toHaveLength(1);
    expect(cards).not.toContain(hand[2]);
    expect(cards).not.toContain(hand[0]);
  });

  test("candidates follow the picks actually made, not the example command's payment", () => {
    const t = table(1, { discardFromHand: { min: 1 }, eachPlayer: { discardFromHand: 1 } });
    const hand = handOf(t.state, T.wave3.P1);
    const bare = beginEachPlayerDiscardChoice(t.state, t.deps, t.entry)!;
    // Nothing chosen yet: nothing but the source is held back, whatever the example command happens to spend.
    expect(bare.seats[0]!.candidates).toEqual(hand.filter((id) => id !== t.card));
    const last = hand[hand.length - 1]!;
    const after = beginEachPlayerDiscardChoice(t.state, t.deps, t.entry, { discard: [last] })!;
    expect(after.seats[0]!.candidates).toEqual(bare.seats[0]!.candidates.filter((id) => id !== last));
    const other = beginEachPlayerDiscardChoice(t.state, t.deps, t.entry, { discard: [hand[0]!] })!;
    expect(other.seats[0]!.candidates).toContain(last);
    expect(other.seats[0]!.candidates).not.toContain(hand[0]);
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
