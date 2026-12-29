import { describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: {} }));

const { STRUCK_FLASH_MS, STRUCK_SHAKE_MS, struckFlashAlpha, struckShakeX } = await import("./struck.js");

describe("a card taking a hit", () => {
  it("shakes out and back twice, smaller the second time, and half as far on a phone", () => {
    const stops = [0, 60, 120, 180, 240, STRUCK_SHAKE_MS];
    expect(stops.map((ms) => struckShakeX(ms, false))).toEqual([0, -8, 8, -4.8, 4.8, 0]);
    expect(stops.map((ms) => struckShakeX(ms, true))).toEqual([0, -4, 4, -2.4, 2.4, 0]);
    expect(struckShakeX(-50, false)).toBe(0);
  });

  it("flashes white from the blow and fades out", () => {
    expect([-1, 0, 110, STRUCK_FLASH_MS].map(struckFlashAlpha)).toEqual([0, 0.75, 0.375, 0]);
  });
});
