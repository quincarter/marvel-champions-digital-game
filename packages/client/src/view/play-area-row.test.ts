/**
 * The play area's row (issue #119): cards keep a readable size and the row scrolls, where it used to shrink thirteen
 * cards to slivers their own ability strips covered.
 */

import { describe, expect, test, vi } from "vitest";
import type { InstanceId } from "@mc/engine";
import { CARD_ASPECT, type Rect } from "./layout.js";
import {
  FORM_ROW_HEADER,
  PLAY_AREA_GAP,
  formStackLayout,
  formColumnWidth,
  PlayAreaScroll,
  playAreaRow,
  readyOutOfView,
  readyOutOfViewText,
  separateColumnWidth,
  separatePileBoxes,
  separateRowHeight,
  sliceWithin,
} from "./play-area-row.js";

/** Roughly the long table's play area at 1920×1280 with one player. */
const AREA: Rect = { x: 500, y: 700, width: 1000, height: 240 };
const ids = (count: number): InstanceId[] => Array.from({ length: count }, (_unused, at) => `card-${at}` as InstanceId);

describe("playAreaRow", () => {
  test("a few cards sit at the zone's full height, centered, and nothing scrolls", () => {
    const row = playAreaRow(AREA, 3);
    expect(row.scrolls).toBe(false);
    expect(row.slots.every((slot) => slot.height === AREA.height)).toBe(true);
    const rowWidth = row.slots.at(-1)!.x + row.slots.at(-1)!.width - row.slots[0]!.x;
    expect(row.slots[0]!.x - AREA.x).toBeCloseTo((AREA.width - rowWidth) / 2);
  });

  test("a row that is getting full shrinks its cards a little before it scrolls", () => {
    const row = playAreaRow(AREA, 7);
    expect(row.scrolls).toBe(false);
    expect(row.slots[0]!.height).toBeLessThan(AREA.height);
    expect(row.slots[0]!.height).toBeGreaterThanOrEqual(AREA.height * 0.7);
  });

  test("thirteen cards keep 70% of the zone's height, never overlap, and the row scrolls", () => {
    const row = playAreaRow(AREA, 13);
    expect(row.scrolls).toBe(true);
    expect(row.slots).toHaveLength(13);
    for (const slot of row.slots) {
      expect(slot.height).toBeCloseTo(AREA.height * 0.7);
      expect(slot.width).toBeCloseTo(AREA.height * 0.7 * CARD_ASPECT);
    }
    expect(row.slots[0]!.x).toBe(AREA.x);
    for (let at = 1; at < row.slots.length; at++) {
      expect(row.slots[at]!.x - row.slots[at - 1]!.x).toBeCloseTo(row.slots[0]!.width + PLAY_AREA_GAP);
    }
    expect(row.slots.at(-1)!.x + row.slots.at(-1)!.width).toBeGreaterThan(AREA.x + AREA.width);
  });

  test("a short zone keeps its cards at least 120px tall, or its own height when it has less", () => {
    expect(playAreaRow({ ...AREA, height: 150 }, 20).slots[0]!.height).toBe(120);
    expect(playAreaRow({ ...AREA, height: 90 }, 20).slots[0]!.height).toBe(90);
  });

  test("above Fit to screen a crowded row keeps the zone's full height and scrolls, never smaller cards than Fit to screen", () => {
    const standard = playAreaRow({ ...AREA, height: 200, width: 700 }, 5);
    const large = playAreaRow({ ...AREA, height: 300, width: 700 }, 5, 1.5);
    expect(large.slots[0]!.height).toBe(300);
    expect(large.slots[0]!.height).toBeGreaterThanOrEqual(standard.slots[0]!.height);
    expect(large.scrolls).toBe(true);
  });

  test("no cards, no slots", () => {
    expect(playAreaRow(AREA, 0)).toEqual({ slots: [], scrolls: false });
  });
});

describe("sliceWithin", () => {
  test("a card cut by the zone's edge keeps only the part inside, and one wholly outside has none", () => {
    expect(sliceWithin({ x: 480, y: 0, width: 100, height: 10 }, AREA)).toEqual({
      x: 500,
      y: 0,
      width: 80,
      height: 10,
    });
    expect(sliceWithin({ x: 1450, y: 0, width: 100, height: 10 }, AREA)).toEqual({
      x: 1450,
      y: 0,
      width: 50,
      height: 10,
    });
    expect(sliceWithin({ x: 300, y: 0, width: 100, height: 10 }, AREA)).toBeNull();
    expect(sliceWithin({ x: 1500, y: 0, width: 100, height: 10 }, AREA)).toBeNull();
  });
});

describe("PlayAreaScroll", () => {
  const settle = (
    scroll: PlayAreaScroll,
    count: number,
    focused: InstanceId | null = null,
    targets: readonly InstanceId[] | null = null,
  ) => {
    const row = playAreaRow(AREA, count);
    scroll.settle(AREA, ids(count), row.slots, focused, targets);
    return row;
  };

  test("the stick moves only the row the focused card is in, and every row with focus on none", () => {
    const upper = new PlayAreaScroll(() => {});
    settle(upper, 13);
    const lower = upper.aside();
    const row = playAreaRow(AREA, 13);
    const theirs = ids(13).map((at) => `lower-${at}` as InstanceId);
    lower.settle(AREA, theirs, row.slots, null, null);

    upper.padScroll(40, theirs[2]!);
    expect([upper.row.scrollX, lower.row.scrollX]).toEqual([0, 40]);
    upper.padScroll(25, ids(13)[0]!);
    expect([upper.row.scrollX, lower.row.scrollX]).toEqual([25, 40]);
    upper.padScroll(10, null);
    expect([upper.row.scrollX, lower.row.scrollX]).toEqual([35, 50]);
  });

  test("tells a card a swipe would move from one in a row that fits, beside one that does not", () => {
    const upper = new PlayAreaScroll(() => {});
    settle(upper, 13);
    const theirs = ids(3).map((at) => `lower-${at}` as InstanceId);
    upper.aside().settle(AREA, theirs, playAreaRow(AREA, 3).slots, null, null);
    expect(upper.scrolls(ids(13)[0]!)).toBe(true);
    expect(upper.scrolls(theirs[0]!)).toBe(false);
    expect(upper.scrolls("elsewhere" as InstanceId)).toBe(false);
  });

  test("a resumed game opens at the start of the row, and a row that fits cannot scroll", () => {
    const scroll = new PlayAreaScroll(() => {});
    settle(scroll, 13);
    expect(scroll.row.canScroll).toBe(true);
    expect(scroll.row.scrollX).toBe(0);
    settle(scroll, 3);
    expect(scroll.row.canScroll).toBe(false);
    expect(scroll.row.scrollX).toBe(0);
  });

  test("a card that just entered play off the right edge is brought into view, without a redraw of its own", () => {
    const redraw = vi.fn();
    const scroll = new PlayAreaScroll(redraw);
    settle(scroll, 12);
    const row = settle(scroll, 13);
    const last = row.slots.at(-1)!;
    expect(last.x + last.width - scroll.row.scrollX).toBeCloseTo(AREA.x + AREA.width);
    expect(redraw).not.toHaveBeenCalled();
  });

  test("revealCard scrolls a card that is off screen into view, and knows which cards are in the row", () => {
    const redraw = vi.fn();
    const scroll = new PlayAreaScroll(redraw);
    const row = settle(scroll, 13);
    expect(scroll.has(ids(13)[12]!)).toBe(true);
    expect(scroll.has("elsewhere" as InstanceId)).toBe(false);
    expect(scroll.revealCard(ids(13)[12]!)).toBe(true);
    const last = row.slots[12]!;
    expect(last.x + last.width - scroll.row.scrollX).toBeCloseTo(AREA.x + AREA.width);
    expect(redraw).toHaveBeenCalled();
    expect(scroll.revealCard("elsewhere" as InstanceId)).toBe(false);
  });

  test("neighbor names the card beside one in the row, scrolled into view or not, and none past either end", () => {
    const scroll = new PlayAreaScroll(() => {});
    settle(scroll, 13);
    const [first, second] = ids(13);
    expect(scroll.neighbor(first!, 1)).toBe(second);
    expect(scroll.neighbor(second!, -1)).toBe(first);
    expect(scroll.neighbor(ids(13)[11]!, 1)).toBe(ids(13)[12]);
    expect(scroll.neighbor(first!, -1)).toBeNull();
    expect(scroll.neighbor(ids(13)[12]!, 1)).toBeNull();
    expect(scroll.neighbor("elsewhere" as InstanceId, 1)).toBeNull();
  });

  test("a card's own place lies on the row, also scrolled, and a tile of it by the hand does not", () => {
    const scroll = new PlayAreaScroll(() => {});
    const slot = settle(scroll, 13).slots[3]!;
    const card = ids(13)[3]!;
    expect(scroll.lies(card, { ...slot, x: slot.x - 200 })).toBe(true);
    expect(scroll.lies(card, { ...slot, y: slot.y + slot.height })).toBe(false);
    expect(scroll.lies("elsewhere" as InstanceId, slot)).toBe(false);
  });

  test("a wheel scroll is kept by the next redraw of the same cards", () => {
    const scroll = new PlayAreaScroll(() => {});
    settle(scroll, 13);
    scroll.row.scrollBy(200);
    settle(scroll, 13);
    expect(scroll.row.scrollX).toBe(200);
  });

  test("keyboard focus moving onto a card off screen scrolls to it", () => {
    const scroll = new PlayAreaScroll(() => {});
    const row = settle(scroll, 13);
    settle(scroll, 13, ids(13)[12]!);
    expect(scroll.row.scrollX).toBeCloseTo(row.slots[12]!.x + row.slots[12]!.width - (AREA.x + AREA.width));
    // Back to the first card.
    settle(scroll, 13, ids(13)[0]!);
    expect(scroll.row.scrollX).toBe(0);
  });

  test("focus noted while the row fitted does not pull it back off a card that then enters play", () => {
    let fits = 1;
    while (!playAreaRow(AREA, fits + 1).scrolls) fits++;
    const scroll = new PlayAreaScroll(() => {});
    const first = ids(fits)[0]!;
    // As the board drives a row that fits: no focus for the draw, then told where it is, here or after a ring step.
    settle(scroll, fits);
    scroll.noteFocus(first);
    const row = settle(scroll, fits + 1, first);
    const last = row.slots.at(-1)!;
    expect(last.x + last.width - scroll.row.scrollX).toBeCloseTo(AREA.x + AREA.width);
  });

  test("a target prompt scrolls to its first target only when none of them is on screen", () => {
    const scroll = new PlayAreaScroll(() => {});
    settle(scroll, 13, null, [ids(13)[1]!, ids(13)[12]!]);
    expect(scroll.row.scrollX).toBe(0);
    settle(scroll, 13, null, null);
    settle(scroll, 13, null, [ids(13)[11]!, ids(13)[12]!]);
    expect(scroll.row.scrollX).toBeGreaterThan(0);
  });

  test("the wheel scrolls the row only while the pointer is over it", () => {
    const scroll = new PlayAreaScroll(() => {});
    settle(scroll, 13);
    scroll.row.onWheel({ x: 100, y: 800 }, [], 0, 120); // over the identity panel, left of the play area
    expect(scroll.row.scrollX).toBe(0);
    scroll.row.onWheel({ x: 900, y: 100 }, [], 0, 120); // above it
    expect(scroll.row.scrollX).toBe(0);
    scroll.row.onWheel({ x: 900, y: 800 }, [], 0, 120);
    expect(scroll.row.scrollX).toBe(120);
  });

  test("a draw that leaves the row off the table stops a flick and forgets the strip it drew (#1310)", () => {
    const redraw = vi.fn();
    const scroll = new PlayAreaScroll(redraw);
    scroll.beginDraw();
    settle(scroll, 13);
    const apply = vi.fn();
    scroll.row.attach(apply);
    scroll.endDraw();
    scroll.row.drag.onDragEnd(-2);
    scroll.row.tick(16);
    expect(apply).toHaveBeenCalled();

    // The phone switches tab mid-flick: the next draw never lays the row out.
    scroll.beginDraw();
    scroll.endDraw();
    apply.mockClear();
    redraw.mockClear();
    const before = scroll.row.scrollX;
    for (let frame = 0; frame < 30; frame++) scroll.row.tick(16);
    expect(apply).not.toHaveBeenCalled();
    expect(redraw).not.toHaveBeenCalled();
    expect(scroll.row.scrollX).toBe(before);
    expect(scroll.has(ids(13)[12]!)).toBe(false);
    expect(scroll.neighbor(ids(13)[0]!, 1)).toBeNull();
    expect(scroll.revealCard(ids(13)[12]!)).toBe(false);

    // Back on its tab, the row is measured again where it was left.
    scroll.beginDraw();
    settle(scroll, 13);
    scroll.endDraw();
    expect(scroll.has(ids(13)[12]!)).toBe(true);
    expect(scroll.row.scrollX).toBe(before);
  });

  test("a draw that lays the row out keeps a flick coasting", () => {
    const scroll = new PlayAreaScroll(() => {});
    scroll.beginDraw();
    settle(scroll, 13);
    scroll.endDraw();
    scroll.row.drag.onDragEnd(-2);
    scroll.beginDraw();
    settle(scroll, 13);
    scroll.endDraw();
    const before = scroll.row.scrollX;
    scroll.row.tick(16);
    expect(scroll.row.scrollX).toBeGreaterThan(before);
  });
});

describe("a second deck's column (Doctor Strange's Invocation)", () => {
  test("grows with the card size and with a tall zone, within its share of the width", () => {
    expect(separateColumnWidth(900, 250, 1.5)).toBeGreaterThan(separateColumnWidth(900, 250, 1));
    expect(separateColumnWidth(2500, 500, 1)).toBeGreaterThan(separateColumnWidth(2500, 200, 1));
    expect(separateColumnWidth(300, 500, 2)).toBeLessThanOrEqual(90);
  });

  test("its piles keep card proportions across the column, and never exceed the room", () => {
    expect(separateRowHeight(600, 1, 400)).toBeGreaterThan(separateRowHeight(600, 1, 150));
    expect(separateRowHeight(100, 1, 400)).toBe(100);
  });

  test("a deck with no discard gets a row as tall as its full-width card", () => {
    expect(separateRowHeight(900, 1, 150, false)).toBeGreaterThan(separateRowHeight(900, 1, 150, true));
  });

  test("a deck alone is a portrait card at the room's height, not the column's width", () => {
    const { deck } = separatePileBoxes({ x: 10, y: 20, width: 200 }, 150, false);
    expect(deck.height).toBe(150);
    expect(deck.width).toBeCloseTo(150 * (2.5 / 3.5));
    expect(deck.width).toBeLessThan(200);
  });

  test("a deck and discard stay card-shaped, side by side, shrinking together in a narrow column", () => {
    const { deck, discard } = separatePileBoxes({ x: 0, y: 0, width: 106 }, 300, true);
    expect(deck.width).toBeCloseTo(50);
    expect(deck.width / deck.height).toBeCloseTo(2.5 / 3.5);
    expect(discard.x).toBeCloseTo(56);
    expect(discard.height).toBeCloseTo(deck.height);
  });
});

describe("form cards beside the play area (issue #308)", () => {
  const inside = (inner: Rect, outer: Rect): boolean =>
    inner.x >= outer.x - 0.5 &&
    inner.y >= outer.y - 0.5 &&
    inner.x + inner.width <= outer.x + outer.width + 0.5 &&
    inner.y + inner.height <= outer.y + outer.height + 0.5;

  test("Spectrum's three forms stack into one card's room: the front card whole, an edge of each behind it", () => {
    const row: Rect = { x: 0, y: 0, width: 200, height: 260 };
    const layout = formStackLayout(row, 3)!;
    const [front, second, third] = layout.cards;
    expect(front!.width / front!.height).toBeCloseTo(CARD_ASPECT, 5);
    expect(second!.x).toBeGreaterThan(front!.x);
    expect(second!.x - front!.x).toBeLessThan(front!.width / 4);
    expect(third!.x - second!.x).toBeCloseTo(second!.x - front!.x, 5);
    // The stack, its heading and the "Tap to see all" line all fit the row.
    expect(inside(layout.stack, row)).toBe(true);
    expect(layout.stack.y).toBeGreaterThanOrEqual(FORM_ROW_HEADER);
    expect(layout.footer).not.toBeNull();
    expect(inside(layout.footer!, row)).toBe(true);
    expect(layout.footer!.y).toBeGreaterThanOrEqual(front!.y + front!.height);
  });

  test("one double-sided form card is a stack of one with no fan-out line", () => {
    const layout = formStackLayout({ x: 0, y: 0, width: 150, height: 240 }, 1)!;
    expect(layout.cards).toHaveLength(1);
    expect(layout.footer).toBeNull();
    expect(layout.stack).toEqual(layout.cards[0]);
  });

  test("fanned out, the three cards sit side by side without overlapping, in a column that widens to fit them", () => {
    const folded = formColumnWidth(2000, 260, 3);
    const fanned = formColumnWidth(2000, 260, 3, 1, 1, 1);
    expect(fanned).toBeGreaterThan(folded * 2);
    expect(formColumnWidth(2000, 260, 3, 1, 1, 0.5)).toBeGreaterThan(folded);
    expect(formColumnWidth(2000, 260, 3, 1, 1, 0.5)).toBeLessThan(fanned);
    const row: Rect = { x: 0, y: 0, width: fanned, height: 260 };
    const layout = formStackLayout(row, 3, 1)!;
    for (const [i, card] of layout.cards.entries()) {
      expect(inside(card, row)).toBe(true);
      const next = layout.cards[i + 1];
      if (next) expect(next.x).toBeGreaterThanOrEqual(card.x + card.width);
    }
    // The cards keep the size they had folded: the column grew instead.
    const foldedCard = formStackLayout({ x: 0, y: 0, width: folded, height: 260 }, 3, 0)!.cards[0]!;
    expect(layout.cards[0]!.height).toBeCloseTo(foldedCard.height, 0);
  });

  test("fanned out, the column stops at 70% of the zone and the cards shrink to fit", () => {
    expect(formColumnWidth(500, 400, 3, 1, 1, 1)).toBe(350);
  });

  test("one card never fans out", () => {
    expect(formColumnWidth(2000, 260, 1, 1, 1, 1)).toBe(formColumnWidth(2000, 260, 1));
  });

  test("the column never takes more than 30% of the zone, nor less than the second-deck column", () => {
    expect(formColumnWidth(1000, 240, 3)).toBeLessThanOrEqual(300);
    expect(formColumnWidth(1000, 40, 3)).toBe(separateColumnWidth(1000, 40));
    // A stack is about one card wide, far narrower than three cards side by side.
    expect(formColumnWidth(2000, 240, 3)).toBeLessThan(3 * (240 - FORM_ROW_HEADER) * CARD_ASPECT * 0.6);
  });
});

describe("ready cards out of view (issue #1519)", () => {
  /** Thirteen cards: about five fit the area, so most of the row starts past the right edge. */
  const row = playAreaRow(AREA, 13);
  const allReady = row.slots.map(() => true);

  test("at the start of the row every ready card past the right edge counts, and none on the left", () => {
    const counts = readyOutOfView(AREA, row.slots, allReady, 0);
    const inView = row.slots.filter((slot) => slot.x + slot.width <= AREA.x + AREA.width + 0.5).length;
    expect(inView).toBeGreaterThan(0);
    expect(counts).toEqual({ left: 0, right: 13 - inView });
  });

  test("exhausted cards out of view are not counted", () => {
    const ready = row.slots.map((_slot, at) => at !== 12 && at !== 11);
    const all = readyOutOfView(AREA, row.slots, allReady, 0);
    expect(readyOutOfView(AREA, row.slots, ready, 0)).toEqual({ left: 0, right: all.right - 2 });
  });

  test("a card the edge cuts counts on that edge, until it is wholly in view", () => {
    const slot = row.slots[6]!;
    // Scrolled so card 6 sticks 10px out past the right edge.
    const cut = slot.x + slot.width - (AREA.x + AREA.width) - 10;
    const only6 = row.slots.map((_slot, at) => at === 6);
    expect(readyOutOfView(AREA, row.slots, only6, cut)).toEqual({ left: 0, right: 1 });
    expect(readyOutOfView(AREA, row.slots, only6, cut + 10)).toEqual({ left: 0, right: 0 });
  });

  test("at the end of the row the ready cards scrolled past the left edge count there instead", () => {
    const end = row.slots.at(-1)!.x + row.slots.at(-1)!.width - (AREA.x + AREA.width);
    const counts = readyOutOfView(AREA, row.slots, allReady, end);
    expect(counts.right).toBe(0);
    expect(counts.left).toBe(row.slots.filter((slot) => slot.x - end < AREA.x - 0.5).length);
    expect(counts.left).toBeGreaterThan(0);
  });

  test("PlayAreaScroll tells its listener each new count as the row scrolls, and zero once the row leaves the table", () => {
    const heard = vi.fn();
    const scroll = new PlayAreaScroll(() => {}, heard);
    scroll.beginDraw();
    scroll.settle(AREA, ids(13), row.slots, null, null);
    scroll.setReady(allReady);
    const start = scroll.trackReady(0);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard).toHaveBeenLastCalledWith(start);
    scroll.trackReady(0);
    expect(heard, "an unchanged count is not told again").toHaveBeenCalledTimes(1);
    scroll.trackReady(scroll.row.maxScroll);
    expect(heard).toHaveBeenCalledTimes(2);
    expect(heard.mock.lastCall![0].right).toBe(0);
    scroll.endDraw();
    scroll.beginDraw();
    scroll.endDraw();
    expect(heard).toHaveBeenLastCalledWith({ left: 0, right: 0 });
  });

  test("the screen reader's sentence names each edge with ready cards past it, and is empty when there are none", () => {
    expect(readyOutOfViewText({ left: 0, right: 0 })).toBe("");
    expect(readyOutOfViewText({ left: 0, right: 1 })).toBe("1 ready card out of view to the right.");
    expect(readyOutOfViewText({ left: 2, right: 3 })).toBe(
      "2 ready cards out of view to the left. 3 ready cards out of view to the right.",
    );
  });
});

describe("PlayAreaScroll.neighbor on a grid", () => {
  it("brings in the first card past the edge when the draw before it had room for every one", () => {
    const scroll = new PlayAreaScroll(() => {});
    const ids = ["a", "b"] as unknown as InstanceId[];
    const slot = (x: number) => ({ x, y: 0, width: 50, height: 70 });
    const area = { x: 0, y: 0, width: 100, height: 70 };
    scroll.settle(area, [ids[0]!], [slot(0)], null, null);
    scroll.settle(area, ids, [slot(0), slot(60)], null, null);
    expect(scroll.row.scrollX).toBe(10);
  });

  it("does not step from the end of one row to the start of the next", () => {
    const scroll = new PlayAreaScroll(() => {});
    const ids = ["a", "b", "c"] as unknown as InstanceId[];
    const slot = (x: number, y: number) => ({ x, y, width: 50, height: 70 });
    scroll.settle(slot(0, 0), ids, [slot(0, 0), slot(60, 0), slot(0, 80)], null, null);
    expect(scroll.neighbor(ids[0]!, 1)).toBe(ids[1]);
    expect(scroll.neighbor(ids[1]!, 1)).toBeNull();
    expect(scroll.neighbor(ids[2]!, -1)).toBeNull();
  });
});
