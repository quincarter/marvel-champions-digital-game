import Phaser from "phaser";

/**
 * Whether a scene is open for its panel to wire: created (or still creating) and not shut down. `SceneRender`'s guard reads
 * this. `sys.isActive()` is the wrong question here: a scene that draws its page from `create()` is still `CREATING`, so a
 * guard on it cancels the very first settle and the route never gets its stops.
 */
export function sceneOpen(scene: Phaser.Scene): boolean {
  const status = scene.sys.settings.status;
  return status >= Phaser.Scenes.CREATING && status < Phaser.Scenes.SHUTDOWN;
}
