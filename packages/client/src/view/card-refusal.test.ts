import { afterAll, describe, expect, it, vi } from "vitest";
import { boardLayout } from "../table-layouts/board-layout.js";
import { chooseTableLayout, DEFAULT_TABLE_LAYOUT_ID, TABLE_LAYOUTS } from "../table-layouts/index.js";
import { LAYOUT_CASES } from "../table-layouts/layout-cases.js";
import { HeldRefusal, hopOffset, REFUSAL, refusalNoteRect, refusalWords } from "./card-refusal.js";
import { rectsOverlap } from "./layout.js";

it("hops 18 px up and back in 320 ms", () => {
  expect(hopOffset(0)).toBe(0);
  expect(hopOffset(85)).toBeCloseTo(-REFUSAL.rise, 0);
  expect(hopOffset(REFUSAL.hopMs)).toBe(0);
  expect(hopOffset(200)).toBeGreaterThan(hopOffset(85));
});

it("words the engine's reason as a sentence, and names the card that bars an attack", () => {
  expect(refusalWords("you are in the wrong form", null, null)).toBe("You are in the wrong form.");
  expect(refusalWords("No target.", null, null)).toBe("No target.");
  expect(refusalWords("anything", "no target", "Guard Dog")).toContain("Guard Dog");
});

it("steps left of a pile in its corner before it climbs", () => {
  const layout = {
    viewport: { x: 0, y: 0, width: 1000, height: 800 },
    zones: {
      chrome: { x: 0, y: 0, width: 1000, height: 50 },
      hand: { x: 100, y: 760, width: 500, height: 40 },
      actionBar: { x: 700, y: 720, width: 300, height: 80 },
    },
  } as unknown as Parameters<typeof refusalNoteRect>[0];
  expect(refusalNoteRect(layout, 90)).toEqual({ x: 628, y: 622, width: 360, height: 90 });
  const pile = { x: 900, y: 560, width: 80, height: 100 };
  expect(refusalNoteRect(layout, 90, [pile])).toEqual({ x: 532, y: 622, width: 360, height: 90 });
});

describe.each(TABLE_LAYOUTS.map((listed) => listed.id))("where the reason stands on %s", (id) => {
  afterAll(() => chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID));

  it.each([
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [1180, 820],
    [375, 667],
  ])("covers no action button and no hand card at %ix%i", async (width, height) => {
    await chooseTableLayout(id);
    for (const options of Object.values(LAYOUT_CASES)) {
      const layout = boardLayout({ x: 0, y: 0, width, height }, options);
      if (!layout.looseCards) continue;
      const box = refusalNoteRect(layout, 90);
      for (const control of [layout.zones.actionBar, layout.basics, layout.zones.hand, layout.zones.chrome])
        if (control) expect(rectsOverlap(box, control), JSON.stringify({ box, control })).toBe(false);
      expect(box.y).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("the line's life", () => {
  const note = { id: "c1", name: "Card", words: "No.", at: 0, version: 3, seat: "p1" };
  const held = () => {
    const line = new HeldRefusal();
    const clear = vi.fn();
    line.show(note);
    line.drew(clear);
    return { line, clear };
  };

  it("stands while the game and the seat are the ones it was said to", () => {
    const { line, clear } = held();
    expect(line.stands(3, "p1", false)).toBe(note);
    expect(clear).not.toHaveBeenCalled();
  });

  it.each([
    ["the game has moved on", 4, "p1", false],
    ["another seat is shown", 3, "p2", false],
    ["something covers the table", 3, "p1", true],
  ])("is taken down once %s", (_why, version, seat, covered) => {
    const { line, clear } = held();
    expect(line.stands(version, seat, covered)).toBeNull();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it("is gone from a game started again at the same version", () => {
    const { line, clear } = held();
    line.redrawn();
    line.end();
    expect(line.stands(3, "p1", false)).toBeNull();
    // The last game's objects went with its table.
    expect(clear).not.toHaveBeenCalled();
  });

  it("is not taken down by the clock of an earlier line", () => {
    const { line } = held();
    const later = { ...note, at: 100 };
    line.show(later);
    line.end(note);
    expect(line.note).toBe(later);
  });
});
