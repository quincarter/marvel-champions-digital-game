/**
 * Tic-Tac-Toe's board coming up on a table of loose cards, as drawn (#659): it pops out of its card into the middle, a
 * little past full size and back.
 */
import type Phaser from "phaser";
import type { Rect } from "../view/layout.js";
import { stopsAt } from "../view/loose-motion-curve.js";
import { cubicBezier } from "../view/motion-math.js";
import { ownTween } from "./bound-tween.js";

export const GRID_OPENING_MS = 420;
const EASE = cubicBezier(0.2, 0.8, 0.3, 1);

/** `from` is where its card lies, null where it has no place on the table: then it grows where it stands. */
export function popGrid(
  scene: Phaser.Scene,
  objects: readonly Phaser.GameObjects.GameObject[],
  middle: { readonly x: number; readonly y: number },
  from: Rect | null,
): void {
  const inner = scene.add.container(-middle.x, -middle.y, [...objects]);
  const box = scene.add.container(middle.x, middle.y, [inner]);
  const away = from
    ? { x: from.x + from.width / 2 - middle.x, y: from.y + from.height / 2 - middle.y }
    : { x: 0, y: 0 };
  const pose = (ms: number): void => {
    const p = EASE(Math.min(1, ms / GRID_OPENING_MS));
    const left = 1 - Math.min(1, p / 0.75);
    box
      .setPosition(middle.x + away.x * left, middle.y + away.y * left)
      .setScale(
        stopsAt(p, [
          [0, 0.12],
          [0.75, 1.03],
          [1, 1],
        ]),
      )
      .setAlpha(
        stopsAt(p, [
          [0, 0.4],
          [0.75, 1],
          [1, 1],
        ]),
      );
  };
  pose(0);
  const clock = { ms: 0 };
  const tween = scene.tweens.add({
    targets: clock,
    ms: GRID_OPENING_MS,
    duration: GRID_OPENING_MS,
    onUpdate: () => {
      if (box.scene) pose(clock.ms);
    },
  });
  ownTween(tween, box);
}
