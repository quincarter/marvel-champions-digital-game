import { describe, expect, it } from "vitest";
import { coveredBottom, coveredHeight, KEYBOARD_MIN_PX } from "./room-chat-keyboard.js";

describe("coveredBottom", () => {
  it("is the strip the visual viewport leaves uncovered at the bottom", () => {
    expect(coveredBottom({ layoutHeight: 667, visibleHeight: 400, offsetTop: 0 })).toBe(267);
  });

  it("is 0 with no keyboard, with browser chrome sliding, and when the page itself was scrolled up to the field", () => {
    expect(coveredBottom({ layoutHeight: 667, visibleHeight: 667, offsetTop: 0 })).toBe(0);
    expect(coveredBottom({ layoutHeight: 667, visibleHeight: 667 - (KEYBOARD_MIN_PX - 1), offsetTop: 0 })).toBe(0);
    expect(coveredBottom({ layoutHeight: 667, visibleHeight: 400, offsetTop: 267 })).toBe(0);
  });
});

describe("coveredHeight", () => {
  const shrunk = { layoutHeight: 667, visibleHeight: 400, offsetTop: 0 };
  const whole = { layoutHeight: 667, visibleHeight: 667, offsetTop: 0 };
  it("reads the visual viewport on the web and iOS, where the app reports nothing", () => {
    expect(coveredHeight({ native: null, viewport: shrunk })).toBe(267);
    expect(coveredHeight({ native: null, viewport: null })).toBe(0);
  });
  it("trusts the Android app's keyboard height when it has reported, even with a viewport that never shrinks", () => {
    expect(coveredHeight({ native: 310.4, viewport: whole })).toBe(310);
    expect(coveredHeight({ native: 0, viewport: shrunk })).toBe(0);
    expect(coveredHeight({ native: KEYBOARD_MIN_PX - 1, viewport: whole })).toBe(0);
  });
});
