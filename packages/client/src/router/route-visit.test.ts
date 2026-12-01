// @vitest-environment happy-dom
import { html } from "lit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./mc-app.js";
import type { McApp } from "./mc-app.js";
import { McRoutePage } from "./route-page.js";
import { isVisitEnded, RouteVisit } from "./route-visit.js";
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
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const visit = new RouteVisit();
    const order: string[] = [];
    visit.add(() => order.push("first"));
    visit.add(() => {
      throw new Error("bad teardown");
    });
    visit.add(() => order.push("last"));
    visit.end();
    expect(order).toEqual(["last", "first"]);
    quiet.mockRestore();
  });

  it("runs a disposer added after the end at once", () => {
    const visit = new RouteVisit();
    visit.end();
    const dispose = vi.fn();
    visit.add(dispose);
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it("lets a teardown, a listener and a timer be removed early, leaving nothing held", () => {
    const visit = new RouteVisit();
    const dispose = vi.fn();
    const target = new EventTarget();
    const heard = vi.fn();
    const fired = vi.fn();
    visit.add(dispose)();
    visit.listen(target, "ping", heard)();
    visit.setTimeout(fired, 10).cancel();
    visit.setInterval(fired, 10).cancel();
    target.dispatchEvent(new Event("ping"));
    vi.advanceTimersByTime(100);
    expect(visit.held).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    visit.end();
    expect(dispose).not.toHaveBeenCalled();
    expect(heard).not.toHaveBeenCalled();
    expect(fired).not.toHaveBeenCalled();
  });

  it("holds nothing for timers that fired or were cancelled, however many a long visit schedules", () => {
    const visit = new RouteVisit();
    const fired = vi.fn();
    for (let i = 0; i < 5000; i++) visit.setTimeout(fired, i % 50);
    for (let i = 0; i < 2000; i++) visit.setTimeout(fired, 1000).cancel();
    vi.advanceTimersByTime(100);
    expect(fired).toHaveBeenCalledTimes(5000);
    expect(visit.held).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(visit.alive).toBe(true);
  });

  it("schedules nothing and runs nothing once ended", () => {
    const visit = new RouteVisit();
    visit.end();
    const fn = vi.fn();
    visit.setTimeout(fn, 1);
    visit.setInterval(fn, 1);
    visit.listen(window, "resize", fn);
    expect(visit.run(fn)).toBeUndefined();
    vi.advanceTimersByTime(10);
    window.dispatchEvent(new Event("resize"));
    expect(fn).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(visit.held).toBe(0);
  });

  it("run calls back at once while alive and hands back the result", () => {
    const visit = new RouteVisit();
    expect(visit.run(() => 3)).toBe(3);
  });

  it("guard carries the outcome while alive", async () => {
    const visit = new RouteVisit();
    await expect(visit.guard(Promise.resolve(7))).resolves.toBe(7);
    await expect(visit.guard(Promise.reject(new Error("no")))).rejects.toThrow("no");
  });

  it("guard rejects with VisitEnded when the visit ends while it waits, so the caller's finally runs", async () => {
    const visit = new RouteVisit();
    const slow = new Promise<string>(() => {});
    const after = vi.fn();
    const cleanup = vi.fn();
    const flow = (async () => {
      try {
        after(await visit.guard(slow));
      } finally {
        cleanup();
      }
    })();
    visit.end();
    const error = await flow.catch((e: unknown) => e);
    expect(isVisitEnded(error)).toBe(true);
    expect(error).toBeInstanceOf(DOMException);
    expect((error as DOMException).name).toBe("AbortError");
    expect(visit.signal.reason).toBe(error);
    expect(after).not.toHaveBeenCalled();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("guard rejects with VisitEnded for an outcome that lands after the end, value or error", async () => {
    const visit = new RouteVisit();
    let release: (value: string) => void = () => {};
    let fail: (error: Error) => void = () => {};
    const late = visit.guard(new Promise<string>((resolve) => (release = resolve)));
    const lateError = visit.guard(new Promise<string>((_, reject) => (fail = reject)));
    visit.end();
    release("late");
    fail(new Error("late"));
    expect(isVisitEnded(await late.catch((e: unknown) => e))).toBe(true);
    expect(isVisitEnded(await lateError.catch((e: unknown) => e))).toBe(true);
  });

  it("guard on an already ended visit rejects with VisitEnded", async () => {
    const visit = new RouteVisit();
    visit.end();
    expect(isVisitEnded(await visit.guard(Promise.resolve(1)).catch((e: unknown) => e))).toBe(true);
  });

  it("then never calls back when the value is queued before the end but the continuation would run after it", async () => {
    // The reviewer's case: the promise is already resolved, and the end lands in a microtask before the continuation.
    const visit = new RouteVisit();
    const mutate = vi.fn();
    visit.then(visit.guard(Promise.resolve(1)), mutate);
    queueMicrotask(() => visit.end());
    await vi.advanceTimersByTimeAsync(10);
    expect(mutate).not.toHaveBeenCalled();
  });

  it("then calls back while alive, and hands an error to onError", async () => {
    const visit = new RouteVisit();
    const got = vi.fn();
    const failed = vi.fn();
    visit.then(Promise.resolve(1), got);
    visit.then(Promise.reject(new Error("no")), got, failed);
    await vi.advanceTimersByTimeAsync(0);
    expect(got).toHaveBeenCalledWith(1);
    expect(failed).toHaveBeenCalledWith(new Error("no"));
  });

  it("spawn with run never mutates when the end lands between the await and the side effect", async () => {
    const visit = new RouteVisit();
    const mutate = vi.fn();
    const done = visit.spawn(async () => {
      const value = await visit.guard(Promise.resolve(1));
      visit.run(() => mutate(value));
    });
    queueMicrotask(() => visit.end());
    await done;
    expect(mutate).not.toHaveBeenCalled();
  });

  it("spawn drops VisitEnded from a guarded await, runs finally, and passes the visit's signal", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const visit = new RouteVisit();
    const cleanup = vi.fn();
    let seen: AbortSignal | null = null;
    const done = visit.spawn(async (signal) => {
      seen = signal;
      try {
        await visit.guard(new Promise(() => {}));
      } finally {
        cleanup();
      }
    });
    visit.end();
    await expect(done).resolves.toBeUndefined();
    expect(seen).toBe(visit.signal);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(quiet).not.toHaveBeenCalled();
    quiet.mockRestore();
  });

  it("spawn reports any other error", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const visit = new RouteVisit();
    await visit.spawn(async () => {
      throw new Error("broken");
    });
    expect(quiet).toHaveBeenCalledWith(new Error("broken"));
    quiet.mockRestore();
  });

  it("spawn starts nothing on an ended visit", async () => {
    const visit = new RouteVisit();
    visit.end();
    const task = vi.fn(async () => {});
    await visit.spawn(task);
    expect(task).not.toHaveBeenCalled();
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
