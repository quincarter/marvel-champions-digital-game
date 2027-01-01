import { describe, expect, it } from "vitest";
import { pipSpans } from "./status-pips.js";

describe("status pips", () => {
  it("gives two characters more width, and starts the next pip after it", () => {
    expect(pipSpans(["S", "\u25bc1", "T"], 4)).toEqual([
      { x: 0, width: 16 },
      { x: 20, width: 26 },
      { x: 50, width: 16 },
    ]);
  });

  it("narrows them alike to stay inside the room", () => {
    const spans = pipSpans(["\u25bc1", "\u25b21"], 2, 30);
    expect(spans.map((span) => span.width)).toEqual([14, 14]);
    expect(spans[1]!.x + spans[1]!.width).toBeLessThanOrEqual(30);
  });
});
