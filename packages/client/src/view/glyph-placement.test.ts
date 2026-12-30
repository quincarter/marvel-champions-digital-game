import { describe, expect, it } from "vitest";
import {
  glyphHangingBelow,
  glyphHeightFor,
  cancelLabel,
  glyphBesideLabel,
  glyphRect,
  hangIsClear,
  glyphOutsideButton,
  glyphRightInRow,
  glyphsFitFormFactor,
  glyphsFitLayout,
  cornerGlyphWidth,
  glyphOnBarFoot,
  glyphOnCorner,
  glyphsFitTable,
  glyphsOnCorners,
  glyphsFitOverTable,
  glyphOnEdge,
  legendKeepClear,
  legendSpotKeeper,
  legendHeightFor,
  legendLayout,
  scaledGlyphHeight,
  legendRect,
  legendRectClear,
  raisedOver,
  legendSegments,
  specsSignature,
  zonesHintFits,
} from "./glyph-placement.js";
import type { Rect } from "./layout.js";

describe("glyphBesideLabel", () => {
  const button = { x: 100, y: 10, width: 200, height: 36 };
  const label = { cx: 200, width: 60, minX: 100, maxX: 300 };

  it("centers the glyph and word together when open", () => {
    // Pair = 20 + 6 + 60 = 86, so it starts at 200 - 43 = 157; the word slides 13 right of its center.
    const placed = glyphBesideLabel(button, label, 20, 20, 1)!;
    expect(placed.x).toBe(157);
    expect(placed.y).toBe(28);
    expect(placed.labelShift).toBe(13);
    // Glyph, gap, word: the word's left edge is 157 + 20 + 6.
    expect(label.cx + placed.labelShift - label.width / 2).toBe(157 + 20 + 6);
  });

  it("stands on the label's line where the label is raised over a note", () => {
    expect(glyphBesideLabel(button, { ...label, cy: 20 }, 20, 20, 1)!.y).toBe(20);
  });

  it("leaves the word where the button put it when closed", () => {
    expect(glyphBesideLabel(button, label, 20, 6, 0)!.labelShift).toBe(0);
  });

  it("is dropped, not squeezed, when the pair does not fit the button's padding", () => {
    expect(
      glyphBesideLabel({ x: 0, y: 0, width: 84, height: 36 }, { cx: 42, width: 60, minX: 0, maxX: 84 }, 28, 28, 1),
    ).toBeNull();
  });

  it("respects a left inset and a value on the right", () => {
    expect(glyphBesideLabel(button, { cx: 200, width: 60, minX: 160, maxX: 300 }, 20, 20, 1)).toBeNull();
    expect(glyphBesideLabel(button, { cx: 200, width: 60, minX: 100, maxX: 230 }, 20, 20, 1)).toBeNull();
  });

  it("decides on the full width, so the collapsed tab is never the only thing that fits", () => {
    expect(glyphBesideLabel(button, { cx: 200, width: 150, minX: 100, maxX: 300 }, 60, 6, 0.1)).toBeNull();
  });
});

describe("zonesHintFits", () => {
  it("fits with no note, and when the note starts well to its right", () => {
    expect(zonesHintFits(100, null)).toBe(true);
    expect(zonesHintFits(100, 400)).toBe(true);
  });

  it("is skipped when the note would run into it", () => {
    expect(zonesHintFits(100, 200)).toBe(false);
  });
});

describe("cancelLabel", () => {
  it("keeps the Esc text until a key or pad is in use, and on phones never has it", () => {
    expect(cancelLabel(true, null)).toBe("Cancel · Esc");
    expect(cancelLabel(true, "keyboard")).toBe("Cancel");
    expect(cancelLabel(true, "pad")).toBe("Cancel");
    expect(cancelLabel(false, null)).toBe("Cancel");
  });
});

describe("hanging glyph clearance", () => {
  it("is clear of empty space and not of a card", () => {
    const spot = glyphRect({ x: 100, y: 50 }, 40, 16);
    expect(spot).toEqual({ x: 100, y: 42, width: 40, height: 16 });
    expect(hangIsClear(spot, [{ x: 300, y: 0, width: 50, height: 50 }])).toBe(true);
    expect(hangIsClear(spot, [{ x: 120, y: 40, width: 50, height: 50 }])).toBe(false);
  });
});

describe("glyphOutsideButton", () => {
  const viewport = { x: 0, y: 0, width: 1000, height: 600 };

  it("hangs below the button, right edges aligned", () => {
    expect(glyphOutsideButton({ x: 700, y: 100, width: 120, height: 40 }, 50, 16, viewport)).toEqual({
      x: 770,
      y: 100 + 40 + 3 + 8,
    });
  });

  it("goes above when below would leave the screen", () => {
    expect(glyphOutsideButton({ x: 700, y: 560, width: 120, height: 40 }, 50, 16, viewport).y).toBe(560 - 3 - 8);
  });

  it("stays inside the viewport sideways", () => {
    expect(glyphOutsideButton({ x: 2, y: 100, width: 20, height: 40 }, 50, 16, viewport).x).toBe(0);
    expect(glyphOutsideButton({ x: 990, y: 100, width: 40, height: 40 }, 50, 16, viewport).x).toBe(950);
  });
});

describe("hanging and row placement", () => {
  it("hangs below the anchor on its right edge", () => {
    expect(glyphHangingBelow({ x: 300, y: 5, width: 76, height: 30 }, 40, 16)).toEqual({ x: 336, y: 5 + 30 + 3 + 8 });
  });

  it("right-aligns in a header row", () => {
    expect(glyphRightInRow({ x: 0, y: 0, width: 130, height: 400 }, 0, 20, 30, 7)).toEqual({ x: 93, y: 10 });
  });
});

describe("sizes and gating", () => {
  it("keeps the glyph inside the control's padding", () => {
    expect(glyphHeightFor(36)).toBe(20);
    expect(glyphHeightFor(24)).toBe(14);
    expect(glyphHeightFor(100)).toBe(20);
  });

  it("is for desktop and tablet landscape, never a small screen", () => {
    expect(glyphsFitLayout(false)).toBe(true);
    expect(glyphsFitLayout(true)).toBe(false);
  });

  it("is for desktop and tablet landscape by form factor too", () => {
    expect(glyphsFitFormFactor("desktop")).toBe(true);
    expect(glyphsFitFormFactor("tabletLandscape")).toBe(true);
    for (const f of ["phone", "phoneLandscape", "tabletPortrait"]) expect(glyphsFitFormFactor(f)).toBe(false);
  });

  it("signs a spec list by its labels", () => {
    expect(specsSignature(null)).toBe("");
    expect(specsSignature([{ kind: "key", label: "Z", name: "Z key" }])).toBe("key:Z");
  });

  it("tells pad glyphs with the same label but another shape, color or art apart", () => {
    const a = { kind: "pad", label: "A", shape: "face", symbol: null, name: "A" } as const;
    expect(specsSignature([a])).not.toBe(specsSignature([{ ...a, color: 0x00ff00 }]));
    expect(specsSignature([a])).not.toBe(specsSignature([{ ...a, shape: "shoulder" }]));
  });
});

describe("the focused-card legend", () => {
  it("lays items in a row with room for a glyph before its words", () => {
    const { slots, width } = legendLayout([
      { glyphWidth: 20, textWidth: 30 },
      { glyphWidth: 20, textWidth: 40 },
    ]);
    expect(slots[0]!.glyphX).toBe(8);
    expect(slots[0]!.textX).toBe(8 + 20 + 5);
    expect(slots[1]!.glyphX).toBe(slots[0]!.textX + 30 + 12);
    expect(width).toBe(slots[1]!.textX + 40 + 8);
  });

  it("sits above the card, clamped into the viewport, or below when there is no room above", () => {
    const viewport = { x: 0, y: 0, width: 800, height: 600 };
    expect(legendRect({ x: 380, y: 400, width: 80, height: 110 }, { width: 200, height: 20 }, viewport)).toEqual({
      x: 320,
      y: 376,
      width: 200,
      height: 20,
    });
    expect(legendRect({ x: 5, y: 400, width: 80, height: 110 }, { width: 200, height: 20 }, viewport).x).toBe(0);
    expect(legendRect({ x: 5, y: 10, width: 80, height: 110 }, { width: 200, height: 20 }, viewport).y).toBe(124);
    const underBar = { x: 0, y: 44, width: 800, height: 556 };
    expect(legendRect({ x: 700, y: 44, width: 90, height: 500 }, { width: 200, height: 20 }, underBar).y).toBe(48);
  });

  it("says what Esc does right now, and offers hold-to-zoom while the zoom is on", () => {
    expect(legendSegments("back").map((s) => s.text)).toEqual(["Select", "Inspect · hold to zoom", "Back"]);
    expect(legendSegments("pause").map((s) => s.text)).toEqual(["Select", "Inspect · hold to zoom", "Pause"]);
    expect(legendSegments("back", true, "Inspect").map((s) => s.text)[0]).toBe("Inspect");
    expect(legendSegments("back", false).map((s) => s.text)).toEqual(["Select", "Inspect", "Back"]);
    expect(legendSegments("back").map((s) => s.id)).toEqual(["activate", "inspect", "cancel"]);
  });
});

describe("hint size scaling (Settings.glyphSize)", () => {
  // A round face disc is as wide as it is tall, so a glyph's width follows its height.
  const button = { x: 100, y: 10, width: 160, height: 36 };
  const label = { cx: 180, width: 60, minX: 100, maxX: 260 };

  it("scales a base height by percent, to a whole pixel", () => {
    expect(scaledGlyphHeight(20, 100)).toBe(20);
    expect(scaledGlyphHeight(20, 75)).toBe(15);
    expect(scaledGlyphHeight(20, 130)).toBe(26);
    expect(scaledGlyphHeight(20, 200)).toBe(40);
    expect(glyphHeightFor(36, 200)).toBe(40);
    expect(glyphHeightFor(36)).toBe(20);
    expect(glyphHeightFor(20, 75)).toBe(Math.round(14 * 0.75));
  });

  it("sits beside the label at 75% and hangs outside at 200% when the pair no longer fits", () => {
    const small = scaledGlyphHeight(20, 75);
    const big = scaledGlyphHeight(20, 200);
    const beside = glyphBesideLabel(button, label, small, small, 1)!;
    expect(beside).not.toBeNull();
    // The word slides 10.5 right to make room: its left edge is the glyph's right edge plus the 6px gap.
    expect(beside.x).toBe(139.5);
    // Pair = 40 + 6 + 60 = 106, from 127 to 233: still inside the label box's padding.
    expect(glyphBesideLabel(button, label, big, big, 1)).not.toBeNull();
    // A narrower button runs out of room at 200% but not at 75%.
    const narrow = { cx: 150, width: 60, minX: 100, maxX: 200 };
    expect(glyphBesideLabel(button, narrow, small, small, 1)).not.toBeNull();
    expect(glyphBesideLabel(button, narrow, big, big, 1)).toBeNull();
  });

  it("hangs a glyph by its scaled size and skips it when that spot is no longer clear", () => {
    const anchor = { x: 500, y: 0, width: 80, height: 36 };
    const obstacle = { x: 480, y: 56, width: 100, height: 20 };
    for (const [percent, clear] of [
      [75, true],
      [200, false],
    ] as const) {
      const height = scaledGlyphHeight(16, percent);
      const point = glyphHangingBelow(anchor, height, height);
      expect(hangIsClear(glyphRect(point, height, height), [obstacle])).toBe(clear);
    }
  });

  it("makes the legend strip taller with bigger glyphs, never below its base", () => {
    expect(legendHeightFor(75)).toBe(22);
    expect(legendHeightFor(130)).toBe(27);
    expect(legendHeightFor(200)).toBe(38);
  });

  it("scales the Zones hint's room", () => {
    expect(zonesHintFits(100, 400, 75)).toBe(true);
    expect(zonesHintFits(100, 330, 200)).toBe(false);
    expect(zonesHintFits(100, 330, 100)).toBe(true);
  });
});

describe("raisedOver", () => {
  const card = { x: 100, y: 400, width: 80, height: 110 };

  it("reaches up over a tag on the card's head, and over no other tag", () => {
    expect(raisedOver(card, [])).toEqual(card);
    expect(raisedOver(card, [{ x: 110, y: 380, width: 60, height: 24 }])).toEqual({ ...card, y: 380, height: 130 });
    // On the next card, inside the card, and well above it.
    const others = [
      { x: 190, y: 380, width: 60, height: 24 },
      { x: 104, y: 420, width: 20, height: 60 },
      { x: 110, y: 300, width: 60, height: 24 },
    ];
    expect(raisedOver(card, others)).toEqual(card);
  });
});

describe("legendRectClear", () => {
  const viewport = { x: 0, y: 44, width: 1440, height: 856 };
  const size = { width: 366, height: 26 };
  const card = { x: 613, y: 794, width: 70, height: 98 };
  const box = { x: 400, y: 691, width: 640, height: 99 };
  const hits = (a: Rect, b: Rect) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it("is legendRect when that is clear", () => {
    expect(legendRectClear(card, size, viewport, [])).toEqual(legendRect(card, size, viewport));
    expect(legendRectClear(card, size, viewport, [{ x: 0, y: 44, width: 300, height: 300 }])).toEqual(
      legendRect(card, size, viewport),
    );
  });

  it("goes over the prompt box it would have covered", () => {
    expect(hits(legendRect(card, size, viewport), box)).toBe(true);
    expect(legendRectClear(card, size, viewport, [box])).toEqual({ x: 465, y: 661, ...size });
  });

  it("takes the nearest clear spot when two things are stacked over the card", () => {
    const upper = { x: 400, y: 640, width: 640, height: 40 };
    // Beside the card under the box, which is nearer than climbing over both.
    expect(legendRectClear(card, size, viewport, [box, upper])).toEqual({ x: 243, y: 794, ...size });
    // With the card's row taken it climbs.
    const row = { x: 0, y: 794, width: 1440, height: 106 };
    expect(legendRectClear(card, size, viewport, [box, upper, row])!.y).toBe(610);
  });

  it("goes beside a full-height panel, with no room over or under it", () => {
    const panel = { x: 700, y: 44, width: 300, height: 856 };
    expect(legendRectClear(card, size, viewport, [panel])).toEqual({ x: 330, y: 764, ...size });
  });

  it("lies against the screen's edge when that is the only clear spot", () => {
    // Everything right of the strip's own width is taken, so no spot beside the card or the panel is left.
    const rest = { x: size.width, y: 0, width: 1440 - size.width, height: 900 };
    expect(legendRectClear(card, size, viewport, [rest])!.x).toBe(viewport.x);
  });

  it("is not drawn when there is no clear room", () => {
    expect(legendRectClear(card, size, viewport, [viewport])).toBeNull();
  });
});

describe("glyphsFitTable", () => {
  const upright = { smallScreen: true, formFactor: "tabletPortrait" };
  const phone = { smallScreen: true, formFactor: "phone" };

  it("gives an upright tablet glyphs on loose cards only", () => {
    expect(glyphsFitTable(upright)).toBe(false);
    expect(glyphsFitTable({ ...upright, looseCards: true })).toBe(true);
  });

  it("gives a phone none either way", () => {
    expect(glyphsFitTable(phone)).toBe(false);
    expect(glyphsFitTable({ ...phone, looseCards: true })).toBe(false);
  });
});

describe("glyphsFitOverTable", () => {
  it("adds an upright tablet for loose cards only", () => {
    expect(glyphsFitOverTable("tabletPortrait", false)).toBe(false);
    expect(glyphsFitOverTable("tabletPortrait", true)).toBe(true);
    expect(glyphsFitOverTable("phone", true)).toBe(false);
    expect(glyphsFitOverTable("desktop", false)).toBe(true);
  });
});

describe("legendKeepClear", () => {
  const screen = { width: 1440, height: 900 };
  const card = { x: 613, y: 794, width: 70, height: 98 };

  it("keeps the open log, though it is larger than a sixth of the screen", () => {
    const log = { x: 1080, y: 44, width: 360, height: 856 };
    expect(log.width * log.height).toBeGreaterThan((screen.width * screen.height) / 6);
    const kept = legendKeepClear(card, screen, [null, undefined, log], []);
    expect(kept).toEqual([log]);
    // So a card under the log's edge gets its strip beside the log, not on it.
    const size = { width: 366, height: 26 };
    const at = legendRectClear({ ...card, x: 1000 }, size, { x: 0, y: 44, ...screen, height: 856 }, kept)!;
    expect(at.x + at.width).toBeLessThanOrEqual(log.x);
  });

  it("keeps the docked villain panel and the mission card, however large", () => {
    const villain = { x: 900, y: 44, width: 540, height: 856 };
    const mission = { x: 0, y: 44, width: 480, height: 856 };
    expect(legendKeepClear(card, screen, [villain, mission], [])).toEqual([villain, mission]);
    const size = { width: 366, height: 26 };
    const at = legendRectClear(card, size, { x: 0, y: 44, width: 1440, height: 856 }, [villain, mission])!;
    expect(at.x).toBeGreaterThanOrEqual(mission.width);
    expect(at.x + at.width).toBeLessThanOrEqual(villain.x);
  });

  it("drops the ground among the table's pieces, and the card's own rect", () => {
    const ground = { x: 0, y: 44, width: 1440, height: 400 };
    const other = { x: 100, y: 100, width: 70, height: 98 };
    expect(legendKeepClear(card, screen, [], [ground, card, other])).toEqual([other]);
  });
});

describe("legendSpotKeeper", () => {
  const viewport = { x: 0, y: 44, width: 1440, height: 856 };
  const size = { width: 366, height: 26 };
  const card = { x: 613, y: 794, width: 70, height: 98 };
  const box = { x: 400, y: 691, width: 640, height: 99 };

  it("keeps the spot until the strip's size or the rects change", () => {
    const spot = legendSpotKeeper();
    const first = spot(card, size, viewport, [box]);
    expect(spot(card, size, viewport, [{ ...box }])).toBe(first);
    expect(spot(card, { ...size, width: 300 }, viewport, [box])).not.toBe(first);
    const moved = spot(card, size, viewport, [{ ...box, y: box.y - 40 }]);
    expect(moved).not.toEqual(first);
  });
});

describe("glyphOnEdge", () => {
  const button = { x: 100, y: 200, width: 64, height: 30 };

  it("rides the top edge where the words stop short of it", () => {
    expect(glyphOnEdge(button, { cx: 120, width: 20, top: 208 }, 18, 18)).toEqual({ x: 144, y: 201 });
  });

  it("rides higher where the words reach under it", () => {
    const at = glyphOnEdge(button, { cx: 132, width: 56, top: 204 }, 40, 18);
    expect(at.y + 9).toBeLessThanOrEqual(204);
  });
});

describe("glyphsOnCorners", () => {
  const table = { looseCards: true, pictureTiles: true };

  it("is for the phone's arrangement of loose cards, on a phone or a low table", () => {
    for (const formFactor of ["phone", "phoneLandscape"])
      expect(glyphsOnCorners({ ...table, formFactor }), formFactor).toBe(true);
    for (const formFactor of ["tabletLandscape", "desktop"]) {
      expect(glyphsOnCorners({ ...table, lowTable: true, formFactor }), formFactor).toBe(true);
      // The Tablet density lays a taller one out so too, whose buttons have the room.
      expect(glyphsOnCorners({ ...table, formFactor }), formFactor).toBe(false);
    }
    expect(glyphsOnCorners({ ...table, formFactor: "tabletPortrait" })).toBe(false);
    expect(glyphsOnCorners({ looseCards: true, formFactor: "desktop" })).toBe(false);
  });

  it("never touches the Classic table", () => {
    expect(glyphsOnCorners({ formFactor: "phone" })).toBe(false);
  });
});

describe("a phone's corner glyphs", () => {
  const button = { x: 6, y: 612, width: 62, height: 48 };

  it("straddles the button's top edge at its left end, whatever its height", () => {
    for (const height of [10, 17, 20]) {
      const at = glyphOnCorner(button, height);
      expect(at.x).toBe(4);
      expect(at.y + height / 2).toBe(619);
    }
  });

  it("rises above words that start higher, and never leaves the screen", () => {
    expect(glyphOnCorner(button, 18, 614).y + 9).toBe(614);
    expect(glyphOnCorner({ ...button, x: 0, y: 4 }, 18)).toEqual({ x: 0, y: 9 });
  });

  it("ends short of the next button's", () => {
    const next = { ...button, x: button.x + button.width + 5 };
    const end = glyphOnCorner(button, 17).x + cornerGlyphWidth(button);
    expect(end).toBeLessThan(glyphOnCorner(next, 17).x);
  });

  it("lies over the title bar's bottom edge, its right end on its icon's", () => {
    expect(glyphOnBarFoot({ x: 327, y: 5, width: 40, height: 30 }, 40, 26, 14)).toEqual({ x: 341, y: 36 });
  });
});
