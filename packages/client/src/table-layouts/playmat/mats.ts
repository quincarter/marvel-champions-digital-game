/** The mats themselves, drawn over the felt and under every card. */

import type Phaser from "phaser";
import type { Rect } from "../../view/layout.js";

const CORNER = 18;

/** A mat's two inks: the ground, and the darker one its pattern is printed in. */
export interface MatInks {
  readonly ground: number;
  readonly dark: number;
}

export const VILLAIN_INKS: MatInks = { ground: 0x4a6076, dark: 0x18222d };
export const HERO_INKS: MatInks = { ground: 0xa92632, dark: 0x3a1030 };

/** One mat, clipped to `area`: a table that scrolls redraws the bands over what scrolled under them. */
export function drawMat(scene: Phaser.Scene, rect: Rect, area: Rect, inks: MatInks): void {
  const top = Math.max(rect.y, area.y);
  const bottom = Math.min(rect.y + rect.height, area.y + area.height);
  if (bottom <= top) return;
  // A corner is round only where the mat really ends, not where a band cuts it.
  const upper = top === rect.y ? CORNER : 0;
  const lower = bottom === rect.y + rect.height ? CORNER : 0;
  const radii = { tl: upper, tr: upper, bl: lower, br: lower };
  const height = bottom - top;
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(rect.x + 2, top + 4, rect.width, height, radii);
  g.fillStyle(inks.ground, 1).fillRoundedRect(rect.x, top, rect.width, height, radii);
  g.fillStyle(inks.dark, 0.5);
  const step = 11;
  for (let y = Math.ceil((top + 8 - rect.y) / step) * step; y < bottom - 6 - rect.y; y += step) {
    for (let x = 12; x < rect.width * 0.3; x += step) {
      const radius = 3.4 * (1 - x / (rect.width * 0.3));
      if (radius > 0.5) g.fillCircle(rect.x + x, rect.y + y, radius);
    }
  }
  if (upper && lower)
    g.lineStyle(1, 0xffffff, 0.5).strokeRoundedRect(rect.x + 6, top + 6, rect.width - 12, height - 12, CORNER - 6);
}
