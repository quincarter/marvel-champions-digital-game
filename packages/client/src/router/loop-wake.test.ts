import { describe, expect, it, vi } from "vitest";
import { setLoopWake, wakeLoop } from "./loop-wake.js";

describe("wakeLoop", () => {
  it("does nothing before the router binds it, then pokes the bound wake", () => {
    expect(() => wakeLoop()).not.toThrow();
    const poke = vi.fn();
    const unbind = setLoopWake(poke);
    wakeLoop();
    expect(poke).toHaveBeenCalledTimes(1);
    unbind();
    wakeLoop();
    expect(poke).toHaveBeenCalledTimes(1);
  });

  it("an older unbind leaves a newer wake in place", () => {
    const first = vi.fn();
    const second = vi.fn();
    const unbindFirst = setLoopWake(first);
    const unbindSecond = setLoopWake(second);
    unbindFirst();
    wakeLoop();
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    unbindSecond();
  });
});
