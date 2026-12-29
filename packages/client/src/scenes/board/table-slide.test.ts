import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TablePart } from "../../table-layouts/table-layout.js";
import type { BoardLayout, Rect } from "../../view/layout.js";
import { restingPlace } from "../../view/character-card-path.js";
import type { CardPart, SideCards } from "./character-card-slide.js";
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
    expect(slide.drawn(table(false).drawn, false)).toBeNull();
    const { drawn, objects } = table(true);
    expect(slide.drawn(drawn, false)).toBe("mat");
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
    expect(slide.drawn(again.drawn, false)).toBeNull();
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
    expect(slide.drawn(back.drawn, false)).toBe("mat");
    // The pile was bound for 0 from 900 and is `togo` short of it; now it goes to 900.
    expect(back.objects.pile.x).toBeCloseTo(900 * togo - 900, 5);
    expect(back.objects.main.x).toBeCloseTo(5 + 950 * (1 - togo), 5);
  });

  it("slides nothing from a game that closed", () => {
    const slide = new TableSlide();
    slide.drawn(table(false).drawn, false);
    slide.reset();
    expect(slide.drawn(table(true).drawn, false)).toBeNull();
  });

  it.each([
    ["reduced motion", table(true).drawn, true],
    ["another layout", table(true, { id: "other" }).drawn, false],
    ["the same side", table(false).drawn, false],
  ])("is not played for %s", (_why, next, still) => {
    const slide = new TableSlide();
    slide.drawn(table(false).drawn, false);
    expect(slide.drawn(next, still)).toBeNull();
    expect(slide.running).toBe(false);
  });

  it("eases as cubic-bezier(.3,.75,.2,1) does: quick off, soft landing", () => {
    expect(slideEase(0)).toBe(0);
    expect(slideEase(1)).toBe(1);
    expect(slideEase(0.25)).toBeGreaterThan(0.55);
    expect(slideEase(0.75)).toBeGreaterThan(0.95);
  });
});

/** A table with two sides as a slide sees it: the hero's own card on his side, a pile and a card in play, and a ring over them. */
function twoSides(choice: "shown" | "tucked" | "hidden", pileX = 300) {
  const spots = {
    shown: { mode: "shown", rest: rect(0), out: rect(0), edge: null, beyond: null },
    tucked: { mode: "tucked", rest: rect(120), out: rect(210), edge: rect(200), beyond: [] },
  } as const;
  const part = () => {
    const made = Object.assign(object(0), { scaleX: 1, scaleY: 1, rotation: 0, alpha: 0.5, depth: 0 });
    return Object.assign(made, { setDepth: (depth: number) => (made.depth = depth) });
  };
  const made = {
    card: part(),
    picture: part(),
    button: part(),
    pile: object(0),
    ally: object(0, "ally"),
    ring: part(),
  };
  const sideCards = (as: "shown" | "tucked" | null): SideCards => {
    const parts = [made.card as unknown as CardPart];
    const drawn = as && { spot: spots[as], at: restingPlace(spots[as]), parts };
    return new Map([["hero", { spot: choice === "hidden" ? null : spots[choice], drawn }]]);
  };
  const table = {
    id: "sides",
    layout: {
      formFactor: "desktop",
      viewport: { x: 0, y: 0, width: 1440, height: 900 },
      looseCards: true,
      zones: { threat: rect(0), villain: rect(900), me: rect(0), playArea: rect(pileX), myPiles: rect(pileX) },
      sides: { hero: choice === "hidden" ? {} : { card: { mode: choice } } },
    } as unknown as BoardLayout,
    options: { characterCard: choice },
    parts: new Map([
      ["me", [made.picture, made.card]],
      ["playArea", [made.ally]],
      ["myPiles", [made.pile]],
      ["marks", [made.ring]],
    ]) as unknown as SlidTable["parts"],
    cards: new Map([["ally", rect(pileX)]]),
    sideCards: sideCards(choice === "hidden" ? null : choice),
    grouped: (one: object) => one === made.ally,
    above: () => [made.button, made.ring],
  } satisfies SlidTable;
  return { table, sideCards, ...made };
}

describe("the slide as the sides' own cards are shown, tucked or hidden", () => {
  it("moves the card and what makes room for it, and leaves the cards in play to their groups", () => {
    const slide = new TableSlide();
    slide.drawn(twoSides("shown").table, false);
    const next = twoSides("tucked", 330);
    expect(slide.ahead(next.table, false).slides).toBe("cards");
    expect(slide.drawn(next.table, false)).toBe("cards");
    // The card is drawn at 120 and lay at 0; the pile was at 300.
    expect([next.card.x, next.pile.x, next.ally.x]).toEqual([-120, -30, 0]);
    now += 2000;
    expect(slide.running).toBe(false);
    slide.end();
    expect([next.card.x, next.pile.x]).toEqual([0, 0]);
  });

  it("tucks the card in between the table's cards and its side, whose buttons stay on top", () => {
    const slide = new TableSlide();
    slide.drawn(twoSides("shown").table, false);
    const { table: next, card, picture, button } = twoSides("tucked");
    slide.drawn(next, false);
    expect(card.depth).toBeGreaterThan(picture.depth);
    now += 600;
    slide.pose();
    expect(card.depth).toBeGreaterThan(0);
    expect(picture.depth).toBeGreaterThan(card.depth);
    expect(button.depth).toBeGreaterThan(picture.depth);
    slide.end();
    expect([card.depth, picture.depth, button.depth]).toEqual([0, 0, 0]);
  });

  it("keeps a hidden card on the table while it fades, in every draw until it is gone", () => {
    const slide = new TableSlide();
    slide.drawn(twoSides("tucked").table, false);
    const alphas = [0, 100, 200].map((passed) => {
      now = 1000 + passed;
      const next = twoSides("hidden");
      expect(slide.ahead(next.table, false).leaving.get("hero")?.mode).toBe("tucked");
      slide.drawn({ ...next.table, sideCards: next.sideCards("tucked") }, false);
      return next.card.alpha;
    });
    expect(alphas[0]).toBe(0.5);
    expect(alphas[1]).toBeLessThan(alphas[0]!);
    expect(alphas[2]).toBeLessThan(alphas[1]!);
    expect(alphas[2]).toBeGreaterThan(0);
    now = 3000;
    expect(slide.ahead(twoSides("hidden").table, false).leaving.size).toBe(0);
  });

  it("goes back from where the card is when the pick is changed back on its way", () => {
    const slide = new TableSlide();
    slide.drawn(twoSides("shown").table, false);
    const there = twoSides("tucked");
    slide.drawn(there.table, false);
    now += 200;
    slide.pose();
    const back = twoSides("shown");
    slide.drawn(back.table, false);
    expect(back.card.x).toBeCloseTo(there.card.x + 120, 5);
    expect(back.card.depth, "still over the table's cards").toBe(there.card.depth);
    expect(back.card.depth).toBeGreaterThan(0);
  });

  it("fades a card over the table's cards when it is hidden on its way", () => {
    const slide = new TableSlide();
    slide.drawn(twoSides("shown").table, false);
    slide.drawn(twoSides("tucked").table, false);
    now += 600;
    const next = twoSides("hidden");
    slide.drawn({ ...next.table, sideCards: next.sideCards("tucked") }, false);
    expect(next.card.depth).toBeGreaterThan(0);
    expect(next.picture.depth, "it had gone in under its side").toBeGreaterThan(next.card.depth);
  });

  it("moves the window of a group its own motion moves, and not the group a second time", () => {
    const slide = new TableSlide();
    slide.drawn(twoSides("shown").table, false);
    const next = twoSides("tucked", 330);
    const window = { x: 0, y: 0 };
    next.ally.mask = { maskGameObject: window };
    slide.drawn(next.table, false);
    expect([next.ally.x, window.x]).toEqual([0, -30]);
  });

  it("ends when the screen is turned on the way", () => {
    const slide = new TableSlide();
    slide.drawn(twoSides("shown").table, false);
    slide.drawn(twoSides("tucked").table, false);
    now += 100;
    const turned = twoSides("tucked");
    const layout = { ...turned.table.layout, viewport: { x: 0, y: 0, width: 900, height: 1440 } };
    slide.drawn({ ...turned.table, layout }, false);
    expect(turned.card.x).toBe(0);
    expect(slide.running).toBe(false);
  });

  it("leaves the cards alone where the player picked nothing: a villain phase along the foot took their room", () => {
    const slide = new TableSlide();
    const before = twoSides("tucked").table;
    slide.drawn(before, false);
    const after = { ...twoSides("hidden").table, options: before.options };
    expect(slide.ahead(after, false)).toEqual({ slides: null, leaving: new Map() });
    expect(slide.drawn(after, false)).toBeNull();
  });

  it("leaves no hidden card behind when its time runs out while the table is drawn", () => {
    const slide = new TableSlide();
    slide.drawn(twoSides("tucked").table, false);
    const draw = (from: number, to: number) => {
      now = from;
      const next = twoSides("hidden");
      const going = slide.ahead(next.table, false).leaving.size > 0;
      now = to;
      slide.drawn({ ...next.table, sideCards: next.sideCards(going ? "tucked" : null) }, false);
      return next.card;
    };
    draw(1000, 1000);
    const card = draw(1455, 1475);
    expect(card.alpha).toBe(0);
    expect(slide.active, "still to be ended, which draws the table once more").toBe(true);
    slide.end();
    expect(card.alpha, "that draw may have to wait").toBe(0);
  });

  it("moves nothing on an upright table between shown, which has no room there, and hidden", () => {
    const upright = (choice: "shown" | "hidden") => {
      const { table: made, sideCards } = twoSides(choice);
      const card = choice === "shown" ? { mode: choice, under: "foot", peek: 0 } : undefined;
      const layout = { ...made.layout, sides: { hero: { card } } } as unknown as BoardLayout;
      return { ...made, layout, sideCards: sideCards(null) };
    };
    const slide = new TableSlide();
    slide.drawn(upright("shown"), false);
    expect(slide.drawn(upright("hidden"), false)).toBeNull();
    expect(slide.drawn(upright("shown"), false)).toBeNull();
  });

  it("neither slides nor fades with reduced motion", () => {
    const slide = new TableSlide();
    slide.drawn(twoSides("shown").table, true);
    expect(slide.ahead(twoSides("hidden").table, true).leaving.size).toBe(0);
    expect(slide.drawn(twoSides("tucked").table, true)).toBeNull();
  });
});
