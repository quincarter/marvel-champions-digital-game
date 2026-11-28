import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { releaseInput, silenceInput } from "./silenced-input.js";

function scene(key: string) {
  const state = { active: true, paused: false };
  return {
    scene: { key },
    input: { enabled: true, keyboard: { enabled: true } },
    sys: { isActive: () => state.active, isPaused: () => state.paused },
    state,
  };
}

function opener(scenes: ReturnType<typeof scene>[]) {
  return {
    scene: {
      manager: { getScenes: () => scenes },
      get: (key: string) => scenes.find((s) => s.scene.key === key) ?? null,
    },
  } as unknown as Phaser.Scene;
}

afterEach(() => vi.useRealTimers());

describe("silenceInput and releaseInput", () => {
  it("switches the opener's pointer off and back on, leaving its keyboard alone", () => {
    const from = scene("Board");
    const entries = silenceInput(opener([from]), "Board");
    expect(from.input.enabled).toBe(false);
    expect(from.input.keyboard.enabled).toBe(true);
    releaseInput(entries);
    expect(from.input.enabled).toBe(true);
  });

  it("does not take over a scene whose input was already off, and gives it nothing back", () => {
    const from = scene("Board");
    from.input.enabled = false;
    const entries = silenceInput(opener([from]), "Board");
    expect(entries).toEqual([]);
    releaseInput(entries);
    expect(from.input.enabled).toBe(false);
  });

  it("switches off pointer and keyboard of every scene a filter accepts", () => {
    const a = scene("A");
    const chrome = scene("Chrome");
    const entries = silenceInput(opener([a, chrome]), { where: (s) => s.scene.key !== "Chrome" });
    expect(a.input.enabled).toBe(false);
    expect(a.input.keyboard.enabled).toBe(false);
    expect(chrome.input.enabled).toBe(true);
    releaseInput(entries);
    expect(a.input.enabled).toBe(true);
    expect(a.input.keyboard.enabled).toBe(true);
  });

  it("gives nothing back to a scene that was stopped meanwhile", () => {
    const from = scene("Board");
    const entries = silenceInput(opener([from]), "Board");
    from.state.active = false;
    releaseInput(entries);
    expect(from.input.enabled).toBe(false);
  });

  it("waits for a held pad button, and a pop-up opened meanwhile takes the scenes over", () => {
    vi.useFakeTimers();
    const from = scene("Board");
    const entries = silenceInput(opener([from]), "Board");
    let held = true;
    releaseInput(entries, true, () => held);
    expect(from.input.enabled).toBe(false);
    // Another pop-up opens before the release: it inherits the scene and the old wait is cancelled.
    const again = silenceInput(opener([from]), "Board");
    expect(again).toHaveLength(1);
    held = false;
    vi.advanceTimersByTime(500);
    expect(from.input.enabled).toBe(false);
    releaseInput(again);
    expect(from.input.enabled).toBe(true);
  });

  it("gives the input back once the pad is let go", () => {
    vi.useFakeTimers();
    const from = scene("Board");
    const entries = silenceInput(opener([from]), "Board");
    let held = true;
    releaseInput(entries, true, () => held);
    vi.advanceTimersByTime(100);
    expect(from.input.enabled).toBe(false);
    held = false;
    vi.advanceTimersByTime(100);
    expect(from.input.enabled).toBe(true);
  });
});
