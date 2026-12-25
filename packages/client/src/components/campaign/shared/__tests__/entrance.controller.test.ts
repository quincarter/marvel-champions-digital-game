// @vitest-environment happy-dom
import { LitElement } from "lit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EntranceController } from "../entrance.controller.js";

const done = vi.fn();

class Host extends LitElement {
  readonly entrance = new EntranceController(this, { durationMs: 1000, onDone: done });
}
customElements.define("test-entrance-host", Host);

let pads: unknown[] = [];
let frames: (() => void)[] = [];
const frame = (): void => frames.splice(0).forEach((run) => run());
const pad = (down: boolean, axis = 0) => ({ index: 0, connected: true, buttons: [{ pressed: down }], axes: [axis] });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => frames.push(fn));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
  Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => pads });
});

afterEach(() => {
  document.body.replaceChildren();
  done.mockClear();
  pads = [];
  frames = [];
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const mount = (): Host => {
  const host = document.createElement("test-entrance-host") as Host;
  document.body.append(host);
  return host;
};
const entering = (host: Host): boolean => host.hasAttribute("entering");

describe("EntranceController", () => {
  it("holds `entering` for its length, once: a second play does nothing", () => {
    const host = mount();
    host.entrance.play(false);
    expect(entering(host)).toBe(true);
    vi.advanceTimersByTime(999);
    expect(entering(host)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(entering(host)).toBe(false);
    host.entrance.play(false);
    expect(entering(host)).toBe(false);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("keeps hold of the key or pad press that ended it until it is let go", () => {
    const host = mount();
    host.entrance.play(false);
    expect(host.entrance.holdsPress).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Enter" }));
    expect(entering(host)).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyA" }));
    expect(host.entrance.holdsPress).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "Enter" }));
    expect(host.entrance.holdsPress).toBe(false);

    const other = mount();
    other.entrance.play(false);
    pads = [pad(true)];
    frame();
    expect(entering(other)).toBe(false);
    expect(other.entrance.holdsPress).toBe(true);
    pads = [pad(false)];
    expect(other.entrance.holdsPress).toBe(false);
  });

  for (const type of ["pointerdown", "keydown", "wheel", "click"]) {
    it(`a ${type} ends it at once and still reaches its target`, () => {
      const host = mount();
      const button = document.createElement("button");
      host.renderRoot.append(button);
      const heard = vi.fn((event: Event) => event.defaultPrevented);
      button.addEventListener(type, heard);
      host.entrance.play(false);
      button.dispatchEvent(new Event(type, { bubbles: true, composed: true, cancelable: true }));
      expect(entering(host)).toBe(false);
      expect(heard).toHaveReturnedWith(false);
      vi.advanceTimersByTime(2000);
      expect(done).toHaveBeenCalledTimes(1);
    });
  }

  it("the click left over from the tap that opened the page does not end it", () => {
    const host = mount();
    host.entrance.play(false);
    window.dispatchEvent(new MouseEvent("click", { detail: 1 }));
    expect(entering(host)).toBe(true);
  });

  it("a new controller press ends it; one already held when it started does not", () => {
    pads = [pad(true)];
    const host = mount();
    host.entrance.play(false);
    frame();
    expect(entering(host)).toBe(true);
    pads = [pad(false)];
    frame();
    expect(entering(host)).toBe(true);
    pads = [pad(true)];
    frame();
    expect(entering(host)).toBe(false);
  });

  it("a pushed stick ends it", () => {
    pads = [pad(false)];
    const host = mount();
    host.entrance.play(false);
    pads = [pad(false, 0.9)];
    frame();
    expect(entering(host)).toBe(false);
  });

  it("plays each named scene once for its own length, a new one ending the one before", () => {
    const host = mount();
    host.entrance.play(false, { name: "question" });
    expect(host.getAttribute("entering")).toBe("question");
    vi.advanceTimersByTime(500);
    host.entrance.play(false, { name: "log", durationMs: 300 });
    expect(host.getAttribute("entering")).toBe("log");
    vi.advanceTimersByTime(300);
    expect(entering(host)).toBe(false);
    host.entrance.play(false, { name: "question" });
    host.entrance.play(false, { name: "log" });
    expect(entering(host)).toBe(false);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("never starts with the app setting on", () => {
    const host = mount();
    host.entrance.play(true);
    expect(entering(host)).toBe(false);
  });

  it("never starts under prefers-reduced-motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
    const host = mount();
    host.entrance.play(false);
    expect(entering(host)).toBe(false);
  });

  it("a host taken off the page stops listening and reports nothing", () => {
    const host = mount();
    host.entrance.play(false);
    host.remove();
    window.dispatchEvent(new Event("keydown"));
    vi.advanceTimersByTime(2000);
    expect(done).not.toHaveBeenCalled();
    expect(entering(host)).toBe(false);
  });
});
