/**
 * Makes what was just drawn take a press at once, before the next frame has been drawn.
 *
 * A redraw destroys and recreates every zone, and the browser's pointer events are handled the instant they arrive, so
 * a press can come between a redraw and the next frame. Phaser is not ready for it, twice over:
 *
 * - A new zone waits in a queue that only `InputPlugin#preUpdate` empties, once a frame. Until then nothing is hit, and
 *   a swipe, a hold or a card pulled out of the hand that starts there is lost (`ui/tap.ts` could only save the taps).
 * - Which of two zones under the pointer is on top is read from the camera's list of what it last drew. New zones are
 *   not in it, so they tie and the lower one can win. That lasts until a frame is really drawn, which `ui/idle-render.ts`
 *   puts off for up to half a second when the redraw looks the same as before.
 *
 * So the queues are emptied before each pointer event is handed out, and zones not drawn yet are ordered by the display
 * list. Only between events: what a handler creates still waits for the next event, so none reaches a control that it
 * drew itself. A control drawn under a finger already down does hear the release, as it always did a frame later, and
 * every tap control knows that for no press of its own (`view/press-arm.ts`).
 */
import type Phaser from "phaser";

/** The parts of Phaser's input used here. `preUpdate` is private to its types; `fresh-zones.test.ts` runs the real one. */
export interface PluginPrototype {
  preUpdate(): void;
  sortGameObjects(objects: Phaser.GameObjects.GameObject[], pointer: Phaser.Input.Pointer): unknown[];
  sortDropZones(objects: Phaser.GameObjects.GameObject[]): unknown[];
}
export interface ManagerPrototype {
  updateInputPlugins(type: number, pointers: Phaser.Input.Pointer[]): void;
}

/** Call once, with Phaser's own prototypes. */
export function installFreshZones(manager: ManagerPrototype, plugin: PluginPrototype): void {
  const handOut = manager.updateInputPlugins;
  manager.updateInputPlugins = function (this: Phaser.Input.InputManager, type, pointers) {
    for (const scene of this.game.scene.getScenes(false)) {
      const { input } = scene.sys as unknown as {
        input?: PluginPrototype & Pick<Phaser.Input.InputPlugin, "isActive">;
      };
      // As Phaser does each frame; with nothing queued it returns at once.
      if (input?.isActive()) input.preUpdate();
    }
    handOut.call(this, type, pointers);
  };

  const byLastFrame = plugin.sortGameObjects;
  plugin.sortGameObjects = function (this: Phaser.Input.InputPlugin, objects, pointer) {
    const drawn = pointer.camera?.renderList;
    // One destroyed since that frame (a pointer leaving it) has no place in the display list any more.
    const known =
      !drawn ||
      objects.length < 2 ||
      objects.every((each) => drawn.includes(each)) ||
      objects.some((each) => !each.scene);
    // `sortDropZones` is Phaser's sort by the display list, through containers and layers: nothing in it is about drops.
    return known ? byLastFrame.call(this, objects, pointer) : this.sortDropZones(objects);
  };
}
