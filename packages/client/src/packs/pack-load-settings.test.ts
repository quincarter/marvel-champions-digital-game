import { describe, expect, it } from "vitest";
import type { PackSetting } from "@mc/content";
import { packSettingValues } from "./pack-settings-store.js";

const settings: readonly PackSetting[] = [
  { id: "hard-mode", kind: "toggle", default: false, label: "Hard mode" },
  {
    id: "art",
    kind: "choice",
    default: "classic",
    label: "Art",
    options: [
      { value: "classic", label: "Classic" },
      { value: "dark", label: "Dark" },
    ],
  },
];

describe("packSettingValues", () => {
  it("resolves every declared setting from the saved values, defaults filling the rest", () => {
    expect(packSettingValues("p", { settings }, { "hard-mode": true })).toEqual({ "hard-mode": true, art: "classic" });
    expect(packSettingValues("p", { settings }, { art: "dark", removed: 1 })).toEqual({
      "hard-mode": false,
      art: "dark",
    });
  });

  it("gives defaults for invalid saved values, and {} for a pack with no settings or one not loaded", () => {
    expect(packSettingValues("p", { settings }, { "hard-mode": 1, art: "neon" })).toEqual({
      "hard-mode": false,
      art: "classic",
    });
    expect(packSettingValues("p", {}, { "hard-mode": true })).toEqual({});
    expect(packSettingValues("not-loaded")).toEqual({});
  });
});
