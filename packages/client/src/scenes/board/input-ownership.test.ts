import { describe, expect, test } from "vitest";
import type Phaser from "phaser";
import { SCENES } from "../keys.js";
import { conflictPromptOwnsInput, inputOwnedElsewhere } from "./input.js";

/** A scene whose key is `key`, in a manager where `running` are the active scenes. */
function sceneIn(key: string, running: readonly string[]): Phaser.Scene {
  return { scene: { key, manager: { isActive: (k: string) => running.includes(k) } } } as unknown as Phaser.Scene;
}

describe("who owns the keyboard and pad while a sync question is up", () => {
  test("nothing is held when no question is up", () => {
    expect(conflictPromptOwnsInput(sceneIn(SCENES.title, ["Title"]))).toBe(false);
  });

  test("the conflict prompt holds every other screen, and not itself", () => {
    const running = [SCENES.title, SCENES.syncConflict];
    expect(conflictPromptOwnsInput(sceneIn(SCENES.title, running))).toBe(true);
    expect(conflictPromptOwnsInput(sceneIn(SCENES.syncConflict, running))).toBe(false);
  });

  test("the setup prompt holds Title and Settings, not itself or the sync screen it opens", () => {
    const running = [SCENES.title, SCENES.syncSetupPrompt, SCENES.syncData];
    expect(conflictPromptOwnsInput(sceneIn(SCENES.title, running))).toBe(true);
    expect(conflictPromptOwnsInput(sceneIn(SCENES.settings, running))).toBe(true);
    expect(conflictPromptOwnsInput(sceneIn(SCENES.syncSetupPrompt, running))).toBe(false);
    expect(conflictPromptOwnsInput(sceneIn(SCENES.syncData, running))).toBe(false);
  });

  test("the Drawing without WebGL notice holds Title, not itself", () => {
    const running = [SCENES.title, SCENES.rendererNotice];
    expect(conflictPromptOwnsInput(sceneIn(SCENES.title, running))).toBe(true);
    expect(conflictPromptOwnsInput(sceneIn(SCENES.rendererNotice, running))).toBe(false);
  });

  test("a conflict raised during the prompt's Join or Set up keeps its own keyboard and pad", () => {
    const running = [SCENES.title, SCENES.syncSetupPrompt, SCENES.syncData, SCENES.syncConflict];
    expect(conflictPromptOwnsInput(sceneIn(SCENES.syncConflict, running))).toBe(false);
    // And it holds everything else, the sync screen included.
    expect(conflictPromptOwnsInput(sceneIn(SCENES.syncData, running))).toBe(true);
    expect(conflictPromptOwnsInput(sceneIn(SCENES.syncSetupPrompt, running))).toBe(true);
  });
});

describe("the achievement popup's opened list", () => {
  const withToast = (key: string, listHeld: boolean): Phaser.Scene =>
    ({
      scene: {
        key,
        manager: { isActive: () => false, getScene: () => ({ listHeld }) },
      },
    }) as unknown as Phaser.Scene;

  test("holds every other screen while it is open, and not itself", () => {
    expect(conflictPromptOwnsInput(withToast(SCENES.trophyRoom, true))).toBe(true);
    expect(conflictPromptOwnsInput(withToast(SCENES.achievementToast, true))).toBe(false);
  });

  test("holds nothing once it is closed", () => {
    expect(conflictPromptOwnsInput(withToast(SCENES.trophyRoom, false))).toBe(false);
  });
});

describe("inputOwnedElsewhere", () => {
  /** A scene in a manager of the given running scenes (in draw order), each active and visible. */
  const inOrder = (key: string, running: string[]) => {
    const scenes = running.map((k) => ({
      sys: { settings: { key: k, visible: true }, isActive: () => true, isPaused: () => false },
    }));
    const scene = {
      scene: { key, manager: { isActive: () => false, getScene: () => null } },
      game: { scene: { scenes } },
      sys: { settings: { key } },
    };
    return scene as unknown as Phaser.Scene;
  };

  test("holds a scene whenever another scene is drawn above it, with no list of pop-up keys", () => {
    expect(inputOwnedElsewhere(inOrder("Board", ["Board"]))).toBe(false);
    expect(inputOwnedElsewhere(inOrder("Board", ["Board", "RoomAskOverlay"]))).toBe(true);
    expect(inputOwnedElsewhere(inOrder("RoomAskOverlay", ["Board", "RoomAskOverlay", "NoticeOverlay"]))).toBe(true);
    expect(inputOwnedElsewhere(inOrder("NoticeOverlay", ["Board", "RoomAskOverlay", "NoticeOverlay"]))).toBe(false);
  });
});
