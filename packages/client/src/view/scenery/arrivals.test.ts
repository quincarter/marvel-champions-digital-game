import { describe, expect, it } from "vitest";
import { Arrivals, CLEAR_MS } from "./arrivals.js";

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
  it("animates an arrival from one command on, once its ground has stood clear a while", () => {
    const moves = onScreen();
    expect(arrive(moves, 5)).toEqual(["a"]);
    const clear = () => true;
    expect(moves.step(10, CLEAR_MS - 1, clear)).toBe(false);
    expect(moves.step(20, CLEAR_MS, () => false)).toBe(false);
    expect(moves.step(30, CLEAR_MS - 1, clear)).toBe(false);
    expect(moves.get("a")?.startedAt).toBeNull();
    expect(moves.step(40, 1, clear)).toBe(true);
    expect(moves.get("a")?.startedAt).toBe(40);
    expect(moves.step(50, 16, clear)).toBe(false);
  });

  it("plays it over when something covers it before it is done", () => {
    const moves = onScreen();
    arrive(moves, 5);
    moves.step(0, CLEAR_MS, () => true);
    expect(moves.step(100, 16, () => false)).toBe(true);
    expect(moves.get("a")?.startedAt).toBeNull();
    expect(moves.step(900, CLEAR_MS, () => true)).toBe(true);
    expect(moves.get("a")?.startedAt).toBe(900);
  });

  it("keeps waiting through draws that leave it out, and starts only what is drawn", () => {
    const moves = onScreen();
    arrive(moves, 5);
    expect(
      moves.step(
        0,
        CLEAR_MS,
        () => true,
        () => false,
      ),
    ).toBe(false);
    expect(moves.keys).toEqual(["a"]);
    moves.observe(update(6), false);
    moves.drawn(lit("a"), 6, false);
    // Time it was left out does not count towards its own.
    expect(moves.step(10, CLEAR_MS - 1, () => true)).toBe(false);
    expect(moves.step(20, 1, () => true)).toBe(true);
    expect(moves.get("a")?.startedAt).toBe(20);
  });

  it("gives a later arrival its own while, without touching one already playing", () => {
    const moves = onScreen();
    arrive(moves, 5);
    moves.step(0, CLEAR_MS, () => true);
    moves.observe(update(6), false);
    moves.drawn(lit("a", "b"), 6, false);
    expect(moves.step(100, CLEAR_MS - 1, () => true)).toBe(false);
    expect(moves.get("b")?.startedAt).toBeNull();
    expect(moves.step(200, 1, () => true)).toBe(true);
    expect(moves.get("b")?.startedAt).toBe(200);
    expect(moves.get("a")?.startedAt).toBe(0);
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
