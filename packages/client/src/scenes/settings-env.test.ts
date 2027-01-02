// @vitest-environment happy-dom
import type Phaser from "phaser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultSettings } from "../settings.js";
import { settingsTabsFor } from "./settings-env.js";

// Phaser's runtime needs a real canvas; nothing here draws.
vi.mock("phaser", () => ({
  default: { Scene: class {}, GameObjects: { Container: class {} }, Scale: { Events: {} }, Scenes: { Events: {} } },
}));

/** Whether Settings offers the card hover size on a small window (960x540, Couch mode on a 1080p screen). */
const offersHoverSize = (mouse: boolean): boolean => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: mouse && query.includes("any-pointer: fine") }));
  const game = {
    canvas: document.createElement("canvas"),
    scene: { isActive: () => false, isPaused: () => false },
    scale: { parent: { clientWidth: 960, clientHeight: 540 } },
  } as unknown as Phaser.Game;
  return JSON.stringify(settingsTabsFor(game, 960, 540, defaultSettings(), [])).includes('"card-hover"');
};

describe("the card hover size row", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is offered in a small window that has a mouse, and left out without one", () => {
    expect(offersHoverSize(true)).toBe(true);
    expect(offersHoverSize(false)).toBe(false);
  });
});
