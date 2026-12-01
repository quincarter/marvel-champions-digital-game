// @vitest-environment happy-dom
import { html } from "lit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./mc-app.js";
import type { McApp } from "./mc-app.js";
import { McRoutePage } from "./route-page.js";
import { RouteVisit } from "./route-visit.js";
import { routeForPath } from "./routes.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("RouteVisit", () => {
  it("is alive until it ends, then aborts its signal, and ending twice does nothing more", () => {
    const visit = new RouteVisit();
    const aborted = vi.fn();
    visit.signal.addEventListener("abort", aborted);
    expect(visit.alive).toBe(true);
    visit.end();
    visit.end();
    expect(visit.alive).toBe(false);
    expect(visit.signal.aborted).toBe(true);
    expect(aborted).toHaveBeenCalledTimes(1);
  });

  it("gives each visit its own id", () => {
    expect(new RouteVisit().id).not.toBe(new RouteVisit().id);
  });

  it("runs timers while alive and never after the end", () => {
    const visit = new RouteVisit();
    const once = vi.fn();
    const every = vi.fn();
    visit.setTimeout(once, 100);
    visit.setInterval(every, 50);
    vi.advanceTimersByTime(100);
    expect(once).toHaveBeenCalledTimes(1);
    expect(every).toHaveBeenCalledTimes(2);
    visit.end();
    vi.advanceTimersByTime(1000);
    expect(every).toHaveBeenCalledTimes(2);
  });

  it("clears a pending timeout on end, so its callback never runs", () => {
    const visit = new RouteVisit();
    const fn = vi.fn();
    visit.setTimeout(fn, 100);
    visit.end();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(200);
    expect(fn).not.toHaveBeenCalled();
  });

  it("removes a listener on end", () => {
    const visit = new RouteVisit();
    const target = new EventTarget();
    const fn = vi.fn();
    visit.listen(target, "ping", fn);
    target.dispatchEvent(new Event("ping"));
    visit.end();
    target.dispatchEvent(new Event("ping"));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("runs disposers in reverse order, and survives one that throws", () => {
    const visit = new RouteVisit();
    const order: string[] = [];
    visit.add(() => order.push("first"));
    visit.add(() => {
      throw new Error("bad teardown");
    });
    visit.add(() => order.push("last"));
    visit.end();
    expect(order).toEqual(["last", "first"]);
  });

  it("runs a disposer added after the end at once", () => {
    const visit = new RouteVisit();
    visit.end();
    const dispose = vi.fn();
    visit.add(dispose);
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it("guard settles while alive, and carries a rejection", async () => {
    const visit = new RouteVisit();
    await expect(visit.guard(Promise.resolve(7))).resolves.toBe(7);
    await expect(visit.guard(Promise.reject(new Error("no")))).rejects.toThrow("no");
  });

  it("guard never settles once the visit has ended, so no continuation runs", async () => {
    const visit = new RouteVisit();
    let release: (value: string) => void = () => {};
    const slow = new Promise<string>((resolve) => (release = resolve));
    const after = vi.fn();
    const failed = vi.fn();
    void visit.guard(slow).then(after, failed);
    visit.end();
    release("late");
    await Promise.resolve();
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(10);
    expect(after).not.toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();
  });

  it("guard ignores a rejection that arrives after the end too", async () => {
    const visit = new RouteVisit();
    let fail: (error: Error) => void = () => {};
    const slow = new Promise<string>((_, reject) => (fail = reject));
    const failed = vi.fn();
    void visit.guard(slow).catch(failed);
    visit.end();
    fail(new Error("late"));
    await vi.advanceTimersByTimeAsync(10);
    expect(failed).not.toHaveBeenCalled();
  });
});

class TestPage extends McRoutePage {
  protected override createRenderRoot(): HTMLElement {
    return this;
  }
}
if (!customElements.get("mc-test-page")) customElements.define("mc-test-page", TestPage);

describe("a routed page's visit", () => {
  it("is fresh on each connect and ends on disconnect", () => {
    const page = document.createElement("mc-test-page") as TestPage;
    document.body.append(page);
    const first = page.visit;
    expect(first.alive).toBe(true);
    page.remove();
    expect(first.alive).toBe(false);
    document.body.append(page);
    expect(page.visit).not.toBe(first);
    expect(page.visit.alive).toBe(true);
    page.remove();
  });

  it("ends when the route changes, before the next page's visit starts", async () => {
    const app = document.createElement("mc-app") as McApp;
    app.pages = new Map([
      ["decks", () => html`<mc-test-page data-page="decks"></mc-test-page>`],
      ["extras", () => html`<mc-test-page data-page="extras"></mc-test-page>`],
    ]);
    document.body.append(app);
    app.show(routeForPath("/decks")!);
    await app.updateComplete;
    const decks = app.querySelector<TestPage>("mc-test-page")!;
    const timer = vi.fn();
    decks.visit.setTimeout(timer, 100);
    const decksVisit = decks.visit;
    app.show(routeForPath("/extras")!);
    await app.updateComplete;
    const extras = app.querySelector<TestPage>("mc-test-page")!;
    expect(decksVisit.alive).toBe(false);
    expect(extras.visit.alive).toBe(true);
    expect(extras.visit).not.toBe(decksVisit);
    vi.advanceTimersByTime(500);
    expect(timer).not.toHaveBeenCalled();
    app.remove();
  });
});
