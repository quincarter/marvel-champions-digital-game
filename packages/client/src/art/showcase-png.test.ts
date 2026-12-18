import { describe, expect, test } from "vitest";
import { CLIPBOARD_PNG_MAX_BYTES, fittedPng } from "./showcase-png.js";

/** A stand-in encoder whose PNG's size goes with the area, like a real one: `full` bytes at scale 1. */
function encoder(full: number) {
  const scales: number[] = [];
  const encodeAt = (scale: number) => {
    scales.push(scale);
    return Promise.resolve(new Blob([new Uint8Array(Math.round(full * scale * scale))]));
  };
  return { scales, encodeAt };
}

describe("the clipboard PNG", () => {
  test("stays under Discord's limit, with room to spare", () => {
    expect(CLIPBOARD_PNG_MAX_BYTES).toBeLessThanOrEqual(8_000_000);
  });

  test("a PNG that fits is encoded once, at full size", async () => {
    const { scales, encodeAt } = encoder(5_000_000);
    const blob = await fittedPng(encodeAt, 8_000_000);
    expect(scales).toEqual([1]);
    expect(blob?.size).toBe(5_000_000);
  });

  test("a PNG over the limit is made smaller until it fits", async () => {
    const { scales, encodeAt } = encoder(16_000_000);
    const blob = await fittedPng(encodeAt, 8_000_000);
    expect(blob!.size).toBeLessThanOrEqual(8_000_000);
    expect(scales[0]).toBe(1);
    expect(scales.length).toBeGreaterThan(1);
    // Cut no further than it needs: still most of the size.
    expect(scales.at(-1)!).toBeGreaterThan(0.6);
  });

  test("an encoder that runs larger than its area still ends under the limit", async () => {
    // Twice the area's share at every scale but 1: the first estimate misses, the next step corrects it.
    const scales: number[] = [];
    const encodeAt = (scale: number) => {
      scales.push(scale);
      const bytes = 12_000_000 * scale * scale * (scale < 1 ? 1.3 : 1);
      return Promise.resolve(new Blob([new Uint8Array(Math.round(bytes))]));
    };
    const blob = await fittedPng(encodeAt, 8_000_000);
    expect(blob!.size).toBeLessThanOrEqual(8_000_000);
    expect(scales.length).toBeGreaterThan(2);
  });

  test("gives up at the smallest scale and hands out that one", async () => {
    const { scales, encodeAt } = encoder(1_000_000_000);
    const blob = await fittedPng(encodeAt, 8_000_000);
    expect(scales.at(-1)).toBe(0.3);
    expect(blob!.size).toBe(Math.round(1_000_000_000 * 0.09));
  });

  test("a failed encode hands out the last PNG made, or none", async () => {
    expect(await fittedPng(() => Promise.resolve(null))).toBeNull();
    expect(await fittedPng(() => Promise.reject(new Error("no")))).toBeNull();
    let calls = 0;
    const big = new Blob([new Uint8Array(9_000_000)]);
    const blob = await fittedPng(() => (calls++ === 0 ? Promise.resolve(big) : Promise.resolve(null)), 8_000_000);
    expect(blob).toBe(big);
  });
});
