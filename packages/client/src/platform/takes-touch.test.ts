import { afterEach, describe, expect, it, vi } from "vitest";
import { takesTouch } from "./takes-touch.js";

describe("takesTouch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("notices a page that starts taking touch after it loaded", () => {
    const nav = { maxTouchPoints: 0 };
    vi.stubGlobal("navigator", nav);
    vi.stubGlobal("document", { documentElement: {} });
    expect(takesTouch()).toBe(false);
    nav.maxTouchPoints = 1;
    expect(takesTouch()).toBe(true);
  });

  it("counts a touchscreen in the Linux app, whose WebKit always says 0 touch points", () => {
    expect(takesTouch(0, { ontouchstart: null }, true)).toBe(true);
  });

  it("notices a browser's phone view turned off, which leaves `ontouchstart` behind", () => {
    expect(takesTouch(0, { ontouchstart: null }, false)).toBe(false);
  });
});
