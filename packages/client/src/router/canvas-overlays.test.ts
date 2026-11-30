import { describe, expect, it } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { canvasStateFor, CANVAS_OVERLAYS } from "./canvas-overlays.js";

describe("canvasStateFor", () => {
  it("hides the canvas with only chrome and DOM overlays up", () => {
    expect(canvasStateFor([SCENES.music, SCENES.themeButton])).toBe("hidden");
    expect(canvasStateFor([SCENES.settings, SCENES.languagePopup, SCENES.musicPlayer, SCENES.reportIssue])).toBe(
      "hidden",
    );
  });

  it("shows the canvas under an overlay that draws on it", () => {
    for (const key of CANVAS_OVERLAYS) expect(canvasStateFor([SCENES.music, key]), key).toBe("overlay");
  });
});
