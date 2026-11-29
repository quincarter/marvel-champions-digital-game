// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { layoutScale, pageRows, revealDeltas } from "./scroll-geometry.js";

/** An element with a layout size (offset*, client*) and a drawn rect, as a scaled DOM layer reports them. */
function box(
  layout: { w: number; h: number },
  drawn: { left: number; top: number; w: number; h: number },
): HTMLElement {
  const el = document.createElement("div");
  Object.defineProperty(el, "offsetWidth", { value: layout.w });
  Object.defineProperty(el, "offsetHeight", { value: layout.h });
  Object.defineProperty(el, "clientHeight", { value: layout.h });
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
});
