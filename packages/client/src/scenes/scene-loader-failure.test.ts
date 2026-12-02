import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { SCENES } from "./keys.js";
import { installSceneLoader } from "./scene-loader.js";

vi.mock("./scene-table.js", async () => {
  const keys = await import("./keys.js");
  return { SCENE_LOADERS: { [keys.SCENES.decks]: () => Promise.reject(new Error("chunk failed")) } };
});

/** A manager that holds no lazy scene, and a plugin whose calls the loader wraps. */
function rig() {
  const made: string[] = [];
  const manager = {
    scenes: [],
    getScene: () => null,
    add: () => {},
    start: (key: string) => made.push(`start ${key}`),
    run: (key: string) => made.push(`run ${key}`),
  };
  class Plugin {
    launch(key: string): void {
      made.push(`launch ${key}`);
    }
    start(): void {}
    run(): void {}
    switch(): void {}
    bringToTop(): void {}
  }
  const game = { scene: manager } as unknown as Phaser.Game;
  return { made, manager, Plugin, game };
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

afterEach(() => vi.restoreAllMocks());

describe("the scene loader reports a chunk that failed to load", () => {
  it("for a plugin call it deferred, so a navigation waiting on that scene can end", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { Plugin, game } = rig();
    const failed: string[] = [];
    installSceneLoader(game, Plugin as unknown as typeof Phaser.Scenes.ScenePlugin, (key) => failed.push(key));
    new Plugin().launch(SCENES.decks);
    await settle();
    expect(failed).toEqual([SCENES.decks]);
  });

  it("for a start made straight on the manager, which never reaches the manager's own start", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { made, Plugin, game } = rig();
    const failed: string[] = [];
    installSceneLoader(game, Plugin as unknown as typeof Phaser.Scenes.ScenePlugin, (key) => failed.push(key));
    game.scene.start(SCENES.decks);
    await settle();
    expect(failed).toEqual([SCENES.decks]);
    expect(made).toEqual([]);
  });
});
