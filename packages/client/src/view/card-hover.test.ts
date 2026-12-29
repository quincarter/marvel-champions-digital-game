import { describe, expect, test } from "vitest";
import {
  HOVER_MARGIN,
  HOVER_BASE_LONG_SIDE,
  HOVER_MIN_GROWTH,
  fieldClipPath,
  clipHoverRect,
  hoverCardIdAt,
  hoverKeyOfCardId,
  hoverRoomClear,
  hoverSlotOf,
  hoverThroughHost,
  slotOfHoverKey,
  visibleRowRange,
  hoverArea,
  hoverCandidateAt,
  cardRectInRow,
  hoverCardSize,
  hoverPlacement,
  hoverRoomBeside,
  hoverRoomFor,
  hoverSizeOverBand,
  hoverStateLines,
  hoverWorthShowing,
  keepsHoverThroughDraw,
  plainHoverSignature,
  hoverWaitsForArt,
  HOVER_FULL_WAIT_MS,
  HOVER_SCAN_WAIT_MS,
  type HoverGate,
  type PlainHoverInputs,
} from "./card-hover.js";
import type { Rect } from "./layout.js";

describe("hoverWaitsForArt (#1138)", () => {
  const base = { waitingFor: "art:x", scanned: false, missing: false, waitedMs: 0 };

  test("a card whose scan is on its way waits for it instead of opening on the generated face", () => {
    expect(hoverWaitsForArt(base)).toBe(true);
    expect(hoverWaitsForArt({ ...base, waitedMs: HOVER_SCAN_WAIT_MS - 1 })).toBe(true);
  });

  test("a slow scan gives way to the generated face once its wait runs out", () => {
    expect(hoverWaitsForArt({ ...base, waitedMs: HOVER_SCAN_WAIT_MS })).toBe(false);
  });

  test("a card with no scan at all, or nothing to wait for, shows at once", () => {
    expect(hoverWaitsForArt({ ...base, missing: true })).toBe(false);
    expect(hoverWaitsForArt({ ...base, waitingFor: null })).toBe(false);
  });

  test("the full-size copy is waited for a shorter while, the table copy standing ready", () => {
    const full = { ...base, waitingFor: "art:x@full", scanned: true };
    expect(hoverWaitsForArt(full)).toBe(true);
    expect(hoverWaitsForArt({ ...full, waitedMs: HOVER_FULL_WAIT_MS - 1 })).toBe(true);
    expect(hoverWaitsForArt({ ...full, waitedMs: HOVER_FULL_WAIT_MS })).toBe(false);
  });
});

const VIEWPORT: Rect = { x: 0, y: 0, width: 1440, height: 900 };
const GATE: HoverGate = {
  mouse: true,
  scale: "3x",
  overlays: [],
  villainPhaseKey: "VillainPhase",
  dockPanel: null,
  viewport: VIEWPORT,
};

describe("hoverWorthShowing", () => {
  test("a table-sized card gets the popover; one already drawn large (the hero panel) does not", () => {
    expect(hoverWorthShowing({ x: 0, y: 0, width: 120, height: 168 })).toBe(true);
    expect(hoverWorthShowing({ x: 0, y: 0, width: 175, height: 245 })).toBe(false);
  });
});

describe("hoverArea", () => {
  test("the whole viewport with a mouse and nothing over the table", () => {
    expect(hoverArea(GATE)).toEqual(VIEWPORT);
  });

  test.each([
    ["Couch mode at 200% on a 1080p screen", 960, 540],
    ["a tablet-sized window", 820, 1180],
    ["a phone-sized window", 390, 844],
  ])("a mouse gets it in %s; a finger never does", (_name, width, height) => {
    const viewport = { x: 0, y: 0, width, height };
    expect(hoverArea({ ...GATE, viewport })).toEqual(viewport);
    expect(hoverArea({ ...GATE, viewport, mouse: false })).toBeNull();
  });

  test("never for a touch pointer, and never with the setting off", () => {
    expect(hoverArea({ ...GATE, mouse: false })).toBeNull();
    expect(hoverArea({ ...GATE, scale: "off" })).toBeNull();
  });

  test.each(["InspectOverlay", "ChoiceOverlay", "Pause", "HoldOn", "EndTurnConfirm"])("hidden under %s", (key) => {
    expect(hoverArea({ ...GATE, overlays: [key] })).toBeNull();
  });

  test("the villain phase docked beside the table keeps hover, on the table's side of the panel", () => {
    const panel: Rect = { x: 960, y: 44, width: 480, height: 856 };
    const area = hoverArea({ ...GATE, overlays: ["VillainPhase"], dockPanel: panel });
    expect(area).toEqual({ x: 0, y: 0, width: 960, height: 900 });
  });

  test("docked along the foot keeps what is above it", () => {
    const panel: Rect = { x: 0, y: 600, width: 1440, height: 300 };
    expect(hoverArea({ ...GATE, overlays: ["VillainPhase"], dockPanel: panel })).toEqual({ ...VIEWPORT, height: 600 });
  });

  test("a panel across the top (a tablet's band) leaves the room below it, and one that leaves too little hides it", () => {
    const viewport = { x: 0, y: 0, width: 820, height: 1180 };
    const band = (height: number) => ({ x: 12, y: 44, width: 808, height });
    const gate = { ...GATE, viewport, overlays: ["VillainPhase"] };
    expect(hoverArea({ ...gate, dockPanel: band(500) })).toEqual({ x: 0, y: 544, width: 820, height: 636 });
    expect(hoverArea({ ...gate, dockPanel: band(950) })).toBeNull();
  });

  test("the villain phase full screen (not docked) hides it, and so does any other overlay beside it", () => {
    expect(hoverArea({ ...GATE, overlays: ["VillainPhase"], dockPanel: null })).toBeNull();
    const panel: Rect = { x: 960, y: 44, width: 480, height: 856 };
    expect(hoverArea({ ...GATE, overlays: ["VillainPhase", "InspectOverlay"], dockPanel: panel })).toBeNull();
  });
});

describe("hoverSizeOverBand", () => {
  const area = { x: 0, y: 0, width: 960, height: 540 };
  const full = { width: 300, height: 420 };
  /** A band of `length` px of text, wrapped at the card's width in 24px lines. */
  const text =
    (length: number) =>
    (width: number): number =>
      Math.ceil(length / Math.max(1, width - 20)) * 24;

  test("a band that fits leaves the card as it is", () => {
    expect(hoverSizeOverBand(full, text(500), area)).toEqual(full);
  });

  test("a band that wraps taller as the card narrows still ends inside, in the card's shape", () => {
    for (let length = 1000; length <= 1600; length += 100) {
      const size = hoverSizeOverBand(full, text(length), area)!;
      expect(size.height + text(length)(size.width)).toBeLessThanOrEqual(540 - HOVER_MARGIN * 2 + 1);
      expect(size.width / size.height).toBeCloseTo(300 / 420);
      expect(size.height).toBeGreaterThanOrEqual(420 * 0.6);
    }
  });

  test("a band too long for the screen says so, rather than shrinking the card to nothing", () => {
    expect(hoverSizeOverBand(full, text(6000), area)).toBeNull();
  });
});

describe("hoverRoomFor", () => {
  const areas = [
    { x: 0, y: 0, width: 960, height: 540 },
    { x: 0, y: 0, width: 820, height: 1180 },
    { x: 0, y: 0, width: 1180, height: 820 },
  ];
  const overlap = (a: Rect, b: Rect) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  test("the popover is inside the screen, off the card and larger than it, wherever the card is", () => {
    for (const area of areas)
      for (const [width, height, aspect] of [
        [70, 98, 5 / 7],
        [98, 70, 7 / 5],
        [100, 140, 5 / 7],
      ] as const)
        for (let x = 0; x <= area.width - width; x += 45)
          for (let y = 0; y <= area.height - height; y += 45) {
            const card = { x, y, width, height };
            const room = hoverRoomFor(area, area, card)!;
            const size = hoverCardSize(card, aspect, "3x", room);
            const at = hoverPlacement({ x: x + width / 2, y: y + height / 2 }, size, room);
            expect(overlap({ ...at, ...size }, card)).toBe(false);
            expect(at.x).toBeGreaterThanOrEqual(0);
            expect(at.y).toBeGreaterThanOrEqual(0);
            expect(at.x + size.width).toBeLessThanOrEqual(area.width);
            expect(at.y + size.height).toBeLessThanOrEqual(area.height);
            expect(size.height).toBeGreaterThanOrEqual(height * HOVER_MIN_GROWTH - 0.01);
          }
  });

  test("a wide hero panel's upright card goes beside it on a short screen, where it is drawn largest", () => {
    const area = { x: 0, y: 0, width: 960, height: 540 };
    const panel = { x: 22, y: 66, width: 261, height: 118 };
    expect(hoverRoomFor(area, area, panel)).toEqual({ x: 283, y: 0, width: 677, height: 540 });
  });

  test("a picture that fills most of a small window keeps the whole area", () => {
    const area = { x: 0, y: 0, width: 390, height: 844 };
    expect(hoverRoomFor(area, area, { x: 20, y: 200, width: 350, height: 490 })).toBe(area);
  });
});

describe("hoverRoomFor, by screen and shape", () => {
  const card = { x: 500, y: 300, width: 100, height: 140 };

  test("a desktop's screen keeps the whole area, one pixel narrower goes beside the card", () => {
    const area = { x: 0, y: 0, width: 1280, height: 800 };
    expect(hoverRoomFor(area, area, card)).toBe(area);
    const narrow = { ...area, width: 1279 };
    expect(hoverRoomFor(narrow, narrow, card)).toEqual({ ...narrow, x: 600, width: 679 });
  });

  test("a sideways card in a wide row is placed by the card's shape, not the row's", () => {
    const area = { x: 0, y: 0, width: 960, height: 540 };
    const row = { x: 300, y: 60, width: 360, height: 70 };
    expect(hoverRoomFor(area, area, row, { ...row, width: 98 })).toEqual({ x: 0, y: 130, width: 960, height: 410 });
  });

  test("no room to draw it any larger: none", () => {
    const area = { x: 0, y: 854, width: 820, height: 200 };
    expect(hoverRoomFor({ width: 820, height: 1180 }, area, { x: 100, y: 854, width: 143, height: 200 })).toBeNull();
  });
});

describe("hoverRoomBeside", () => {
  test("the whole area beside a sheet that does not reach into it", () => {
    expect(hoverRoomBeside(VIEWPORT, { x: VIEWPORT.width, y: 0, width: 400, height: 900 })).toEqual(VIEWPORT);
  });

  test("a card hovered above a sheet docked in the right-hand column opens left of the sheet, clear of it (#1687)", () => {
    const sheet: Rect = { x: 940, y: 400, width: 480, height: 480 };
    const room = hoverRoomBeside(VIEWPORT, sheet);
    expect(room).toEqual({ ...VIEWPORT, width: 940 });
    const card: Rect = { x: 940, y: 200, width: 480, height: 180 };
    const size = hoverCardSize(card, 168 / 120, "2.5x", room);
    for (const x of [950, 1180, 1410]) {
      const at = hoverPlacement({ x, y: 290 }, size, room);
      expect(at.x).toBeGreaterThanOrEqual(HOVER_MARGIN);
      expect(at.x + size.width).toBeLessThanOrEqual(sheet.x - HOVER_MARGIN + 0.001);
    }
  });

  test.each<[string, Rect, Rect]>([
    ["the bottom", { x: 0, y: 600, width: 1440, height: 300 }, { ...VIEWPORT, height: 600 }],
    ["the left", { x: 0, y: 0, width: 480, height: 900 }, { ...VIEWPORT, x: 480, width: 960 }],
    ["the top, short of both sides", { x: 360, y: 44, width: 720, height: 56 }, { ...VIEWPORT, y: 100, height: 800 }],
  ])("a sheet along %s leaves the room on its far side", (_, sheet, room) => {
    expect(hoverRoomBeside(VIEWPORT, sheet)).toEqual(room);
  });

  test("a sheet over everything leaves no side: the area stands", () => {
    expect(hoverRoomBeside(VIEWPORT, VIEWPORT)).toEqual(VIEWPORT);
  });
});

describe("hoverCandidateAt", () => {
  const card: Rect = { x: 100, y: 100, width: 120, height: 168 };
  const chip: Rect = { x: 110, y: 110, width: 40, height: 20 };
  const rects = new Map<string, Rect>([
    ["card", card],
    ["chip", chip],
  ]);

  test("the card whose own tap target is the topmost thing at the point", () => {
    expect(hoverCandidateAt(115, 115, rects, card)).toBe("card");
    expect(hoverCandidateAt(115, 115, rects, chip)).toBe("chip");
  });

  test("nothing interactive there, or something else drawn on top, is no hover", () => {
    expect(hoverCandidateAt(115, 115, rects, null)).toBeNull();
    expect(hoverCandidateAt(115, 115, rects, { x: 90, y: 90, width: 400, height: 40 })).toBeNull();
  });

  test("a point outside every rect is none", () => {
    expect(hoverCandidateAt(500, 500, rects, card)).toBeNull();
  });
});

describe("hoverCardSize", () => {
  const area = VIEWPORT;

  test("a card in a wide row comes up at the setting's size, not 1.5x the row", () => {
    const row: Rect = { x: 0, y: 0, width: 830, height: 180 };
    const landscape = 7 / 5;
    expect(hoverCardSize(row, landscape, "2.5x", area).width).toBeGreaterThan(HOVER_BASE_LONG_SIDE * 2.5);
    expect(cardRectInRow(row, 244)).toEqual({ x: 0, y: 0, width: 244, height: 174 });
    expect(hoverCardSize(cardRectInRow(row, 244), landscape, "2.5x", area).width).toBeCloseTo(
      HOVER_BASE_LONG_SIDE * 2.5,
    );
  });

  test("a row with no card drawn stays a real size while its scan loads", () => {
    const size = hoverCardSize(cardRectInRow({ x: 0, y: 0, width: 160, height: 80 }, 0), null, "2.5x", area);
    expect(size.width).toBeCloseTo(HOVER_BASE_LONG_SIDE * 2.5);
    expect(Number.isFinite(size.height)).toBe(true);
  });

  const handCard: Rect = { x: 0, y: 0, width: 120, height: 168 };
  const heroPanel: Rect = { x: 0, y: 0, width: 175, height: 245 };
  const chip: Rect = { x: 0, y: 0, width: 30, height: 42 };

  test("every small portrait card comes up at the same size, the base long side times the setting", () => {
    for (const rect of [handCard, heroPanel, chip]) {
      const size = hoverCardSize(rect, 120 / 168, "2.5x", area);
      expect(size.height).toBeCloseTo(HOVER_BASE_LONG_SIDE * 2.5);
      expect(size.width / size.height).toBeCloseTo(120 / 168);
    }
    expect(hoverCardSize(handCard, 120 / 168, "2x", area).height).toBeCloseTo(HOVER_BASE_LONG_SIDE * 2);
    expect(hoverCardSize(handCard, 120 / 168, "4x", area).height).toBeCloseTo(
      Math.min(HOVER_BASE_LONG_SIDE * 4, area.height - HOVER_MARGIN * 2),
    );
  });

  test("a sideways card's long side is its width", () => {
    const scheme: Rect = { x: 0, y: 0, width: 168, height: 120 };
    const size = hoverCardSize(scheme, 168 / 120, "2x", area);
    expect(size.width).toBeCloseTo(HOVER_BASE_LONG_SIDE * 2);
    expect(size.height).toBeCloseTo(120 * 2);
  });

  test("a card drawn as big as the setting's size still comes up larger, at least 1.5x its drawn size", () => {
    // A deck builder cell on a 2560px window, and the hero panel at the smallest setting.
    const bigCell: Rect = { x: 0, y: 0, width: 200, height: 280 };
    const size = hoverCardSize(bigCell, 120 / 168, "1.5x", area);
    expect(size.height).toBeCloseTo(280 * HOVER_MIN_GROWTH);
    expect(size.width / size.height).toBeCloseTo(120 / 168);
    expect(hoverCardSize(heroPanel, 120 / 168, "1.5x", area).height).toBeCloseTo(245 * HOVER_MIN_GROWTH);
    // A bigger setting still wins when it is the larger of the two.
    expect(hoverCardSize(bigCell, 120 / 168, "3x", area).height).toBeCloseTo(HOVER_BASE_LONG_SIDE * 3);
  });

  test("a sideways card drawn large grows by its width", () => {
    const scheme: Rect = { x: 0, y: 0, width: 400, height: 286 };
    expect(hoverCardSize(scheme, 168 / 120, "1.5x", area).width).toBeCloseTo(400 * HOVER_MIN_GROWTH);
  });

  test("the growth is capped to the area", () => {
    const huge: Rect = { x: 0, y: 0, width: 500, height: 700 };
    const size = hoverCardSize(huge, 120 / 168, "2x", area);
    expect(size.height).toBeCloseTo(area.height - HOVER_MARGIN * 2);
  });

  test("never larger than the area, aspect kept", () => {
    const small: Rect = { x: 0, y: 0, width: 800, height: 500 };
    const size = hoverCardSize(handCard, 120 / 168, "4x", small);
    expect(size.height).toBeLessThanOrEqual(500 - HOVER_MARGIN * 2 + 0.001);
    expect(size.width).toBeLessThanOrEqual(800 - HOVER_MARGIN * 2 + 0.001);
    expect(size.width / size.height).toBeCloseTo(120 / 168);
  });
});

describe("hoverPlacement", () => {
  const size = { width: 360, height: 504 };

  test("beside the pointer on the right, centered on it, clear of it", () => {
    const at = hoverPlacement({ x: 400, y: 450 }, size, VIEWPORT);
    expect(at.x).toBeGreaterThan(400);
    expect(at.y).toBeCloseTo(450 - 252);
  });

  test("flips to the left of the pointer at the right edge", () => {
    const at = hoverPlacement({ x: 1300, y: 450 }, size, VIEWPORT);
    expect(at.x + size.width).toBeLessThan(1300);
  });

  test("clamps at the top and bottom", () => {
    expect(hoverPlacement({ x: 400, y: 10 }, size, VIEWPORT).y).toBe(HOVER_MARGIN);
    expect(hoverPlacement({ x: 400, y: 890 }, size, VIEWPORT).y).toBe(900 - HOVER_MARGIN - size.height);
  });

  test("never leaves the area wherever the pointer is", () => {
    const area: Rect = { x: 0, y: 44, width: 960, height: 856 };
    for (let x = 0; x <= 960; x += 80) {
      for (let y = 44; y <= 900; y += 80) {
        const at = hoverPlacement({ x, y }, size, area);
        expect(at.x).toBeGreaterThanOrEqual(area.x + HOVER_MARGIN);
        expect(at.y).toBeGreaterThanOrEqual(area.y + HOVER_MARGIN);
        expect(at.x + size.width).toBeLessThanOrEqual(area.x + area.width - HOVER_MARGIN + 0.001);
        expect(at.y + size.height).toBeLessThanOrEqual(area.y + area.height - HOVER_MARGIN + 0.001);
      }
    }
  });
});

describe("hoverStateLines", () => {
  const NONE = {
    exhausted: false,
    damageNote: null,
    damage: 0,
    threatNote: null,
    threat: 0,
    counterNote: null,
    statuses: { stunned: 0, confused: 0, tough: 0 },
    attachments: 0,
  };

  test("a plain card says nothing", () => {
    expect(hoverStateLines(NONE)).toEqual([]);
  });

  test("names every state in words", () => {
    expect(
      hoverStateLines({
        ...NONE,
        exhausted: true,
        damage: 3,
        threat: 2,
        counterNote: "1 infamy counter",
        statuses: { stunned: 1, confused: 2, tough: 0 },
        attachments: 2,
      }),
    ).toEqual(["Exhausted", "3 damage", "2 threat", "1 infamy counter", "Stunned", "Confused ×2", "2 attached"]);
  });

  test("the engine's own damage and threat sentences win over the bare count", () => {
    expect(
      hoverStateLines({ ...NONE, damage: 3, damageNote: "3/5 damage", threat: 2, threatNote: "2 threat here" }),
    ).toEqual(["3/5 damage", "2 threat here"]);
  });
});

describe("plain-card hover keys", () => {
  test("a slot key round-trips and never reads as an instance key", () => {
    const slot = hoverSlotOf("01001a", "row3");
    expect(slotOfHoverKey(hoverKeyOfCardId(slot))).toBe(slot);
    expect(slotOfHoverKey("instance-12")).toBeNull();
  });

  test("the same card in two places is two slots", () => {
    expect(hoverSlotOf("01001a", "row1")).not.toBe(hoverSlotOf("01001a", "row2"));
  });
});

describe("clipHoverRect", () => {
  const view: Rect = { x: 100, y: 100, width: 300, height: 200 };

  test("keeps only the part inside the list's window", () => {
    expect(clipHoverRect({ x: 120, y: 80, width: 100, height: 60 }, view)).toEqual({
      x: 120,
      y: 100,
      width: 100,
      height: 40,
    });
  });

  test("a card scrolled out of the window, above or below, has no rect", () => {
    expect(clipHoverRect({ x: 120, y: 20, width: 100, height: 60 }, view)).toBeNull();
    expect(clipHoverRect({ x: 120, y: 300, width: 100, height: 60 }, view)).toBeNull();
    expect(clipHoverRect({ x: 120, y: 60, width: 100, height: 40 }, view)).toBeNull();
  });
});

describe("visibleRowRange", () => {
  test("rows with any pixel in the view", () => {
    expect(visibleRowRange(0, 100, 250, 20)).toEqual({ start: 0, end: 3 });
    expect(visibleRowRange(150, 100, 250, 20)).toEqual({ start: 1, end: 4 });
  });

  test("clamps to the list and survives an empty one", () => {
    expect(visibleRowRange(1900, 100, 250, 20)).toEqual({ start: 19, end: 20 });
    expect(visibleRowRange(0, 100, 250, 0)).toEqual({ start: 0, end: 0 });
    expect(visibleRowRange(0, 0, 250, 5)).toEqual({ start: 0, end: 0 });
  });
});

describe("hoverThroughHost", () => {
  const card: Rect = { x: 50, y: 50, width: 60, height: 80 };

  test("nothing interactive under the pointer is fine", () => {
    expect(hoverThroughHost(card, null)).toBe(true);
  });

  test("a host holding the whole card is fine; a button over part of it is not", () => {
    expect(hoverThroughHost(card, { x: 0, y: 40, width: 400, height: 100 })).toBe(true);
    expect(hoverThroughHost(card, { x: 100, y: 60, width: 40, height: 30 })).toBe(false);
  });
});

describe("hoverCardIdAt", () => {
  const cell: Rect = { x: 10, y: 10, width: 100, height: 140 };
  const cards = new Map([["a@1", { ...cell, cardId: "a", through: true }]]);

  test("a through card opens over no zone and under a zone that holds it", () => {
    expect(hoverCardIdAt(50, 50, cards, null)).toBe("a@1");
    expect(hoverCardIdAt(50, 50, cards, { x: 0, y: 0, width: 400, height: 400 })).toBe("a@1");
  });

  test("not under a button that covers part of it, nor outside the card", () => {
    expect(hoverCardIdAt(50, 50, cards, { x: 40, y: 40, width: 30, height: 30 })).toBeNull();
    expect(hoverCardIdAt(300, 50, cards, null)).toBeNull();
  });

  test("a card that is its own tap target follows the shape rule", () => {
    const own = new Map([["b@1", { ...cell, cardId: "b" }]]);
    expect(hoverCardIdAt(50, 50, own, null)).toBeNull();
    expect(hoverCardIdAt(50, 50, own, cell)).toBe("b@1");
  });
});

describe("fieldClipPath", () => {
  const field: Rect = { x: 0, y: 100, width: 1000, height: 40 };

  test("nothing to cut when the popover misses the field or is gone", () => {
    expect(fieldClipPath(field, null)).toBe("");
    expect(fieldClipPath(field, { x: 0, y: 200, width: 300, height: 400 })).toBe("");
  });

  test("cuts the popover's part of the field out, in percent of the field", () => {
    const clip = fieldClipPath(field, { x: 400, y: 50, width: 200, height: 300 });
    expect(clip).toBe(
      "polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, 40% 0%, 60% 0%, 60% 100%, 40% 100%, 40% 0%, 0% 0%)",
    );
  });

  test("a popover over part of the field's height cuts only that part", () => {
    expect(fieldClipPath(field, { x: 900, y: 120, width: 300, height: 300 })).toContain("90% 50%, 100% 50%");
  });
});

describe("keepsHoverThroughDraw (#1110)", () => {
  const inputs: PlainHoverInputs = {
    cardId: "01094",
    face: { kind: "villain" },
    art: { key: "card-art/01094", url: "/card-art/01094.webp" },
    artKey: "card-art/01094",
    aspect: 0.716,
    record: 1,
    language: "en",
    onScreen: { width: 120, height: 168 },
    area: { width: 1440, height: 900 },
    scale: "2x",
  };
  const key = hoverKeyOfCardId(hoverSlotOf("01094", "panel"));
  const base = {
    alive: true,
    shownKey: key,
    candidateKey: key,
    shownSignature: plainHoverSignature(inputs),
    signatureNow: plainHoverSignature(inputs),
  };
  const now = (change: Partial<PlainHoverInputs>): string => plainHoverSignature({ ...inputs, ...change });

  test("keeps a plain card's popover the redraw left in place while the pointer stays on the same picture", () => {
    expect(keepsHoverThroughDraw(base)).toBe(true);
    // Sub-pixel layout jitter is the same picture.
    expect(keepsHoverThroughDraw({ ...base, signatureNow: now({ onScreen: { width: 120.3, height: 167.8 } }) })).toBe(
      true,
    );
  });

  test("rebuilds when the draw destroyed it, or the pointer is on another card or none", () => {
    expect(keepsHoverThroughDraw({ ...base, alive: false })).toBe(false);
    expect(keepsHoverThroughDraw({ ...base, candidateKey: hoverKeyOfCardId("01097@panel") })).toBe(false);
    expect(keepsHoverThroughDraw({ ...base, candidateKey: null })).toBe(false);
    expect(keepsHoverThroughDraw({ ...base, signatureNow: null })).toBe(false);
  });

  test.each<[string, Partial<PlainHoverInputs>]>([
    ["another face", { face: { kind: "villain", stage: 2 } }],
    ["another art source (a promo, a pack's art)", { art: { key: "pack-art/x/01094", url: "blob:1" } }],
    ["another texture drawn", { artKey: "card-art/01094@full" }],
    ["the scan arriving", { artKey: null, aspect: null }],
    ["a replaced card record (a pack installed or updated)", { record: 2 }],
    ["another card language", { language: "es" }],
    ["a resized picture", { onScreen: { width: 200, height: 280 } }],
    ["a resized hover area", { area: { width: 1024, height: 768 } }],
    ["another Card hover size", { scale: "1.5x" }],
  ])("rebuilds on %s", (_name, change) => {
    expect(keepsHoverThroughDraw({ ...base, signatureNow: now(change) })).toBe(false);
  });

  test("always rebuilds a card in play, whose popover shows live state", () => {
    expect(
      keepsHoverThroughDraw({
        ...base,
        shownKey: "inst-7",
        candidateKey: "inst-7",
        shownSignature: null,
        signatureNow: null,
      }),
    ).toBe(false);
  });
});

describe("hoverRoomClear", () => {
  const area = { x: 0, y: 0, width: 1440, height: 900 };
  const wanted = { width: 420, height: 588 };
  const target = { x: 600, y: 200, width: 140, height: 200 };
  const covers = (a: Rect, b: Rect): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  test("finds room for the large card off every card being aimed at", () => {
    const avoid = [target, { x: 760, y: 200, width: 140, height: 200 }];
    const room = hoverRoomClear(area, avoid, wanted, target)!;
    expect(room.width).toBeGreaterThanOrEqual(wanted.width);
    for (const rect of avoid) expect(covers(room, rect)).toBe(false);
  });

  test("takes the room beside the card pointed at", () => {
    const near = { x: 1200, y: 300, width: 140, height: 200 };
    const room = hoverRoomClear(area, [near], wanted, near)!;
    expect(near.x - (room.x + room.width)).toBeLessThan(40);
  });

  test("gives up where the clear room would shrink the card too far to read", () => {
    const wall = { x: 150, y: 150, width: 1140, height: 600 };
    expect(hoverRoomClear(area, [wall], wanted, target)).toBeNull();
  });
});
