import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ControlGlyphs } from "../../../dom/control-glyphs.js";

const pad = vi.hoisted(() => ({ shown: false }));
vi.mock("../../../scenes/seats/seats-paging.js", () => ({ padGlyphsShown: () => pad.shown }));

import { mediaSetupGlyphsOf, NO_MEDIA_GLYPHS } from "./media-setup-glyphs.js";

const fake = () => {
  const asked: string[] = [];
  const glyphs = {
    snapshot: {},
    reset: () => {},
    glyph: (key: string) => (asked.push(key), { key }),
  } as unknown as ControlGlyphs;
  return { glyphs, asked };
};

describe("media setup glyphs", () => {
  beforeEach(() => (pad.shown = false));

  it("draws none on a keyboard or touch (Start reads Esc there, and Esc is Back)", () => {
    const { glyphs, asked } = fake();
    expect(mediaSetupGlyphsOf(glyphs, false)).toBe(NO_MEDIA_GLYPHS);
    // Still asked for, so a pad picked up later redraws the page with them.
    expect(asked).toEqual(["confirm", "confirm-quiet", "back"]);
  });

  it("draws Start and B for a pad", () => {
    pad.shown = true;
    const { glyphs } = fake();
    const out = mediaSetupGlyphsOf(glyphs, false);
    expect(out.confirm).toBeDefined();
    expect(out.confirmQuiet).toBeDefined();
    expect(out.back).toBeDefined();
  });

  it("leaves Start off a blocked Download", () => {
    pad.shown = true;
    const out = mediaSetupGlyphsOf(fake().glyphs, true);
    expect(out.confirm).toBeUndefined();
    expect(out.back).toBeDefined();
  });
});
