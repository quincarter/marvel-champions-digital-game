import { afterEach, describe, expect, it, vi } from "vitest";
import { font, typeRole } from "../tokens.js";
import {
  ICON_GLYPH,
  RESOURCE_LETTER,
  iconFontReady,
  resetIconFontReady,
  resourceFill,
  resourceGlyph,
  resourceGlyphSpec,
  resourceInk,
} from "./resource-glyphs.js";

describe("resource glyphs (#1135)", () => {
  const types = ["physical", "mental", "energy", "wild"] as const;

  it("maps every resource type to one icon-font letter and one plain letter", () => {
    expect(types.map((t) => resourceGlyph(t, true))).toEqual(["p", "m", "e", "w"]);
    expect(types.map((t) => resourceGlyph(t, false))).toEqual(["P", "M", "E", "W"]);
    expect(new Set(types.map((t) => ICON_GLYPH[t])).size).toBe(4);
    expect(new Set(types.map((t) => RESOURCE_LETTER[t])).size).toBe(4);
  });

  it("falls back to letters when the font cannot be used (no DOM)", () => {
    expect(resourceGlyph("energy")).toBe("E");
  });

  it("sets the icon font on a type role only when it is usable", () => {
    expect(resourceGlyphSpec(typeRole.label, false)).toBe(typeRole.label);
    const spec = resourceGlyphSpec(typeRole.label, true);
    expect(spec).toMatchObject({ family: font.icons, weight: 400, uppercase: false, size: typeRole.label.size });
  });
});

describe("iconFontReady (#1135)", () => {
  afterEach(() => {
    resetIconFontReady();
    vi.unstubAllGlobals();
  });

  it("is true once the face is loaded, and stays true", () => {
    const check = vi.fn(() => true);
    vi.stubGlobal("document", { fonts: { check } });
    expect(iconFontReady()).toBe(true);
    expect(resourceGlyph("mental")).toBe("m");
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("is false while the face is not loaded, and asks again later", () => {
    const check = vi.fn(() => false);
    vi.stubGlobal("document", { fonts: { check } });
    expect(iconFontReady()).toBe(false);
    expect(resourceGlyph("mental")).toBe("M");
    expect(check).toHaveBeenCalledTimes(2);
  });
});

const types = ["physical", "mental", "energy", "wild"] as const;

describe("resource colors (printed on the cards: mental blue, physical red, energy yellow, wild green)", () => {
  const rgb = (hex: number): [number, number, number] => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

  it("pins each type to its printed hue", () => {
    const [mr, mg, mb] = rgb(resourceFill("mental"));
    expect(mb).toBeGreaterThan(mr);
    expect(mb).toBeGreaterThan(mg);
    const [pr, pg, pb] = rgb(resourceFill("physical"));
    expect(pr).toBeGreaterThan(pg * 2);
    expect(pr).toBeGreaterThan(pb * 2);
    const [er, eg, eb] = rgb(resourceFill("energy"));
    expect(er).toBeGreaterThan(eb * 2);
    expect(eg).toBeGreaterThan(eb * 2);
    const [wr, wg, wb] = rgb(resourceFill("wild"));
    expect(wg).toBeGreaterThan(wr);
    expect(wg).toBeGreaterThan(wb);
  });

  it("gives every type its own ground, and ink on the yellow only", () => {
    expect(new Set(types.map((t) => resourceFill(t))).size).toBe(4);
    expect(types.map((t) => resourceInk(t) === 0x14110f)).toEqual([false, false, true, false]);
  });
});
