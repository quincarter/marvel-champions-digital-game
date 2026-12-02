import type Phaser from "phaser";
import { describe, expect, it } from "vitest";
import { STALE_REFRESH_MS, gameSizeStale, installStaleGameSizeGuard, staleGameSizeFixes } from "./stale-game-size.js";

describe("gameSizeStale (#1112)", () => {
  it("is true when the game is laid out for a larger (or smaller) parent than it has", () => {
    expect(gameSizeStale({ width: 980, height: 1800 }, { width: 402, height: 778 })).toBe(true);
    expect(gameSizeStale({ width: 402, height: 874 }, { width: 402, height: 778 })).toBe(true);
  });

  it("is false when they agree, give or take Phaser's rounding, or before the parent is measured", () => {
    expect(gameSizeStale({ width: 402, height: 778 }, { width: 402, height: 778.4 })).toBe(false);
    expect(gameSizeStale({ width: 402, height: 778 }, { width: 0, height: 0 })).toBe(false);
  });
});

describe("installStaleGameSizeGuard", () => {
  const RESIZE = 5;

  function fakeGame(scaleMode: number) {
    let listener: ((time: number) => void) | null = null;
    const scale = {
      scaleMode,
      gameSize: { width: 980, height: 1800 },
      parentSize: { width: 402, height: 778 },
      refreshes: 0,
      refresh() {
        this.refreshes += 1;
      },
    };
    const game = {
      scale,
      events: { on: (_event: string, fn: (time: number) => void) => (listener = fn) },
    } as unknown as Phaser.Game;
    return { game, scale, step: (time: number) => listener?.(time) };
  }

  it("refreshes a stale game size, at most once per interval, and logs it", () => {
    const { game, scale, step } = fakeGame(RESIZE);
    installStaleGameSizeGuard(game, "prestep", RESIZE);
    step(1000);
    step(1016);
    expect(scale.refreshes).toBe(1);
    step(1000 + STALE_REFRESH_MS);
    expect(scale.refreshes).toBe(2);
    expect(staleGameSizeFixes().at(-1)).toMatch(/980x1800 -> 402x778$/);
  });

  it("leaves other scale modes alone (the desktop app's fixed resolution)", () => {
    const { game, scale, step } = fakeGame(3);
    installStaleGameSizeGuard(game, "prestep", RESIZE);
    step(1000);
    expect(scale.refreshes).toBe(0);
  });
});
