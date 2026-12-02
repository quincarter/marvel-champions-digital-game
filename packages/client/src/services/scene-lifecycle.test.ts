import { afterEach, describe, expect, it, vi } from "vitest";
import { emitSceneLifecycle, onSceneLifecycle } from "./scene-lifecycle.js";

afterEach(() => vi.useRealTimers());

describe("scene lifecycle", () => {
  it("tells a listener now and once more a tick later", () => {
    vi.useFakeTimers();
    const seen = vi.fn();
    const off = onSceneLifecycle(seen);
    emitSceneLifecycle();
    expect(seen).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(seen).toHaveBeenCalledTimes(2);
    off();
  });

  it("stops telling a listener that left", () => {
    vi.useFakeTimers();
    const seen = vi.fn();
    onSceneLifecycle(seen)();
    emitSceneLifecycle();
    vi.advanceTimersByTime(5);
    expect(seen).not.toHaveBeenCalled();
  });
});
