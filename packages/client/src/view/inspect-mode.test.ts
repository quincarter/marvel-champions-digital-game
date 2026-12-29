import { describe, expect, test } from "vitest";
import {
  inspectModeOf,
  panelArtAspect,
  rulesPanelMode,
  sheetArtAspect,
  sheetStacked,
  thumbSizeFor,
} from "./inspect-mode.js";

describe("inspectModeOf", () => {
  test("panels for every non-phone size, sheet only for a phone (owner feedback 2026-09-18: tablet should read like D08)", () => {
    expect(inspectModeOf({ width: 1440, height: 900 })).toBe("panels");
    expect(inspectModeOf({ width: 1024, height: 768 })).toBe("panels");
    expect(inspectModeOf({ width: 768, height: 1024 })).toBe("panels");
    expect(inspectModeOf({ width: 412, height: 924 })).toBe("sheet");
    expect(inspectModeOf({ width: 375, height: 667 })).toBe("sheet");
  });
});

describe("the picture box", () => {
  test("only a landscape scan is said to be wider than tall, so an upright card fills the room the words leave", () => {
    expect(panelArtAspect(null)).toBe(1);
    expect(panelArtAspect({ width: 500, height: 700 })).toBe(1);
    expect(panelArtAspect({ width: 800, height: 500 })).toBeCloseTo(0.625);
  });

  test("the thumbnail keeps the portrait box, and a landscape scan gets one only as tall as the card", () => {
    expect(thumbSizeFor(null)).toEqual({ width: 116, height: 164 });
    expect(thumbSizeFor({ width: 500, height: 700 })).toEqual({ width: 116, height: 164 });
    expect(thumbSizeFor({ width: 800, height: 500 })).toEqual({ width: 116, height: 73 });
  });

  test("a stacked sheet follows the scan, a side-by-side one the thumbnail", () => {
    expect(sheetArtAspect({ width: 800, height: 500 }, true)).toBeCloseTo(0.625);
    expect(sheetArtAspect(null, true)).toBeCloseTo(164 / 116);
    expect(sheetArtAspect({ width: 800, height: 500 }, false)).toBeCloseTo(73 / 116);
  });
});

describe("sheetStacked (#358)", () => {
  test("a phone held upright stacks, one held sideways does not", () => {
    expect(sheetStacked({ width: 375, height: 667 })).toBe(true);
    expect(sheetStacked({ width: 667, height: 375 })).toBe(false);
  });

  test('the "sideBySide" setting keeps the older header on a portrait phone', () => {
    expect(sheetStacked({ width: 375, height: 667 }, "sideBySide")).toBe(false);
  });
});

describe("the compact Rules & state panel", () => {
  test("an empty panel is compact beside a choice, and full otherwise", () => {
    expect(rulesPanelMode(0, 0, true)).toBe("compact");
    expect(rulesPanelMode(0, 0, false)).toBe("full");
    expect(rulesPanelMode(1, 0, true)).toBe("full");
    expect(rulesPanelMode(0, 2, true)).toBe("full");
  });
});
