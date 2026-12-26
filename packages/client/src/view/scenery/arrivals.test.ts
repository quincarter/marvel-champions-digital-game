import { describe, expect, it } from "vitest";
import { Arrivals } from "./arrivals.js";

const lit = (...ids: string[]) => new Map(ids.map((id) => [id, true] as const));
const update = (version: number, resumedHistory: unknown[] = []) => ({ version, resumedHistory });
const tracker = (replay = false) =>
  new Arrivals<string, true, true>((before) => (before === undefined ? true : null), replay);

/** A table already on screen at version 4, showing nothing. */
const onScreen = (replay = false) => {
  const moves = tracker(replay);
  moves.observe(update(4), true);
  moves.drawn(lit(), 4, false);
  return moves;
};

/** The state at `version` arrives and is drawn with Stone "a" in play. */
const arrive = (moves: ReturnType<typeof tracker>, version: number, history: unknown[] = [], still = false) => {
  moves.observe(update(version, history), false);
  moves.drawn(lit("a"), version, still);
  return moves.keys;
};

describe("what a scenery animates", () => {
  it("animates an arrival from one command on, once the table is in sight", () => {
    const moves = onScreen();
    expect(arrive(moves, 5)).toEqual(["a"]);
    expect(moves.start(10, () => true)).toBe(false);
    expect(moves.get("a")?.startedAt).toBeNull();
    expect(moves.start(20, () => false)).toBe(true);
    expect(moves.get("a")?.startedAt).toBe(20);
    expect(moves.start(30, () => false)).toBe(false);
  });

  it("animates nothing after an undo, a catch-up, a resume or in a replay", () => {
    expect(arrive(onScreen(), 3)).toEqual([]);
    expect(arrive(onScreen(), 7)).toEqual([]);
    expect(arrive(onScreen(), 5, [{}])).toEqual([]);
    expect(arrive(onScreen(true), 5)).toEqual([]);
    expect(arrive(onScreen(true), 40)).toEqual([]);
  });

  it("takes a reloaded table as it stands, though the next command animates", () => {
    const moves = tracker();
    moves.observe(update(5), true);
    moves.drawn(lit("a"), 5, false);
    expect(moves.keys).toEqual([]);
    moves.observe(update(6), false);
    moves.drawn(lit("a", "b"), 6, false);
    expect(moves.keys).toEqual(["b"]);
  });

  it("decides nothing on a draw made before the new state was observed", () => {
    const moves = onScreen();
    moves.drawn(lit("a"), 5, false);
    expect(moves.keys).toEqual([]);
    // The draw after it still sees the arrival.
    expect(arrive(moves, 5)).toEqual(["a"]);
  });

  it("cancels the move of what has left, started or not", () => {
    const moves = onScreen();
    arrive(moves, 5);
    moves.observe(update(6), false);
    moves.drawn(lit(), 6, false);
    expect(moves.keys).toEqual([]);
  });

  it("animates nothing under reduced motion, and ends what was running when it is switched on", () => {
    expect(arrive(onScreen(), 5, [], true)).toEqual([]);
    const moves = onScreen();
    arrive(moves, 5);
    moves.drawn(lit("a"), 5, true);
    expect(moves.keys).toEqual([]);
  });
});
