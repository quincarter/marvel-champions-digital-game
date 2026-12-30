import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultSettings } from "../settings.js";
import { footMenuControls } from "../view/replay-transport-model.js";
import { SCENES } from "./keys.js";
import {
  controlOfKey,
  menuButtonSpecs,
  menuControlOfKey,
  menuPadOf,
  menuSpecs,
  opensMenu,
  OWNS_INPUT,
  PadPresses,
} from "./replay-input.js";

const key = (code: string, shiftKey = false) => ({ code, shiftKey, ctrlKey: false });

describe("a replay's keys and pad buttons", () => {
  it("leaves the replay alone under every pop-up its menu and the title bar open", () => {
    for (const scene of [
      SCENES.replayMenu,
      SCENES.settings,
      SCENES.musicPlayer,
      SCENES.reportIssue,
      SCENES.languagePopup,
      SCENES.roomServer,
    ])
      expect(OWNS_INPUT, scene).toContain(scene);
    // The table and what plays on it are not pop-ups: the replay is driven over them.
    for (const scene of [SCENES.board, SCENES.villainPhase, SCENES.choice]) expect(OWNS_INPUT).not.toContain(scene);
  });

  it("reads the bar's keys", () => {
    expect(controlOfKey(key("ArrowLeft"))).toBe("back");
    expect(controlOfKey(key("ArrowLeft", true))).toBe("prevMoment");
    expect(controlOfKey(key("End"))).toBe("end");
    expect(controlOfKey(key("KeyL"))).toBe("share");
    expect(controlOfKey(key("KeyQ"))).toBeNull();
  });

  it("opens the menu with O, but leaves O to a villain phase that inspects with it, and hints the same", () => {
    const hinted = (keyboardHand: "left" | "right", phaseUp: boolean): boolean =>
      menuButtonSpecs(phaseUp)("keyboard", {
        openness: 1,
        state: {} as never,
        settings: { ...defaultSettings(), keyboardHand },
      }) !== null;
    for (const [hand, phaseUp, opens] of [
      ["left", false, true],
      ["right", false, true],
      ["left", true, true],
      ["right", true, false],
    ] as const) {
      expect(opensMenu(key("KeyO"), hand, phaseUp), `${hand}, villain phase ${phaseUp}`).toBe(opens);
      expect(hinted(hand, phaseUp), `${hand}, villain phase ${phaseUp}`).toBe(opens);
    }
    // A browser's own key event keeps its fields on its prototype.
    const pressed = Object.create(key("KeyO")) as ReturnType<typeof key>;
    expect(opensMenu(pressed, "right", true)).toBe(false);
    expect(opensMenu(pressed, "right", false)).toBe(true);
    // Held, it is still the villain phase's.
    expect(opensMenu({ ...key("KeyO"), repeat: true }, "right", true)).toBe(false);
    expect(opensMenu(key("KeyP"), "left", false)).toBe(false);
  });
  it("gives the menu's own keys to the menu, for either hand", () => {
    expect(menuControlOfKey(key("KeyL"), "left")).toBe("share");
    // J, K, L and I walk the menu under the right hand.
    expect(menuControlOfKey(key("KeyL"), "right")).toBeNull();
    for (const code of ["ArrowDown", "Escape", "Space"]) expect(menuControlOfKey(key(code), "left"), code).toBeNull();
    expect(menuControlOfKey(key("BracketLeft"), "right")).toBe("prevMoment");
  });

  it("hints on a row of the menu only what presses it there", () => {
    const hinted = (keyboardHand: "left" | "right") =>
      footMenuControls(true).filter((control) =>
        menuSpecs(control)("keyboard", {
          openness: 1,
          state: {} as never,
          settings: { ...defaultSettings(), keyboardHand },
        }),
      );
    expect(hinted("left")).toEqual(["start", "share", "export", "prevMoment", "nextMoment", "move"]);
    expect(hinted("right")).toEqual(["start", "export", "prevMoment", "nextMoment", "move"]);
    expect(footMenuControls(true).filter((control) => menuPadOf(control) !== null)).toEqual([
      ...["start", "export", "exportLog", "prevMoment", "nextMoment", "move"],
    ]);
  });
});

describe("PadPresses", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("tells a press from a button still held, and from one held as it started", () => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const pad = { index: 0, connected: true, mapping: "standard", axes: [0, 0], buttons };
    vi.stubGlobal("navigator", { getGamepads: () => [null, pad] });
    const presses = new PadPresses();
    buttons[11]!.pressed = true;
    presses.settle();
    expect(presses.read()[0]!.pressed(11)).toBe(false);
    buttons[2]!.pressed = true;
    expect(presses.read()[0]!.pressed(2)).toBe(true);
    const next = presses.read()[0]!;
    expect([next.pressed(2), next.held(2)]).toEqual([false, true]);
  });
});
