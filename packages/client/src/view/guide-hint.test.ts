import { describe, expect, it } from "vitest";
import { guideHintText, guideKeyLabel, phoneGuideHintText } from "./guide-hint.js";
import { INITIAL_INPUT_MODE } from "./input-mode.js";
import { detectPad } from "./pad-family.js";

const settings = { padGlyphFamily: "auto", nintendoLayout: true, inputGlyphs: true } as const;

describe("guideHintText", () => {
  it("names both inputs before any has been used", () => {
    expect(guideHintText(INITIAL_INPUT_MODE, settings)).toBe("Press G (or X on a gamepad) to use these buttons.");
  });

  it("names the key on a keyboard, even with glyphs off", () => {
    const state = { ...INITIAL_INPUT_MODE, mode: "keyboard" } as const;
    expect(guideHintText(state, settings)).toBe("Press G to use these buttons.");
    expect(guideHintText(state, { ...settings, inputGlyphs: false })).toBe("Press G to use these buttons.");
  });

  it("names the right hand's guide key", () => {
    const right = { ...settings, keyboardHand: "right" } as const;
    expect(guideHintText(INITIAL_INPUT_MODE, right)).toBe("Press H (or X on a gamepad) to use these buttons.");
    expect(guideHintText({ ...INITIAL_INPUT_MODE, mode: "keyboard" }, right)).toBe("Press H to use these buttons.");
  });

  it("names the pad's own button on a pad", () => {
    const pad = detectPad("Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)");
    const text = guideHintText({ mode: "pad", pad, mouseMoving: false }, settings);
    expect(text).toMatch(/^Press \S+ to use these buttons\.$/);
    expect(text).not.toContain("G");
  });
});

describe("on a phone", () => {
  it("names a key or button only once one is in use", () => {
    const touch = { ...INITIAL_INPUT_MODE, mode: "touch" } as const;
    for (const state of [INITIAL_INPUT_MODE, touch]) {
      expect(phoneGuideHintText(state, settings)).toBeNull();
      expect(guideKeyLabel(state, settings)).toBeNull();
    }
    const keyboard = { ...INITIAL_INPUT_MODE, mode: "keyboard" } as const;
    expect(phoneGuideHintText(keyboard, settings)).toBe("Press G to use these buttons.");
    expect(guideKeyLabel(keyboard, settings)).toBe("G");
  });
});
