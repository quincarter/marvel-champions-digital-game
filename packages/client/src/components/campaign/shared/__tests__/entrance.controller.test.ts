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
const pad = (down: boolean, axis = 0) => ({
  index: 0,
  connected: true,
  mapping: "standard",
  buttons: [{ pressed: down }],
  axes: [axis],
});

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

  it("a pad the game cannot read neither ends it nor holds the keys", () => {
    const host = mount();
    host.entrance.play(false);
    pads = [{ ...pad(true, -1), mapping: "" }];
    frame();
    expect(entering(host)).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Enter" }));
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "Enter" }));
    expect(host.entrance.holdsPress).toBe(false);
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
    // The same button again is a press of its own.
    pads = [pad(true)];
    expect(other.entrance.holdsPress).toBe(false);
  });

  for (const type of ["keydown", "wheel", "click"]) {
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

  const send = (target: EventTarget, type: string, extra: object = {}): void => {
    const event = new Event(type, { bubbles: true, composed: true });
    for (const [name, value] of Object.entries(extra)) Object.defineProperty(event, name, { value });
    target.dispatchEvent(event);
  };

  it("a key held from the page before, repeating, does not end it", () => {
    const host = mount();
    host.entrance.play(false);
    send(window, "keydown", { repeat: true });
    expect(entering(host)).toBe(true);
    send(window, "keydown", { repeat: false });
    expect(entering(host)).toBe(false);
  });

  it("a scroll begun before it opened does not end it; the next one does", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(10_000);
    const host = mount();
    send(window, "wheel", { timeStamp: 9_950 });
    host.entrance.play(false);
    for (const timeStamp of [10_016, 10_150, 10_300]) send(window, "wheel", { timeStamp });
    expect(entering(host)).toBe(true);
    send(window, "wheel", { timeStamp: 10_900 });
    expect(entering(host)).toBe(false);
    now.mockRestore();
  });

  it("a pointer press holds the pressed control still until after the release", () => {
    const host = mount();
    const wrapper = document.createElement("div");
    const button = document.createElement("button");
    wrapper.append(button);
    host.renderRoot.append(wrapper);
    const pause = vi.fn();
    wrapper.getAnimations = () => [{ pause } as unknown as Animation];
    host.entrance.play(false);
    send(button, "pointerdown");
    expect(pause).toHaveBeenCalledTimes(1);
    // Held past the entrance's own length: still nothing moves.
    vi.advanceTimersByTime(3000);
    expect(entering(host)).toBe(true);
    send(button, "pointerup");
    // The release itself is delivered with the control where it was pressed.
    expect(entering(host)).toBe(true);
    vi.advanceTimersByTime(100);
    expect(entering(host)).toBe(false);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("the press's click ends it at once; a press taken over by a scroll does too", () => {
    for (const end of ["click", "pointercancel"]) {
      const host = mount();
      host.entrance.play(false);
      send(window, "pointerdown");
      send(window, end);
      expect(entering(host), end).toBe(false);
    }
  });

  it("another button ends it at once: its menu can take the release", () => {
    const host = mount();
    host.entrance.play(false);
    send(window, "pointerdown", { button: 2 });
    expect(entering(host)).toBe(false);
  });

  it("a release with no press of its own does not end it", () => {
    const host = mount();
    host.entrance.play(false);
    send(window, "pointerup");
    vi.advanceTimersByTime(500);
    expect(entering(host)).toBe(true);
  });

  it("a key plays once a session, whichever element asks", () => {
    const first = mount();
    first.entrance.play(false, "run:issue-1");
    expect(entering(first)).toBe(true);
    first.remove();
    const again = mount();
    again.entrance.play(false, "run:issue-1");
    expect(entering(again)).toBe(false);
    const next = mount();
    next.entrance.play(false, "run:issue-2");
    expect(entering(next)).toBe(true);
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
    host.entrance.play(false, undefined, { name: "question" });
    expect(host.getAttribute("entering")).toBe("question");
    vi.advanceTimersByTime(500);
    host.entrance.play(false, undefined, { name: "log", durationMs: 300 });
    expect(host.getAttribute("entering")).toBe("log");
    vi.advanceTimersByTime(300);
    expect(entering(host)).toBe(false);
    host.entrance.play(false, undefined, { name: "question" });
    host.entrance.play(false, undefined, { name: "log" });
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
