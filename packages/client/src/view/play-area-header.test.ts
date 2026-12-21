import { describe, expect, it } from "vitest";
import { CAPTION_WIDTH, SORT_CHIP_WIDTH, playAreaHeaderLayout, sortChipAt, sortChipShown } from "./play-area-header.js";

// A desktop play area: the zone, and its card row 8px in and 22px down.
const rect = { x: 360, y: 405, width: 1062, height: 280 };
const inner = { x: 368, y: 427, width: 1046, height: 250 };
const base = { rect, inner, compact: false, cards: 19, sortWords: 102, countWords: 60, captionRight: 480 };

describe("playAreaHeaderLayout (#1584)", () => {
  it("puts the Sort button at the row's right end and the count left of it; the header starts at the count", () => {
    const header = playAreaHeaderLayout(base);
    expect(header.sort).toEqual({ x: 1414 - 118, y: 408, width: 118, height: 17 });
    expect(header.countX).toBe(1414 - 118 - 8 - 60);
    expect(header.right).toBe(header.countX);
  });

  it("with no count (a row that fits) the header starts at the Sort button", () => {
    const header = playAreaHeaderLayout({ ...base, countWords: null });
    expect(header.countX).toBeNull();
    expect(header.right).toBe(header.sort!.x);
  });

  it("ends at the card row beside a side column, not the zone", () => {
    // Doctor Strange's Invocation column takes 300px of the zone's right side.
    const narrowed = { ...inner, width: inner.width - 300 };
    const header = playAreaHeaderLayout({ ...base, inner: narrowed, countWords: null });
    expect(header.sort!.x + header.sort!.width).toBe(narrowed.x + narrowed.width);
  });

  it("no Sort button under two cards, in the compact strip, or where it would run into the caption", () => {
    expect(playAreaHeaderLayout({ ...base, cards: 1, countWords: null })).toEqual({
      sort: null,
      countX: null,
      right: inner.x + inner.width,
    });
    expect(playAreaHeaderLayout({ ...base, compact: true, captionRight: null }).sort).toBeNull();
    const tight = { ...inner, width: CAPTION_WIDTH + 8 + 60 };
    expect(playAreaHeaderLayout({ ...base, inner: tight, countWords: null, captionRight: null }).sort).toBeNull();
  });

  it("measures the caption as drawn: a longer one (Spanish, a teammate's) keeps the button off it", () => {
    // A row narrowed to 300px: the button fits past a 112px caption, not past a 200px one.
    const narrowed = { ...inner, width: 300 };
    const at = (captionRight: number) =>
      playAreaHeaderLayout({ ...base, inner: narrowed, countWords: null, captionRight }).sort;
    expect(at(inner.x + 112)).not.toBeNull();
    expect(at(inner.x + 200)).toBeNull();
  });

  it("caps the button's width, and drops the count where it would run into the caption", () => {
    expect(playAreaHeaderLayout({ ...base, sortWords: 400 }).sort!.width).toBe(SORT_CHIP_WIDTH);
    // A caption ending at 1250 leaves the button (from 1296) its room, not the count (from 1228).
    const header = playAreaHeaderLayout({ ...base, captionRight: 1250 });
    expect(header.countX).toBeNull();
    expect(header.right).toBe(header.sort!.x);
  });

  it("draws the Sort button only where an order can change anything", () => {
    expect(sortChipShown(0)).toBe(false);
    expect(sortChipShown(1)).toBe(false);
    expect(sortChipShown(2)).toBe(true);
  });
});

describe("sortChipAt (#1584), the hand's Sort button as well as the play area's", () => {
  it("ends at the row's right, as wide as its words and padding, capped", () => {
    expect(sortChipAt({ right: 1000, y: 5, cards: 6, sortWords: 80, leftLimit: 100 })).toEqual({
      x: 904,
      y: 5,
      width: 96,
      height: 17,
    });
    expect(sortChipAt({ right: 1000, y: 5, cards: 6, sortWords: 400, leftLimit: 100 })?.width).toBe(SORT_CHIP_WIDTH);
  });

  it("is not drawn with fewer than two cards, or where it would come within a gap of the caption", () => {
    expect(sortChipAt({ right: 1000, y: 5, cards: 1, sortWords: 80, leftLimit: 100 })).toBeNull();
    expect(sortChipAt({ right: 300, y: 5, cards: 6, sortWords: 80, leftLimit: 200 })).toBeNull();
    expect(sortChipAt({ right: 300, y: 5, cards: 6, sortWords: 80, leftLimit: 196 })).not.toBeNull();
  });
});
