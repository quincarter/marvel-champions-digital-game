/**
 * Every element that reads screen pixels and writes layout pixels, at no scale and under couch mode's 2.5: the layout-pixel
 * answer is the same at both.
 */
import { html } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../../components/layout/mc-term-tip/mc-term-tip.js";
import "../../components/mc-context-menu/mc-context-menu.js";
import "../../components/mc-dialog/mc-dialog.js";
import "../../components/mc-filter-bar/mc-filter-bar.js";
import "../../components/mc-game-log/mc-game-log.js";
import "../../components/mc-shelf-roster/mc-shelf-roster.js";
import "../../components/mc-tab-rail/mc-tab-rail.js";
import "../../components/mc-tip-plate/mc-tip-plate.js";
import "../../components/mc-volume-slider/mc-volume-slider.js";
import "../../components/mc-windowed-list/mc-windowed-list.js";
import { layoutScale, surroundingScale } from "../layout-scale.js";
import { drawAt, type DrawnBox } from "../test-scale.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const define = (element: Element, values: Record<string, unknown>): void => {
  for (const [name, value] of Object.entries(values))
    Object.defineProperty(element, name, { configurable: true, writable: true, value });
};

async function mount<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
): Promise<HTMLElementTagNameMap[K]> {
  const element = document.createElement(tag);
  Object.assign(element, props);
  document.body.append(element);
  await (element as unknown as { updateComplete: Promise<unknown> }).updateComplete;
  return element;
}

const inside = <T extends Element = HTMLElement>(host: Element, selector: string): T =>
  host.shadowRoot!.querySelector<T>(selector)!;

describe("layoutScale", () => {
  it("is exactly 1 for a fractional width that offsetWidth rounds", () => {
    const element = document.createElement("div");
    element.getBoundingClientRect = () => ({ width: 100.4, height: 39.6 }) as DOMRect;
    define(element, { offsetWidth: 100, offsetHeight: 40 });
    expect(layoutScale(element)).toEqual({ x: 1, y: 1 });
  });

  it("reads the factor, and finds it above a box-less node across a shadow root", () => {
    drawAt(2.5, (element) => (element.tagName === "SPAN" ? { width: 0, height: 0 } : null));
    const host = document.createElement("div");
    const span = document.createElement("span");
    host.attachShadow({ mode: "open" }).append(span);
    expect(layoutScale(host)).toEqual({ x: 2.5, y: 2.5 });
    expect(surroundingScale(span)).toEqual({ x: 2.5, y: 2.5 });
  });
});

/** Where each plate went at 1, which the 2.5 run must repeat. */
const seen: { plate?: number[]; term?: number[] } = {};

describe.each([1, 2.5])("elements drawn at %s", (scale) => {
  it("tab rail scrolls its chosen cell into view in layout pixels", async () => {
    const rail = await mount("mc-tab-rail", { tabs: [{ id: "a", label: "A" }], selected: "a" });
    const scroller = document.createElement("div");
    define(scroller, { scrollWidth: 600, clientWidth: 200, scrollLeft: 0 });
    drawAt(scale, (element) =>
      element === scroller ? { width: 200 } : element.tagName === "MC-BUTTON" ? { left: 300 } : null,
    );
    await rail.revealSelected(scroller);
    expect(scroller.scrollLeft).toBeCloseTo(200);
  });

  it("game log scrolls the stepped-to card name into view in layout pixels", async () => {
    const card = { cardId: "01001", start: 0, end: 10 };
    const log = await mount("mc-game-log", {
      cue: true,
      lines: [{ id: "l1", ref: "R1.1", text: "Spider-Man", voice: "player", tags: [], cards: [card] }],
    });
    const scroller = log.scroller!;
    define(scroller, { scrollTop: 0 });
    drawAt(scale, (element) =>
      element === scroller ? { height: 100 } : element.classList.contains("card") ? { top: 180, height: 20 } : null,
    );
    log.cuedCard?.removeAttribute("data-cued");
    expect(log.moveCue(1)).toBe(true);
    expect(scroller.scrollTop).toBeCloseTo(100);
  });

  it("filter bar clips only the chips past its packed rows", async () => {
    const chips = [
      { id: "a", label: "A", selected: false },
      { id: "b", label: "B", selected: false },
    ];
    const bar = await mount("mc-filter-bar", { chips, rows: 2, rowHeight: 40, gap: 8 });
    const box = inside(bar, ".bar");
    define(box, { clientHeight: 88 });
    const [first, second] = [...bar.shadowRoot!.querySelectorAll(".chip")];
    drawAt(scale, (element) =>
      element === first ? { top: 48, height: 40 } : element === second ? { top: 96, height: 40 } : null,
    );
    bar.requestUpdate();
    await bar.updateComplete;
    await vi.waitFor(() => expect(second!.hasAttribute("clipped")).toBe(true));
    expect(first!.hasAttribute("clipped")).toBe(false);
  });

  it("shelf roster names the first tile past a sliver of a layout pixel", async () => {
    const roster = await mount("mc-shelf-roster");
    const row = document.createElement("div");
    define(row, { scrollLeft: 0, clientWidth: 100, scrollWidth: 400 });
    row.scrollBy = () => undefined;
    for (const key of ["entry:gone", "entry:next"]) {
      const tile = document.createElement("div");
      tile.dataset.key = key;
      row.append(tile);
    }
    define(roster, { rowOf: () => row });
    drawAt(scale, (element) =>
      (element as HTMLElement).dataset.key === "entry:gone" ? { left: -99.4, width: 100 } : null,
    );
    expect(roster.pageShelf("core", 1)).toBe("next");
  });

  it("tip plate is placed in its own layout pixels", async () => {
    const anchor = document.createElement("div");
    document.body.append(anchor);
    drawAt(scale, (element) =>
      element === anchor
        ? { left: 300, top: 100, width: 40, height: 20 }
        : element.tagName === "MC-TIP-PLATE"
          ? { width: 800, height: 600 }
          : null,
    );
    const plate = await mount("mc-tip-plate", { anchor });
    const { x, y, width } = plate.placement!.panel;
    seen.plate ??= [x, y, width].map(Math.round);
    expect([x, y, width].map(Math.round)).toEqual(seen.plate);
    expect(plate.placement!.arrowX).toBeCloseTo(320);
  });

  it("term tip is placed from the window as the page lays it out", async () => {
    vi.stubGlobal("innerWidth", 800 * scale);
    vi.stubGlobal("innerHeight", 600 * scale);
    const anchor = document.createElement("span");
    document.body.append(anchor);
    drawAt(scale, (element) =>
      element === anchor ? { left: 700, top: 560, width: 40, height: 20 } : { width: 100, height: 40 },
    );
    const tip = await mount("mc-term-tip", { anchor });
    const place = tip.place!;
    // Pulled inside an 800 x 600 page and flipped above the word, whatever the scale.
    expect(place.above).toBe(true);
    expect(place.x + place.width).toBeLessThanOrEqual(800);
    expect(place.y + 40).toBeLessThanOrEqual(560);
    const at = [place.x, place.y, place.width, place.arrowX].map(Math.round);
    seen.term ??= at;
    expect(at).toEqual(seen.term);
  });

  it("volume slider reads a press along its scaled track", async () => {
    const slider = await mount("mc-volume-slider");
    const track = slider.track!;
    drawAt(scale, (element) => (element === track ? { width: 118 } : null));
    const shares: number[] = [];
    slider.addEventListener("mc-slide", (event) => shares.push((event as CustomEvent<{ share: number }>).detail.share));
    for (const type of ["pointerdown", "pointerup"])
      track.dispatchEvent(
        new PointerEvent(type, { clientX: 34 * scale, clientY: 5 * scale, pointerId: 1, buttons: 1 }),
      );
    expect(shares).toEqual([0.25]);
  });

  it("windowed list says where an item is in screen pixels", async () => {
    const list = await mount("mc-windowed-list", {
      count: 30,
      rowHeight: 100,
      columns: 2,
      columnGap: 10,
      rowGap: 8,
      renderItem: () => html``,
    });
    define(list, { clientWidth: 210, scrollTop: 50 });
    drawAt(scale, (element) => (element === list ? { left: 20, top: 40, width: 210, height: 300 } : null));
    expect(list.rectOfIndex(3)).toEqual({
      x: (20 + 110) * scale,
      y: (40 + 100 - 50) * scale,
      width: 100 * scale,
      height: 92 * scale,
    });
  });

  it("dialog follows a swipe on its grab handle in layout pixels", async () => {
    const dialog = await mount("mc-dialog", { grab: true, heading: "Title" });
    const box = inside(dialog, ".box");
    drawAt(scale, (element) => (element === box ? { width: 300, height: 400 } : null));
    const grab = inside(dialog, ".grab");
    for (const [type, y] of [
      ["pointerdown", 10],
      ["pointermove", 70],
    ] as const)
      grab.dispatchEvent(new PointerEvent(type, { clientY: y * scale, pointerId: 1, pointerType: "touch" }));
    expect(box.style.transform).toBe("translateY(60px)");
  });

  describe("context menu", () => {
    async function open(x: number, y: number, popover: boolean, layer: DrawnBox = {}) {
      vi.stubGlobal("innerWidth", 1000);
      vi.stubGlobal("innerHeight", 800);
      const proto = HTMLElement.prototype as unknown as { showPopover?: unknown };
      const had = Object.getOwnPropertyDescriptor(proto, "showPopover");
      Object.defineProperty(proto, "showPopover", { configurable: true, value: popover ? () => {} : undefined });
      drawAt(scale, (element) => (element.classList.contains("layer") ? layer : null));
      const menu = await mount("mc-context-menu");
      menu.model = { x, y, label: "Menu", items: [{ key: "a", label: "A" }] };
      await menu.updateComplete;
      if (had) Object.defineProperty(proto, "showPopover", had);
      else delete proto.showPopover;
      const style = inside(menu, ".menu").style;
      const at = [style.getPropertyValue("--menu-x"), style.getPropertyValue("--menu-y")];
      return { at, layer: inside(menu, ".layer") };
    }

    it("in the top layer is scaled with the page and opens at the press", async () => {
      const { at, layer } = await open(100 * scale, 50 * scale, true);
      expect(at).toEqual(["100px", "50px"]);
      expect(layer.style.transform).toBe(scale === 1 ? "" : "scale(2.5)");
      expect(layer.style.width).toBe(scale === 1 ? "" : "400px");
    });

    it("stays on screen at its drawn size", async () => {
      const { at } = await open(990, 790, true);
      // 100 x 40 layout px, kept 4 screen px from the window's edges.
      expect(at).toEqual([`${(1000 - 100 * scale - 4) / scale}px`, `${(800 - 40 * scale - 4) / scale}px`]);
    });

    it("without popover is placed inside the scaled ancestor", async () => {
      const { at, layer } = await open(140 * scale, 70 * scale, false, { left: 40, top: 20 });
      expect(at).toEqual(scale === 1 ? ["140px", "70px"] : ["100px", "50px"]);
      expect(layer.style.transform).toBe("");
    });
  });
});
