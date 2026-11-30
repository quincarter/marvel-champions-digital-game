// @vitest-environment happy-dom
import { LitElement, html } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FocusRingView } from "./focus-ring.js";
import { FocusService, pollPad, type FocusStop } from "./focus-service.js";
import { FOCUS_SERVICE_EVENT, FocusStopsController, type FocusServiceRequest } from "./focus-stops.js";

vi.mock("../../scenes/board/input.js", () => ({ currentKeyboardHand: () => "right" }));

/** A button at a box, since happy-dom lays nothing out. */
function button(id: string, x: number, y: number, w = 100, h = 40): HTMLButtonElement {
  const el = document.createElement("button");
  el.id = id;
  el.getBoundingClientRect = () =>
    ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h, x, y }) as DOMRect;
  document.body.append(el);
  return el;
}

const stopOf = (el: HTMLElement, extra: Partial<FocusStop> = {}): FocusStop => ({ id: el.id, element: el, ...extra });

const made: FocusService[] = [];
function service(): FocusService {
  const s = new FocusService(new FocusRingView());
  made.push(s);
  return s;
}
afterEach(() => {
  made.splice(0).forEach((s) => s.destroy());
  document.body.replaceChildren();
});

describe("stops", () => {
  it("walks the order with Tab, wrapping, and the previous with Shift+Tab", () => {
    const s = service();
    const [a, b, c] = [button("a", 0, 0), button("b", 0, 50), button("c", 0, 100)];
    s.register({}, [stopOf(a!), stopOf(b!), stopOf(c!)]);
    s.intent("next");
    expect(s.focused).toBe("a");
    s.intent("next");
    s.intent("next");
    s.intent("next");
    expect(s.focused).toBe("a");
    s.intent("previous");
    expect(s.focused).toBe("c");
  });

  it("orders stops by document position, whatever order the page registered them in", () => {
    const s = service();
    const [a, b] = [button("a", 0, 0), button("b", 0, 50)];
    s.register({}, [stopOf(b!), stopOf(a!)]);
    s.intent("next");
    expect(s.focused).toBe("a");
  });

  it("moves to the nearest stop that way with the arrows, and stays at an edge", () => {
    const s = service();
    const els = [button("tl", 0, 0), button("tr", 200, 0), button("bl", 0, 100), button("br", 200, 100)];
    s.register(
      {},
      els.map((el) => stopOf(el)),
    );
    s.focus("tl");
    s.intent("right");
    expect(s.focused).toBe("tr");
    s.intent("down");
    expect(s.focused).toBe("br");
    s.intent("down");
    expect(s.focused).toBe("br");
    s.intent("left");
    expect(s.focused).toBe("bl");
  });

  it("lands on the first stop with an arrow when nothing is focused", () => {
    const s = service();
    s.register({}, [stopOf(button("a", 0, 0)), stopOf(button("b", 0, 50))]);
    s.intent("down");
    expect(s.focused).toBe("a");
  });

  it("presses the focused stop with activate, but not a disabled one", () => {
    const s = service();
    const go = vi.fn();
    const off = vi.fn();
    s.register({}, [
      stopOf(button("a", 0, 0), { activate: go }),
      stopOf(button("b", 0, 50), { activate: off, disabled: true }),
    ]);
    s.focus("a");
    s.intent("activate");
    s.focus("b");
    s.intent("activate");
    expect(go).toHaveBeenCalledTimes(1);
    expect(off).not.toHaveBeenCalled();
  });

  it("presses the primary stop with nothing focused", () => {
    const s = service();
    const go = vi.fn();
    s.register({}, [stopOf(button("a", 0, 0)), stopOf(button("go", 0, 50), { activate: go })], { primary: () => "go" });
    s.intent("activate");
    expect(go).toHaveBeenCalledTimes(1);
  });

  it("steps a slider with left and right instead of moving focus, and lets a steering stop hand an edge on", () => {
    const s = service();
    const adjust = vi.fn();
    const steer = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    s.register({}, [
      stopOf(button("vol", 0, 0), { adjust }),
      stopOf(button("grid", 200, 0), { steer }),
      stopOf(button("x", 400, 0)),
    ]);
    s.focus("vol");
    s.intent("right");
    expect(adjust).toHaveBeenCalledWith(1);
    expect(s.focused).toBe("vol");
    s.focus("grid");
    s.intent("right");
    expect(s.focused).toBe("grid");
    s.intent("right");
    expect(s.focused).toBe("x");
  });

  it("drops focus when its stop goes, and keeps it through a redraw that keeps the stop", () => {
    const s = service();
    const owner = {};
    const a = button("a", 0, 0);
    s.register(owner, [stopOf(a), stopOf(button("b", 0, 50))]);
    s.focus("a");
    s.register(owner, [stopOf(a)]);
    expect(s.focused).toBe("a");
    s.register(owner, [stopOf(button("c", 0, 100))]);
    expect(s.focused).toBeNull();
  });

  it("takes nothing while the page is blocked", () => {
    const s = service();
    s.register({}, [stopOf(button("a", 0, 0))], { blocked: () => true });
    expect(s.intent("next")).toBe(false);
    expect(s.focused).toBeNull();
  });
});

describe("Back", () => {
  it("is the page's onCancel for Escape and B, and drops the ring", () => {
    const s = service();
    const back = vi.fn();
    s.register({}, [stopOf(button("a", 0, 0))], { onCancel: back });
    s.focus("a");
    expect(s.ringShown).toBe(true);
    expect(s.intent("cancel")).toBe(true);
    expect(back).toHaveBeenCalledTimes(1);
    expect(s.ringShown).toBe(false);
  });

  it("is not taken when the page has no onCancel (the key goes on)", () => {
    const s = service();
    s.register({}, [stopOf(button("a", 0, 0))]);
    expect(s.intent("cancel")).toBe(false);
  });

  it("is the platform's Back: an Escape keydown on the window reaches onCancel", () => {
    const s = service();
    const back = vi.fn();
    s.register({}, [stopOf(button("a", 0, 0))], { onCancel: back });
    const detach = s.attach();
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", cancelable: true }));
    detach();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("leaves Escape in a text field to the field", () => {
    const s = service();
    const back = vi.fn();
    const input = document.createElement("input");
    document.body.append(input);
    s.register({}, [stopOf(button("a", 0, 0))], { onCancel: back });
    const detach = s.attach();
    input.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowDown", key: "ArrowDown", bubbles: true }));
    detach();
    expect(s.focused).toBeNull();
  });
});

describe("the ring", () => {
  it("frames the focused stop and marks it as the one ring (data-route-ring) while it has the browser's focus", () => {
    const s = service();
    const a = button("a", 10, 20, 100, 40);
    s.register({}, [stopOf(a)]);
    s.focus("a");
    const ring = document.querySelector<HTMLElement>(".mc-focus-ring")!;
    expect(ring.style.display).toBe("block");
    expect(ring.style.left).not.toBe("");
    expect(document.activeElement).toBe(a);
    expect(a.hasAttribute("data-route-ring")).toBe(true);
    s.focus(null);
    expect(ring.style.display).toBe("none");
    expect(a.hasAttribute("data-route-ring")).toBe(false);
  });

  it("is removed with the service", () => {
    const s = new FocusService(new FocusRingView());
    s.destroy();
    expect(document.querySelector(".mc-focus-ring")).toBeNull();
  });
});

describe("pads", () => {
  it("reports each new press once, and polls only while a pad is connected", () => {
    vi.useFakeTimers();
    const pressed = { value: false };
    const pad = {
      connected: true,
      buttons: Array.from({ length: 16 }, (_, i) => ({
        get pressed() {
          return i === 12 && pressed.value;
        },
      })),
    };
    const listeners = new Map<string, () => void>();
    const win = {
      addEventListener: (t: string, fn: () => void) => listeners.set(t, fn),
      removeEventListener: (t: string) => listeners.delete(t),
      setInterval: (fn: () => void, ms: number) => setInterval(fn, ms) as unknown as number,
      clearInterval: (id: number) => clearInterval(id),
      navigator: { getGamepads: () => [pad] },
    } as never;
    const seen: string[] = [];
    const stop = pollPad(win, (intent) => seen.push(intent));
    pressed.value = true;
    vi.advanceTimersByTime(100);
    expect(seen).toEqual(["up"]);
    pressed.value = false;
    vi.advanceTimersByTime(40);
    pressed.value = true;
    vi.advanceTimersByTime(40);
    expect(seen).toEqual(["up", "up"]);
    stop();
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });

  it("starts no timer with no pad", () => {
    vi.useFakeTimers();
    const win = {
      addEventListener: () => {},
      removeEventListener: () => {},
      setInterval: (fn: () => void, ms: number) => setInterval(fn, ms) as unknown as number,
      clearInterval: (id: number) => clearInterval(id),
      navigator: { getGamepads: () => [null] },
    } as never;
    const stop = pollPad(win, () => {});
    expect(vi.getTimerCount()).toBe(0);
    stop();
    vi.useRealTimers();
  });
});

describe("FocusStopsController", () => {
  it("registers a page's stops after each render and drops them when the page leaves", async () => {
    const s = service();
    const shell = document.createElement("div");
    shell.addEventListener(FOCUS_SERVICE_EVENT, (event) => {
      (event as FocusServiceRequest).service = s;
    });
    class Page extends LitElement {
      protected override createRenderRoot(): HTMLElement {
        return this;
      }
      readonly stops = new FocusStopsController(this, () => ({
        stops: [...this.querySelectorAll<HTMLElement>("button")].map((el) => ({ id: el.id, element: el })),
      }));
      protected override render() {
        return html`<button id="one"></button><button id="two"></button>`;
      }
    }
    customElements.define("mc-test-focus-page", Page);
    const page = new Page();
    shell.append(page);
    document.body.append(shell);
    await page.updateComplete;
    s.intent("next");
    expect(s.focused).toBe("one");
    page.remove();
    expect(s.focused).toBeNull();
    expect(s.intent("next")).toBe(false);
  });
});
