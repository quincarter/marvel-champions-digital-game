// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { watchScreen, type ScreenSize } from "./screen-watch.js";
import { fakeScreen } from "./screen-watch.test-support.js";

const short = ({ height }: ScreenSize): boolean => height <= 480;

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

/** An element inside two nested shadow roots under `parent`. */
function nested(parent: HTMLElement): Element {
  const outer = parent.appendChild(document.createElement("div"));
  const inner = outer.attachShadow({ mode: "open" }).appendChild(document.createElement("div"));
  return inner.attachShadow({ mode: "open" }).appendChild(document.createElement("span"));
}

describe("watchScreen", () => {
  it.each(["mc-ui", "mc-outlet"])("reads the layout size of #%s through shadow roots, not the window's", (id) => {
    vi.stubGlobal("innerHeight", 1080);
    const screen = fakeScreen(768, 432, id);
    const watch = watchScreen(nested(screen.host), short, () => {});
    expect(watch.matches).toBe(true);
    watch.stop();
  });

  it("says a change only when the answer flips, and stops", () => {
    const screen = fakeScreen(768, 432);
    const onChange = vi.fn();
    const watch = watchScreen(nested(screen.host), short, onChange);
    screen.resize(700, 400);
    expect(onChange).not.toHaveBeenCalled();
    screen.resize(1280, 720);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(watch.matches).toBe(false);
    watch.stop();
    expect(screen.watchers()).toBe(0);
  });

  it("falls back to the window outside both hosts", () => {
    vi.stubGlobal("innerHeight", 400);
    const onChange = vi.fn();
    const watch = watchScreen(nested(document.body), short, onChange);
    expect(watch.matches).toBe(true);
    vi.stubGlobal("innerHeight", 900);
    window.dispatchEvent(new Event("resize"));
    expect(onChange).toHaveBeenCalledTimes(1);
    watch.stop();
    vi.stubGlobal("innerHeight", 400);
    window.dispatchEvent(new Event("resize"));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("reads the window while the host is not laid out yet", () => {
    vi.stubGlobal("innerHeight", 900);
    const screen = fakeScreen(0, 0);
    const watch = watchScreen(nested(screen.host), short, () => {});
    expect(watch.matches).toBe(false);
    watch.stop();
  });
});
