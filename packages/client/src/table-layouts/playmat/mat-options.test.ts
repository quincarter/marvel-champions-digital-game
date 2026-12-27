import { describe, expect, it } from "vitest";
import { parseSettingsOverrides } from "../../settings-store.js";
import { defaultSettings } from "../../settings.js";
import { DEFAULT_MAT_OPTIONS, matOptionsOf, withMatOptions } from "./mat-options.js";

const stored = (options: unknown) => matOptionsOf({ layoutOptions: { playmat: options as Record<string, unknown> } });

describe("the mat options", () => {
  it("are the defaults with nothing stored, and for junk", () => {
    expect(matOptionsOf(defaultSettings())).toEqual(DEFAULT_MAT_OPTIONS);
    const junk = { match: "no", heroMat: "gold", villainMat: 3, strength: Number.NaN, rollOut: 0 };
    expect(stored(junk)).toEqual(DEFAULT_MAT_OPTIONS);
  });

  it("put the schemes on the left unless Right is stored", () => {
    expect(matOptionsOf(defaultSettings()).schemes).toBe("left");
    expect(stored({ schemes: "right" }).schemes).toBe("right");
    expect(stored({ schemes: "middle" }).schemes).toBe("left");
    expect(withMatOptions(defaultSettings(), { schemes: "right" }).layoutOptions["playmat"]).toEqual({
      schemes: "right",
    });
  });

  it("keep the strength in range", () => {
    expect(stored({ strength: 9 }).strength).toBe(1);
    expect(stored({ strength: -1 }).strength).toBe(0);
  });

  it("come back through the stored settings, changed one at a time", () => {
    const first = withMatOptions(defaultSettings(), { match: false, heroMat: "quiet" });
    const second = withMatOptions(first, { strength: 0.2 });
    const parsed = parseSettingsOverrides(JSON.stringify({ layoutOptions: { ...second.layoutOptions, bad: [1] } }));
    expect(parsed.layoutOptions).toEqual(second.layoutOptions);
    expect(matOptionsOf(second)).toMatchObject({ match: false, heroMat: "quiet", strength: 0.2 });
  });
});
