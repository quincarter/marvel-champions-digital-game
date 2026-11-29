import { describe, expect, it } from "vitest";
import type Phaser from "phaser";
import { sceneTakesPresses } from "./activation-gate.js";
import { sceneLayerState } from "./dom-region.js";
import { sceneOpen, sceneRunning, type SceneStatusLike } from "./scene-open.js";

const PENDING = 0;
const CREATING = 4;
const RUNNING = 5;
const PAUSED = 6;
const SHUTDOWN = 8;

const scene = (status: number): SceneStatusLike => ({
  sys: { isActive: () => status === RUNNING, settings: { status } },
});

describe("sceneRunning", () => {
  it("is true while running and while still in create(), false otherwise", () => {
    expect(sceneRunning(scene(RUNNING))).toBe(true);
    expect(sceneRunning(scene(CREATING))).toBe(true);
    expect(sceneRunning(scene(PENDING))).toBe(false);
    expect(sceneRunning(scene(PAUSED))).toBe(false);
    expect(sceneRunning(scene(SHUTDOWN))).toBe(false);
  });

  it("falls back to isActive() for a scene that reports no status", () => {
    expect(sceneRunning({ sys: { isActive: () => true } })).toBe(true);
    expect(sceneRunning({ sys: { isActive: () => false } })).toBe(false);
  });
});

describe("sceneOpen", () => {
  it("is true from create() until shutdown, paused included", () => {
    expect(sceneOpen(scene(CREATING))).toBe(true);
    expect(sceneOpen(scene(RUNNING))).toBe(true);
    expect(sceneOpen(scene(PAUSED))).toBe(true);
    expect(sceneOpen(scene(PENDING))).toBe(false);
    expect(sceneOpen(scene(SHUTDOWN))).toBe(false);
  });
});

describe("a scene still in create()", () => {
  it("takes presses", () => {
    const gated = { ...scene(CREATING), events: { on: () => undefined } };
    expect(sceneTakesPresses(gated)).toBe(true);
    expect(sceneTakesPresses({ ...scene(SHUTDOWN), events: { on: () => undefined } })).toBe(false);
  });

  it("shows its panel, so its stops are readable the moment it draws", () => {
    const fake = (status: number) =>
      ({
        sys: { isActive: () => status === RUNNING, settings: { key: "Online", visible: true, status } },
        game: { scene: { scenes: [] } },
      }) as unknown as Phaser.Scene;
    expect(sceneLayerState(fake(CREATING)).shown).toBe(true);
    expect(sceneLayerState(fake(RUNNING)).shown).toBe(true);
    expect(sceneLayerState(fake(PENDING)).shown).toBe(false);
  });
});
