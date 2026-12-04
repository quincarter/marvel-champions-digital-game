/**
 * A tie for a constant's `TargetQuery.rankedBy` (issue #1183): "The minion in play with the lowest SCH gets +1 ATK and
 * +1 SCH" (community pack `the-thing-dh`, Pulling The Strings). Stub cards only.
 *
 * Sources: RRG 1.8 "First Player" (p. 19) and "Choose" (p. 10); FFG ruling March 16, 2025 (Thunderbolt Backup: the
 * first player chooses among the tied, and "can choose to have it remain").
 */
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { PendingChoice } from "./choices.js";
import type { Command } from "./commands.js";
import { replay, startSession, type GameSession } from "./engine.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { characterStat } from "./query.js";
import type { TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubMinion, stubSideScheme, stubSupport, stubTreachery } from "./testing/fixtures.js";
import { defaultPick, giveCard, giveCards } from "./testing/scenario.js";
import {
  copiesOf,
  encounterCardInVillainArea,
  gameAtFirstTurn,
  minionEngagedWith,
  P1,
  P2,
  playerCardIntoPlay,
} from "./testing/wave3.js";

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
/** "+1 SCH until the end of the phase" on the minion named `name`, played from hand for 0. */
const bump = (name: string) => {
  const ability = stubAbility(`bump-${name}.action`, {
    trigger: { kind: "action" },
    effects: [
      {
        kind: "modifyStatUntil",
        stat: "sch",
        amount: { kind: "const", value: 1 },
        target: { kind: "named", name },
        until: "endOfPhase",
      },
    ],
  });
  return { card: stubEvent({ id: `bump-${name}`, cost: 0, abilities: [ability.ref] }), ability };
};
const BUMP_X = bump("x");
const BUMP_Y = bump("y");
const HERO_FORM = { kind: "form", player: { kind: "firstPlayer" }, form: "hero" } as const;
/** "While the first player is in hero form, the lowest-SCH minion gets +1 ATK and +1 SCH." */
const WHILE_HERO = stubAbility("while-hero.constant", {
  trigger: {
    kind: "constant",
    modifiers: [
      { stat: "atk", amount: 1, target: LOWEST_SCH_MINION, while: HERO_FORM },
      { stat: "sch", amount: 1, target: LOWEST_SCH_MINION, while: HERO_FORM },
    ],
  },
  effects: [],
} satisfies AbilityDefinition);
/** Two modifiers of one query, only the first conditional: "+1 ATK while in hero form, and +1 SCH". */
const HALF_WHILE = stubAbility("half-while.constant", {
  trigger: {
    kind: "constant",
    modifiers: [
      { stat: "atk", amount: 1, target: LOWEST_SCH_MINION, while: HERO_FORM },
      { stat: "sch", amount: 1, target: LOWEST_SCH_MINION },
    ],
  },
  effects: [],
} satisfies AbilityDefinition);
const deps = depsOf(PULLING, WHILE_HERO, HALF_WHILE, BUMP_X.ability, BUMP_Y.ability);

const SCHEME = stubSideScheme({ id: "pulling", startingThreat: 3, abilities: [PULLING.ref] });
const SUPPORT = stubSupport({ id: "pulling-support", cost: 0, abilities: [PULLING.ref] });
const X = stubMinion({ id: "x", atk: 1, sch: 2, hp: 3 });
const Y = stubMinion({ id: "y", atk: 1, sch: 1, hp: 3 });
const WHILE_SCHEME = stubSideScheme({ id: "while-hero", startingThreat: 3, abilities: [WHILE_HERO.ref] });
const HALF_SCHEME = stubSideScheme({ id: "half-while", startingThreat: 3, abilities: [HALF_WHILE.ref] });
const FILLER = stubTreachery({ id: "filler", boostIcons: 0 });
const CARDS = [SCHEME, WHILE_SCHEME, HALF_SCHEME, SUPPORT, X, Y, FILLER, BUMP_X.card, BUMP_Y.card];

/** X (SCH 2) entered play first, then Y (SCH 1); the constant is on a side scheme, or on P2's support. */
function game(
  on: "scheme" | "support" = "scheme",
  scheme = SCHEME,
): { state: GameState; x: InstanceId; y: InstanceId } {
  let state = gameAtFirstTurn({
    cards: CARDS,
    deps,
    players: on === "support" ? 2 : 1,
    deck: [SUPPORT.id, ...copiesOf(BUMP_X.card.id, 3), ...copiesOf(BUMP_Y.card.id, 3)],
    encounter: [scheme.id, X.id, Y.id, ...copiesOf(FILLER.id, 20)],
  });
  state =
    on === "scheme"
      ? encounterCardInVillainArea(state, scheme.id).state
      : playerCardIntoPlay(state, SUPPORT.id, P2).state;
  const x = minionEngagedWith(state, X.id);
  const y = minionEngagedWith(x.state, Y.id);
  return { state: y.state, x: x.id, y: y.id };
}

const stats = (state: GameState, id: InstanceId) => ({
  atk: characterStat(state, id, "atk", deps),
  sch: characterStat(state, id, "sch", deps),
});

const isTie = (choice: PendingChoice | null) => choice?.prompt.kind === "chooseRankedTie";

/**
 * Plays each event card for 0 (test surgery puts them in hand first), answering a tie with `tiePick` and anything else
 * as the default driver does. Records every tie prompt seen.
 */
function play(
  state: GameState,
  cards: readonly string[],
  tiePick: (choice: PendingChoice) => InstanceId,
  more: readonly Command[] = [],
) {
  const asked: PendingChoice[] = [];
  const commands: Command[] = [];
  for (const card of cards) {
    const given = giveCard(state, P1, card as never);
    state = given.state;
    commands.push({ type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null });
  }
  commands.push(...more);
  const pick = (s: GameState): readonly string[] => {
    const choice = s.pendingChoice!;
    if (!isTie(choice)) return defaultPick(s);
    asked.push(choice);
    return [tiePick(choice)];
  };
  const { session } = driveSession(startSession(state), deps, commands, pick);
  return { session, state: session.state, asked };
}

describe("a tie for a constant's `rankedBy` target", () => {
  it("no tie, no question: the single lowest holds the bonus", () => {
    const { state, x, y } = game();
    const { state: after, asked } = play(state, [], () => y);
    expect(asked).toEqual([]);
    expect(stats(after, y)).toEqual({ atk: 2, sch: 2 });
    expect(stats(after, x)).toEqual({ atk: 1, sch: 2 });
  });

  it("Y gets +1 SCH and ties X: the first player is asked, and may keep the bonus on Y", () => {
    const { state, x, y } = game();
    const { state: after, asked } = play(state, [BUMP_Y.card.id], () => y);
    expect(asked).toHaveLength(1);
    // Asked of the first player; the card holding the bonus is offered first.
    expect(asked[0]!.playerId).toBe(P1);
    expect(asked[0]!.options.map((o) => o.optionId)).toEqual([y, x]);
    // Y: 1 + 1 (Bump), +1 SCH and +1 ATK from the scheme. X ranks on the same 2 without the scheme's bonus.
    expect(stats(after, y)).toEqual({ atk: 2, sch: 3 });
    expect(stats(after, x)).toEqual({ atk: 1, sch: 2 });
  });

  it("…or move it to X", () => {
    const { state, x, y } = game();
    const { state: after } = play(state, [BUMP_Y.card.id], () => x);
    expect(stats(after, x)).toEqual({ atk: 2, sch: 3 });
    expect(stats(after, y)).toEqual({ atk: 1, sch: 2 });
    expect(Object.values(after.rankedPicks ?? {})).toEqual([{ instanceId: x, chosen: true }]);
  });

  it("a tie that breaks is recomputed, and one that forms again asks again", () => {
    const { state, x, y } = game();
    // Keep Y, then Y goes to 3: X (2) is the single lowest and takes the bonus, nobody asked.
    const kept = play(state, [BUMP_Y.card.id], () => y);
    expect(kept.asked).toHaveLength(1);
    const broken = play(kept.state, [BUMP_Y.card.id], () => y);
    expect(broken.asked).toEqual([]);
    expect(stats(broken.state, x)).toEqual({ atk: 2, sch: 3 });
    expect(stats(broken.state, y)).toEqual({ atk: 1, sch: 3 });
    expect(Object.values(broken.state.rankedPicks ?? {})).toEqual([{ instanceId: x, chosen: false }]);
    // X to 3: tied again, so asked again, X (the holder) offered first.
    const again = play(broken.state, [BUMP_X.card.id], () => y);
    expect(again.asked.map((c) => c.options.map((o) => o.optionId))).toEqual([[x, y]]);
    expect(stats(again.state, y)).toEqual({ atk: 2, sch: 4 });
  });

  it("the first player is asked for an encounter card, whoever's turn it is", () => {
    const base = game();
    const { asked } = play({ ...base.state, firstPlayerId: P2 as PlayerId }, [BUMP_Y.card.id], () => base.y);
    expect(asked.map((c) => c.playerId)).toEqual([P2]);
  });

  it("a player card's constant asks its controller", () => {
    const { state, x } = game("support");
    expect(state.firstPlayerId).toBe(P1);
    const { state: after, asked } = play(state, [BUMP_Y.card.id], () => x);
    expect(asked.map((c) => c.playerId)).toEqual([P2]);
    expect(stats(after, x)).toEqual({ atk: 2, sch: 3 });
  });

  it("a replay of the log asks and answers the same", () => {
    const { state, x } = game();
    const played = play(state, [BUMP_Y.card.id], () => x);
    const replayed = replay(played.session.log, deps);
    expect(replayed.ok).toBe(true);
    if (!replayed.ok) return;
    expect(replayed.state).toEqual(played.state);
    expect(stats(replayed.state, x)).toEqual({ atk: 2, sch: 3 });
  });
});

/** Test surgery: P1's identity in `form`. */
const inForm = (state: GameState, form: "hero" | "alterEgo"): GameState => ({
  ...state,
  players: state.players.map((player) =>
    player.playerId === P1 ? { ...player, identity: { ...player.identity, form } } : player,
  ),
});
const toHero: Command = { type: "changeForm", playerId: P1 };

describe("a conditional ranked modifier (`while`) asks only while it is active", () => {
  it("a tie that forms while the condition is false asks nothing and stores no pick", () => {
    const { state, x, y } = game("scheme", WHILE_SCHEME);
    const { state: after, asked } = play(inForm(state, "alterEgo"), [BUMP_Y.card.id], () => x);
    expect(asked).toEqual([]);
    expect(after.rankedPicks).toBeUndefined();
    expect(stats(after, x)).toEqual({ atk: 1, sch: 2 });
    expect(stats(after, y)).toEqual({ atk: 1, sch: 2 });
  });

  it("the condition turning true with the tie standing asks then", () => {
    const { state, x, y } = game("scheme", WHILE_SCHEME);
    const tied = play(inForm(state, "alterEgo"), [BUMP_Y.card.id], () => x);
    expect(tied.asked).toEqual([]);
    const active = play(tied.state, [], () => x, [toHero]);
    expect(active.state.players.find((p) => p.playerId === P1)?.identity.form).toBe("hero");
    expect(active.asked).toHaveLength(1);
    expect(stats(active.state, x)).toEqual({ atk: 2, sch: 3 });
    expect(stats(active.state, y)).toEqual({ atk: 1, sch: 2 });
    expect(Object.values(active.state.rankedPicks ?? {})).toEqual([{ instanceId: x, chosen: true }]);
  });

  it("active, off, on: the pick is dropped while off and asked again when on, and the log replays the same", () => {
    const { state, x, y } = game("scheme", WHILE_SCHEME);
    // Both Bump Y copies in hand up front (test surgery before the session starts), so the log alone replays.
    const { state: start, ids: bumps } = giveCards(inForm(state, "hero"), P1, BUMP_Y.card.id, BUMP_Y.card.id);
    const playBump = (id: InstanceId): Command => ({
      type: "playCard",
      playerId: P1,
      cardInstanceId: id,
      payment: [],
      attachToInstanceId: null,
    });
    const asked: PendingChoice[] = [];
    let answer: InstanceId = x;
    const pick = (s: GameState): readonly string[] => {
      const choice = s.pendingChoice!;
      if (!isTie(choice)) return defaultPick(s);
      asked.push(choice);
      return [answer];
    };
    const step = (session: GameSession, commands: readonly Command[]) =>
      driveSession(session, deps, commands, pick).session;
    const formOf = (s: GameState) => s.players.find((p) => p.playerId === P1)?.identity.form;

    // Active: Y ties X at 2, asked, X chosen.
    let session = step(startSession(start), [playBump(bumps[0]!)]);
    expect(asked).toHaveLength(1);
    expect(Object.values(session.state.rankedPicks ?? {})).toEqual([{ instanceId: x, chosen: true }]);
    expect(stats(session.state, x)).toEqual({ atk: 2, sch: 3 });

    // Off: a real change to alter-ego with the tie still standing drops the pick, and nobody gets the bonus.
    session = step(session, [{ type: "changeForm", playerId: P1 }]);
    expect(formOf(session.state)).toBe("alterEgo");
    expect(asked).toHaveLength(1);
    expect(session.state.rankedPicks).toBeUndefined();
    expect(stats(session.state, x)).toEqual({ atk: 1, sch: 2 });
    expect(stats(session.state, y)).toEqual({ atk: 1, sch: 2 });

    // Next round (Bump ends with the phase): the tie forms again while off, so nothing is asked…
    session = step(session, [{ type: "endTurn", playerId: P1 }]);
    session = step(session, [playBump(bumps[1]!)]);
    expect(formOf(session.state)).toBe("alterEgo");
    expect(asked).toHaveLength(1);
    expect(session.state.rankedPicks).toBeUndefined();

    // …and on again: the earlier choice is not reused, the standing tie is asked anew, and Y is chosen this time.
    answer = y;
    session = step(session, [{ type: "changeForm", playerId: P1 }]);
    expect(formOf(session.state)).toBe("hero");
    expect(asked).toHaveLength(2);
    expect(stats(session.state, y)).toEqual({ atk: 2, sch: 3 });
    expect(stats(session.state, x)).toEqual({ atk: 1, sch: 2 });

    const replayed = replay(session.log, deps);
    expect(replayed.ok).toBe(true);
    if (replayed.ok) expect(replayed.state).toEqual(session.state);
  });

  it("two modifiers of one query share one choice, kept by the active one while the other is off", () => {
    const { state, x, y } = game("scheme", HALF_SCHEME);
    // ATK's modifier is off, SCH's is on: the tie is asked once, for the query.
    const chosen = play(inForm(state, "alterEgo"), [BUMP_Y.card.id], () => x);
    expect(chosen.asked).toHaveLength(1);
    expect(stats(chosen.state, x)).toEqual({ atk: 1, sch: 3 });
    expect(stats(chosen.state, y)).toEqual({ atk: 1, sch: 2 });
    // ATK's turns on: same pick, no new question, both go to X.
    const both = play(chosen.state, [], () => y, [toHero]);
    expect(both.asked).toEqual([]);
    expect(stats(both.state, x)).toEqual({ atk: 2, sch: 3 });
    expect(Object.values(both.state.rankedPicks ?? {})).toEqual([{ instanceId: x, chosen: true }]);
  });
});
