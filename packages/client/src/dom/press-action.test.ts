import { describe, expect, it } from "vitest";
import { pressableWhenBlocked, pressActionOf, raisePressed } from "./press-action.js";

describe("explainable press", () => {
  it("means the action when enabled, the blocked action when disabled, nothing without one", () => {
    expect(pressActionOf({ enabled: true, action: "go", blocked: "why" })).toBe("go");
    expect(pressActionOf({ enabled: false, action: "go", blocked: "why" })).toBe("why");
    expect(pressActionOf({ enabled: false, action: "go" })).toBeNull();
    expect(pressActionOf({ enabled: true, action: null })).toBeNull();
  });

  it("keeps a dimmed button pressable only when it has something to say", () => {
    expect(pressableWhenBlocked({ enabled: false, action: "go", blocked: "why" })).toBe(true);
    expect(pressableWhenBlocked({ enabled: false, action: "go" })).toBe(false);
    expect(pressableWhenBlocked({ enabled: true, action: "go", blocked: "why" })).toBe(false);
  });

  it("raises one bubbling mc-pressed, or none", () => {
    const host = new EventTarget();
    const seen: unknown[] = [];
    host.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent).detail));
    expect(raisePressed(host, { enabled: true, action: "go" })).toBe(true);
    expect(raisePressed(host, { enabled: false, action: "go" })).toBe(false);
    expect(seen).toEqual([{ action: "go", hold: false }]);
  });
});
