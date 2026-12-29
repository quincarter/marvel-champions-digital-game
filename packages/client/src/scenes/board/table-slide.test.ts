import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TablePart } from "../../table-layouts/table-layout.js";
import type { BoardLayout, Rect } from "../../view/layout.js";
import { nameForSlide } from "./slide-tag.js";
import { SLIDE_MS, slideEase, TableSlide, type SlidTable } from "./table-slide.js";

const rect = (x: number): Rect => ({ x, y: 100, width: 100, height: 100 });

function object(x: number, key?: string) {
  const made = {
    x,
    y: 0,
    visible: true,
    mask: null as { maskGameObject: { x: number; y: number } } | null,
    setVisible: (visible: boolean) => (made.visible = visible),
  };
  if (key) nameForSlide(made, key);
  return made;
}

/** A table whose schemes are at the left (`threat` 0) or the right, with one of everything that slides. */
function table(mirrored: boolean, extra: Partial<SlidTable> = {}) {
  const at = mirrored
    ? { threat: 900, villain: 600, enemies: 200, encounter: 0, main: 950, side: 900, me: 0 }
    : { threat: 0, villain: 300, enemies: 500, encounter: 900, main: 0, side: 60, me: 0 };
  const objects = {
    plate: object(0),
    main: object(5, "main"),
    side: object(7, "side"),
    villain: object(0, "villain"),
    minion: object(0),
    pile: object(0),
    hero: object(0),
    ring: object(0),
  };
  const zones = Object.fromEntries(
    (["threat", "villain", "enemies", "encounter", "me"] as const).map((name) => [name, rect(at[name])]),
  );
  const layout = {
    formFactor: "desktop",
    viewport: { x: 0, y: 0, width: 1440, height: 900 },
    looseCards: true,
    zones,
  } as unknown as BoardLayout;
  const parts = new Map<TablePart, readonly never[]>(
    (
      [
        ["threat", [objects.plate, objects.main, objects.side]],
        ["enemies", [objects.villain, objects.minion]],
        ["encounter", [objects.pile]],
        ["me", [objects.hero]],
        ["marks", [objects.ring]],
      ] as const
    ).map(([name, list]) => [name, list as unknown as never[]]),
  );
  const cards = new Map([
    ["main", rect(at.main)],
    ["side", rect(at.side)],
  ]);
  return { drawn: { id: "one", layout, parts, cards, ...extra } satisfies SlidTable, objects };
}

let now = 0;
beforeEach(() => {
  now = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => now);
});
afterEach(() => vi.restoreAllMocks());

describe("the slide as a mat turns round", () => {
  it("starts each block and card where it lay, and lands it", () => {
    const slide = new TableSlide();
    expect(slide.drawn(table(false).drawn, false)).toBe(false);
    const { drawn, objects } = table(true);
    expect(slide.drawn(drawn, false)).toBe(true);
    // Main and side scheme change places within their block, so each goes by its own card.
    expect([objects.plate.x, objects.main.x, objects.side.x]).toEqual([-900, 5 - 950, 7 - 840]);
    expect([objects.villain.x, objects.minion.x, objects.pile.x]).toEqual([-300, 300, 900]);
    expect(objects.hero.x).toBe(0);
    expect(objects.ring.visible).toBe(false);
    now += SLIDE_MS / 2;
    slide.pose();
    expect(objects.pile.x).toBeCloseTo(900 * (1 - slideEase(0.5)), 5);
    slide.end();
    expect([objects.main.x, objects.villain.x, objects.pile.x]).toEqual([5, 0, 0]);
    expect(objects.ring.visible).toBe(true);
    expect(slide.running).toBe(false);
  });

  it("carries on where it was when the table is drawn again partway", () => {
    const slide = new TableSlide();
    slide.drawn(table(false).drawn, false);
    slide.drawn(table(true).drawn, false);
    now += 100;
    const again = table(true);
    expect(slide.drawn(again.drawn, false)).toBe(false);
    expect(again.objects.pile.x).toBeCloseTo(900 * (1 - slideEase(100 / SLIDE_MS)), 5);
  });

  it("takes a row's window along with its cards, and puts it back", () => {
    const slide = new TableSlide();
    slide.drawn(table(false).drawn, false);
    const { drawn, objects } = table(true);
    const window = { x: 3, y: 0 };
    objects.pile.mask = { maskGameObject: window };
    slide.drawn(drawn, false);
    expect(window.x).toBe(3 + 900);
    slide.end();
    expect(window.x).toBe(3);
  });

  it("starts from where the cards are when changed back before it is down", () => {
    const slide = new TableSlide();
    slide.drawn(table(false).drawn, false);
    slide.drawn(table(true).drawn, false);
    now += 100;
    const togo = 1 - slideEase(100 / SLIDE_MS);
    const back = table(false);
    expect(slide.drawn(back.drawn, false)).toBe(true);
    // The pile was bound for 0 from 900 and is `togo` short of it; now it goes to 900.
    expect(back.objects.pile.x).toBeCloseTo(900 * togo - 900, 5);
    expect(back.objects.main.x).toBeCloseTo(5 + 950 * (1 - togo), 5);
  });

  it("slides nothing from a game that closed", () => {
    const slide = new TableSlide();
    slide.drawn(table(false).drawn, false);
    slide.reset();
    expect(slide.drawn(table(true).drawn, false)).toBe(false);
  });

  it.each([
    ["reduced motion", table(true).drawn, true],
    ["another layout", table(true, { id: "other" }).drawn, false],
    ["the same side", table(false).drawn, false],
  ])("is not played for %s", (_why, next, still) => {
    const slide = new TableSlide();
    slide.drawn(table(false).drawn, false);
    expect(slide.drawn(next, still)).toBe(false);
    expect(slide.running).toBe(false);
  });

  it("eases as cubic-bezier(.3,.75,.2,1) does: quick off, soft landing", () => {
    expect(slideEase(0)).toBe(0);
    expect(slideEase(1)).toBe(1);
    expect(slideEase(0.25)).toBeGreaterThan(0.55);
    expect(slideEase(0.75)).toBeGreaterThan(0.95);
  });
});
