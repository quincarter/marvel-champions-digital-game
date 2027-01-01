import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PressSpan, TAP_FOCUS_MS } from "./press-span.js";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("PressSpan", () => {
  it("ends a mouse's press in the task after it began: its focus came with the mousedown", () => {
    const ended = vi.fn();
    const press = new PressSpan(ended);
    press.down("mouse");
    expect(press.on).toBe(true);
    vi.advanceTimersByTime(0);
    expect(press.on).toBe(false);
    expect(ended).toHaveBeenCalledOnce();
  });

  it("keeps a finger's press on past the lift, until its click, so a step drawn on the lift is focused after it", () => {
    const ended = vi.fn();
    const press = new PressSpan(ended);
    press.down("touch");
    // A real finger stays down longer than a task.
    vi.advanceTimersByTime(90);
    press.lifted();
    vi.advanceTimersByTime(50);
    expect(press.on, "the compatibility mousedown's focus is still to come").toBe(true);
    press.clicked();
    expect(press.on).toBe(true);
    vi.advanceTimersByTime(0);
    expect(press.on).toBe(false);
    expect(ended).toHaveBeenCalledOnce();
  });

  it("ends a finger's press a while after the lift when no click comes", () => {
    const press = new PressSpan();
    press.down("touch");
    press.lifted();
    vi.advanceTimersByTime(TAP_FOCUS_MS - 1);
    expect(press.on).toBe(true);
    vi.advanceTimersByTime(1);
    expect(press.on).toBe(false);
  });

  it("is not ended by an earlier press's timer", () => {
    const ended = vi.fn();
    const press = new PressSpan(ended);
    press.down("mouse");
    press.down("touch");
    vi.advanceTimersByTime(0);
    expect(press.on).toBe(true);
    expect(ended).not.toHaveBeenCalled();
  });
});
