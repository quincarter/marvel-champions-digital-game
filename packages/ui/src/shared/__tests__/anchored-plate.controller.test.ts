import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../components/mc-tip-plate/mc-tip-plate.js";
import "../../components/layout/mc-term-tip/mc-term-tip.js";
import type { McTipPlate } from "../../components/mc-tip-plate/McTipPlate.js";
import type { McTermTip } from "../../components/layout/mc-term-tip/McTermTip.js";
import { samePlacement } from "../anchored-plate.controller.js";

/** A ResizeObserver the test drives: what is watched, a delivery with no window event, and the disconnect. */
class FakeObserver {
  static all: FakeObserver[] = [];
  readonly watched = new Set<Element>();
  disconnected = false;
  constructor(readonly callback: () => void) {
    FakeObserver.all.push(this);
  }
  observe(element: Element): void {
    this.watched.add(element);
  }
  unobserve(element: Element): void {
    this.watched.delete(element);
  }
  disconnect(): void {
    this.disconnected = true;
    this.watched.clear();
  }
  static live(): FakeObserver[] {
    return FakeObserver.all.filter((o) => !o.disconnected);
  }
}

const box = (x: number, y: number, width = 20, height = 20) =>
  ({ x, y, width, height, left: x, top: y, right: x + width, bottom: y + height, toJSON: () => ({}) }) as DOMRect;

/** An anchor in the page whose box the test moves. */
function anchorAt(rect: { x: number; y: number }): { el: HTMLElement; move: (x: number, y: number) => void } {
  const el = document.createElement("button");
  let at = rect;
  el.getBoundingClientRect = () => box(at.x, at.y);
  document.body.append(el);
  return {
    el,
    move: (x, y) => {
      at = { x, y };
    },
  };
}

beforeEach(() => {
  FakeObserver.all = [];
  vi.stubGlobal("ResizeObserver", FakeObserver);
  vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
    cb();
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

async function plate(anchor: Element | null): Promise<McTipPlate> {
  const el = document.createElement("mc-tip-plate") as McTipPlate;
  el.anchor = anchor;
  // The host fills the screen (a layout engine would say so; happy-dom has none).
  el.getBoundingClientRect = () => box(0, 0, 1024, 768);
  document.body.append(el);
  await el.updateComplete;
  await el.updateComplete;
  return el;
}

async function term(anchor: Element | null): Promise<McTermTip> {
  const el = document.createElement("mc-term-tip") as McTermTip;
  el.anchor = anchor;
  document.body.append(el);
  await el.updateComplete;
  await el.updateComplete;
  return el;
}

describe("the shared anchored-plate lifecycle", () => {
  it("follows a reflow that fires no window event: the anchor moving is delivered by the resize observer", async () => {
    const anchor = anchorAt({ x: 100, y: 100 });
    const el = await plate(anchor.el);
    const first = el.placement!.panel.y;
    anchor.move(100, 300);
    // No window resize or scroll: only the geometry observer reports it.
    FakeObserver.live()[0]!.callback();
    await el.updateComplete;
    expect(el.placement!.panel.y).toBeGreaterThan(first);
  });

  it("watches the host, the anchor and the plate, and follows an anchor that is replaced", async () => {
    const one = anchorAt({ x: 100, y: 100 });
    const two = anchorAt({ x: 400, y: 200 });
    const el = await plate(one.el);
    const observer = FakeObserver.live()[0]!;
    expect(observer.watched.has(el)).toBe(true);
    expect(observer.watched.has(one.el)).toBe(true);
    expect(observer.watched.has(el.shadowRoot!.querySelector(".plate")!)).toBe(true);
    el.anchor = two.el;
    await el.updateComplete;
    expect(observer.watched.has(one.el)).toBe(false);
    expect(observer.watched.has(two.el)).toBe(true);
  });

  it("measures on a window resize and on a scroll inside a nested scroller", async () => {
    const anchor = anchorAt({ x: 100, y: 100 });
    const el = await plate(anchor.el);
    const first = el.placement!.panel.y;
    const scroller = document.createElement("div");
    document.body.append(scroller);
    anchor.move(100, 250);
    // A scroll event does not bubble: only the capturing listener on the window hears a nested scroller's.
    scroller.dispatchEvent(new Event("scroll"));
    await el.updateComplete;
    const afterScroll = el.placement!.panel.y;
    expect(afterScroll).toBeGreaterThan(first);
    anchor.move(100, 400);
    window.dispatchEvent(new Event("resize"));
    await el.updateComplete;
    expect(el.placement!.panel.y).toBeGreaterThan(afterScroll);
  });

  it("releases everything when removed, and sets up once more when attached again", async () => {
    const anchor = anchorAt({ x: 100, y: 100 });
    const el = await plate(anchor.el);
    const first = FakeObserver.live()[0]!;
    const spy = vi.spyOn(anchor.el, "getBoundingClientRect");
    el.remove();
    expect(first.disconnected).toBe(true);
    spy.mockClear();
    window.dispatchEvent(new Event("resize"));
    window.dispatchEvent(new Event("scroll"));
    expect(spy).not.toHaveBeenCalled();
    document.body.append(el);
    await el.updateComplete;
    expect(FakeObserver.live()).toHaveLength(1);
    expect(FakeObserver.live()[0]!.watched.has(anchor.el)).toBe(true);
    spy.mockClear();
    window.dispatchEvent(new Event("resize"));
    expect(spy).toHaveBeenCalled();
  });

  it("treats an anchor that left the page as no anchor: the tip plate centres, the term tip hides", async () => {
    const one = anchorAt({ x: 100, y: 100 });
    const tip = await plate(one.el);
    const word = anchorAt({ x: 100, y: 100 });
    const hint = await term(word.el);
    expect(hint.place).not.toBeNull();
    one.el.remove();
    word.el.remove();
    window.dispatchEvent(new Event("resize"));
    await tip.updateComplete;
    await hint.updateComplete;
    expect(hint.place).toBeNull();
    expect(hint.shadowRoot!.querySelector<HTMLElement>(".plate")!.style.visibility).toBe("hidden");
    // Centred on the screen, as with no anchor at all.
    expect(tip.placement).not.toBeNull();
  });

  it("does not loop: a measure that finds nothing changed sets no state", async () => {
    const anchor = anchorAt({ x: 100, y: 100 });
    const el = await plate(anchor.el);
    const before = el.placement;
    FakeObserver.live()[0]!.callback();
    window.dispatchEvent(new Event("resize"));
    expect(el.placement).toBe(before);
  });
});

describe("samePlacement", () => {
  it("compares plain nested values field by field", () => {
    expect(samePlacement({ a: 1, b: { c: true } }, { a: 1, b: { c: true } })).toBe(true);
    expect(samePlacement({ a: 1, b: { c: true } }, { a: 1, b: { c: false } })).toBe(false);
    expect(samePlacement(null, { a: 1 })).toBe(false);
    expect(samePlacement({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });
});
