import { describe, expect, it } from "vitest";
import { LOOSE_VERSUS_MS, looseVersusAt, looseVersusCues } from "./rps-versus-motion.js";

describe("Rock, Paper, Scissors on a table of loose cards", () => {
  it("turns the discarded card over at its edge", () => {
    expect(looseVersusAt(600)).toMatchObject({ faceUp: false, across: 1 });
    expect(looseVersusAt(815)).toMatchObject({ faceUp: true, across: 0.03 });
    expect(looseVersusAt(960)).toMatchObject({ faceUp: true, across: 1 });
  });

  it("stamps VS, then dims the loser and says what beat what", () => {
    expect(looseVersusAt(949).vs.alpha).toBe(0);
    expect(looseVersusAt(1110).vs).toEqual({ scale: 1.12, alpha: 1, angle: -4 });
    expect(looseVersusAt(1450)).toMatchObject({ dim: 0, words: { alpha: 0, dy: 10 } });
    expect(looseVersusAt(LOOSE_VERSUS_MS)).toMatchObject({ dim: 1, winner: 1, words: { alpha: 1, dy: 0 } });
  });

  it("cheers only a win", () => {
    expect(looseVersusCues("win").map((cue) => cue.name)).toContain("triumph");
    expect(looseVersusCues("lose").map((cue) => cue.name)).toEqual(["card-flipped", "word-stamp"]);
  });
});
