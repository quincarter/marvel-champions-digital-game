import { describe, expect, it } from "vitest";
import { isDeviceLocalKey, isSyncExcludedKey } from "./device-keys.js";

describe("device keys", () => {
  it("keeps the media setup record on this install: never synced, never taken from another platform's file", () => {
    expect(isDeviceLocalKey("mc-media-setup")).toBe(true);
    expect(isSyncExcludedKey("mc-media-setup")).toBe(true);
    expect(isDeviceLocalKey("mc-unlocks")).toBe(false);
  });
});
