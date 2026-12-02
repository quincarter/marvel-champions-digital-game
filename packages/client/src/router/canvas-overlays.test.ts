import { describe, expect, it } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { canvasStateFor, CANVAS_OVERLAYS, pageCanvasFor } from "./canvas-overlays.js";

/** Phaser's scene statuses (`Phaser.Scenes`), spelled out so the test reads without Phaser. */
const STATUS = { INIT: 1, START: 2, CREATING: 4, RUNNING: 5, PAUSED: 6, SLEEPING: 7, SHUTDOWN: 8 } as const;

describe("canvasStateFor", () => {
  it("hides the canvas with only chrome and DOM overlays up", () => {
    expect(canvasStateFor([SCENES.music, SCENES.themeButton], SCENES.title)).toBe("hidden");
    expect(
      canvasStateFor([SCENES.settings, SCENES.languagePopup, SCENES.musicPlayer, SCENES.reportIssue], SCENES.title),
    ).toBe("hidden");
  });

  it("shows the canvas under an overlay that draws on it", () => {
    for (const key of CANVAS_OVERLAYS) expect(canvasStateFor([SCENES.music, key], SCENES.title), key).toBe("overlay");
  });

  it("shows the canvas for the sync conflict question over the Title: it is drawn by Phaser, not in the DOM", () => {
    expect(canvasStateFor([SCENES.title, SCENES.music, SCENES.syncPrompt, SCENES.syncConflict], SCENES.title)).toBe(
      "overlay",
    );
  });

  it("shows the canvas for Your stats launched over Settings on a page, not for Your stats as the screen", () => {
    // Over Settings over the Title (or Decks), the overlay draws its wallpaper and card popover on the canvas.
    expect(canvasStateFor([SCENES.title, SCENES.music, SCENES.settings, SCENES.playerStats], SCENES.title)).toBe(
      "overlay",
    );
    expect(canvasStateFor([SCENES.playerStats, SCENES.music], SCENES.playerStats)).toBe("hidden");
    expect(pageCanvasFor(STATUS.RUNNING, [SCENES.playerStats, SCENES.music], SCENES.playerStats)).toBe("hidden");
  });
});

describe("pageCanvasFor", () => {
  it("leaves the canvas as the screen while Boot draws a link's screen and the Title has never started", () => {
    // A `#replay=` or `#join=` link: the router's current route is still the Title it starts on, but Boot is the screen.
    expect(pageCanvasFor(STATUS.INIT, [SCENES.boot, SCENES.music], SCENES.title)).toBe("shown");
    expect(pageCanvasFor(undefined, [SCENES.boot], SCENES.title)).toBe("shown");
  });

  it("leaves the canvas as the screen once the Title has shut down or gone to sleep under a screen that is no route", () => {
    expect(pageCanvasFor(STATUS.SHUTDOWN, [SCENES.music, SCENES.gameOver], SCENES.title)).toBe("shown");
    expect(pageCanvasFor(STATUS.SLEEPING, [SCENES.music, SCENES.gameOver], SCENES.title)).toBe("shown");
  });

  it("hides the canvas from the Title's start (its route commits then) through a pause under an overlay", () => {
    for (const status of [STATUS.START, STATUS.CREATING, STATUS.RUNNING, STATUS.PAUSED])
      expect(pageCanvasFor(status, [SCENES.title, SCENES.music], SCENES.title), String(status)).toBe("hidden");
    expect(pageCanvasFor(STATUS.RUNNING, [SCENES.title, SCENES.gamesList], SCENES.title)).toBe("overlay");
  });
});
