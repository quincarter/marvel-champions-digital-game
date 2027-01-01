import { describe, expect, test } from "vitest";
import { peekCardSize, peekPlacement } from "./long-press-peek.js";
import {
  cardAlong,
  fingerReaches,
  leanAt,
  PeekSlide,
  PEEK_EDGE_PX,
  PEEK_SLIDE_KEEP_PX,
  type SlideCard,
} from "./peek-slide.js";

/** Five cards 100 wide, each lapping the one before it by 60: a strip of 40 shows of all but the last. */
const FAN: readonly SlideCard[] = ["a", "b", "c", "d", "e"].map((id, i) => ({ id, x: 100 + i * 40, width: 100 }));

describe("the card a sliding finger reads (#1856)", () => {
  test("is the one whose strip shows under it, not a card hidden below", () => {
    expect(cardAlong(FAN, 120, "a")).toBe("a");
    // Card a reaches to 200, but c lies over it there.
    expect(cardAlong(FAN, 195, "a")).toBe("c");
    expect(cardAlong(FAN, 340, "a")).toBe("e");
  });

  test("stays the nearest card past either end and between two cards", () => {
    expect(cardAlong(FAN, 0, "c")).toBe("a");
    expect(cardAlong(FAN, 900, "c")).toBe("e");
    const apart = [
      { id: "a", x: 0, width: 50 },
      { id: "b", x: 90, width: 50 },
    ];
    expect(cardAlong(apart, 60, "a")).toBe("a");
    expect(cardAlong(apart, 82, "a")).toBe("b");
  });

  test("does not flicker on the line between two cards", () => {
    const line = FAN[1]!.x;
    expect(cardAlong(FAN, line + PEEK_SLIDE_KEEP_PX - 1, "a")).toBe("a");
    expect(cardAlong(FAN, line + PEEK_SLIDE_KEEP_PX + 1, "a")).toBe("b");
    expect(cardAlong(FAN, line - PEEK_SLIDE_KEEP_PX + 1, "b")).toBe("b");
    expect(cardAlong(FAN, line - PEEK_SLIDE_KEEP_PX - 1, "b")).toBe("a");
  });

  test("goes by where the cards lie, whatever order they are told in", () => {
    expect(cardAlong([...FAN].reverse(), 195, "a")).toBe("c");
  });

  test("with no card to go to, nothing changes", () => {
    expect(cardAlong([], 50, "a")).toBe("a");
  });
});

describe("a card leaning in the fan", () => {
  const card = { y: 100, height: 200 };

  test("stands to its leaning side over its middle, to the other under it, and no further past its ends", () => {
    expect(leanAt(card, 6, 200)).toBeCloseTo(0);
    expect(leanAt(card, 6, 110)).toBeCloseTo(9.46, 1);
    expect(leanAt(card, -6, 110)).toBeCloseTo(-9.46, 1);
    expect(leanAt(card, 6, 290)).toBeCloseTo(-9.46, 1);
    expect(leanAt(card, 6, -500)).toBe(leanAt(card, 6, 100));
  });

  test("a finger near its top, left of its edge as drawn, is still on the card before it", () => {
    const edge = 300;
    const y = 110;
    const upright = [
      { id: "fifth", x: 260, width: 140 },
      { id: "last", x: edge, width: 140 },
    ];
    const drawn = upright.map((each) => ({ ...each, x: each.x + leanAt(card, 6, y) }));
    expect(cardAlong(drawn, edge + 6, "fifth")).toBe("fifth");
    expect(cardAlong(drawn, edge + 16, "fifth")).toBe("last");
  });
});

describe("a slide", () => {
  const hand = { x: 0, width: 375 };

  test("starts once the finger has left where it held, and then follows it back there", () => {
    const slide = new PeekSlide(200);
    expect(slide.move(210)).toBe(false);
    expect(slide.move(214)).toBe(true);
    expect(slide.move(201)).toBe(true);
  });

  test("scrolls the hand on at its ends only, faster nearer the edge", () => {
    const slide = new PeekSlide(200);
    slide.move(300);
    expect(slide.scroll(300, hand, 16)).toBe(0);
    const near = slide.scroll(375 - PEEK_EDGE_PX / 2, hand, 16);
    expect(near).toBeGreaterThan(0);
    expect(slide.scroll(375, hand, 16)).toBeGreaterThan(near);
    expect(slide.scroll(500, hand, 16), "past the edge is no faster").toBe(slide.scroll(375, hand, 16));
    expect(slide.scroll(0, hand, 16)).toBeLessThan(0);
  });

  test("a hold that began beside an end does not scroll that way as the finger sets off inward", () => {
    const slide = new PeekSlide(10);
    slide.move(25);
    expect(slide.scroll(25, hand, 16)).toBe(0);
    slide.move(120);
    expect(slide.scroll(120, hand, 16)).toBe(0);
    slide.move(10);
    expect(slide.scroll(10, hand, 16), "back at the end, it does").toBeLessThan(0);
  });

  test("a hold that began beside an end scrolls once the finger goes on toward it", () => {
    const slide = new PeekSlide(30);
    slide.move(12);
    expect(slide.scroll(12, hand, 16)).toBeLessThan(0);
  });
});

describe("the enlarged card and the finger", () => {
  /** Halfway up a phone held sideways: no room over the finger, so the card stands beside it. */
  const sideways = { x: 0, y: 0, width: 667, height: 375 };
  const at = { x: 200, y: 190 };
  const size = peekCardSize(at, 0.716, 0, sideways);
  const card = { ...peekPlacement(at, size, sideways), ...size };

  test("a finger that wavers where it holds leaves the card where it is", () => {
    for (const [dx, dy] of [
      [0, 0],
      [10, 0],
      [-10, 8],
      [8, -10],
    ] as const)
      expect(fingerReaches({ x: at.x + dx, y: at.y + dy }, card)).toBe(false);
  });

  test("one that slides toward a card beside it does not go under it", () => {
    expect(card.x, "to the right of the finger").toBeGreaterThan(at.x);
    expect(fingerReaches({ x: card.x - 2, y: at.y }, card)).toBe(true);
  });
});
