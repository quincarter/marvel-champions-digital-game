/**
 * What "the scene is up" means to a panel, in one place. Phaser's `sys.isActive()` is true only while a scene is `RUNNING`,
 * but a scene that draws its page from `create()` is `CREATING` at that moment, and its panel must already show and take
 * its stops then: read as hidden, `focusStopsOf` drops every stop and the route stays empty until the next redraw.
 */

/** Phaser's `Scenes.CREATING`, `RUNNING` and `SHUTDOWN` (`sys.settings.status`); named here so this file imports no Phaser. */
const CREATING = 4;
const SHUTDOWN = 8;

/** The slice of a scene these helpers read. */
export interface SceneStatusLike {
  readonly sys: {
    isActive(): boolean;
    readonly settings?: { readonly status?: number };
  };
}

/** Running, or still in `create()`: the scene draws and takes input, so its panel is shown and its stops are readable. */
export function sceneRunning(scene: SceneStatusLike): boolean {
  return scene.sys.isActive() || scene.sys.settings?.status === CREATING;
}

/** Created and not shut down (running, creating, or paused under something): the guard a render turn is current by. */
export function sceneOpen(scene: SceneStatusLike): boolean {
  const status = scene.sys.settings?.status;
  return status === undefined ? scene.sys.isActive() : status >= CREATING && status < SHUTDOWN;
}
