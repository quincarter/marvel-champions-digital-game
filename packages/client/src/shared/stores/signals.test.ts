import { describe, expect, it, vi } from "vitest";
import { computed, state, watch } from "./signals.js";

const tick = (): Promise<void> => new Promise((resolve) => queueMicrotask(resolve));

describe("watch", () => {
  it("does not call back for the first read, and calls once per batch of changes", async () => {
    const a = state(1);
    const b = state(10);
    const seen = vi.fn();
    const stop = watch(() => [a.get(), b.get()], seen);
    await tick();
    expect(seen).not.toHaveBeenCalled();
    a.set(2);
    b.set(20);
    a.set(3);
    await tick();
    await tick();
    expect(seen).toHaveBeenCalledTimes(1);
    stop();
  });

  it("keeps watching after a change", async () => {
    const a = state(0);
    const seen = vi.fn();
    const stop = watch(() => a.get(), seen);
    a.set(1);
    await tick();
    await tick();
    a.set(2);
    await tick();
    await tick();
    expect(seen).toHaveBeenCalledTimes(2);
    stop();
  });

  it("follows computed signals", async () => {
    const a = state(1);
    const double = computed(() => a.get() * 2);
    const seen = vi.fn();
    const stop = watch(() => double.get(), seen);
    a.set(2);
    await tick();
    await tick();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(double.get()).toBe(4);
    stop();
  });

  it("calls nothing after it is stopped, even for a change already queued", async () => {
    const a = state(0);
    const seen = vi.fn();
    const stop = watch(() => a.get(), seen);
    a.set(1);
    stop();
    await tick();
    await tick();
    a.set(2);
    await tick();
    expect(seen).not.toHaveBeenCalled();
  });

  it("lets the callback write signals without recursion trouble", async () => {
    const a = state(0);
    const mirror = state(0);
    const stop = watch(
      () => a.get(),
      () => mirror.set(a.get()),
    );
    a.set(5);
    await tick();
    await tick();
    expect(mirror.get()).toBe(5);
    stop();
  });
});
