import { describe, expect, it } from "vitest";
import type { PackSetting } from "@mc/content";
import {
  PACK_SETTINGS_KEY,
  resolvePackSettingValues,
  savedPackSettings,
  setPackSetting,
} from "./pack-settings-store.js";

const hard: PackSetting = { id: "hard-mode", kind: "toggle", default: false, label: "Hard mode" };
const art: PackSetting = {
  id: "art",
  kind: "choice",
  default: "classic",
  label: "Art",
  options: [
    { value: "classic", label: "Classic" },
    { value: "dark", label: "Dark" },
  ],
};

function memory(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[PACK_SETTINGS_KEY, initial]]);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe("pack settings store", () => {
  it("gives the declared defaults when nothing is saved", () => {
    expect(resolvePackSettingValues([hard, art], undefined)).toEqual({ "hard-mode": false, art: "classic" });
    expect(savedPackSettings("p", memory())).toBeUndefined();
  });

  it("round-trips a saved value per pack and setting", () => {
    const storage = memory();
    expect(setPackSetting("p", hard, true, storage)).toBe(true);
    expect(setPackSetting("p", art, "dark", storage)).toBe(true);
    expect(setPackSetting("q", hard, true, storage)).toBe(true);
    expect(resolvePackSettingValues([hard, art], savedPackSettings("p", storage))).toEqual({
      "hard-mode": true,
      art: "dark",
    });
    // Another pack's values are its own.
    expect(resolvePackSettingValues([art], savedPackSettings("q", storage))).toEqual({ art: "classic" });
  });

  it("refuses a value the setting cannot hold", () => {
    const storage = memory();
    expect(setPackSetting("p", hard, "yes", storage)).toBe(false);
    expect(setPackSetting("p", art, "neon", storage)).toBe(false);
    expect(setPackSetting("p", art, true, storage)).toBe(false);
    expect(savedPackSettings("p", storage)).toBeUndefined();
  });

  it("drops saved values of the wrong type, an option the pack removed, and settings it no longer declares", () => {
    const saved = { "hard-mode": "true", art: "neon", gone: true };
    expect(resolvePackSettingValues([hard, art], saved)).toEqual({ "hard-mode": false, art: "classic" });
    expect(resolvePackSettingValues([art], { art: "dark", gone: true })).toEqual({ art: "dark" });
  });

  it("holds the defaults through corrupt or missing storage", () => {
    expect(savedPackSettings("p", memory("{not json"))).toBeUndefined();
    expect(savedPackSettings("p", memory("[1]"))).toBeUndefined();
    expect(savedPackSettings("p", null)).toBeUndefined();
    expect(setPackSetting("p", hard, true, null)).toBe(false);
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(setPackSetting("p", hard, true, full)).toBe(false);
    expect(resolvePackSettingValues([hard], "garbage")).toEqual({ "hard-mode": false });
  });
});
