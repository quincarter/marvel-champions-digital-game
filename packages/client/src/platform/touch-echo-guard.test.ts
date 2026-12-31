import { describe, expect, it } from "vitest";
import {
  DOWN_MS,
  ECHO_MS,
  ECHO_SLOP_PX,
  installTouchEchoGuard,
  TouchEchoFilter,
  type EchoTarget,
} from "./touch-echo-guard.js";

const mouse = (x: number, y: number, at: number, caps?: { firesTouchEvents?: boolean } | null) => ({
  clientX: x,
  clientY: y,
  timeStamp: at,
  ...(caps !== undefined ? { sourceCapabilities: caps } : {}),
});

describe("TouchEchoFilter", () => {
  it("takes a mouse event at the point a touch just lifted as its echo (Safari marks nothing)", () => {
    const filter = new TouchEchoFilter();
    filter.touchStart(1, 0);
    filter.touchEnd(200, 600, 1000, 0);
    expect(filter.isEcho(mouse(200, 600, 1010))).toBe(true);
    expect(filter.isEcho(mouse(200 + ECHO_SLOP_PX, 600, 1000 + ECHO_MS))).toBe(true);
  });

  it("lets a mouse through once the echo window has passed, or away from the touch", () => {
    const filter = new TouchEchoFilter();
    filter.touchStart(1, 0);
    filter.touchEnd(200, 600, 1000, 0);
    expect(filter.isEcho(mouse(200, 600, 1001 + ECHO_MS))).toBe(false);
    expect(filter.isEcho(mouse(200 + ECHO_SLOP_PX + 1, 600, 1010))).toBe(false);
    expect(filter.isEcho(mouse(200, 600, 900)), "a mouse event from before the touch lifted").toBe(false);
  });

  it("lets a mouse through when no touch happened", () => {
    expect(new TouchEchoFilter().isEcho(mouse(10, 10, 5))).toBe(false);
  });

  it("takes any mouse event while a finger is still down as an echo", () => {
    const filter = new TouchEchoFilter();
    filter.touchStart(2, 0);
    filter.touchEnd(50, 50, 100, 1);
    expect(filter.isEcho(mouse(400, 400, 100 + DOWN_MS))).toBe(true);
  });

  it("stops believing a finger is down once no touch event has come for a while (its lift went unheard)", () => {
    const filter = new TouchEchoFilter();
    filter.touchStart(1, 100);
    expect(filter.isEcho(mouse(400, 400, 101 + DOWN_MS))).toBe(false);
  });

  it("believes a browser that marks its echoes (Chromium), either way", () => {
    const filter = new TouchEchoFilter();
    expect(filter.isEcho(mouse(1, 1, 1, { firesTouchEvents: true }))).toBe(true);
    filter.touchStart(1, 0);
    filter.touchEnd(1, 1, 1, 0);
    expect(filter.isEcho(mouse(1, 1, 2, { firesTouchEvents: false }))).toBe(false);
    expect(filter.isEcho(mouse(1, 1, 2, null)), "a constructed event: no capabilities, so the timing decides").toBe(
      true,
    );
  });
});

describe("installTouchEchoGuard", () => {
  /** A window stand-in that records the listeners and dispatches to them. */
  function fakeWindow() {
    const listeners = new Map<string, ((event: Event) => void)[]>();
    const target: EchoTarget = {
      addEventListener: (type, listener, options) => {
        expect(options.capture, `${type} is heard in the capture phase`).toBe(true);
        listeners.set(type, [...(listeners.get(type) ?? []), listener]);
      },
    };
    const fire = (type: string, event: object): void => {
      for (const listener of listeners.get(type) ?? []) listener(event as Event);
    };
    return { target, fire, types: () => [...listeners.keys()] };
  }

  const touch = (x: number, y: number, at: number, fingers: number) => ({
    timeStamp: at,
    touches: { length: fingers },
    changedTouches: [{ clientX: x, clientY: y }],
  });

  it("stops the mousedown and mouseup a tap echoes, and leaves click and a later real mouse alone", () => {
    const win = fakeWindow();
    installTouchEchoGuard(win.target);
    win.fire("touchstart", touch(100, 300, 10, 1));
    win.fire("touchend", touch(100, 300, 20, 0));
    const stopped: string[] = [];
    for (const type of ["mousemove", "mousedown", "mouseup"]) {
      win.fire(type, { ...mouse(100, 300, 40), stopImmediatePropagation: () => stopped.push(type) });
    }
    expect(stopped).toEqual(["mousemove", "mousedown", "mouseup"]);
    let later = false;
    win.fire("mousedown", { ...mouse(100, 300, 40 + ECHO_MS), stopImmediatePropagation: () => (later = true) });
    expect(later, "a real click after the echo window").toBe(false);
  });

  it("hears a lift on the touched element, which a redraw may have taken off the page before the window heard it", () => {
    const win = fakeWindow();
    installTouchEchoGuard(win.target);
    const own = new Map<string, (event: Event) => void>();
    const element = { addEventListener: (type: string, listener: (event: Event) => void) => own.set(type, listener) };
    win.fire("touchstart", { ...touch(100, 300, 10, 1), composedPath: () => [element] });
    own.get("touchend")!(touch(100, 300, 20, 0) as unknown as Event);
    let stopped = false;
    win.fire("mousedown", { ...mouse(400, 400, 20 + DOWN_MS / 2), stopImmediatePropagation: () => (stopped = true) });
    expect(stopped, "the finger is known to be up, and this is far from where it lifted").toBe(false);
  });
});

describe("the click a touch ends with (#1831)", () => {
  const listeners = new Map<string, ((event: Event) => void)[]>();
  const fire = (type: string, event: object): void => {
    for (const listener of listeners.get(type) ?? []) listener(event as Event);
  };
  installTouchEchoGuard({
    addEventListener: (type, listener) => listeners.set(type, [...(listeners.get(type) ?? []), listener]),
  });
  const pressed = { name: "Use" };
  const drawnSince = { name: "Back" };
  const down = (pointerType = "touch") =>
    fire("pointerdown", { pointerType, timeStamp: 10, composedPath: () => [pressed, "page", "window"] });
  /** Answers whether the click was stopped. */
  const click = (on: object, at = 120, detail = 1): boolean => {
    let stopped = false;
    fire("click", {
      detail,
      timeStamp: at,
      composedPath: () => [on, "page", "window"],
      preventDefault: () => undefined,
      stopImmediatePropagation: () => (stopped = true),
    });
    return stopped;
  };

  it("stops a click on what was drawn under the finger after it went down, once", () => {
    down();
    fire("pointerup", { timeStamp: 100 });
    expect(click(drawnSince)).toBe(true);
    expect(click(drawnSince), "a label's click passed on to its field").toBe(false);
  });

  it("lets through the click on what the finger pressed", () => {
    down();
    fire("pointerup", { timeStamp: 100 });
    expect(click(pressed)).toBe(false);
  });

  it("lets through a mouse's click, a click with no pointer, and one long after the lift", () => {
    down("mouse");
    fire("pointerup", { timeStamp: 100 });
    expect(click(drawnSince)).toBe(false);
    down();
    fire("pointerup", { timeStamp: 100 });
    expect(click(drawnSince, 120, 0)).toBe(false);
    expect(click(drawnSince, 100 + ECHO_MS + 1)).toBe(false);
  });
});
