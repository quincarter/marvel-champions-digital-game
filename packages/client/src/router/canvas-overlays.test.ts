import { describe, expect, it } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { canvasStateFor, CANVAS_OVERLAYS, pageCanvasFor } from "./canvas-overlays.js";

/** Phaser's scene statuses (`Phaser.Scenes`), spelled out so the test reads without Phaser. */
const STATUS = { INIT: 1, START: 2, CREATING: 4, RUNNING: 5, PAUSED: 6, SLEEPING: 7, SHUTDOWN: 8 } as const;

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

  it("shows the canvas for the sync conflict question over the Title: it is drawn by Phaser, not in the DOM", () => {
    expect(canvasStateFor([SCENES.title, SCENES.music, SCENES.syncPrompt, SCENES.syncConflict])).toBe("overlay");
  });
});

describe("pageCanvasFor", () => {
  it("leaves the canvas as the screen while Boot draws a link's screen and the Title has never started", () => {
    // A `#replay=` or `#join=` link: the router's current route is still the Title it starts on, but Boot is the screen.
    expect(pageCanvasFor(STATUS.INIT, [SCENES.boot, SCENES.music])).toBe("shown");
    expect(pageCanvasFor(undefined, [SCENES.boot])).toBe("shown");
  });

  it("leaves the canvas as the screen once the Title has shut down or gone to sleep under a screen that is no route", () => {
    expect(pageCanvasFor(STATUS.SHUTDOWN, [SCENES.music, SCENES.gameOver])).toBe("shown");
    expect(pageCanvasFor(STATUS.SLEEPING, [SCENES.music, SCENES.gameOver])).toBe("shown");
  });

  it("hides the canvas from the Title's start (its route commits then) through a pause under an overlay", () => {
    for (const status of [STATUS.START, STATUS.CREATING, STATUS.RUNNING, STATUS.PAUSED])
      expect(pageCanvasFor(status, [SCENES.title, SCENES.music]), String(status)).toBe("hidden");
    expect(pageCanvasFor(STATUS.RUNNING, [SCENES.title, SCENES.gamesList])).toBe("overlay");
  });
});
