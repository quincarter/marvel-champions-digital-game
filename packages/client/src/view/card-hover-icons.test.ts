import { describe, expect, it } from "vitest";
import type { CardIconEntry } from "./card-icons.js";
import {
  HOVER_ICON_GAP,
  HOVER_ICON_PAD,
  hoverIconLineOffsets,
  hoverIconLines,
  hoverIconsBlockHeight,
} from "./card-hover-icons.js";

const entry = (over: Partial<CardIconEntry> = {}): CardIconEntry => ({
  kind: "boost",
  glyph: "B",
  glossaryId: "boostIcon",
  name: "Boost icon",
  label: "Boost icon ×2",
  definition: "",
  cite: "",
  count: 2,
  appliesNow: true,
  note: "Counts now: adds.",
  ...over,
});

describe("hoverIconLines", () => {
  it("shows nothing for a card with no icons", () => {
    expect(hoverIconLines([])).toEqual([]);
  });
  it("joins the label and note, and marks a line that doesn't count", () => {
    const lines = hoverIconLines([entry(), entry({ appliesNow: false, note: null, label: "Hazard icon" })]);
    expect(lines).toEqual([
      { glyph: "B", text: "Boost icon ×2. Counts now: adds.", appliesNow: true },
      { glyph: "B", text: "Hazard icon", appliesNow: false },
    ]);
  });
  it("treats no game (appliesNow null) as a plain line", () => {
    expect(hoverIconLines([entry({ appliesNow: null })])[0]!.appliesNow).toBe(true);
  });
  it("keeps three icons whole and folds the rest into one more line", () => {
    expect(hoverIconLines([entry(), entry(), entry()])).toHaveLength(3);
    const lines = hoverIconLines([entry(), entry(), entry(), entry(), entry()]);
    expect(lines).toHaveLength(4);
    expect(lines[3]).toEqual({ glyph: null, text: "and 2 more: Inspect for all", appliesNow: true });
  });
});

describe("block math", () => {
  it("is 0 for no lines and pads otherwise", () => {
    expect(hoverIconsBlockHeight([])).toBe(0);
    expect(hoverIconsBlockHeight([20, 40])).toBe(60 + HOVER_ICON_GAP + HOVER_ICON_PAD * 2);
  });
  it("offsets each line below the last", () => {
    expect(hoverIconLineOffsets([20, 40, 10])).toEqual([
      HOVER_ICON_PAD,
      HOVER_ICON_PAD + 20 + HOVER_ICON_GAP,
      HOVER_ICON_PAD + 60 + HOVER_ICON_GAP * 2,
    ]);
  });
});
