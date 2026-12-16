// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { LiveStatus } from "./live-status.js";

const element = (): HTMLElement | null => document.querySelector('[data-live-status="test"]');

describe("LiveStatus", () => {
  afterEach(() => vi.useRealTimers());

  it("says only the line it settles on, as a polite status a screen reader reads", () => {
    vi.useFakeTimers();
    const status = new LiveStatus("test", 500);
    status.say("3 ready cards out of view to the right.");
    status.say("2 ready cards out of view to the right.");
    // The region is in the page, empty, before its first line: a screen reader skips one that arrives filled.
    const line = element()!;
    expect(line.getAttribute("role")).toBe("status");
    expect(line.getAttribute("aria-live")).toBe("polite");
    expect(line.textContent, "nothing is written while the line is still changing").toBe("");
    vi.advanceTimersByTime(500);
    expect(line.textContent).toBe("2 ready cards out of view to the right.");
    status.say("");
    vi.advanceTimersByTime(500);
    expect(line.textContent).toBe("");
    status.dispose();
  });

  it("dispose drops a waiting line and takes the element off the page", () => {
    vi.useFakeTimers();
    const status = new LiveStatus("test", 500);
    status.say("1 ready card out of view to the left.");
    vi.advanceTimersByTime(500);
    expect(element()).not.toBeNull();
    status.say("another line");
    status.dispose();
    vi.advanceTimersByTime(500);
    expect(element()).toBeNull();
  });
});
