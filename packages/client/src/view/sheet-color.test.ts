import { describe, expect, it } from "vitest";
import { layerVariables } from "../dom/ui-layer.js";
import { accent, surface } from "../tokens.js";
import { SHEET_TOKENS, sheetColor } from "./sheet-color.js";

describe("sheetColor", () => {
  it("draws a token through the tokens stylesheet's variable for its channel, so dark mode maps it", () => {
    expect(sheetColor(surface.ink.hex, "text")).toBe(`var(--mc-text-ink, ${surface.ink.css})`);
    expect(sheetColor(accent.heroRed.hex, "fill")).toBe(`var(--mc-fill-red, ${accent.heroRed.css})`);
    expect(sheetColor(surface.inkOnHue.hex, "text")).toBe(`var(--mc-text-ink-on-hue, ${surface.inkOnHue.css})`);
  });

  it("draws a color that is no token as it is", () => {
    expect(sheetColor(0x123456, "fill")).toBe("#123456");
  });

  it("names only tokens the stylesheet defines, in both schemes", () => {
    for (const scheme of ["light", "dark"] as const) {
      const vars = layerVariables(scheme, false);
      for (const name of SHEET_TOKENS.values())
        for (const channel of ["text", "fill", "line"]) expect(vars[`--mc-${channel}-${name}`], name).toBeDefined();
    }
  });
});
