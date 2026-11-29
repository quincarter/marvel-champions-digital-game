// @vitest-environment happy-dom
import type { ReactiveController, ReactiveControllerHost } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KeyedScroll } from "./keyed-scroll.js";

afterEach(() => vi.unstubAllGlobals());

/** A host that only keeps its controllers, so a test can connect and disconnect it by hand. */
function host() {
  const controllers: ReactiveController[] = [];
  const stub = {
    addController: (c: ReactiveController) => controllers.push(c),
    removeController: () => undefined,
    requestUpdate: () => undefined,
    updateComplete: Promise.resolve(true),
  } as ReactiveControllerHost;
  return { stub, disconnect: () => controllers.forEach((c) => c.hostDisconnected?.()) };
}

const frames = () => {
  const queued = new Map<number, () => void>();
  let next = 1;
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => {
    queued.set(next, fn);
    return next++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => queued.delete(id));
  return () => [...queued.values()].splice(0).forEach((fn) => fn());
};

const rect = (top: number, bottom: number) => () => ({ top, bottom, height: bottom - top }) as DOMRect;

function setup() {
  const run = frames();
  const h = host();
  const scroll = new KeyedScroll(h.stub);
  const scroller = (): HTMLElement => {
    const el = document.createElement("div");
    document.body.append(el);
    el.getBoundingClientRect = rect(0, 100);
    return el;
  };
  const item = (parent: HTMLElement): HTMLElement => {
    const el = document.createElement("div");
    el.getBoundingClientRect = rect(150, 230);
    parent.append(el);
    return el;
  };
  return { run, h, scroll, scroller, item };
}

describe("KeyedScroll", () => {
  it("brings a revealed item into view, moving only its scroller", () => {
    const { run, scroll, scroller, item } = setup();
    const s = scroller();
    const it1 = item(s);
    scroll.apply({ scroller: s, resetKey: 0, reveal: { key: 1, find: () => it1 } });
    run();
    expect(s.scrollTop).toBe(130);
  });

  it("drops a pending reveal when a reset follows", () => {
    const { run, scroll, scroller, item } = setup();
    const s = scroller();
    const it1 = item(s);
    scroll.apply({ scroller: s, resetKey: 0, reveal: { key: 1, find: () => it1 } });
    scroll.apply({ scroller: s, resetKey: 1, reveal: { key: 1, find: () => it1 } });
    run();
    expect(s.scrollTop).toBe(0);
  });

  it("drops a pending reveal when a newer reveal replaces it, and runs only the newer", () => {
    const { run, scroll, scroller, item } = setup();
    const s = scroller();
    const first = item(s);
    const second = item(s);
    const found = vi.fn();
    scroll.apply({ scroller: s, resetKey: 0, reveal: { key: 1, find: () => (found("a"), first) } });
    scroll.apply({ scroller: s, resetKey: 0, reveal: { key: 2, find: () => (found("b"), second) } });
    run();
    expect(found.mock.calls).toEqual([["b"]]);
  });

  it("drops a pending reveal when a request withdraws it (null)", () => {
    const { run, scroll, scroller, item } = setup();
    const s = scroller();
    const it1 = item(s);
    scroll.apply({ scroller: s, resetKey: 0, reveal: { key: 1, find: () => it1 } });
    scroll.apply({ scroller: s, resetKey: 0, reveal: null });
    run();
    expect(s.scrollTop).toBe(0);
  });

  it("drops a pending reveal when the same keys come for a different scroller", () => {
    const { run, scroll, scroller, item } = setup();
    const a = scroller();
    const b = scroller();
    const it1 = item(a);
    scroll.apply({ scroller: a, resetKey: 0, reveal: { key: 1, find: () => it1 } });
    scroll.apply({ scroller: b, resetKey: 0, reveal: { key: 1, find: () => it1 } });
    run();
    expect(a.scrollTop).toBe(0);
    expect(b.scrollTop).toBe(0);
  });

  it("drops a pending reveal when the host is disconnected", () => {
    const { run, h, scroll, scroller, item } = setup();
    const s = scroller();
    const it1 = item(s);
    scroll.apply({ scroller: s, resetKey: 0, reveal: { key: 1, find: () => it1 } });
    h.disconnect();
    run();
    expect(s.scrollTop).toBe(0);
  });

  it("cancel() drops a pending reveal (a list with no model or scroller)", () => {
    const { run, scroll, scroller, item } = setup();
    const s = scroller();
    const it1 = item(s);
    scroll.apply({ scroller: s, resetKey: 0, reveal: { key: 1, find: () => it1 } });
    scroll.cancel();
    run();
    expect(s.scrollTop).toBe(0);
  });
});
