/**
 * `TargetQuery.rankedBy` by remaining hit points, one per engaged player (issue #1223): "The minion with the most
 * remaining hit points engaged with each player gains villainous" (New York Villainy B, community pack
 * `ff-doctor-doom-dh`). A constant keyword grant whose target is re-read every check, so damage moves it. Stub cards.
 *
 * Sources: RRG 1.8 "Hit Points" (p. 22) for remaining hit points; RRG 1.8 "First Player" (p. 19) and FFG ruling March
 * 16, 2025 (Thunderbolt Backup) for a tie, read as for every other ranking (`ranked-picks.ts`).
 */
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { PendingChoice } from "./choices.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { keywordsOf } from "./keywords.js";
import type { TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubMinion, stubSideScheme, stubTreachery } from "./testing/fixtures.js";
import { defaultPick, giveCards } from "./testing/scenario.js";
import { copiesOf, encounterCardInVillainArea, gameAtFirstTurn, minionEngagedWith, P1, P2 } from "./testing/wave3.js";

const MOST_HP_PER_PLAYER: TargetQuery = {
  categories: ["minion"],
  rankedBy: { order: "highest", stat: "remainingHp", per: "engagedPlayer" },
};
const VILLAINY = stubAbility("villainy.constant", {
  trigger: { kind: "constant", keywordGrants: [{ keyword: { name: "villainous" }, target: MOST_HP_PER_PLAYER }] },
  effects: [],
} satisfies AbilityDefinition);
/** Not split per player: "the minion in play with the most remaining hit points gains villainous". */
const MOST_HP: TargetQuery = { categories: ["minion"], rankedBy: { order: "highest", stat: "remainingHp" } };
const MOST_OF_ALL = stubAbility("most-of-all.constant", {
  trigger: { kind: "constant", keywordGrants: [{ keyword: { name: "villainous" }, target: MOST_HP }] },
  effects: [],
} satisfies AbilityDefinition);
/** "Deal 1 damage to the minion named `name`", played from hand for 0. */
const zap = (name: string) => {
  const ability = stubAbility(`zap-${name}.action`, {
    trigger: { kind: "action" },
    effects: [{ kind: "dealDamage", target: { kind: "named", name }, amount: { kind: "const", value: 1 } }],
  });
  return { card: stubEvent({ id: `zap-${name}`, cost: 0, abilities: [ability.ref] }), ability };
};
const ZAP_A = zap("a");
const ZAP_B = zap("b");
const ZAP_D = zap("d");
const deps = depsOf(VILLAINY, MOST_OF_ALL, ZAP_A.ability, ZAP_B.ability, ZAP_D.ability);

const SCHEME = stubSideScheme({ id: "villainy", startingThreat: 3, abilities: [VILLAINY.ref] });
const ALL_SCHEME = stubSideScheme({ id: "most-of-all", startingThreat: 3, abilities: [MOST_OF_ALL.ref] });
// P1 holds A (5 HP) and B (4 HP); P2 holds C (3 HP) and D (6 HP); E (4 HP) is for the tie.
const A = stubMinion({ id: "a", atk: 1, sch: 1, hp: 5 });
const B = stubMinion({ id: "b", atk: 1, sch: 1, hp: 4 });
const C = stubMinion({ id: "c", atk: 1, sch: 1, hp: 3 });
const D = stubMinion({ id: "d", atk: 1, sch: 1, hp: 6 });
const E = stubMinion({ id: "e", atk: 1, sch: 1, hp: 4 });
const FILLER = stubTreachery({ id: "filler", boostIcons: 0 });
const CARDS = [SCHEME, ALL_SCHEME, A, B, C, D, E, FILLER, ZAP_A.card, ZAP_B.card, ZAP_D.card];

type Ids = Record<"a" | "b" | "c" | "d" | "e", InstanceId>;

/**
 * Two players; `scheme` in the villain's area; the minions in `engaged` engaged as listed, and those in
 * `engaged.unengaged` in the villain's area, engaged with nobody.
 */
function game(
  engaged: { readonly p1: readonly string[]; readonly p2: readonly string[]; readonly unengaged?: readonly string[] },
  scheme = SCHEME,
) {
  let state = gameAtFirstTurn({
    cards: CARDS,
    deps,
    players: 2,
    deck: [...copiesOf(ZAP_A.card.id, 3), ...copiesOf(ZAP_B.card.id, 3), ...copiesOf(ZAP_D.card.id, 3)],
    encounter: [scheme.id, A.id, B.id, C.id, D.id, E.id, ...copiesOf(FILLER.id, 20)],
  });
  state = encounterCardInVillainArea(state, scheme.id).state;
  const ids: Partial<Ids> = {};
  for (const card of engaged.unengaged ?? []) {
    const put = encounterCardInVillainArea(state, card as never);
    state = put.state;
    ids[card as keyof Ids] = put.id;
  }
  for (const [player, cards] of [
    [P1, engaged.p1],
    [P2, engaged.p2],
  ] as const) {
    for (const card of cards) {
      const put = minionEngagedWith(state, card as never, player);
      state = put.state;
      ids[card as keyof Ids] = put.id;
    }
  }
  return { state, ids: ids as Ids };
}

const villainous = (state: GameState, id: InstanceId) =>
  keywordsOf(state, id, deps).some((keyword) => keyword.name === "villainous");
const holders = (state: GameState, ids: Ids) =>
  (Object.keys(ids) as (keyof Ids)[]).filter((name) => villainous(state, ids[name])).sort();

const isTie = (choice: PendingChoice | null) => choice?.prompt.kind === "chooseRankedTie";

/** Plays the given zaps (in hand before the session starts, so the log replays), answering a tie with `tiePick`. */
function play(state: GameState, cards: readonly string[], tiePick: (choice: PendingChoice) => InstanceId) {
  const given = giveCards(state, P1, ...(cards as never[]));
  const commands: Command[] = given.ids.map((id) => ({
    type: "playCard",
    playerId: P1,
    cardInstanceId: id,
    payment: [],
    attachToInstanceId: null,
  }));
  const asked: PendingChoice[] = [];
  const pick = (s: GameState): readonly string[] => {
    const choice = s.pendingChoice!;
    if (!isTie(choice)) return defaultPick(s);
    asked.push(choice);
    return [tiePick(choice)];
  };
  const { session } = driveSession(startSession(given.state), deps, commands, pick);
  return { session, state: session.state, asked };
}

describe("the minion with the most remaining hit points engaged with each player gains villainous (#1223)", () => {
  it("one per player, and it moves once damage changes the order", () => {
    const { state, ids } = game({ p1: [A.id, B.id], p2: [C.id, D.id] });
    // A (5) over B (4) for P1; D (6) over C (3) for P2.
    expect(holders(state, ids)).toEqual(["a", "d"]);
    // A takes 1: A and B tied at 4, P1's group only is asked (kept on A); A takes 1 more: B (4) has the most.
    const { state: after, asked } = play(state, [ZAP_A.card.id, ZAP_A.card.id], () => ids.a);
    expect(after.instances[ids.a]?.damage).toBe(2);
    expect(asked.map((c) => c.options.map((o) => o.optionId))).toEqual([[ids.a, ids.b]]);
    expect(holders(after, ids)).toEqual(["b", "d"]);
    expect(Object.values(after.rankedPicks ?? {})).toEqual(
      expect.arrayContaining([
        { instanceId: ids.b, chosen: false },
        { instanceId: ids.d, chosen: false },
      ]),
    );
  });

  it("a player with no minion engaged gets nothing", () => {
    const { state, ids } = game({ p1: [A.id, B.id], p2: [] });
    expect(holders(state, ids)).toEqual(["a"]);
    const { state: after } = play(state, [ZAP_B.card.id], () => ids.a);
    expect(holders(after, ids)).toEqual(["a"]);
    expect(Object.keys(after.rankedPicks ?? {}).map((key) => key.split("|").at(-1))).toEqual([P1]);
  });

  it("a tie in one player's group is asked of the first player, and only that group's pick is stored", () => {
    // P1: B (4) and E (4) tied; P2: D (6) alone. Any command lets the engine check its state (D takes 1).
    const { state, ids } = game({ p1: [B.id, E.id], p2: [D.id] });
    const { state: after, asked } = play(state, [ZAP_D.card.id], () => ids.e);
    expect(asked).toHaveLength(1);
    expect(asked[0]!.playerId).toBe(P1);
    expect(asked[0]!.options.map((o) => o.optionId)).toEqual([ids.b, ids.e]);
    expect(holders(after, ids)).toEqual(["d", "e"]);
    expect(Object.values(after.rankedPicks ?? {})).toEqual(
      expect.arrayContaining([
        { instanceId: ids.e, chosen: true },
        { instanceId: ids.d, chosen: false },
      ]),
    );
    // B takes 1: E (4) is the single most, no new question.
    const broken = play(after, [ZAP_B.card.id], () => ids.b);
    expect(broken.asked).toEqual([]);
    expect(holders(broken.state, ids)).toEqual(["d", "e"]);
  });

  it("a tie in the second player's group is asked of the first player too, not of the engaged player", () => {
    // P1: A (5) alone; P2: B (4) and E (4) tied. P1 is the first player (RRG 1.8 "First Player", p. 19).
    const { state, ids } = game({ p1: [A.id], p2: [B.id, E.id] });
    expect(state.firstPlayerId).toBe(P1);
    const { state: after, asked } = play(state, [ZAP_A.card.id], () => ids.e);
    expect(asked).toHaveLength(1);
    expect(asked[0]!.playerId).toBe(P1);
    expect(asked[0]!.prompt).toMatchObject({ kind: "chooseRankedTie", group: P2 });
    expect(asked[0]!.options.map((o) => o.optionId)).toEqual([ids.b, ids.e]);
    expect(holders(after, ids)).toEqual(["a", "e"]);
  });

  it("an unengaged minion is in no player's group, however many hit points it has", () => {
    // D (6) in the villain's area engaged with nobody; P1: A (5) and B (4); P2: nothing.
    const { state, ids } = game({ p1: [A.id, B.id], p2: [], unengaged: [D.id] });
    expect(state.instances[ids.d]?.engagedWith ?? null).toBeNull();
    const { state: after } = play(state, [ZAP_B.card.id], () => ids.a);
    expect(holders(after, ids)).toEqual(["a"]);
  });

  it("a replay of the log asks and answers the same", () => {
    const { state, ids } = game({ p1: [A.id, B.id, E.id], p2: [C.id, D.id] });
    // A takes 1: A, B and E tied at 4 for P1; the first player keeps it on B.
    const played = play(state, [ZAP_A.card.id], () => ids.b);
    expect(played.asked).toHaveLength(1);
    expect(holders(played.state, ids)).toEqual(["b", "d"]);
    const replayed = replay(played.session.log, deps);
    expect(replayed.ok).toBe(true);
    if (!replayed.ok) return;
    expect(replayed.state).toEqual(played.state);
    expect(holders(replayed.state, ids)).toEqual(["b", "d"]);
  });
});

describe("a ranking by remaining hit points not split per player (#1223)", () => {
  it("one minion in play has it, whoever it is engaged with, and damage moves it", () => {
    const { state, ids } = game({ p1: [A.id, B.id], p2: [C.id, D.id] }, ALL_SCHEME);
    // D (6) is the most of all four.
    expect(holders(state, ids)).toEqual(["d"]);
    // D takes 1: D and A tied at 5 across both players, one question with no group (kept on D); D takes 1 more: A.
    const { state: after, asked } = play(state, [ZAP_D.card.id, ZAP_D.card.id], () => ids.d);
    expect(asked.map((c) => c.options.map((o) => o.optionId))).toEqual([[ids.d, ids.a]]);
    expect(asked[0]!.prompt).not.toHaveProperty("group");
    expect(holders(after, ids)).toEqual(["a"]);
    expect(Object.values(after.rankedPicks ?? {})).toEqual([{ instanceId: ids.a, chosen: false }]);
  });
});
