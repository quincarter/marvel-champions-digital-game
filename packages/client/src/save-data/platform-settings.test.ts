import { describe, expect, test } from "vitest";
import { isDeviceLocalKey, mergeSettingsForPlatform, settingMeansSomethingOn } from "./platform-settings.js";

const windows = JSON.stringify({ version: 1, displayMode: "fullscreen", resolution: "1920x1080", cardSize: "large" });

describe("settingMeansSomethingOn", () => {
  test("the desktop app's window rows mean something only in the desktop apps", () => {
    for (const platform of ["windows", "macos", "linux"] as const) {
      expect(settingMeansSomethingOn("displayMode", platform)).toBe(true);
    }
    for (const platform of ["web", "android", "ios", null] as const) {
      expect(settingMeansSomethingOn("displayMode", platform)).toBe(false);
    }
    expect(settingMeansSomethingOn("powerSavingAdjust", "android")).toBe(true);
    expect(settingMeansSomethingOn("powerSavingAdjust", "ios")).toBe(false);
  });

  test("everything else means something everywhere", () => {
    expect(settingMeansSomethingOn("houseRulesDefault", "ios")).toBe(true);
    expect(settingMeansSomethingOn("musicVolume", null)).toBe(true);
  });
});

describe("mergeSettingsForPlatform", () => {
  test("on the same platform the file's record is taken as it is", () => {
    const device = JSON.stringify({ version: 1, displayMode: "windowed" });
    expect(mergeSettingsForPlatform(windows, device, "windows", "windows")).toBe(windows);
  });

  test("between desktop platforms the window rows travel", () => {
    expect(mergeSettingsForPlatform(windows, null, "windows", "linux")).toBe(windows);
  });

  test("Android keeps its own values for the desktop app's rows and takes the rest", () => {
    const device = JSON.stringify({ version: 1, cardSize: "small", powerSavingAdjust: false });
    const merged = JSON.parse(mergeSettingsForPlatform(windows, device, "windows", "android")!);
    // The desktop rows stay out, and Android's own power saving choice is not the Windows file's to drop.
    expect(merged).toEqual({ version: 1, cardSize: "large", powerSavingAdjust: false });
  });

  test("a phone's file keeps the PC's window rows", () => {
    const device = JSON.stringify({ version: 1, displayMode: "borderless", resolution: "native" });
    const phone = JSON.stringify({ version: 1, cardSize: "large", powerSavingAdjust: false });
    const merged = JSON.parse(mergeSettingsForPlatform(phone, device, "android", "windows")!);
    expect(merged).toEqual({ version: 1, cardSize: "large", displayMode: "borderless", resolution: "native" });
  });

  test("a file that does not say where it was written gives what it holds where this device can use it", () => {
    const device = JSON.stringify({ version: 1, displayMode: "borderless", discordPresence: false });
    const merged = JSON.parse(mergeSettingsForPlatform(windows, device, null, "windows")!);
    expect(merged).toMatchObject({ displayMode: "fullscreen", resolution: "1920x1080", discordPresence: false });
    expect(JSON.parse(mergeSettingsForPlatform(windows, null, null, "ios")!)).toEqual({
      version: 1,
      cardSize: "large",
    });
  });

  test("an unknown importing platform takes none of the platform-only rows; a broken record passes through", () => {
    expect(JSON.parse(mergeSettingsForPlatform(windows, null, "windows", null)!)).toEqual({
      version: 1,
      cardSize: "large",
    });
    expect(mergeSettingsForPlatform("not json", null, "windows", "android")).toBe("not json");
    // A newer build's field rides along untouched.
    const newer = JSON.stringify({ version: 2, futureThing: [1, 2] });
    expect(mergeSettingsForPlatform(newer, null, "windows", "android")).toBe(newer);
  });
});

describe("hardware settings (owner call A, 2026-12-11)", () => {
  const tuned = JSON.stringify({
    version: 1,
    renderScale: "1x",
    frameRate: "30",
    couchMode: "150%",
    cardSize: "large",
  });
  const device = JSON.stringify({ version: 1, renderScale: "native", frameRate: "screen" });

  test("from another platform, or one that does not say, this device keeps its own", () => {
    for (const from of ["android", null] as const) {
      expect(JSON.parse(mergeSettingsForPlatform(tuned, device, from, "windows")!)).toEqual({
        version: 1,
        renderScale: "native",
        frameRate: "screen",
        cardSize: "large",
      });
    }
  });

  test("from the same platform the file's are taken", () => {
    expect(mergeSettingsForPlatform(tuned, device, "android", "android")).toBe(tuned);
    // The file decides by leaving them out too: that device never set them.
    const plain = JSON.stringify({ version: 1, cardSize: "large" });
    expect(mergeSettingsForPlatform(plain, device, "android", "android")).toBe(plain);
  });
});

describe("a file with no settings record", () => {
  test("keeps this device's own rows as a record of only them", () => {
    const pc = JSON.stringify({ version: 1, displayMode: "borderless", renderScale: "2x", cardSize: "small" });
    expect(JSON.parse(mergeSettingsForPlatform(null, pc, "android", "windows")!)).toEqual({
      version: 1,
      displayMode: "borderless",
      renderScale: "2x",
    });
    // An older file says nothing of where it came from: the same.
    expect(JSON.parse(mergeSettingsForPlatform(null, pc, null, "windows")!)).toEqual({
      version: 1,
      displayMode: "borderless",
      renderScale: "2x",
    });
  });

  test("writes none when the same platform's file had none, or there is nothing to keep", () => {
    const pc = JSON.stringify({ version: 1, displayMode: "borderless", renderScale: "2x" });
    expect(mergeSettingsForPlatform(null, pc, "windows", "windows")).toBeNull();
    expect(mergeSettingsForPlatform(null, JSON.stringify({ version: 1, cardSize: "small" }), "web", "ios")).toBeNull();
    expect(mergeSettingsForPlatform(null, null, "web", "ios")).toBeNull();
  });
});

test("device-local keys", () => {
  expect(isDeviceLocalKey("mc-canvas-fallback-seen")).toBe(true);
  expect(isDeviceLocalKey("mc-worker-crash:engine")).toBe(true);
  expect(isDeviceLocalKey("mc-settings")).toBe(false);
  expect(isDeviceLocalKey("mc-pack-settings")).toBe(false);
});
