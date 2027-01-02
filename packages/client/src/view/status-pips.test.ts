import { describe, expect, it } from "vitest";
import { pipRow, pipSpans } from "./status-pips.js";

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

describe("a row of status pips in a narrow room", () => {
  const FOUR = ["S", "C", "T", "\u25bc1"];

  it("shows them all while each still has room for its letters", () => {
    expect(pipRow(FOUR, 2, 80)).toEqual({ spans: pipSpans(FOUR, 2, 80), more: null });
    expect(pipRow([], 2, 20)).toEqual({ spans: [], more: null });
  });

  it("counts the ones that do not fit in a last pip", () => {
    expect(pipRow(FOUR, 2, 42)).toMatchObject({ spans: [{ x: 0 }, { x: 12 }], more: { count: 2, x: 24 } });
  });

  it("keeps every pip wide enough to read, and inside the room, at any width a tag gives", () => {
    for (let count = 1; count <= FOUR.length; count++)
      for (let room = 16; room <= 120; room++) {
        const labels = FOUR.slice(-count);
        const { spans, more } = pipRow(labels, 2, room);
        expect(spans.length + (more?.count ?? 0)).toBe(count);
        spans.forEach(({ width }, index) => expect(width).toBeGreaterThanOrEqual(labels[index]!.length > 1 ? 14 : 10));
        if (more) expect(more.width).toBeGreaterThanOrEqual(14);
        const last = more ?? spans.at(-1)!;
        expect(last.x + last.width).toBeLessThanOrEqual(room);
      }
  });
});
