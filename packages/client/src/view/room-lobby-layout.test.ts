import { describe, expect, it } from "vitest";
import { modeOf } from "./room-lobby-layout.js";

describe("modeOf", () => {
  it.each([
    [375, 667, "tabs"],
    [412, 924, "tabs"],
    [699, 900, "tabs"],
    [860, 360, "tabs"],
    [924, 412, "tabs"],
    [956, 440, "tabs"],
    [1024, 400, "wide"],
    [768, 1024, "stack"],
    [899, 700, "stack"],
    [1024, 768, "wide"],
    [1199, 800, "wide"],
    [1440, 900, "float"],
    [1920, 1080, "float"],
    [1920, 900, "float"],
    [2560, 1080, "triple"],
  ] as const)("gives %ix%i the %s layout", (width, height, mode) => {
    expect(modeOf(width, height)).toBe(mode);
  });
});
