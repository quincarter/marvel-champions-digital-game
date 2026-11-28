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
