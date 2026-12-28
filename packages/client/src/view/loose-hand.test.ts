import { describe, expect, it } from "vitest";
import {
  fanCardAt,
  handSink,
  liftedRect,
  looseFan,
  PACKED_STRIP,
  partFan,
  raisedHandTop,
  tagLie,
  turnedBounds,
} from "./loose-hand.js";
import type { Rect } from "./layout.js";

const AREAS: readonly Rect[] = [
  { x: 410, y: 768, width: 620, height: 132 },
  { x: 300, y: 660, width: 500, height: 140 },
  { x: 10, y: 920, width: 800, height: 170 },
  { x: 0, y: 0, width: 360, height: 100 },
];
const COUNTS = [1, 2, 5, 6, 10, 18];

describe("looseFan", () => {
  it("leaves every card at least the strip a finger needs, scrolling sooner instead", () => {
    const area = { x: 0, y: 0, width: 375, height: 110 };
    for (const count of [6, 10, 25])
      for (const card of looseFan(area, { count, scroll: true, hang: false, strip: 44 }))
        expect(card.seen).toBeGreaterThanOrEqual(43.9);
    expect(Math.min(...looseFan(area, { count: 25, scroll: true, hang: false }).map((card) => card.seen))).toBeLessThan(
      44,
    );
  });

  it("keeps every card inside the zone's width and picks none out of reach", () => {
    for (const area of AREAS) {
      for (const count of COUNTS) {
        for (const hang of [true, false]) {
          const cards = looseFan(area, { count, scroll: false, hang });
          expect(cards).toHaveLength(count);
          cards.forEach((card, i) => {
            const box = turnedBounds(card, card.angle);
            expect(box.x).toBeGreaterThanOrEqual(area.x - 1);
            // A row packed as tight as it goes runs past the zone and scrolls instead.
            const scrolls = count > 1 && cards[0]!.seen <= 36.01;
            if (!scrolls) expect(box.x + box.width).toBeLessThanOrEqual(area.x + area.width + 1);
            expect(Math.abs(card.angle)).toBeLessThanOrEqual(6);
            // A press on the middle of what shows of a card reaches that card.
            const rest = { hovered: null, focused: null, floor: 2000 };
            expect(fanCardAt(cards, card.x + card.seen / 2, card.y + card.height / 3, rest)).toBe(i);
            // Picked out, it is whole.
            expect(card.raised.y + card.raised.height).toBeLessThanOrEqual(area.y + area.height + 0.01);
            expect(card.raised.y).toBeLessThan(card.y);
            // Nothing picked out reaches past the area's sides, where the caption and Sort button stand.
            expect(card.raised.x).toBeGreaterThanOrEqual(area.x - 1);
            if (!scrolls) expect(card.raised.x + card.raised.width).toBeLessThanOrEqual(area.x + area.width + 1);
          });
        }
      }
    }
  });

  it("gives a picked-out card every point that keeps it picked out, its resting foot included", () => {
    for (const area of AREAS) {
      const cards = looseFan(area, { count: 6, scroll: false, hang: true });
      const floor = area.y + area.height;
      cards.forEach((card, i) => {
        const grip = { index: i, x: card.x + 1, y: card.y + 1 };
        const owned = liftedRect(card, floor, grip);
        const foot = Math.min(floor, card.y + card.height) - 0.5;
        expect(foot).toBeLessThanOrEqual(owned.y + owned.height);
        for (const x of [owned.x + 0.5, card.x + card.width / 2, owned.x + owned.width - 0.5]) {
          for (const y of [owned.y + 0.5, foot, owned.y + owned.height - 0.5]) {
            expect(fanCardAt(cards, x, y, { hovered: grip, focused: null, floor })).toBe(i);
          }
        }
      });
    }
  });

  it("keeps a card picked out by focus alone to its own sides", () => {
    const area = AREAS[0]!;
    const cards = looseFan(area, { count: 6, scroll: false, hang: true });
    const floor = area.y + area.height;
    cards.forEach((card, i) => {
      const owned = liftedRect(card, floor, null);
      expect(owned.x).toBe(card.raised.x);
      expect(owned.width).toBeCloseTo(card.raised.width);
      for (const y of [owned.y + 0.5, owned.y + owned.height - 0.5]) {
        expect(fanCardAt(cards, card.x + card.width / 2, y, { hovered: null, focused: i, floor })).toBe(i);
      }
    });
  });

  it("stays whole above the bottom when it may not run off it", () => {
    for (const area of AREAS) {
      for (const card of looseFan(area, { count: 6, scroll: false, hang: false })) {
        expect(card.y + card.height).toBeLessThanOrEqual(area.y + area.height + 0.01);
      }
    }
  });

  it("keeps card size and runs past the zone when the row scrolls", () => {
    const area = AREAS[2]!;
    const few = looseFan(area, { count: 2, scroll: true, hang: false });
    const many = looseFan(area, { count: 18, scroll: true, hang: false });
    expect(many[0]!.height).toBeCloseTo(few[0]!.height);
    expect(many.at(-1)!.x + many.at(-1)!.width).toBeGreaterThan(area.x + area.width);
  });

  it("lays a tag across, then on its side, and scrolls before there is no room for it", () => {
    const area = AREAS[0]!;
    const row = (count: number) => looseFan(area, { count, scroll: false, hang: true });
    const fits = (count: number) => row(count).at(-1)!.x + row(count).at(-1)!.width <= area.x + area.width;
    expect([tagLie(row(5)[0]!.seen), fits(5)]).toEqual(["across", true]);
    expect([tagLie(row(12)[0]!.seen), fits(12)]).toEqual(["sideways", true]);
    expect([tagLie(row(30)[0]!.seen), fits(30)]).toEqual(["sideways", false]);
  });

  it("gives a sideways card the portrait card's long side as its width", () => {
    const [portrait, turned] = looseFan(AREAS[0]!, { count: 2, landscape: [false, true], scroll: false, hang: false });
    expect(turned!.width).toBeCloseTo(portrait!.height);
    expect(turned!.height).toBeCloseTo(portrait!.width);
  });
});

describe("raisedHandTop", () => {
  it("is as high as any card of any hand can be picked out to", () => {
    for (const [screen, hand] of [
      [900, { x: 200, y: 730, width: 1040, height: 170 }],
      [1180, { x: 0, y: 880, width: 820, height: 200 }],
    ] as const) {
      const hang = hand.y + hand.height >= screen - 24;
      const area = {
        x: hand.x,
        y: hand.y + 4,
        width: hand.width,
        height: (hang ? screen : hand.y + hand.height - 4) - hand.y - 4,
      };
      for (const count of [1, 4, 6, 12])
        for (const card of looseFan(area, { count, scroll: false, hang }))
          expect(card.raised.y).toBeGreaterThanOrEqual(raisedHandTop(hand, screen) - 0.01);
    }
  });
});

it("sinks larger cards off the screen's foot where the hand keeps its height, and lifts a picked one out whole", () => {
  const area = { x: 0, y: 700, width: 900, height: 190 };
  const at = (scale: number) =>
    looseFan(area, { count: 5, scroll: false, hang: true, sink: handSink(190, 190, scale) })[2]!;
  expect(at(1.25).height).toBeGreaterThan(at(1).height * 1.2);
  expect(at(1.5).height).toBeGreaterThan(at(1.25).height);
  // Half of it and its name are always in view.
  expect(at(2).height).toBeLessThanOrEqual(area.height * 2);
  for (const scale of [1, 1.25, 1.5, 2]) {
    const { raised } = at(scale);
    expect(raised.y + raised.height).toBeLessThanOrEqual(area.y + area.height);
  }
  // A layout that made the hand taller itself has its cards as they were.
  expect(handSink(230, 190, 1.5)).toBe(1);
});

it("enlarges a full hand too, each card still wide enough for its tag", () => {
  for (const [width, count] of [
    [560, 6],
    [700, 6],
    [900, 8],
  ] as const) {
    const area = { x: 0, y: 700, width, height: 190 };
    const at = (scale: number) => looseFan(area, { count, scroll: false, hang: true, sink: handSink(190, 190, scale) });
    const [usual, large] = [at(1), at(1.25)];
    expect(large[0]!.height, `${width}/${count}`).toBeGreaterThan(usual[0]!.height * 1.15);
    for (const cards of [large, at(2)]) {
      expect(cards.at(-1)!.x + cards.at(-1)!.width).toBeLessThanOrEqual(area.width + 0.5);
      if (cards[0]!.height > usual[0]!.height + 0.5) expect(cards[0]!.seen).toBeGreaterThanOrEqual(35.9);
    }
  }
});

it("knows how high a larger card stands when it is picked out", () => {
  const hand = { x: 0, y: 700, width: 900, height: 190 };
  const area = { x: 0, y: 704, width: 900, height: 196 };
  const [card] = looseFan(area, { count: 1, scroll: false, hang: true, sink: 1.5 });
  expect(raisedHandTop(hand, 900, 1.5)).toBeCloseTo(card!.raised.y);
  expect(raisedHandTop(hand, 900, 1.5)).toBeLessThan(raisedHandTop(hand, 900));
});

describe("partFan", () => {
  const moved = (cards: ReturnType<typeof looseFan>, xs: readonly number[]) =>
    cards.map((card, i) => ({ ...card, x: xs[i]!, raised: { ...card.raised, x: xs[i]! } }));

  it("shows every card beside the one picked out, whichever that is", () => {
    for (const area of AREAS)
      for (const count of COUNTS)
        for (const scroll of [true, false]) {
          const cards = looseFan(area, { count, scroll, hang: true });
          const least = scroll ? PACKED_STRIP : 0.35 * Math.min(PACKED_STRIP, cards[0]!.seen);
          cards.forEach((card, up) => {
            const xs = partFan(cards, up, area, { scroll });
            for (let i = 1; i < count; i++) {
              const strip = xs[i]! - xs[i - 1]!;
              if (i - 1 === up) expect(strip).toBeCloseTo(card.width, 1);
              else expect(strip).toBeGreaterThanOrEqual(Math.min(cards[i - 1]!.seen, least) - 0.01);
            }
            if (!scroll && cards[0]!.seen > PACKED_STRIP + 0.01)
              expect(xs[count - 1]! + card.width).toBeLessThanOrEqual(area.x + area.width + 1);
          });
        }
  });

  it("leaves the picked-out card where it is while there is room", () => {
    const area = { x: 0, y: 0, width: 1400, height: 200 };
    const cards = looseFan(area, { count: 5, scroll: false, hang: true });
    expect(partFan(cards, 1, area, { scroll: false })[1]).toBeCloseTo(cards[1]!.x);
    expect(partFan(cards, 1, area, { scroll: false })[0]).toBeCloseTo(cards[0]!.x);
  });

  it("lifts the card that is drawn under the mouse, and keeps it up while the mouse is still", () => {
    const wrong: string[] = [];
    for (const area of AREAS)
      for (const count of [2, 5, 6, 10])
        for (const scroll of [false, true]) {
          const cards = looseFan(area, { count, scroll, hang: true });
          const floor = area.y + area.height;
          const drawn = (up: number | null) =>
            up === null ? cards : moved(cards, partFan(cards, up, area, { scroll }));
          for (const focused of [null, 0, count - 1])
            for (const from of [null, ...cards.keys()])
              for (const down of [0.1, 0.4, 0.8])
                for (let x = area.x; x < area.x + area.width; x += 7) {
                  const y = area.y + area.height * down;
                  const last = from === null ? null : { index: from, x: cards[from]!.x + 1, y: cards[from]!.y + 1 };
                  const row = drawn(from ?? focused);
                  const picked = fanCardAt(row, x, y, { hovered: last, focused, floor });
                  const where = `${area.width}px, ${count} cards, focus ${focused}, from ${from}, at ${x},${y}`;
                  // The one up is on top of the rest, so a card is picked only where nothing drawn covers it.
                  const up = from ?? focused;
                  const top = [...row.keys()]
                    .sort((a, b) => Number(b === up) - Number(a === up) || b - a)
                    .find(
                      (i) => fanCardAt([row[i]!], x, y, { hovered: null, focused: i === up ? 0 : null, floor }) === 0,
                    );
                  if (picked !== from && picked !== (top ?? null)) wrong.push(`${where}: ${picked}, drawn ${top}`);
                  if (picked === null) continue;
                  const again = fanCardAt(drawn(picked), x, y, { hovered: { index: picked, x, y }, focused, floor });
                  if (picked !== from && again !== picked) wrong.push(`${where}: ${picked}, then ${again}`);
                }
        }
    expect(wrong.slice(0, 5)).toEqual([]);
  });
});
