/**
 * The field as a game is set up: your blue comes in from the left and the villain's red from the right, and they meet
 * where the two sides do. The ground is already painted; the dark between the two leading edges lies over it and closes.
 */
import type Phaser from "phaser";
import { surface } from "../../tokens.js";
import type { BoardLayout } from "../../view/layout.js";
import type { TableSetting } from "../table-layout.js";

const START_MS = 150;
export const SETTING_MS = 1100;

const ease = (p: number): number => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);

export function setFaceOffField(
  scene: Phaser.Scene,
  { sides, viewport }: Pick<BoardLayout, "sides" | "viewport">,
  ground: readonly Phaser.GameObjects.GameObject[],
): TableSetting {
  const last = ground.at(-1);
  if (!sides || !last) return { durationMs: 0, pose: () => {} };
  const { hero, villain } = sides;
  const start = hero.rect.x;
  const end = villain.rect.x + villain.rect.width;
  const middle = (start + hero.rect.width + villain.rect.x) / 2;
  const { y: top, height } = viewport;
  // Each edge leans as its own side's does, and is off the table before it starts.
  const lean = Math.max(hero.lean.by, villain.lean.by);
  const dark = scene.add.graphics();
  // Right over the ground: Phaser moves an object above another only from below it.
  scene.children.moveBelow(dark, last);
  scene.children.moveAbove(dark, last);
  return {
    durationMs: SETTING_MS,
    pose(ms) {
      if (!dark.active) return;
      dark.clear();
      const p = ease(Math.max(0, Math.min(1, (ms - START_MS) / (SETTING_MS - START_MS))));
      if (p >= 1) return;
      const left = start - lean + (middle - start + lean) * p;
      const right = end + lean - (end + lean - middle) * p;
      // Both edges lean to the right at the top, as the sides do, and stand straight as they meet.
      const by = lean * (1 - p);
      dark
        .fillStyle(surface.ink.hex, 1)
        .beginPath()
        .moveTo(left + by, top);
      dark
        .lineTo(right + by, top)
        .lineTo(right, top + height)
        .lineTo(left, top + height)
        .closePath()
        .fillPath();
    },
  };
}
