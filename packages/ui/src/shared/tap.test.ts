import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cancelPressesWithin, HOLD_MS, onHold, onTap } from "./tap.js";

const rect = (left: number, top: number, right: number, bottom: number): DOMRect =>
  ({ left, top, right, bottom, width: right - left, height: bottom - top, x: left, y: top }) as DOMRect;

function fire(target: EventTarget, type: string, x: number, y: number): void {
  const event = new Event(type, { bubbles: true, composed: true }) as Event & Record<string, unknown>;
  Object.assign(event, { pointerId: 1, button: 0, clientX: x, clientY: y });
  target.dispatchEvent(event);
}

function setup(): { button: HTMLElement; scroller: HTMLElement; handler: ReturnType<typeof vi.fn>; stop: () => void } {
  const scroller = document.createElement("div");
  scroller.style.overflowY = "auto";
  scroller.style.overflowX = "hidden";
  const button = document.createElement("button");
  scroller.append(button);
  document.body.append(scroller);
  button.getBoundingClientRect = () => rect(0, 0, 100, 40);
  scroller.getBoundingClientRect = () => rect(0, 0, 100, 200);
  const handler = vi.fn();
  return { button, scroller, handler, stop: onTap(button, handler) };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("cancelPressesWithin", () => {
  it("disarms a tap armed inside the host (through a shadow root), so its release presses nothing", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const shadow = host.attachShadow({ mode: "open" });
    const button = document.createElement("button");
    shadow.append(button);
    button.getBoundingClientRect = () => rect(0, 0, 100, 40);
    const handler = vi.fn();
    onTap(button, handler);
    fire(button, "pointerdown", 50, 20);
    cancelPressesWithin(host);
    fire(button, "pointerup", 50, 20);
    expect(handler).not.toHaveBeenCalled();
    // A fresh press afterwards taps again.
    fire(button, "pointerdown", 50, 20);
    fire(button, "pointerup", 50, 20);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("leaves a press outside the host armed", () => {
    const { button, handler } = setup();
    const other = document.createElement("div");
    document.body.append(other);
    fire(button, "pointerdown", 50, 20);
    cancelPressesWithin(other);
    fire(button, "pointerup", 50, 20);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe("onTap", () => {
  it("taps when the release is on the element", () => {
    const { button, handler } = setup();
    fire(button, "pointerdown", 50, 20);
    fire(button, "pointerup", 52, 22);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("does not tap when a captured release lands just outside the edge, within the slop", () => {
    const { button, handler } = setup();
    fire(button, "pointerdown", 97, 20);
    fire(button, "pointerup", 103, 20);
    expect(handler).not.toHaveBeenCalled();
  });

  it("does not tap when the release is inside the element but outside its clipping scroller", () => {
    const { button, scroller, handler } = setup();
    scroller.getBoundingClientRect = () => rect(0, 0, 100, 30);
    fire(button, "pointerdown", 50, 25);
    fire(button, "pointerup", 50, 32);
    expect(handler).not.toHaveBeenCalled();
  });

  it("does not exempt a merely fixed control from its clipping ancestor", () => {
    const { button, scroller, handler } = setup();
    button.style.position = "fixed";
    scroller.getBoundingClientRect = () => rect(0, 0, 100, 30);
    fire(button, "pointerdown", 50, 25);
    fire(button, "pointerup", 50, 32);
    expect(handler).not.toHaveBeenCalled();
  });

  it("taps a control inside a data-tap-unclipped box even where its clipping ancestor's box does not reach it", () => {
    const { button, scroller, handler } = setup();
    button.setAttribute("data-tap-unclipped", "");
    scroller.getBoundingClientRect = () => rect(0, 0, 100, 30);
    fire(button, "pointerdown", 50, 25);
    fire(button, "pointerup", 50, 25);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("still clips a control by a scroller inside its top-layer box, but not by one outside it", () => {
    const outer = document.createElement("div");
    outer.style.overflowY = "auto";
    const layer = document.createElement("div");
    layer.setAttribute("data-tap-unclipped", "");
    const inner = document.createElement("div");
    inner.style.overflowY = "auto";
    const button = document.createElement("button");
    inner.append(button);
    layer.append(inner);
    outer.append(layer);
    document.body.append(outer);
    button.getBoundingClientRect = () => rect(0, 0, 100, 40);
    layer.getBoundingClientRect = () => rect(0, 0, 100, 40);
    outer.getBoundingClientRect = () => rect(0, 0, 100, 10);
    inner.getBoundingClientRect = () => rect(0, 0, 100, 30);
    const handler = vi.fn();
    onTap(button, handler);
    // Outside the outer scroller (which does not clip the top layer) but inside the inner one: a tap.
    fire(button, "pointerdown", 50, 20);
    fire(button, "pointerup", 50, 20);
    expect(handler).toHaveBeenCalledTimes(1);
    // Released past the inner scroller's edge, still on the control: not a tap.
    fire(button, "pointerdown", 50, 25);
    fire(button, "pointerup", 50, 35);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("taps on a line inside the control that clips its own text, even just past that line's edge", () => {
    const { button, handler } = setup();
    const line = document.createElement("span");
    line.style.overflow = "hidden";
    button.append(line);
    line.getBoundingClientRect = () => rect(10, 20.6, 90, 34);
    fire(line, "pointerdown", 50, 20);
    fire(line, "pointerup", 50, 20);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("is disarmed by lostpointercapture", () => {
    const { button, handler } = setup();
    fire(button, "pointerdown", 50, 20);
    fire(button, "lostpointercapture", 50, 20);
    fire(button, "pointerup", 50, 20);
    expect(handler).not.toHaveBeenCalled();
  });

  it("is disarmed by pointercancel", () => {
    const { button, handler } = setup();
    fire(button, "pointerdown", 50, 20);
    fire(button, "pointercancel", 50, 20);
    fire(button, "pointerup", 50, 20);
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("onTap on an element with no box", () => {
  it("still taps: a box it can't measure doesn't refuse the release", () => {
    const element = document.createElement("div");
    document.body.append(element);
    const handler = vi.fn();
    onTap(element, handler);
    fire(element, "pointerdown", 10, 10);
    fire(element, "pointerup", 10, 10);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

const pointer = (type: string, x = 10, y = 10): PointerEvent =>
  new PointerEvent(type, { bubbles: true, composed: true, clientX: x, clientY: y, pointerId: 1, button: 0 });

describe("onHold", () => {
  // A release must land on the element (onTap): give every element a box round the presses these tests make.
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(0, 0, 100, 100));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("fires after the press has lasted, and the release that ends it is not a tap", () => {
    const element = document.createElement("div");
    const held = vi.fn();
    const tapped = vi.fn();
    onHold(element, held);
    onTap(element, tapped);
    element.dispatchEvent(pointer("pointerdown"));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).toHaveBeenCalledTimes(1);
    element.dispatchEvent(pointer("pointerup"));
    expect(tapped).not.toHaveBeenCalled();
  });

  it("is no hold when the mouse leaves the element and is released elsewhere before the timer fires", () => {
    const element = document.createElement("div");
    const held = vi.fn();
    onHold(element, held);
    element.dispatchEvent(pointer("pointerdown"));
    element.dispatchEvent(pointer("pointerleave"));
    document.body.dispatchEvent(pointer("pointerup", 300, 300));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).not.toHaveBeenCalled();
    // Left and still held down past the timeout: still nothing.
    element.dispatchEvent(pointer("pointerdown"));
    element.dispatchEvent(pointer("pointerleave"));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).not.toHaveBeenCalled();
  });

  it("is no hold when an ancestor scrolls under a pointer that never moves", () => {
    const list = document.createElement("div");
    const element = document.createElement("div");
    list.append(element);
    document.body.append(list);
    const held = vi.fn();
    onHold(element, held);
    element.dispatchEvent(pointer("pointerdown"));
    list.scrollTop = 40;
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).not.toHaveBeenCalled();
    // Nothing scrolled: still a hold.
    element.dispatchEvent(pointer("pointerdown"));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).toHaveBeenCalledTimes(1);
    list.remove();
  });

  it("is no hold when the element loses pointer capture before the timer fires", () => {
    const element = document.createElement("div");
    const held = vi.fn();
    onHold(element, held);
    element.dispatchEvent(pointer("pointerdown"));
    element.dispatchEvent(pointer("lostpointercapture"));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).not.toHaveBeenCalled();
  });

  it("never taps on the release of a hold, however long the press lasts after the hold fires", () => {
    const element = document.createElement("div");
    const held = vi.fn();
    const tapped = vi.fn();
    onHold(element, held);
    onTap(element, tapped);
    element.dispatchEvent(pointer("pointerdown"));
    vi.advanceTimersByTime(HOLD_MS + 5000);
    element.dispatchEvent(pointer("pointerup"));
    expect(held).toHaveBeenCalledTimes(1);
    expect(tapped).not.toHaveBeenCalled();
    // The next press is its own: a quick one taps.
    element.dispatchEvent(pointer("pointerdown"));
    element.dispatchEvent(pointer("pointerup"));
    expect(tapped).toHaveBeenCalledTimes(1);
  });

  it("holds when a rolling fingertip wandered and came back before the timer fired", () => {
    const element = document.createElement("div");
    const held = vi.fn();
    onHold(element, held);
    element.dispatchEvent(pointer("pointerdown"));
    element.dispatchEvent(pointer("pointermove", 10, 60));
    element.dispatchEvent(pointer("pointermove", 12, 12));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).toHaveBeenCalledTimes(1);
  });

  it("is no hold when a captured finger sits just outside the element's edge at the timer, within the slop", () => {
    const element = document.createElement("div");
    const held = vi.fn();
    onHold(element, held);
    element.dispatchEvent(pointer("pointerdown", 98, 50));
    element.dispatchEvent(pointer("pointermove", 105, 50));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).not.toHaveBeenCalled();
    // Back inside at the timer: a hold.
    element.dispatchEvent(pointer("pointerdown", 98, 50));
    element.dispatchEvent(pointer("pointermove", 105, 50));
    element.dispatchEvent(pointer("pointermove", 99, 50));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).toHaveBeenCalledTimes(1);
  });

  it("is no hold when a captured finger sits outside the scroll viewport that clips the element", () => {
    const scroller = document.createElement("div");
    scroller.style.overflowY = "auto";
    const element = document.createElement("div");
    scroller.append(element);
    document.body.append(scroller);
    element.getBoundingClientRect = () => rect(0, 0, 100, 100);
    scroller.getBoundingClientRect = () => rect(0, 0, 100, 60);
    const held = vi.fn();
    onHold(element, held);
    element.dispatchEvent(pointer("pointerdown", 50, 55));
    element.dispatchEvent(pointer("pointermove", 50, 64));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).not.toHaveBeenCalled();
    // Still inside the viewport: a hold.
    element.dispatchEvent(pointer("pointerdown", 50, 55));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).toHaveBeenCalledTimes(1);
  });

  it("holds an element with no measurable box", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(0, 0, 0, 0));
    const element = document.createElement("div");
    const held = vi.fn();
    onHold(element, held);
    element.dispatchEvent(pointer("pointerdown", 50, 50));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).toHaveBeenCalledTimes(1);
  });

  it("leaves a quick press to the tap", () => {
    const element = document.createElement("div");
    const held = vi.fn();
    const tapped = vi.fn();
    onHold(element, held);
    onTap(element, tapped);
    element.dispatchEvent(pointer("pointerdown"));
    vi.advanceTimersByTime(HOLD_MS - 50);
    element.dispatchEvent(pointer("pointerup"));
    vi.advanceTimersByTime(HOLD_MS);
    expect(held).not.toHaveBeenCalled();
    expect(tapped).toHaveBeenCalledTimes(1);
  });

  it("is no hold when the press is away from where it began when the timer fires (a scroll)", () => {
    const element = document.createElement("div");
    const held = vi.fn();
    onHold(element, held);
    element.dispatchEvent(pointer("pointerdown"));
    element.dispatchEvent(pointer("pointermove", 10, 60));
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(held).not.toHaveBeenCalled();
  });

  it("answers a right-click, and stops listening when told", () => {
    const element = document.createElement("div");
    const held = vi.fn();
    const stop = onHold(element, held);
    const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    element.dispatchEvent(menu);
    expect(held).toHaveBeenCalledTimes(1);
    expect(menu.defaultPrevented).toBe(true);
    stop();
    element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(held).toHaveBeenCalledTimes(1);
  });
});

describe("the click a browser sends after a finger's lift (#1831)", () => {
  /** A tap that swaps its button for another in the same place, whose clicks are counted. */
  function swapped(): { next: HTMLElement; clicks: ReturnType<typeof vi.fn> } {
    const { button, scroller, handler } = setup();
    const next = document.createElement("button");
    const clicks = vi.fn();
    next.addEventListener("click", clicks);
    handler.mockImplementation(() => scroller.replaceChildren(next));
    fire(button, "pointerdown", 50, 20);
    fire(button, "pointerup", 50, 20);
    expect(handler).toHaveBeenCalledTimes(1);
    return { next, clicks };
  }
  const click = (detail = 1): MouseEvent =>
    new MouseEvent("click", { bubbles: true, composed: true, cancelable: true, detail });

  it("does not press the control the tap put in the same place", () => {
    const { next, clicks } = swapped();
    next.dispatchEvent(click());
    expect(clicks).not.toHaveBeenCalled();
  });

  it("lets the next press through, and a click with no pointer behind it", () => {
    const { next, clicks } = swapped();
    next.dispatchEvent(click(0));
    expect(clicks).toHaveBeenCalledTimes(1);
    // The tap's own click never came: the next press ends the wait for it.
    fire(next, "pointerdown", 50, 20);
    next.dispatchEvent(click());
    expect(clicks).toHaveBeenCalledTimes(2);
  });

  it("leaves a mouse's clicks alone", () => {
    const { button, handler } = setup();
    const other = document.createElement("button");
    document.body.append(other);
    const clicks = vi.fn();
    other.addEventListener("click", clicks);
    for (const type of ["pointerdown", "pointerup"]) {
      const event = new Event(type, { bubbles: true, composed: true }) as Event & Record<string, unknown>;
      Object.assign(event, { pointerId: 1, button: 0, clientX: 50, clientY: 20, pointerType: "mouse" });
      button.dispatchEvent(event);
    }
    expect(handler).toHaveBeenCalledTimes(1);
    other.dispatchEvent(click());
    expect(clicks).toHaveBeenCalledTimes(1);
  });

  it("leaves the click alone on the control that was tapped", () => {
    const { button } = setup();
    const clicks = vi.fn();
    button.addEventListener("click", clicks);
    fire(button, "pointerdown", 50, 20);
    fire(button, "pointerup", 50, 20);
    button.dispatchEvent(click());
    expect(clicks).toHaveBeenCalledTimes(1);
  });
});
