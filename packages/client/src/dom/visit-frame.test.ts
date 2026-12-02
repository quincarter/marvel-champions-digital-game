import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { RouteVisit } from "../router/route-visit.js";
import { visitFrame } from "./visit-frame.js";

describe("visitFrame", () => {
  let frames: Map<number, () => void>;
  let next: number;
  const runFrames = (): void => {
    const due = [...frames.values()];
    frames.clear();
    for (const fn of due) fn();
  };
  beforeEach(() => {
    frames = new Map();
    next = 1;
    vi.stubGlobal("requestAnimationFrame", (fn: () => void) => {
      frames.set(next, fn);
      return next++;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => void frames.delete(id));
  });
  afterEach(() => vi.unstubAllGlobals());

  test("runs on the next frame while the visit is up, and leaves nothing held after it ran", () => {
    const visit = new RouteVisit();
    const fn = vi.fn();
    visitFrame(visit, fn);
    expect(fn).not.toHaveBeenCalled();
    runFrames();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(visit.held).toBe(0);
  });

  test("a frame the old visit asked for is cancelled when it ends and never runs into the next visit", () => {
    const old = new RouteVisit();
    const stale = vi.fn();
    visitFrame(old, stale);
    old.end();
    const fresh = new RouteVisit();
    const own = vi.fn();
    visitFrame(fresh, own);
    runFrames();
    expect(stale).not.toHaveBeenCalled();
    expect(own).toHaveBeenCalledTimes(1);
  });

  test("asks for no frame once the visit has ended, and cancel stops one early", () => {
    const ended = new RouteVisit();
    ended.end();
    visitFrame(ended, () => undefined);
    expect(frames.size).toBe(0);
    const visit = new RouteVisit();
    const fn = vi.fn();
    const cancel = visitFrame(visit, fn);
    cancel();
    runFrames();
    expect(fn).not.toHaveBeenCalled();
    expect(visit.held).toBe(0);
  });
});
