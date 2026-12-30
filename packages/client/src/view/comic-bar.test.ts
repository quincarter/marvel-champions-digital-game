import { describe, expect, it } from "vitest";
import {
  BAR_LEAN,
  barType,
  comingPart,
  comingStripes,
  leaning,
  shieldInBar,
  shieldShape,
  shieldWordsScale,
  wordsThatFit,
} from "./comic-bar.js";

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

describe("the shield of a character nothing can hurt", () => {
  test("its words shrink to fit, and give way to the shield alone before they are too small to read", () => {
    expect(shieldWordsScale(100, 80, 12)).toBe(1);
    expect(shieldWordsScale(90, 100, 12)).toBeCloseTo(0.9);
    expect(shieldWordsScale(80, 100, 12)).toBeNull();
    expect(shieldWordsScale(-5, 100, 12)).toBeNull();
  });

  test("it stands in the bar only where the numbers stay readable: never on the narrowest tiles", () => {
    const [taken, health] = [14, 22];
    expect([18, 28, 42, 90].map((bar) => shieldInBar(bar - 8, taken, health))).toEqual([false, false, true, true]);
    // "12 / 12" on the same 42 px strip.
    expect(shieldInBar(34, taken, 40)).toBe(false);
  });

  test("it fills its box and never leaves it", () => {
    const xs = shieldShape(BAR).map(({ x }) => x);
    const ys = shieldShape(BAR).map(({ y }) => y);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([10, 150]);
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([20, 40]);
  });
});
