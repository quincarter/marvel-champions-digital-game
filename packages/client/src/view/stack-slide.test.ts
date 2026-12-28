import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { closedStack, FAN_MS } from "./stack-fan.js";
import { slideShare, StackSlides, stackWindows, windowAt, type Slide, type Windows } from "./stack-slide.js";

const area: Rect = { x: 13, y: 200, width: 230, height: 110 };
const ids = ["a", "b", "c", "d", "e", "f", "g"];
const windows = (front: number): Windows => stackWindows(ids, area, closedStack(area, ids.length, front, "attached")!);

/** The windows at share `share`, left to right with no gap and no overlap, or the first place they are not. */
const gaps = (slide: Slide, share: number): number => {
  let x = area.x;
  let worst = 0;
  for (const id of ids) {
    const at = windowAt(slide.from.get(id)!, slide.to.get(id)!, share);
    worst = Math.max(worst, Math.abs(at.x - x));
    x = at.x + at.width;
  }
  return Math.max(worst, Math.abs(x - (area.x + area.width)));
};

describe("a closed stack's front card changing", () => {
  const start = (still = false): { slides: StackSlides; slide: Slide | null } => {
    const slides = new StackSlides();
    slides.drawn("upgrade", ids, area, 0, windows(0), 1000, still);
    return { slides, slide: slides.drawn("upgrade", ids, area, 3, windows(3), 2000, still) };
  };

  it("widens one window as the other narrows, the stack's place shared out all the way", () => {
    const { slide } = start();
    expect(slide!.from.get("d")!.width).toBeLessThan(slide!.to.get("d")!.width);
    expect(slide!.from.get("a")!.width).toBeGreaterThan(slide!.to.get("a")!.width);
    for (const share of [0, 0.3, 0.7, 1]) expect(gaps(slide!, share)).toBeLessThan(0.001);
    expect(slideShare(slide!, 2000)).toBe(0);
    expect(slideShare(slide!, 2000 + FAN_MS)).toBe(1);
  });

  it("carries on through a redraw, and from where it is when the front changes again", () => {
    const { slides, slide } = start();
    expect(slides.drawn("upgrade", ids, area, 3, windows(3), 2100, false)).toBe(slide);
    const next = slides.drawn("upgrade", ids, area, 4, windows(4), 2100, false)!;
    const there = windowAt(slide!.from.get("d")!, slide!.to.get("d")!, slideShare(slide!, 2100));
    expect(next.from.get("d")).toEqual(there);
    expect(slides.drawn("upgrade", ids, area, 4, windows(4), 2100 + FAN_MS, false)).toBeNull();
  });

  it("forgets a stack that a draw leaves out, so it comes back at rest", () => {
    const slides = new StackSlides();
    slides.nextDraw();
    slides.drawn("upgrade", ids, area, 0, windows(0), 1000, false);
    slides.nextDraw();
    slides.nextDraw();
    expect(slides.drawn("upgrade", ids, area, 3, windows(3), 2000, false)).toBeNull();
    slides.nextDraw();
    expect(slides.drawn("upgrade", ids, area, 4, windows(4), 3000, false)).not.toBeNull();
  });

  it("jumps when a card joins or leaves partway", () => {
    const { slides } = start();
    const fewer = ids.slice(1);
    const lie = stackWindows(fewer, area, closedStack(area, fewer.length, 2, "attached")!);
    expect(slides.drawn("upgrade", fewer, area, 2, lie, 2100, false)).toBeNull();
  });

  it("jumps with reduced motion, and where the cards or the place have changed", () => {
    expect(start(true).slide).toBeNull();
    const { slides } = start();
    expect(slides.drawn("upgrade", ids, { ...area, y: 300 }, 1, windows(1), 2050, false)).toBeNull();
  });
});
