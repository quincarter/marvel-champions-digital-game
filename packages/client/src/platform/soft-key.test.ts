import { describe, expect, it } from "vitest";
import { isSoftKey } from "./input-device.js";

describe("isSoftKey", () => {
  it("tells an on-screen keyboard's unnamed or composing keys from a real key", () => {
    expect(isSoftKey({ key: "Unidentified", keyCode: 0 })).toBe(true);
    expect(isSoftKey({ key: "a", keyCode: 229 })).toBe(true);
    expect(isSoftKey({ key: "a", keyCode: 65 })).toBe(false);
    expect(isSoftKey({ key: "Tab", keyCode: 9 })).toBe(false);
  });
});
