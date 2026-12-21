import { describe, expect, it, vi } from "vitest";
import { mediaSetupFocusHandlers } from "./media-setup-route-focus.js";

function handlers(step: string | null, goBack = () => true) {
  return mediaSetupFocusHandlers(["a"], { step: () => step, goBack, blocked: () => false, padHeld: () => false });
}

describe("media setup focus handlers", () => {
  it("Start presses the step's main button: Continue, Continue, Download, Play now", () => {
    expect(handlers("language").primary?.()).toBe("next");
    expect(handlers("why").primary?.()).toBe("next");
    expect(handlers("parts").primary?.()).toBe("download");
    expect(handlers("splash").primary?.()).toBe("play");
    expect(handlers(null).primary?.()).toBeNull();
  });

  it("B asks the page for one step back, and leaves the Start unmapped (it presses the primary stop)", () => {
    const goBack = vi.fn(() => true);
    const h = handlers("parts", goBack);
    h.onCancel?.();
    expect(goBack).toHaveBeenCalledTimes(1);
    expect(h.onPause).toBeUndefined();
  });
});
