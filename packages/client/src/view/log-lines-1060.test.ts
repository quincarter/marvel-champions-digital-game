/**
 * Issue #1060: in the reporter's Deadpool game (Tower Defense), they kept It Ain't Over... and Maximum Effort at the
 * end of their turn, drew 3 up to their hand size of 5, and found the two kept cards in their discard pile by the end
 * of the villain phase. The engine was right: both Outriders came up as boosts (one on Proxima Midnight's attack, one
 * on her scheme), and each boost discards 1 card at random from the hand. But the log only said "Boost: Outrider", so
 * nothing told the player a card had left their hand. Every hand discard now has a line unless it is a card spent in
 * the player's own payment or a Manual adjust's (which has its own line), and the log reads why from the engine's
 * `cardDiscardedFromHand.why`, never from the events around it, so a resume or an export that folds the whole game in
 * one pass reads each discard exactly as the live log did. This replays the reporter's game.
 */
import { readFileSync } from "node:fs";
import { shownLine } from "./log-words.js";
import { beforeAll, describe, expect, test } from "vitest";
import {
  applyCommands,
  type Command,
  type GameEvent,
  type GameState,
  type HandDiscardWhy,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { appendCardHistory, cardHistoryOf, emptyCardHistoryLog, type CardHistoryLog } from "./card-history.js";
import { appendEvents, emptyLog, type LogState } from "./log-lines.js";

const replay = JSON.parse(readFileSync(new URL("./fixtures/issue-1060-replay.json", import.meta.url), "utf8")) as {
  readonly config: Parameters<EngineSessionCore["start"]>[0];
  readonly commands: readonly { readonly command: Command }[];
};

interface Played {
  readonly end: GameState;
  /** The log as the board builds it live, one command's events at a time. */
  readonly live: readonly string[];
  /** Every event of the game in order: what a resume or an export folds in one pass. */
  readonly history: readonly GameEvent[];
}

let start: GameState;
let p1: PlayerId;

/** Plays `commands` from the reporter's setup, logging live from p1's seat. */
function play(commands: readonly Command[], from: GameState = start): Played {
  let state = from;
  let log: LogState = emptyLog();
  const history: GameEvent[] = [];
  for (const command of commands) {
    const result = applyCommands(state, [command], POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
    history.push(...result.events);
    log = appendEvents(log, result.events, state, p1, POOL_DEPS);
  }
  return { end: state, live: log.lines.map(shownLine).map((line) => line.text), history };
}

/** The whole history folded in one pass, as a resume or an export does, from p1's seat. */
const folded = (played: Played, before: readonly GameEvent[] = []): string[] =>
  appendEvents(emptyLog(), [...before, ...played.history], played.end, p1, POOL_DEPS, Number.POSITIVE_INFINITY)
    .lines.map(shownLine)
    .map((line) => line.text);
const discardLines = (lines: readonly string[]): string[] => lines.filter((line) => line.startsWith("You discard "));

let reported: Played;

beforeAll(async () => {
  const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
  await core.start(replay.config);
  start = core.save().initialState;
  p1 = start.players[0]!.playerId;
  reported = play(replay.commands.map(({ command }) => command));
}, 60_000);

const nameOf = (state: GameState, id: InstanceId): string => state.cardPool[state.instances[id]!.cardId]!.name;

describe("issue #1060: the reporter's game", () => {
  test("each Outrider boost names the card it discarded, right after the boost", () => {
    const { end, live } = reported;
    const discard = end.players[0]!.discard.map((id) => nameOf(end, id));
    expect(discard).toContain("It Ain't Over...");
    expect(discard).toContain("Maximum Effort");
    const boosts = live.flatMap((line, at) => (line.startsWith("Boost: Outrider") ? [at] : []));
    expect(boosts).toHaveLength(2);
    // The boost's own discard is the very next line.
    expect(boosts.map((at) => live[at + 1])).toEqual(["You discard Maximum Effort.", "You discard It Ain't Over...."]);
  });

  test("each kept card's own history says Outrider discarded it, not that it paid a cost", () => {
    let history: CardHistoryLog = emptyCardHistoryLog();
    let state = start;
    for (const { command } of replay.commands) {
      const result = applyCommands(state, [command], POOL_DEPS);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
      history = appendCardHistory(history, result.events);
    }
    for (const name of ["It Ain't Over...", "Maximum Effort"]) {
      const id = reported.end.players[0]!.discard.find((card) => nameOf(reported.end, card) === name)!;
      const text = cardHistoryOf(history, id, reported.end, p1, POOL_DEPS).map((line) => line.text);
      expect(text.at(-1), name).toContain("Discarded by Outrider.");
      expect(text.join(" "), name).not.toContain("to pay");
    }
  });

  test("the mulligan reads as the mulligan, and the cards spent on Chimichanga Truck say nothing", () => {
    expect(discardLines(reported.live)).toEqual([
      'You discard "I Got This" in the mulligan.',
      "You discard Stick-To-Itiveness in the mulligan.",
      "You discard Mulligan in the mulligan.",

      "You discard Maximum Effort.",
      "You discard It Ain't Over....",
    ]);
  });

  test("a resume or an export folding the whole game reads every discard as the live log did", () => {
    expect(discardLines(folded(reported))).toEqual(discardLines(reported.live));
    // An unrelated Manual adjust earlier in the same pass changes nothing.
    const draw: GameEvent = {
      type: "manualAdjustment",
      playerId: p1,
      adjustment: { kind: "draw", playerId: p1, count: 1 },
    };
    expect(discardLines(folded(reported, [draw]))).toEqual(discardLines(reported.live));
  });
});

describe("issue #1060: each kind of hand discard, through the engine", () => {
  test("the end-of-phase discard names the card chosen, live and folded, and keeps the other", () => {
    // The reporter's game with Maximum Effort discarded at the end of their turn instead of kept (command 10).
    const commands = replay.commands.map(({ command }) => command);
    const choice = commands[10] as Extract<Command, { type: "resolveChoice" }>;
    const kept = play(commands.slice(0, 10));
    const hand = kept.end.players[0]!.hand;
    const [itAintOver, maximumEffort] = hand;
    expect(hand.map((id) => nameOf(kept.end, id))).toEqual(["It Ain't Over...", "Maximum Effort"]);
    const after = play([{ ...choice, selectedOptionIds: [maximumEffort!] }], kept.end);
    const event = after.history.find((e) => e.type === "cardDiscardedFromHand");
    expect(event).toMatchObject({ instanceId: maximumEffort, why: { kind: "handSize" } });
    expect(discardLines(after.live)[0]).toBe("You discard Maximum Effort.");
    expect(after.end.players[0]!.hand).toContain(itAintOver);
    expect(discardLines(folded(after))).toEqual(discardLines(after.live));
  });

  test("a Manual adjust's discard reads only as the adjustment, live and folded", () => {
    const card = reported.end.players[0]!.hand[0]!;
    const adjusted = play(
      [{ type: "adjust", playerId: p1, adjustment: { kind: "discardFromHand", instanceId: card } }],
      reported.end,
    );
    expect(adjusted.end.players[0]!.discard).toContain(card);
    expect(adjusted.live.filter((line) => line.startsWith("Manual adjust:"))).toHaveLength(1);
    expect(discardLines(adjusted.live)).toEqual([]);
    expect(discardLines(folded(adjusted))).toEqual([]);
  });

  test("a card discarded by an effect, taken back and then spent keeps its first line", () => {
    // A Safe House style return: one burst holds the effect's discard, the card going back to the hand and a later
    // payment spending it, as a whole-history fold sees them.
    const id = start.players[0]!.deck[0]!;
    const cardId = start.instances[id]!.cardId;
    const toDiscard = (why?: HandDiscardWhy): GameEvent[] => [
      {
        type: "cardMoved",
        instanceId: id,
        cardId,
        from: { kind: "hand", playerId: p1 },
        to: { kind: "discard", playerId: p1 },
      },
      { type: "cardDiscardedFromHand", playerId: p1, instanceId: id, ...(why ? { why } : {}) },
    ];
    const events: GameEvent[] = [
      ...toDiscard(),
      {
        type: "cardMoved",
        instanceId: id,
        cardId,
        from: { kind: "discard", playerId: p1 },
        to: { kind: "hand", playerId: p1 },
      },
      ...toDiscard({ kind: "spent", paidFor: p1 }),
      {
        type: "paymentCommitted",
        playerId: p1,
        payingForInstanceId: id,
        fromHand: [
          { instanceId: id, cardId, spenderId: p1, resources: { physical: 1, mental: 0, energy: 0, wild: 0 } },
        ],
      },
    ];
    const text = appendEvents(emptyLog(), events, start, p1, POOL_DEPS)
      .lines.map(shownLine)
      .map((line) => line.text);
    expect(discardLines(text)).toEqual([`You discard ${nameOf(start, id)}.`]);
  });

  test("a setup effect's discard before a later mulligan reads as an effect's, not the mulligan's", () => {
    const [first, second] = [start.players[0]!.deck[0]!, start.players[0]!.deck[1]!];
    const discardOf = (id: InstanceId, why?: HandDiscardWhy): GameEvent[] => [
      {
        type: "cardMoved",
        instanceId: id,
        cardId: start.instances[id]!.cardId,
        from: { kind: "hand", playerId: p1 },
        to: { kind: "discard", playerId: p1 },
      },
      { type: "cardDiscardedFromHand", playerId: p1, instanceId: id, ...(why ? { why } : {}) },
    ];
    const events = [
      ...discardOf(first),
      ...discardOf(second, { kind: "mulligan" }),
      {
        type: "stepChanged",
        from: { phase: "setup", kind: "mulligan", remainingPlayerIds: [p1] },
        to: { phase: "player", kind: "turn", activePlayerId: p1, remainingPlayerIds: [] },
      } as GameEvent,
    ];
    const text = appendEvents(emptyLog(), events, start, p1, POOL_DEPS)
      .lines.map(shownLine)
      .map((line) => line.text);
    expect(discardLines(text)).toEqual([
      `You discard ${nameOf(start, first)}.`,
      `You discard ${nameOf(start, second)} in the mulligan.`,
    ]);
  });
});
