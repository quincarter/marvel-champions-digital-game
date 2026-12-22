// @vitest-environment happy-dom
/**
 * The client's places that read screen pixels and write layout or game pixels, at no scale and under couch mode's 2.5:
 * the answer is the same at both. `@mc/ui`'s own are in its `shared/__tests__/scaled-geometry.test.ts`.
 */
import "@mc/ui";
import { drawAt } from "@mc/ui/test-scale";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../components/decks/mc-decks-list/mc-decks-list.js";
import type { McHeroRow } from "../components/seats/mc-hero-row/McHeroRow.js";
import "../components/seats/mc-hero-row/mc-hero-row.js";
import "../components/table-setup/mc-setup-seating/mc-setup-seating.js";
import { header, stall } from "../components/market/test-support.js";
import type { KeyboardInset } from "../platform/keyboard-inset.js";
import { FocusRingView } from "../services/focus/focus-ring.js";
import { reportSlots } from "../ui/report-slot.js";
import "../views/market/mc-market-page/mc-market-page.js";
import type { MarketPageModel } from "../views/market/mc-market-page/mc-market-page.types.js";
import { publishChromeSlots } from "../views/title/mc-title-route/title-route-hooks.js";
import { installKeyboardAvoid, SHRINK_PROPERTY } from "./keyboard-avoid.js";
import { revealWithin } from "./keyed-scroll.js";

vi.mock("../session.js", () => ({
  appSession: () => ({ settings: { reducedMotion: false, firstPlayerTokenMotion: "toss" } }),
}));

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.removeProperty("--mc-couch");
  vi.restoreAllMocks();
});

const define = (element: Element, values: Record<string, unknown>): void => {
  for (const [name, value] of Object.entries(values))
    Object.defineProperty(element, name, { configurable: true, writable: true, value });
};

const settled = async (element: Element): Promise<void> => {
  await (element as unknown as { updateComplete: Promise<unknown> }).updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
};

describe.each([1, 2.5])("client geometry drawn at %s", (scale) => {
  it("revealWithin scrolls in the scroller's layout pixels", () => {
    const scroller = document.createElement("div");
    const item = document.createElement("div");
    define(scroller, { scrollTop: 0 });
    drawAt(scale, (element) => (element === item ? { top: 180, height: 20 } : { height: 100 }));
    revealWithin(scroller, item);
    expect(scroller.scrollTop).toBeCloseTo(100);
  });

  it("the focus ring is placed in the panel layer's own pixels, from its corner", () => {
    const layer = document.createElement("div");
    document.body.append(layer);
    drawAt(scale, (element) => (element === layer ? { left: 40, top: 20, width: 800, height: 600 } : null));
    const ring = new FocusRingView(() => layer);
    ring.show({ x: 140 * scale, y: 70 * scale, width: 50 * scale, height: 30 * scale }, null);
    const inLayer = layer.querySelector<HTMLElement>(".mc-focus-ring")!.style.cssText;
    ring.destroy();
    // The body is the screen itself: a box handed to it is used as it is, so this is the ring the layer's should match.
    const flat = new FocusRingView(() => document.body);
    flat.show({ x: 100, y: 50, width: 50, height: 30 }, null);
    expect(inLayer).toBe(document.querySelector<HTMLElement>(".mc-focus-ring")!.style.cssText);
    flat.destroy();
  });

  it("publishes the chrome slots in the canvas's layout pixels, from the panel layer", () => {
    const layer = document.createElement("div");
    layer.id = "mc-ui";
    document.body.append(layer);
    drawAt(scale, () => ({ left: 0, top: 0, width: 800, height: 600 }));
    const box = { x: 700 * scale, y: 10 * scale, width: 44 * scale, height: 44 * scale };
    publishChromeSlots({ stops: [], order: [], box: (id) => (id === "chrome:report" ? box : null) });
    expect([...reportSlots().values()]).toEqual([{ x: 700, y: 10, width: 44, height: 44 }]);
    publishChromeSlots(null);
  });

  it("publishes them by the couch factor while there is no layer yet", () => {
    const game = document.createElement("div");
    game.id = "game";
    document.body.append(game);
    if (scale > 1) document.documentElement.style.setProperty("--mc-couch", String(scale));
    drawAt(scale, () => ({ left: 0, top: 0, width: 800, height: 600 }));
    const box = { x: 700 * scale, y: 10 * scale, width: 44 * scale, height: 44 * scale };
    publishChromeSlots({ stops: [], order: [], box: (id) => (id === "chrome:report" ? box : null) });
    expect([...reportSlots().values()]).toEqual([{ x: 700, y: 10, width: 44, height: 44 }]);
    publishChromeSlots(null);
  });

  it("shrinks a panel over the keyboard by its own layout pixels", () => {
    const layer = document.createElement("div");
    const wrap = document.createElement("div");
    const input = document.createElement("input");
    wrap.append(input);
    layer.append(wrap);
    document.body.append(layer);
    define(input, { scrollIntoView: () => undefined });
    drawAt(scale, (element) => (element === wrap ? { width: 375, height: 667 } : null));
    const inset: KeyboardInset = { current: () => 300 * scale, subscribe: () => () => undefined };
    input.focus();
    const off = installKeyboardAvoid(layer, { inset, viewportHeight: () => 667 * scale, later: (fn) => fn() });
    expect(wrap.style.getPropertyValue(SHRINK_PROPERTY)).toBe("300px");
    off();
  });

  it("the decks list scrolls an opened field into view in layout pixels", async () => {
    const list = document.createElement("mc-decks-list");
    const io = { open: null, pasteText: "", marvelcdbText: "", busy: false } as Record<string, unknown>;
    const model = {
      heading: "Your decks",
      newDeckLabel: "New",
      status: null,
      search: { text: "", placeholder: "", clearLabel: "" },
      filtersLabel: "Filters",
      filtersOpen: false,
      chips: [],
      rows: [],
      empty: null,
      rowHeight: 84,
      reveal: null,
      topKey: 0,
      io,
    };
    list.model = model as never;
    document.body.append(list);
    await settled(list);
    define(list, { scrollTop: 0 });
    drawAt(scale, (element) =>
      element === list ? { height: 250 } : element.classList.contains("io") ? { top: 180, height: 220 } : null,
    );
    list.model = { ...model, io: { ...io, open: "paste" } } as never;
    await settled(list);
    await settled(list);
    expect(list.scrollTop).toBeCloseTo(150);
  });

  it("the hero row names the first tile past a sliver of a layout pixel", async () => {
    const row = document.createElement("mc-hero-row") as McHeroRow;
    document.body.append(row);
    await settled(row);
    const scroller = document.createElement("div");
    define(scroller, { scrollLeft: 0, clientWidth: 100 });
    const tile = document.createElement("mc-hero-tile");
    define(tile, { model: { key: "hero:near" } });
    scroller.append(tile);
    define(row, { canPage: () => true });
    Object.defineProperty(row, "rowElement", { configurable: true, get: () => scroller });
    // 0.6 of a layout pixel left of the edge: within the tolerance at any scale.
    drawAt(scale, (element) => (element === tile ? { left: -0.6 } : null));
    expect(row.page(1)).toBe("hero:near");
  });

  it("the first player token flies from where it was in the seat's layout pixels", async () => {
    const seats = (first: number) => ({
      seats: [0, 1].map((index) => ({
        index,
        name: `Hero ${index}`,
        meta: "",
        chipLabel: "",
        selected: index === first,
        identityCardId: undefined,
      })),
      room: false,
      pictures: new Map(),
    });
    const el = document.createElement("mc-setup-seating");
    el.input = seats(0);
    document.body.append(el);
    await settled(el);
    const token = el.shadowRoot!.querySelector("mc-first-player-token")!;
    const fly = vi.spyOn(token, "fly").mockImplementation(() => undefined);
    const all = [...el.shadowRoot!.querySelectorAll("mc-setup-seat")];
    drawAt(scale, (element) =>
      element === token ? { left: all.indexOf(element.parentElement as (typeof all)[number]) * 100 } : null,
    );
    el.input = seats(1);
    await settled(el);
    await settled(el);
    expect(fly.mock.calls[0]![0]!.frames[0]!.x).toBeCloseTo(-100);
  });

  it("the market jumps to a tier in layout pixels", async () => {
    const page = document.createElement("mc-market-page");
    const model: MarketPageModel = {
      layout: "wide",
      desktop: false,
      columns: 2,
      topBar: { backLabel: "", backName: "", title: "The Market", right: "", backGlyph: null },
      art: null,
      stallArt: null,
      stallArtNote: "",
      stamp: { label: "" },
      status: null,
      retry: null,
      shelf: { header, stall, prompt: null, receipt: null, notes: null, bar: null, notice: null, sheet: null } as never,
    };
    page.model = model;
    document.body.append(page);
    await settled(page);
    const shelf = document.createElement("div");
    define(shelf, { scrollTop: 0 });
    const heading = document.createElement("div");
    const market = { tierHeading: () => heading, tierBottom: () => 800 * scale };
    Object.defineProperty(page, "scroller", { configurable: true, get: () => shelf });
    vi.spyOn(page.renderRoot as ShadowRoot, "querySelector").mockReturnValue(market as never);
    drawAt(scale, (element) => (element === shelf ? { top: 300, height: 480 } : { top: 500, height: 30 }));
    page.jumpTo(2);
    expect(shelf.scrollTop).toBeCloseTo(188);
  });
});
