// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { focusableByRoute, takeFirstFocus } from "./overlay-focus.js";

describe("takeFirstFocus", () => {
  it("focuses the field while the scene owns input", () => {
    const field = { focusInput: vi.fn() };
    expect(
      takeFirstFocus(
        () => true,
        () => field,
      ),
    ).toBe(true);
    expect(field.focusInput).toHaveBeenCalledTimes(1);
  });

  it("does nothing, and does not even look for the field, once another pop-up covers the scene", () => {
    const field = { focusInput: vi.fn() };
    const pick = vi.fn(() => field);
    expect(takeFirstFocus(() => false, pick)).toBe(false);
    expect(pick).not.toHaveBeenCalled();
    expect(field.focusInput).not.toHaveBeenCalled();
  });

  it("reports false when the field is not there, so the caller may try again on the next draw", () => {
    expect(
      takeFirstFocus(
        () => true,
        () => null,
      ),
    ).toBe(false);
  });
});

describe("focusableByRoute", () => {
  it("lets the route give real focus to a button, and never to a text field", () => {
    expect(focusableByRoute(document.createElement("button"))).toBe(true);
    expect(focusableByRoute(document.createElement("input"))).toBe(false);
    expect(focusableByRoute(document.createElement("textarea"))).toBe(false);
    const wrapped = Object.assign(document.createElement("div"), { focusInput: () => undefined });
    expect(focusableByRoute(wrapped)).toBe(false);
  });
});
