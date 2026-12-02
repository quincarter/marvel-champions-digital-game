// @vitest-environment happy-dom
/** The campaign host of one routed visit: draws gated, loads latest-wins and visit-scoped, hand-overs that can be refused. */
import { describe, expect, it, vi } from "vitest";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { RouteVisit } from "../../../router/route-visit.js";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { RoutedCampaignHost } from "./campaign-route-host.js";

function hostOf(
  overrides: { ready?: () => boolean; settled?: (fn: () => void) => Promise<boolean>; sceneUp?: () => boolean } = {},
) {
  const visit = new RouteVisit();
  const redraw = vi.fn();
  const focus = vi.fn();
  const leaving = vi.fn();
  const host = new RoutedCampaignHost<"div">({
    visit,
    sceneUp: overrides.sceneUp ?? (() => true),
    element: document.createElement("div") as never,
    leases: {} as PictureLeases,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: overrides.ready ?? (() => true),
    redraw,
    settled:
      overrides.settled ??
      (async (fn) => {
        fn();
        return true;
      }),
    focus: { focus, focused: "cta" },
    stops: () => new Map(),
    onLeaving: leaving,
  });
  return { visit, host, redraw, focus, leaving };
}

describe("RoutedCampaignHost", () => {
  it("draws only while the visit is open, not leaving and ready", async () => {
    let ready = false;
    const { visit, host, redraw } = hostOf({ ready: () => ready });
    host.draw();
    expect(redraw).not.toHaveBeenCalled();
    ready = true;
    host.draw();
    expect(redraw).toHaveBeenCalledTimes(1);
    visit.end();
    host.draw();
    expect(redraw).toHaveBeenCalledTimes(1);
  });

  it("a newer load of the same key makes the older one stale, and the visit ending makes every one stale", async () => {
    const { visit, host } = hostOf();
    let first!: (value: string) => void;
    let firstSignal!: AbortSignal;
    const one = host.load("run", (signal) => {
      firstSignal = signal;
      return new Promise<string>((resolve) => (first = resolve));
    });
    const two = host.load("run", async () => "newer");
    expect(firstSignal.aborted).toBe(true);
    first("older");
    expect(await one).toEqual({ status: "stale" });
    expect(await two).toEqual({ status: "ok", value: "newer" });
    let late!: (value: string) => void;
    const three = host.load("run", () => new Promise<string>((resolve) => (late = resolve)));
    visit.end();
    late("after leaving");
    expect(await three).toEqual({ status: "stale" });
    expect(await host.load("run", async () => "x")).toEqual({ status: "stale" });
  });

  it("a load that rejects is an error only while it is the latest", async () => {
    const { host } = hostOf();
    const failed = await host.load("run", async () => {
      throw new Error("storage");
    });
    expect(failed.status).toBe("error");
  });

  it("an accepted hand-over ends the signal and keeps the page leaving", async () => {
    const { host, leaving } = hostOf();
    expect(await host.navigate(() => true)).toBe(true);
    expect(host.signal.aborted).toBe(true);
    expect(host.leaving).toBe(true);
    expect(leaving).toHaveBeenCalledWith(true);
    // A second hand-over is refused at once.
    expect(await host.navigate(() => true)).toBe(false);
  });

  it("a refused, thrown or rejected hand-over gives the page back and draws it again", async () => {
    const { host, redraw } = hostOf();
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await host.navigate(() => false)).toBe(false);
    expect(host.leaving).toBe(false);
    expect(await host.navigate(() => Promise.reject(new Error("chunk")))).toBe(false);
    expect(
      await host.navigate(() => {
        throw new Error("sync");
      }),
    ).toBe(false);
    expect(host.leaving).toBe(false);
    expect(host.signal.aborted).toBe(false);
    expect(redraw).toHaveBeenCalledTimes(3);
    error.mockRestore();
  });

  it("takes no input while a hand-over is pending: a second press is refused, and a focus move does nothing", async () => {
    const { host, focus } = hostOf();
    let accept!: (accepted: boolean) => void;
    const first = host.navigate(() => new Promise<boolean>((resolve) => (accept = resolve)));
    expect(await host.navigate(() => true)).toBe(false);
    host.route.focusKey("cta");
    expect(focus).not.toHaveBeenCalled();
    accept(true);
    expect(await first).toBe(true);
  });

  it("a hand-over that ends after the page went touches nothing of it", async () => {
    const { visit, host, redraw } = hostOf();
    let refuse!: (accepted: boolean) => void;
    const pending = host.navigate(() => new Promise<boolean>((resolve) => (refuse = resolve)));
    visit.end();
    refuse(false);
    expect(await pending).toBe(false);
    expect(redraw).not.toHaveBeenCalled();
  });

  it("runs an after-draw step only while open and not leaving", async () => {
    const { visit, host } = hostOf();
    const step = vi.fn();
    expect(await host.after(step)).toBe(true);
    expect(step).toHaveBeenCalledTimes(1);
    await host.navigate(() => true);
    await host.after(step);
    expect(step).toHaveBeenCalledTimes(1);
    visit.end();
    expect(await host.after(step)).toBe(false);
  });

  it("a pending after-draw step answers false when the scene behind the mounted page went before it settled", async () => {
    let up = true;
    let release!: () => void;
    const { host } = hostOf({
      sceneUp: () => up,
      // The route's settle only checks the visit and leaving, so it still runs the wrapper and says it settled.
      settled: async (fn) => {
        await new Promise<void>((resolve) => (release = resolve));
        fn();
        return true;
      },
    });
    const step = vi.fn();
    const pending = host.after(step);
    up = false;
    release();
    expect(await pending).toBe(false);
    expect(step).not.toHaveBeenCalled();
  });

  it("reads the focus and the page's size, and runs its own cleanups when the visit ends", () => {
    const { visit, host } = hostOf();
    expect(host.route.focused).toBe("cta");
    expect(host.frame.phone).toBe(false);
    const cleanup = vi.fn();
    host.own(cleanup);
    visit.end();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(host.signal.aborted).toBe(true);
    host.own(cleanup);
    expect(cleanup).toHaveBeenCalledTimes(2);
  });
});
