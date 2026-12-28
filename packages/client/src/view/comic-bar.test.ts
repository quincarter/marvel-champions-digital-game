import { describe, expect, it } from "vitest";
import { BAR_LEAN, barType, comingPart, comingStripes, leaning, wordsThatFit } from "./comic-bar.js";

const BAR = { x: 10, y: 20, width: 140, height: 20 };

describe("the threat still to come on a scheme's bar", () => {
  it("starts where the threat ends and stops at the end of the bar", () => {
    expect(comingPart(BAR, 4, 1, 7)).toMatchObject({ x: 90, width: 20 });
    expect(comingPart(BAR, 6, 3, 7)).toMatchObject({ x: 130, width: 20 });
  });

  it("is not drawn on a full bar, a scheme with no limit, or where nothing is coming", () => {
    expect(comingPart(BAR, 7, 2, 7)).toBeNull();
    expect(comingPart(BAR, 4, 1, null)).toBeNull();
    expect(comingPart(BAR, 4, 0, 7)).toBeNull();
  });

  it("is striped inside its own leaning edges", () => {
    const part = comingPart(BAR, 4, 1, 7)!;
    const stripes = comingStripes(part);
    expect(stripes.length).toBeGreaterThan(1);
    const middle = part.y + part.height / 2;
    for (const { x, y } of stripes.flat()) {
      const upright = x - (middle - y) * BAR_LEAN;
      expect(upright).toBeGreaterThanOrEqual(part.x - 0.01);
      expect(upright).toBeLessThanOrEqual(part.x + part.width + 0.01);
    }
  });
});

describe("a bar's number", () => {
  it("is in comic letters only where their 7 cannot be read as a 1", () => {
    expect(barType(20).comic).toBe(true);
    expect(barType(14).comic).toBe(false);
  });

  it("leans with the bar, its middle in place", () => {
    const [topLeft, , , footLeft] = leaning(BAR);
    expect((topLeft!.x + footLeft!.x) / 2).toBeCloseTo(BAR.x);
    expect(topLeft!.x).toBeGreaterThan(footLeft!.x);
  });
});

describe("wordsThatFit", () => {
  const widthOf = ({ number, rest, word }: { number: string; rest: string; word: string }): number =>
    (number + rest + word).length;
  const threat = { number: "3", rest: " / 6", word: "threat" };
  const raised = { number: "5", rest: " / 12", word: "▲2" };

  test("the word goes before the spaces", () => {
    expect(wordsThatFit(threat, false, 11, widthOf)).toEqual(threat);
    expect(wordsThatFit(threat, false, 5, widthOf)).toEqual({ ...threat, word: "" });
    expect(wordsThatFit(threat, false, 3, widthOf)).toEqual({ number: "3", rest: "/6", word: "" });
  });

  test("a raised maximum keeps its mark however short the bar is", () => {
    expect(wordsThatFit(raised, true, 6, widthOf)).toEqual({ number: "5", rest: "/12", word: "▲2" });
    expect(wordsThatFit(raised, true, 1, widthOf)).toEqual({ number: "5", rest: "/12", word: "▲" });
  });
});
