/**
 * Makes an overlay's pointer shield hit-testable the moment it is made, even within the event that made it.
 *
 * Phaser's input plugin queues a newly interactive object, and the queue is merged into the list it hit-tests before the
 * next pointer event (`ui/fresh-zones.ts`; Phaser alone waits for the next frame). Every other control is in time that
 * way, but a press that hits no control in the top scene goes on to the scenes below, and a scene-wide listener in the top
 * one hears it first. When that listener redraws a scene below, the same press then hit-tests that scene without the
 * shield it has just built, and falls through to what is under it. A press that fell through once pressed a hand card, or
 * opened Pause, behind the villain-phase recap (`overlay-input-block`).
 *
 * So a shield joins the live list when it is made. Only shields: any other control made during an event must not hear
 * that event. The list is replaced rather than mutated, so a hit test already in progress keeps the one it started with.
 */
import type Phaser from "phaser";

/** The two lists of an input plugin that matter here (Phaser keeps them private-by-convention). */
export interface InputLists<T> {
  _list: T[];
  _pendingInsertion: T[];
}

/** Adds `child` to the plugin's live hit-test list now, unless it is already there. */
export function insertAtOnce<T>(plugin: InputLists<T>, child: T): void {
  if (plugin._list.includes(child)) return;
  const queued = plugin._pendingInsertion.indexOf(child);
  if (queued >= 0) plugin._pendingInsertion.splice(queued, 1);
  plugin._list = plugin._list.concat(child);
}

const SHIELDS = new WeakSet<object>();

/** Whether `object` is a shield, which backs the controls drawn over it rather than owning their presses. */
export const isPressShield = (object: object): boolean => SHIELDS.has(object);

/** A full-screen interactive zone that takes every press that reaches it, hittable from the moment it exists. */
export function addPressShield(
  scene: Phaser.Scene,
  rect: { x: number; y: number; width: number; height: number },
): Phaser.GameObjects.Zone {
  const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive();
  insertAtOnce(scene.input as unknown as InputLists<unknown>, zone);
  SHIELDS.add(zone);
  return zone;
}
