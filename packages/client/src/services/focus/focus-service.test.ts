// @vitest-environment happy-dom
import { LitElement, html } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FocusRingView } from "./focus-ring.js";
import { FocusService, type FocusStop } from "./focus-service.js";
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

describe("the Title's route rules", () => {
  it("walks the order the page states, leaving out stops it does not list", () => {
    const s = service();
    const [a, b, c] = [button("a", 0, 0), button("b", 0, 50), button("c", 0, 100)];
    s.register({}, [stopOf(a!), stopOf(b!), stopOf(c!)], { order: ["c", "a"] });
    s.intent("next");
    expect(s.focused).toBe("c");
    s.intent("next");
    expect(s.focused).toBe("a");
    s.intent("next");
    expect(s.focused).toBe("c");
  });

  it("keeps Down from the top row off the stops it names, and reaches the screen below from a corner button", () => {
    const s = service();
    const row = button("chrome:theme", 600, 0, 40, 40);
    const host = button("play-online-host", 600, 60);
    const menu = button("new-game", 0, 200);
    s.register({}, [stopOf(row), stopOf(host), stopOf(menu)], { notBelowChrome: ["play-online-host"] });
    s.focus("chrome:theme");
    s.intent("down");
    expect(s.focused).toBe("new-game");
  });

  it("sends Up that would land on the notice bar to the nearest top-row button", () => {
    const s = service();
    const notice = button("release-notice", 0, 0, 800, 20);
    const theme = button("chrome:theme", 100, 30, 40, 30);
    const lang = button("chrome:language", 500, 30, 40, 30);
    const menu = button("new-game", 480, 120);
    s.register({}, [stopOf(notice), stopOf(theme), stopOf(lang), stopOf(menu)], { barAboveChrome: "release-notice" });
    s.focus("new-game");
    s.intent("up");
    expect(s.focused).toBe("chrome:language");
  });

  it("routes View, Expand and the extra toggle to the page, and Start to the primary stop", () => {
    const s = service();
    const view = vi.fn();
    const expand = vi.fn();
    const toggle = vi.fn();
    const go = vi.fn();
    s.register({}, [stopOf(button("go", 0, 0), { activate: go })], {
      onView: view,
      onExpand: expand,
      onToggle: toggle,
      primary: () => "go",
    });
    s.intent("view");
    s.intent("expand");
    s.intent("toggleGuide");
    s.intent("pause");
    expect([view, expand, toggle, go].map((fn) => fn.mock.calls.length)).toEqual([1, 1, 1, 1]);
  });

  it("hides the ring for a stop scrolled out of its region", () => {
    const s = service();
    const a = button("a", 0, 500);
    s.register({}, [stopOf(a, { view: () => ({ x: 0, y: 0, width: 400, height: 300 }) })]);
    s.focus("a");
    expect(s.ringShown).toBe(false);
  });

  it("hands the right stick to the page unless it is blocked", () => {
    const s = service();
    const scroll = vi.fn();
    let blocked = false;
    s.register({}, [stopOf(button("a", 0, 0))], { onScroll: scroll, blocked: () => blocked });
    s.stick(0, 10, 16);
    blocked = true;
    s.stick(0, 10, 16);
    expect(scroll).toHaveBeenCalledTimes(1);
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

  it("leaves a key typed in a text field to the field", () => {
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

describe("input the page does not own", () => {
  it("takes no key and draws no ring while the page is blocked, and takes them again once it is not", () => {
    const s = service();
    let blocked = false;
    const a = button("a", 0, 0);
    s.register({}, [stopOf(a)], { blocked: () => blocked });
    s.focus("a");
    expect(s.ringShown).toBe(true);
    blocked = true;
    s.refresh();
    expect(s.ringShown).toBe(false);
    expect(s.intent("next")).toBe(false);
    expect(s.intent("activate")).toBe(false);
    blocked = false;
    s.refresh();
    expect(s.ringShown).toBe(true);
  });

  it("does not steal focus or scroll again on a refresh: only a move of focus does", () => {
    const s = service();
    const a = button("a", 0, 0);
    const b = button("b", 0, 50);
    s.register({}, [stopOf(a), stopOf(b)]);
    s.focus("a");
    const other = button("other", 300, 300);
    other.focus();
    const scrolled = vi.fn();
    a.scrollIntoView = scrolled;
    s.refresh();
    s.refresh();
    expect(document.activeElement).toBe(other);
    expect(scrolled).not.toHaveBeenCalled();
    s.intent("next");
    expect(s.focused).toBe("b");
  });

  it("leaves a key typed in a text field inside a shadow root to the field", () => {
    const s = service();
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const input = document.createElement("input");
    root.append(input);
    document.body.append(host);
    s.register({}, [stopOf(button("a", 0, 0)), stopOf(button("b", 0, 50))]);
    const detach = s.attach();
    input.dispatchEvent(
      new KeyboardEvent("keydown", { code: "Tab", key: "Tab", bubbles: true, composed: true, cancelable: true }),
    );
    detach();
    expect(s.focused).toBeNull();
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

describe("virtual stops and tabs", () => {
  it("measures a stop by its own box when it has one, and scrolls it in before the ring is drawn", () => {
    const s = service();
    const grid = button("grid", 0, 0, 400, 400);
    const ensured = vi.fn();
    const a = stopOf(grid, { id: "card-a", box: () => ({ x: 0, y: 0, width: 50, height: 50 }) });
    const b = stopOf(grid, {
      id: "card-b",
      box: () => ({ x: 100, y: 0, width: 50, height: 50 }),
      ensureVisible: ensured,
    });
    s.register({}, [a, b]);
    s.focus("card-a");
    s.intent("right");
    expect(s.focused).toBe("card-b");
    expect(ensured).toHaveBeenCalledTimes(1);
  });

  it("gives a placeholder stop no DOM focus, so the list's first control cannot take the ring", () => {
    const s = service();
    const first = button("first", 0, 0);
    const grid = button("grid", 0, 0, 400, 400);
    const placeholder = stopOf(grid, { id: "card-z", box: () => ({ x: 0, y: 300, width: 50, height: 50 }) });
    s.register({}, [stopOf(first), placeholder]);
    s.focus("card-z");
    expect(s.focused).toBe("card-z");
    expect(document.activeElement).not.toBe(first);
    expect(document.activeElement).not.toBe(grid);
    s.focus("first");
    expect(document.activeElement).toBe(first);
  });

  it("steps tabs with the zone keys (R / F) on a page with no View or Expand, and keeps them for one that has", () => {
    const s = service();
    const el = button("a", 0, 0);
    const onTab = vi.fn();
    s.register({}, [stopOf(el)], { onTab });
    const off = s.attach(window);
    const press = (code: string, key: string): void =>
      void window.dispatchEvent(new KeyboardEvent("keydown", { code, key, cancelable: true }));
    // The right hand's P and ; are the zone keys, and also View and Expand where a page has those.
    press("Semicolon", ";");
    press("KeyP", "p");
    expect(onTab.mock.calls).toEqual([[1], [-1]]);
    const onView = vi.fn();
    const onExpand = vi.fn();
    s.register({}, [stopOf(el)], { onTab, onView, onExpand });
    press("KeyP", "p");
    press("Semicolon", ";");
    expect(onView).toHaveBeenCalledTimes(1);
    expect(onExpand).toHaveBeenCalledTimes(1);
    expect(onTab).toHaveBeenCalledTimes(2);
    off();
  });

  it("sends a pad shoulder button to onTab and the keyboard Page keys to onPage", () => {
    const s = service();
    const el = button("a", 0, 0);
    const onTab = vi.fn();
    const onPage = vi.fn();
    s.register({}, [stopOf(el)], { onTab, onPage });
    s.intent("pageNext");
    s.intent("pagePrevious");
    expect(onTab.mock.calls).toEqual([[1], [-1]]);
    s.intent("pageNext", "key");
    expect(onPage).toHaveBeenCalledWith(1);
    expect(onTab).toHaveBeenCalledTimes(2);
  });
});

describe("the floating dark mode button (#735)", () => {
  function floatingService(floating: () => FocusStop | null): FocusService {
    const s = new FocusService(new FocusRingView(), floating);
    made.push(s);
    return s;
  }

  it("is off the route: Up from the top reaches it, A presses it, Down goes back, and Tab never lands on it", () => {
    const toggle = vi.fn();
    const theme = button("chrome:theme", 300, 0, 40, 30);
    const s = floatingService(() => stopOf(theme, { activate: toggle }));
    const [back, search, row] = [button("back", 0, 60), button("search", 200, 60), button("row", 0, 200)];
    s.register({}, [stopOf(back), stopOf(search), stopOf(row)]);
    for (let i = 0; i < 4; i++) s.intent("next");
    expect(s.focused).not.toBe("chrome:theme");
    s.focus("row");
    s.intent("up");
    expect(s.focused).toBe("back");
    s.intent("up");
    expect(s.focused).toBe("chrome:theme");
    s.intent("activate");
    expect(toggle).toHaveBeenCalledTimes(1);
    s.intent("down");
    expect(s.focused).toBe("back");
  });

  it("is never reached while hidden, nor where the page has a stop of its own by its id or over it", () => {
    const back = button("back", 0, 60);
    const hidden = floatingService(() => null);
    hidden.register({}, [stopOf(back)]);
    hidden.focus("back");
    hidden.intent("up");
    expect(hidden.focused).toBe("back");

    const theme = button("chrome:theme", 0, 60, 40, 30);
    const covered = floatingService(() => stopOf(theme));
    covered.register({}, [stopOf(back)]);
    covered.focus("back");
    covered.intent("up");
    expect(covered.focused).toBe("back");
  });
});
