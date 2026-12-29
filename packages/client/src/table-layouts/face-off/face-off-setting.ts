/**
 * The field as a game is set up: your blue comes in from the left and the villain's red from the right, and they meet
 * where the two sides do. The ground is already painted; the dark between the two leading edges lies over it and closes.
 * A game of a campaign rolls its ground out instead, from the middle to both sides, the villain's half first.
 */
import type Phaser from "phaser";
import { appSession } from "../../session.js";
import { surface } from "../../tokens.js";
import type { BoardLayout } from "../../view/layout.js";
import { CAMPAIGN_ROLL, drawRoll, ROLL, rollEase, rollThrough, rollWidth } from "../mat-roll.js";
import type { TableSetting } from "../table-layout.js";

const START_MS = 150;
export const SETTING_MS = 1100;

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
  if (appSession().store.state.config?.campaign)
    return rollOut(scene, dark, { start: start - lean, middle, end: end + lean, y: top, height });
  return {
    durationMs: SETTING_MS,
    pose(ms) {
      if (!dark.active) return;
      dark.clear();
      const p = rollEase(rollThrough(ms, { from: START_MS, to: SETTING_MS }));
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

/** The dark opens from the middle outward, a rolled end leading each way. */
function rollOut(
  scene: Phaser.Scene,
  dark: Phaser.GameObjects.Graphics,
  field: { readonly start: number; readonly middle: number; readonly end: number; y: number; height: number },
): TableSetting {
  const { start, middle, end, y, height } = field;
  const rolls = scene.add.graphics();
  scene.children.moveBelow(rolls, dark);
  scene.children.moveAbove(rolls, dark);
  const halves = [
    { span: CAMPAIGN_ROLL.villain, to: end, side: 1 },
    { span: CAMPAIGN_ROLL.hero, to: start, side: -1 },
  ];
  return {
    durationMs: CAMPAIGN_ROLL.hero.to,
    pose(ms) {
      if (!dark.active) return;
      dark.clear();
      rolls.clear();
      for (const { span, to, side } of halves) {
        const p = rollThrough(ms, span);
        if (p >= 1) continue;
        // Before it starts, the two rolls lie side by side in the middle.
        const from = middle + (side * ROLL) / 2;
        const edge = from + (to - from) * rollEase(p);
        dark.fillStyle(surface.ink.hex, 1).fillRect(Math.min(edge, to), y, Math.abs(to - edge), height);
        drawRoll(rolls, { x: edge, y, width: 0, height }, edge, rollWidth(p));
      }
      // The strip between the two rolls stays dark until they part.
      if (rollThrough(ms, CAMPAIGN_ROLL.villain) <= 0)
        dark.fillStyle(surface.ink.hex, 1).fillRect(middle - ROLL / 2, y, ROLL, height);
    },
  };
}
