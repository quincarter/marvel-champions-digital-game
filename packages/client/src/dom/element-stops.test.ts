// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { CardEvents } from "./card-events.js";
import {
  activateStop,
  bindStopFocus,
  collectStops,
  composedParentOf,
  focusStopsOf,
  scrollerOf,
} from "./element-stops.js";

afterEach(() => document.body.replaceChildren());

function page(): HTMLElement {
  const host = document.createElement("section");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<button data-stop="back">Back</button>
    <div class="slot"><button data-stop="difficulty:expert">Expert</button><button data-stop="">no</button></div>`;
  const child = document.createElement("div");
  child.attachShadow({ mode: "open" }).innerHTML = `<input data-stop="seed" />`;
  root.append(child);
  document.body.append(host);
  return host;
}

describe("collectStops over the composed tree", () => {
  function slotted() {
    const host = document.createElement("section");
    host.attachShadow({
      mode: "open",
    }).innerHTML = `<slot name="shown"></slot><slot id="fallback"><button data-stop="fallback">Fallback</button></slot>`;
    document.body.append(host);
    return host;
  }
  const button = (key: string, slot?: string) => {
    const el = document.createElement("button");
    el.dataset.stop = key;
    if (slot) el.slot = slot;
    return el;
  };

  it("does not see a light-DOM child no slot draws, and finds one a slot assigns", () => {
    const host = slotted();
    host.append(button("orphan", "nowhere"), button("assigned", "shown"));
    expect(collectStops(host, { includeHidden: true }).map((s) => s.key)).toEqual(["assigned", "fallback"]);
    expect(focusStopsOf(host, () => ({ x: 0, y: 0, width: 1, height: 1 })).has("orphan")).toBe(false);
  });

  it("draws a slot's fallback only while nothing is assigned to it", () => {
    const host = slotted();
    expect(collectStops(host).map((s) => s.key)).toEqual(["fallback"]);
    host.append(button("filled"));
    // The default slot is the fallback one: an unnamed light child is assigned, so the fallback is no longer drawn.
    expect(collectStops(host).map((s) => s.key)).toEqual(["filled"]);
  });

  it("draws no fallback behind assigned text (a slot given only text has nothing else to draw)", () => {
    const host = slotted();
    host.append("some text");
    expect(collectStops(host, { includeHidden: true }).map((s) => s.key)).toEqual([]);
    // Whitespace counts as assigned too, as it does in a browser.
    host.replaceChildren("  ");
    expect(collectStops(host, { includeHidden: true }).map((s) => s.key)).toEqual([]);
  });
});

describe("collectStops", () => {
  it("finds every [data-stop] in document order, through shadow roots, and skips an empty key", () => {
    expect(collectStops(page()).map((s) => s.key)).toEqual(["back", "difficulty:expert", "seed"]);
  });

  it("includes the root itself when it is a stop", () => {
    const el = document.createElement("button");
    el.dataset.stop = "deal-it-out";
    document.body.append(el);
    expect(collectStops(el).map((s) => s.key)).toEqual(["deal-it-out"]);
  });

  it("gives each stop a live rect", () => {
    const [first] = collectStops(page());
    expect(first!.rect()).toBeInstanceOf(DOMRect);
  });
});

describe("activateStop", () => {
  it("clicks a button and focuses a field", () => {
    const stops = collectStops(page());
    const click = vi.fn();
    stops[0]!.element.addEventListener("click", click);
    activateStop(stops[0]!.element);
    expect(click).toHaveBeenCalledOnce();
    const seed = stops.find((s) => s.key === "seed")!.element as HTMLInputElement;
    const focus = vi.spyOn(seed, "focus");
    activateStop(seed);
    expect(focus).toHaveBeenCalled();
  });
});

describe("focusStopsOf", () => {
  it("builds the route's stops: live game rects, activation, and an Inspect where the element has one", () => {
    const host = page();
    const inspect = vi.fn();
    (collectStops(host)[1]!.element as unknown as { inspect: () => void }).inspect = inspect;
    const toGame = (target: Element) => ({ x: target.getBoundingClientRect().x, y: 0, width: 1, height: 1 });
    const stops = focusStopsOf(host, toGame);
    expect([...stops.keys()]).toEqual(["back", "difficulty:expert", "seed"]);
    stops.get("difficulty:expert")!.inspect!();
    expect(inspect).toHaveBeenCalledOnce();
    expect(stops.get("back")!.inspect).toBeUndefined();
    expect(typeof stops.get("back")!.activate).toBe("function");
  });
});

describe("scrollerOf through a slot", () => {
  /** A dialog-like host: its scrolling body is in its own shadow root, and a row slotted into it is a light child. */
  function dialog() {
    const host = document.createElement("section");
    const root = host.attachShadow({ mode: "open" });
    const box = document.createElement("div");
    box.className = "body";
    box.style.overflowY = "auto";
    // happy-dom lays nothing out: say the body has more content than it shows.
    Object.defineProperty(box, "scrollHeight", { value: 400 });
    Object.defineProperty(box, "clientHeight", { value: 100 });
    const slot = document.createElement("slot");
    box.append(slot);
    root.append(box);
    const row = document.createElement("button");
    row.dataset.stop = "row-9";
    // happy-dom does not slot: say what a browser does, that the light child is drawn in the dialog's slot.
    Object.defineProperty(row, "assignedSlot", { value: slot });
    host.append(row);
    document.body.append(host);
    return { host, box, row };
  }

  it("goes from a slotted control to the slot, so the dialog's own body is its scroller", () => {
    const { box, row } = dialog();
    expect(composedParentOf(row)).toBe(row.assignedSlot);
    expect(scrollerOf(row)).toBe(box);
  });

  it("makes the route scroll a slotted row into view and take the body as its view", () => {
    const { row } = dialog();
    const scrollIntoView = vi.fn();
    row.scrollIntoView = scrollIntoView;
    const toGame = (target: Element) => ({ x: 0, y: target.className === "body" ? 5 : 9, width: 1, height: 1 });
    const stop = focusStopsOf(row.parentElement!, toGame).get("row-9")!;
    stop.ensureVisible!();
    expect(scrollIntoView).toHaveBeenCalledOnce();
    const view = stop.view;
    expect((typeof view === "function" ? view() : view)!.y).toBe(5);
  });

  it("still walks a plain light-tree child up through its parents and shadow hosts", () => {
    const host = page();
    const inner = collectStops(host).find((stop) => stop.key === "seed")!.element;
    expect(composedParentOf(inner)).toBe(inner.parentNode);
    expect(scrollerOf(inner)).toBeNull();
  });
});

describe("bindStopFocus", () => {
  it("tells the route which stop took focus, from inside a shadow root, and stops when undone", () => {
    const host = page();
    const keys: string[] = [];
    const undo = bindStopFocus(host, (key) => keys.push(key));
    (collectStops(host)[1]!.element as HTMLElement).dispatchEvent(
      new FocusEvent("focusin", { bubbles: true, composed: true }),
    );
    undo();
    (collectStops(host)[0]!.element as HTMLElement).dispatchEvent(
      new FocusEvent("focusin", { bubbles: true, composed: true }),
    );
    expect(keys).toEqual(["difficulty:expert"]);
  });

  it("with visibleOnly, follows a focus the browser would ring and not a pointer's", () => {
    const host = page();
    const keys: string[] = [];
    bindStopFocus(host, (key) => keys.push(key), { visibleOnly: true });
    const stop = collectStops(host)[1]!.element as HTMLElement;
    const matches = vi.spyOn(stop, "matches");
    matches.mockReturnValue(false);
    stop.dispatchEvent(new FocusEvent("focusin", { bubbles: true, composed: true }));
    expect(keys).toEqual([]);
    matches.mockReturnValue(true);
    stop.dispatchEvent(new FocusEvent("focusin", { bubbles: true, composed: true }));
    expect(keys).toEqual(["difficulty:expert"]);
  });
});

describe("CardEvents", () => {
  it("holds the hovered picture for the popover and clears it when the mouse leaves", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const events = new CardEvents({ element: host, rectOf: () => ({ x: 1, y: 2, width: 30, height: 40 }) });
    host.dispatchEvent(
      new CustomEvent("mc-card-hover", { detail: { cardId: "01094", rect: new DOMRect() }, bubbles: true }),
    );
    const [slot, found] = [...events.hovered()][0]!;
    expect(slot).toContain("01094");
    expect(found).toMatchObject({ cardId: "01094", x: 1, y: 2, through: true });
    host.dispatchEvent(new CustomEvent("mc-card-hover-end", { detail: { cardId: "01094" }, bubbles: true }));
    expect(events.hovered().size).toBe(0);
  });

  it("hands the popover a card's own record when the scene has one for a picture whose pack is gone", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const events = new CardEvents({ element: host, rectOf: () => ({ x: 1, y: 2, width: 30, height: 40 }) });
    const card = { id: "custom-hero" } as never;
    events.recordOf = (id) => (id === "custom-hero" ? card : undefined);
    host.dispatchEvent(
      new CustomEvent("mc-card-hover", { detail: { cardId: "custom-hero", rect: new DOMRect() }, bubbles: true }),
    );
    expect([...events.hovered().values()][0]).toMatchObject({ cardId: "custom-hero", card });
    host.dispatchEvent(new CustomEvent("mc-card-hover-end", { detail: { cardId: "custom-hero" }, bubbles: true }));
    host.dispatchEvent(
      new CustomEvent("mc-card-hover", { detail: { cardId: "01094", rect: new DOMRect() }, bubbles: true }),
    );
    expect([...events.hovered().values()][0]).not.toHaveProperty("card");
  });

  it("passes a hold's Inspect on", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const events = new CardEvents({ element: host, rectOf: () => ({ x: 0, y: 0, width: 1, height: 1 }) });
    const seen: string[] = [];
    events.onInspect = (id) => seen.push(id);
    host.dispatchEvent(new CustomEvent("mc-card-inspect", { detail: { cardId: "01110" }, bubbles: true }));
    expect(seen).toEqual(["01110"]);
  });
});

describe("which stops take part, and one key one stop", () => {
  function twoHosts(hide: (hidden: HTMLElement) => void): HTMLElement {
    const host = document.createElement("section");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<div id="branch"><button data-stop="go" id="hidden">A</button></div><button data-stop="go" id="visible">B</button>`;
    document.body.append(host);
    hide(root.querySelector<HTMLElement>("#branch")!);
    return host;
  }

  it.each([
    ["the hidden attribute", (el: HTMLElement) => (el.hidden = true)],
    ["inert", (el: HTMLElement) => el.setAttribute("inert", "")],
    ["display none", (el: HTMLElement) => (el.style.display = "none")],
  ])("takes the visible control, not an earlier hidden duplicate (%s)", (_name, hide) => {
    const host = twoHosts(hide);
    const stops = focusStopsOf(host, () => ({ x: 0, y: 0, width: 1, height: 1 }), { onDuplicate: vi.fn() });
    const heard: string[] = [];
    host.shadowRoot!.querySelector("#hidden")!.addEventListener("click", () => heard.push("hidden"));
    host.shadowRoot!.querySelector("#visible")!.addEventListener("click", () => heard.push("visible"));
    stops.get("go")!.activate();
    expect(heard).toEqual(["visible"]);
  });

  it("skips a stop whose own visibility is hidden", () => {
    const host = twoHosts(() => undefined);
    host.shadowRoot!.querySelector<HTMLElement>("#hidden")!.style.visibility = "hidden";
    expect(collectStops(host).map((s) => s.element.id)).toEqual(["visible"]);
    expect(collectStops(host, { includeHidden: true }).map((s) => s.element.id)).toEqual(["hidden", "visible"]);
  });

  it("reports a key two visible controls share once per page, and gives it to neither", () => {
    const host = twoHosts(() => undefined);
    const heard = vi.fn();
    const toGame = () => ({ x: 0, y: 0, width: 1, height: 1 });
    const first = focusStopsOf(host, toGame, { onDuplicate: heard });
    focusStopsOf(host, toGame, { onDuplicate: heard });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard).toHaveBeenCalledWith("go");
    // An ambiguous key activates nothing: which control Enter pressed would be an accident of order.
    expect(first.has("go")).toBe(false);
  });

  it("makes the survivor a stop again when one of two colliding controls is removed or replaced", () => {
    const host = twoHosts(() => undefined);
    const heard = vi.fn();
    const toGame = () => ({ x: 0, y: 0, width: 1, height: 1 });
    expect(focusStopsOf(host, toGame, { onDuplicate: heard }).has("go")).toBe(false);
    host.shadowRoot!.querySelector("#hidden")!.remove();
    const clicked: string[] = [];
    host.shadowRoot!.querySelector("#visible")!.addEventListener("click", () => clicked.push("visible"));
    const after = focusStopsOf(host, toGame, { onDuplicate: heard });
    after.get("go")!.activate();
    expect(clicked).toEqual(["visible"]);
    // A replacement that collides again is a new collision, reported anew.
    const again = document.createElement("button");
    again.dataset.stop = "go";
    host.shadowRoot!.append(again);
    expect(focusStopsOf(host, toGame, { onDuplicate: heard }).has("go")).toBe(false);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it("says nothing for a page whose keys are all different", () => {
    const heard = vi.fn();
    focusStopsOf(page(), () => ({ x: 0, y: 0, width: 1, height: 1 }), { onDuplicate: heard });
    expect(heard).not.toHaveBeenCalled();
  });
});
