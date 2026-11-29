// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { KeyboardInset } from "../platform/keyboard-inset.js";
import {
  installKeyboardAvoid,
  MIN_PANEL_HEIGHT,
  SHRINK_PROPERTY,
  shrinkFor,
  takesText,
  wrapOf,
} from "./keyboard-avoid.js";

describe("shrinkFor", () => {
  it("gives up the part of the panel under the keyboard", () => {
    expect(shrinkFor(0, 667, 367)).toBe(300);
  });
  it("leaves a panel that ends above the keyboard alone", () => {
    expect(shrinkFor(0, 300, 367)).toBe(0);
  });
  it("never squeezes a panel below its minimum height", () => {
    expect(shrinkFor(0, 400, 50)).toBe(400 - MIN_PANEL_HEIGHT);
    expect(shrinkFor(300, 400, 50)).toBe(0);
  });
});

describe("takesText", () => {
  it("is true for text fields and false for buttons, checkboxes and read-only fields", () => {
    const make = (html: string): HTMLElement => {
      const host = document.createElement("div");
      host.innerHTML = html;
      return host.firstElementChild as HTMLElement;
    };
    expect(takesText(make("<input type='text'>"))).toBe(true);
    expect(takesText(make("<textarea></textarea>"))).toBe(true);
    expect(takesText(make("<input type='checkbox'>"))).toBe(false);
    expect(takesText(make("<input readonly>"))).toBe(false);
    expect(takesText(make("<button></button>"))).toBe(false);
    expect(takesText(null)).toBe(false);
  });
});

function fakeInset(start = 0) {
  let value = start;
  const listeners = new Set<(px: number) => void>();
  const inset: KeyboardInset = {
    current: () => value,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    inset,
    set(px: number) {
      value = px;
      for (const listener of [...listeners]) listener(px);
    },
  };
}

function panel() {
  const layer = document.createElement("div");
  const wrap = document.createElement("div");
  layer.append(wrap);
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = "<input type='text'><button>Send</button>";
  wrap.append(host);
  document.body.append(layer);
  const input = root.querySelector("input")!;
  // The wrap is full screen, 667 tall, in viewport px.
  wrap.getBoundingClientRect = () => {
    const shrink = Number.parseFloat(wrap.style.getPropertyValue(SHRINK_PROPERTY)) || 0;
    const height = 667 - shrink;
    return { top: 0, bottom: height, left: 0, right: 375, width: 375, height, x: 0, y: 0 } as DOMRect;
  };
  return { layer, wrap, host, input };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("wrapOf", () => {
  it("finds the region wrap of a field inside a shadow root", () => {
    const { layer, wrap, input } = panel();
    expect(wrapOf(layer, input)).toBe(wrap);
    expect(wrapOf(layer, document.body)).toBeNull();
  });
});

describe("installKeyboardAvoid", () => {
  const now = (fn: () => void): void => fn();

  it("ends the panel that holds the caret where the keyboard begins, and lets go when the keyboard goes", () => {
    const { layer, wrap, input } = panel();
    const keyboard = fakeInset();
    const off = installKeyboardAvoid(layer, { inset: keyboard.inset, viewportHeight: () => 667, later: now });
    input.focus();
    keyboard.set(300);
    expect(wrap.style.getPropertyValue(SHRINK_PROPERTY)).toBe("300px");
    keyboard.set(250);
    expect(wrap.style.getPropertyValue(SHRINK_PROPERTY)).toBe("250px");
    keyboard.set(0);
    expect(wrap.style.getPropertyValue(SHRINK_PROPERTY)).toBe("");
    off();
  });

  it("does nothing while no text field has the caret", () => {
    const { layer, wrap, host } = panel();
    const keyboard = fakeInset();
    installKeyboardAvoid(layer, { inset: keyboard.inset, viewportHeight: () => 667, later: now });
    (host.shadowRoot!.querySelector("button") as HTMLElement).focus();
    keyboard.set(300);
    expect(wrap.style.getPropertyValue(SHRINK_PROPERTY)).toBe("");
  });

  it("scrolls the field into view once the panel has laid out again", () => {
    const { layer, input } = panel();
    const keyboard = fakeInset();
    let scrolled = 0;
    input.scrollIntoView = () => void scrolled++;
    const queued: (() => void)[] = [];
    installKeyboardAvoid(layer, {
      inset: keyboard.inset,
      viewportHeight: () => 667,
      later: (fn) => void queued.push(fn),
    });
    input.focus();
    keyboard.set(300);
    expect(scrolled).toBe(0);
    queued.forEach((fn) => fn());
    expect(scrolled).toBeGreaterThan(0);
  });

  it("releases on undo", () => {
    const { layer, wrap, input } = panel();
    const keyboard = fakeInset();
    const off = installKeyboardAvoid(layer, { inset: keyboard.inset, viewportHeight: () => 667, later: now });
    input.focus();
    keyboard.set(300);
    off();
    expect(wrap.style.getPropertyValue(SHRINK_PROPERTY)).toBe("");
  });
});
