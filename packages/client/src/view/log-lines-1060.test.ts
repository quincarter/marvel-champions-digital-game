/**
 * Issue #1060: in the reporter's Deadpool game (Tower Defense), they kept It Ain't Over... and Maximum Effort at the
 * end of their turn, drew 3 up to their hand size of 5, and found the two kept cards in their discard pile by the end
 * of the villain phase. The engine was right: both Outriders came up as boosts (one on Proxima Midnight's attack, one
 * on her scheme), and each boost discards 1 card at random from the hand. But the log only said "Boost: Outrider", so
 * nothing told the player a card had left their hand. A hand discard that is not a card spent in a payment now gets a
 * line of its own. This replays the reporter's game and reads its log.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import { applyCommands, type Command, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { fullLogLines } from "./log-export.js";
import { appendEvents, emptyLog, type LogState } from "./log-lines.js";

const replay = JSON.parse(readFileSync(new URL("./fixtures/issue-1060-replay.json", import.meta.url), "utf8")) as {
  readonly config: Parameters<EngineSessionCore["start"]>[0];
  readonly commands: readonly { readonly command: Command }[];
};

let start: GameState;
let end: GameState;
/** The log as the board builds it live, one command's events at a time. */
let lines: readonly string[];
/** Every event of the game, in order: what a resume or an export folds in one pass. */
let history: readonly GameEvent[];

beforeAll(async () => {
  const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
  await core.start(replay.config);
  start = core.save().initialState;
  let state = start;
  let log: LogState = emptyLog();
  const events: GameEvent[] = [];
  for (const { command } of replay.commands) {
    const result = applyCommands(state, [command], POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
    events.push(...result.events);
    log = appendEvents(log, result.events, state, state.players[0]!.playerId, POOL_DEPS);
  }
  end = state;
  history = events;
  lines = log.lines.map((line) => line.text);
}, 60_000);

const nameOf = (state: GameState, id: InstanceId): string => state.cardPool[state.instances[id]!.cardId]!.name;

/** A card's move from `p1`'s hand to their discard pile, as the engine logs it. */
const handDiscard = (id: InstanceId): GameEvent[] => {
  const p1 = start.players[0]!.playerId;
  return [
    {
      type: "cardMoved",
      instanceId: id,
      cardId: start.instances[id]!.cardId,
      from: { kind: "hand", playerId: p1 },
      to: { kind: "discard", playerId: p1 },
    },
    { type: "cardDiscardedFromHand", playerId: p1, instanceId: id },
  ];
};
const linesOf = (events: readonly GameEvent[]): string[] =>
  appendEvents(emptyLog(), events, start, start.players[0]!.playerId, POOL_DEPS).lines.map((line) => line.text);
const adjustment = (id: InstanceId): GameEvent => ({
  type: "manualAdjustment",
  playerId: start.players[0]!.playerId,
  adjustment: { kind: "discardFromHand", instanceId: id },
});

describe("issue #1060: a boost's random discard from hand is logged", () => {
  test("each Outrider boost says which card it discarded, right after the boost", () => {
    const discard = end.players[0]!.discard.map((id) => nameOf(end, id));
    expect(discard).toContain("It Ain't Over...");
    expect(discard).toContain("Maximum Effort");
    const boosts = lines.flatMap((line, at) => (line.startsWith("Boost: Outrider") ? [at] : []));
    expect(boosts).toHaveLength(2);
    // Each boost's discard is the next line about a card leaving the hand.
    const after = boosts.map((at) => lines.slice(at + 1).find((line) => line.startsWith("You discard ")));
    expect(after).toEqual(["You discard Maximum Effort.", "You discard It Ain't Over...."]);
  });

  test("cards spent paying for Chimichanga Truck say nothing of their own; the mulligan still reads as one", () => {
    expect(lines.some((line) => /discard This Card is Fire|discard Armed to the Teeth/.test(line))).toBe(false);
    expect(lines.filter((line) => line.endsWith("in the mulligan."))).toHaveLength(3);
  });

  test("a resume or an export, folding the whole history at once, names the same discards", () => {
    // An earlier, unrelated Manual adjust in the same pass must not silence them.
    const draw: GameEvent = {
      type: "manualAdjustment",
      playerId: start.players[0]!.playerId,
      adjustment: { kind: "draw", playerId: start.players[0]!.playerId, count: 1 },
    };
    const text = fullLogLines([draw, ...history], end, POOL_DEPS).map((line) => line.text);
    expect(text.filter((line) => /discards? (Maximum Effort|It Ain't Over)/.test(line))).toHaveLength(2);
  });

  test("the end-of-turn discard down to hand size names its card", () => {
    const id = start.players[0]!.deck[0]!;
    const text = linesOf([
      ...handDiscard(id),
      { type: "stepChanged", from: { phase: "player", kind: "turn" }, to: { phase: "villain" } } as GameEvent,
    ]);
    expect(text).toContain(`You discard ${nameOf(start, id)}.`);
  });

  test("a Manual adjust's discard reads only as the adjustment, in the engine's order", () => {
    const id = start.players[0]!.deck[0]!;
    const text = linesOf([adjustment(id), ...handDiscard(id)]);
    expect(text.filter((line) => line.startsWith("You discard "))).toEqual([]);
    expect(text.filter((line) => line.startsWith("Manual adjust:"))).toHaveLength(1);
  });
});
