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
  it("switches the opener's pointer and keyboard off and back on", () => {
    const from = scene("Board");
    const entries = silenceInput(opener([from]), "Board");
    expect(from.input.enabled).toBe(false);
    expect(from.input.keyboard.enabled).toBe(false);
    releaseInput(entries);
    expect(from.input.enabled).toBe(true);
    expect(from.input.keyboard.enabled).toBe(true);
  });

  it("gives a scene whose input was already off back exactly that", () => {
    const from = scene("Board");
    from.input.enabled = false;
    const entries = silenceInput(opener([from]), "Board");
    releaseInput(entries);
    expect(from.input.enabled).toBe(false);
    expect(from.input.keyboard.enabled).toBe(true);
  });

  it("keeps the scene off until the last of two pop-ups closes, whichever closes first", () => {
    const board = scene("Board");
    const a = silenceInput(opener([board]), "Board");
    const b = silenceInput(opener([board]), "Board");
    releaseInput(a);
    expect(board.input.enabled).toBe(false);
    expect(board.input.keyboard.enabled).toBe(false);
    releaseInput(b);
    expect(board.input.enabled).toBe(true);
    expect(board.input.keyboard.enabled).toBe(true);
    // The pop-up opened second closing first.
    const c = silenceInput(opener([board]), "Board");
    const d = silenceInput(opener([board]), "Board");
    releaseInput(d);
    expect(board.input.enabled).toBe(false);
    releaseInput(c);
    expect(board.input.enabled).toBe(true);
  });

  it("releasing the same lease twice gives nothing extra back", () => {
    const board = scene("Board");
    const a = silenceInput(opener([board]), "Board");
    const b = silenceInput(opener([board]), "Board");
    releaseInput(a);
    releaseInput(a);
    expect(board.input.enabled).toBe(false);
    releaseInput(b);
    expect(board.input.enabled).toBe(true);
  });

  it("never silences the pop-up that is opening, even through a filter", () => {
    const board = scene("Board");
    const self = scene("Confirm");
    const from = Object.assign(self, {
      scene: { key: "Confirm", manager: { getScenes: () => [board, self] }, get: () => null },
    }) as unknown as Phaser.Scene;
    silenceInput(from, { where: () => true });
    expect(board.input.enabled).toBe(false);
    expect(self.input.enabled).toBe(true);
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

  it("two deferred releases each wait on their own, and neither restores while a lease is still held", () => {
    vi.useFakeTimers();
    const from = scene("Board");
    const first = silenceInput(opener([from]), "Board");
    let held = true;
    releaseInput(first, true, () => held);
    // Another pop-up opens before the first release: it holds its own lease on the same scene.
    const again = silenceInput(opener([from]), "Board");
    held = false;
    vi.advanceTimersByTime(500);
    expect(from.input.enabled).toBe(false);
    // A second deferred release does not overwrite or cancel anything.
    held = true;
    releaseInput(again, true, () => held);
    held = false;
    vi.advanceTimersByTime(500);
    expect(from.input.enabled).toBe(true);
    expect(from.input.keyboard.enabled).toBe(true);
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
