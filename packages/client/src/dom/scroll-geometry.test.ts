// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { layoutScale, pageRows, revealDeltas } from "./scroll-geometry.js";

/** An element with a layout size (offset*, client*) and a drawn rect, as a scaled DOM layer reports them. */
function box(
  layout: { w: number; h: number },
  drawn: { left: number; top: number; w: number; h: number },
): HTMLElement {
  const el = document.createElement("div");
  Object.defineProperty(el, "offsetWidth", { value: layout.w, configurable: true });
  Object.defineProperty(el, "offsetHeight", { value: layout.h, configurable: true });
  Object.defineProperty(el, "clientHeight", { value: layout.h, configurable: true });
  Object.defineProperty(el, "clientWidth", { value: layout.w, configurable: true });
  Object.defineProperty(el, "clientLeft", { value: 0, configurable: true });
  Object.defineProperty(el, "clientTop", { value: 0, configurable: true });
  el.getBoundingClientRect = () =>
    ({
      left: drawn.left,
      top: drawn.top,
      width: drawn.w,
      height: drawn.h,
      right: drawn.left + drawn.w,
      bottom: drawn.top + drawn.h,
    }) as DOMRect;
  return el;
}

describe("scroll geometry under a scale", () => {
  it("finds the scale from the drawn size over the layout size, and 1 where there is none", () => {
    expect(layoutScale(box({ w: 200, h: 100 }, { left: 0, top: 0, w: 140, h: 70 }))).toEqual({ x: 0.7, y: 0.7 });
    expect(layoutScale(document.createElement("div"))).toEqual({ x: 1, y: 1 });
  });

  it("converts a reveal into layout pixels on both axes, clear of the pinned names", () => {
    const scroller = box({ w: 200, h: 100 }, { left: 0, top: 0, w: 140, h: 70 });
    // Below the port by 14 drawn px and left of the pinned column by 7: 20 and -10 layout px.
    const below = box({ w: 40, h: 20 }, { left: 20, top: 56, w: 28, h: 28 });
    expect(revealDeltas(scroller, below).top).toBeCloseTo(20);
    const left = box({ w: 40, h: 20 }, { left: 7, top: 10, w: 28, h: 14 });
    expect(revealDeltas(scroller, left, { width: 21, height: 7 }).left).toBeCloseTo(-20);
    // Under a pinned row: the top is measured from below it.
    const under = box({ w: 40, h: 20 }, { left: 30, top: 3, w: 28, h: 14 });
    expect(revealDeltas(scroller, under, { width: 0, height: 7 }).top).toBeCloseTo(-5.71, 1);
    expect(revealDeltas(scroller, box({ w: 40, h: 20 }, { left: 30, top: 20, w: 28, h: 14 }))).toEqual({
      left: 0,
      top: 0,
    });
  });

  it("counts a page in layout pixels, clear of the pinned header and one row short", () => {
    const scroller = box({ w: 200, h: 400 }, { left: 0, top: 0, w: 140, h: 280 });
    expect(pageRows(scroller, 40)).toBe(9);
    expect(pageRows(scroller, 40, 40)).toBe(8);
    expect(pageRows(scroller, 1000)).toBe(1);
  });

  it("measures against the scrollport: an item in a classic scrollbar strip or under a border is not visible", () => {
    // 200 x 100 layout, a 10px vertical scrollbar (clientWidth 186 with the borders), a 6px horizontal one, a 2px border.
    const scroller = box({ w: 200, h: 100 }, { left: 0, top: 0, w: 200, h: 100 });
    Object.defineProperty(scroller, "clientWidth", { value: 186, configurable: true });
    Object.defineProperty(scroller, "clientHeight", { value: 94, configurable: true });
    Object.defineProperty(scroller, "clientLeft", { value: 2, configurable: true });
    Object.defineProperty(scroller, "clientTop", { value: 2, configurable: true });
    // Right edge at 196: past the port's right (2 + 186 = 188) by 8, though inside the outer box.
    const right = box({ w: 40, h: 20 }, { left: 156, top: 10, w: 40, h: 20 });
    expect(revealDeltas(scroller, right).left).toBeCloseTo(8);
    // Bottom edge at 98: past the port's bottom (2 + 94 = 96) by 2.
    const bottom = box({ w: 40, h: 20 }, { left: 20, top: 78, w: 40, h: 20 });
    expect(revealDeltas(scroller, bottom).top).toBeCloseTo(2);
    // Left edge at 0: under the border by 2.
    expect(revealDeltas(scroller, box({ w: 40, h: 20 }, { left: 0, top: 10, w: 40, h: 20 })).left).toBeCloseTo(-2);
    // Inside the port: nothing.
    expect(revealDeltas(scroller, box({ w: 40, h: 20 }, { left: 20, top: 10, w: 40, h: 20 }))).toEqual({
      left: 0,
      top: 0,
    });
  });
});
