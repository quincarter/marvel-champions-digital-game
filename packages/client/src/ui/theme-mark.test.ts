import { describe, expect, it } from "vitest";
import { ink, surface } from "../tokens.js";
import { schemeColor } from "../view/color-scheme.js";
import { markColor } from "./theme.js";

function luminance(hex: number): number {
  const channel = (shift: number): number => {
    const value = ((hex >> shift) & 0xff) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

/** `fg` at `alpha` over `bg`, then the WCAG contrast ratio against `bg`. */
function contrast(fg: number, bg: number, alpha: number): number {
  const mixed = [16, 8, 0].reduce((sum, shift) => {
    const c = Math.round(((fg >> shift) & 0xff) * alpha + ((bg >> shift) & 0xff) * (1 - alpha));
    return sum | (c << shift);
  }, 0);
  const [a, b] = [luminance(mixed), luminance(bg)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}

describe("markColor (a shape drawn in a skin's text color)", () => {
  it("keeps a paper mark bright and turns an ink mark cream in dark mode", () => {
    expect(schemeColor(markColor(surface.paper.hex), "fill", "dark")).toBe(surface.paperOnInk.hex);
    expect(schemeColor(markColor(surface.ink.hex), "fill", "dark")).not.toBe(surface.ink.hex);
    expect(schemeColor(markColor(surface.ink.hex), "fill", "light")).toBe(surface.inkMark.hex);
  });

  it("leaves any other color alone", () => {
    expect(markColor(0xc8102e)).toBe(0xc8102e);
  });
});

describe("a disabled control's ink", () => {
  it("keeps 3:1 against its fill in light and dark", () => {
    expect(contrast(surface.ink.hex, surface.paper.hex, ink.disabled)).toBeGreaterThanOrEqual(3);
    expect(contrast(surface.paper.hex, surface.ink.hex, ink.disabled)).toBeGreaterThanOrEqual(3);
    const darkPaper = schemeColor(surface.paper.hex, "fill", "dark");
    const darkText = schemeColor(surface.ink.hex, "text", "dark");
    expect(contrast(darkText, darkPaper, ink.disabled)).toBeGreaterThanOrEqual(3);
  });
});
