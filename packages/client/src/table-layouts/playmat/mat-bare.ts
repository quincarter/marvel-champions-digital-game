/**
 * The part of a mat that needs no print: its shadow, and the bare ground that stands until the print is there. Small on
 * purpose, so a table can draw it before the code that prints mats has arrived (`playmat-layout.ts`).
 */

import type Phaser from "phaser";
import type { Rect } from "../../view/layout.js";
import { CORNER } from "./mat-bake.js";

/** A print, or the code that makes prints, is tried again this long after it failed: the last delay from then on. */
export const RETRY_MS = [2_000, 10_000, 60_000] as const;

/** The bare ground while a print is on its way and its inks are not yet known. */
export const BLANK = 0x262d3a;

export interface MatBase {
  /** The mat's shadow, with whatever ground is laid on it: the mat's place in the display list. */
  readonly under: Phaser.GameObjects.Graphics;
  /** The part of the mat that lies in the area drawn. */
  readonly shown: Rect;
  /** Lays flat ground under the mat's print. */
  fill(colour: number): void;
}

/** The mat on `rect` clipped to `area`, or null where there is nothing to draw. */
export function drawMatBase(scene: Phaser.Scene, rect: Rect, area: Rect): MatBase | null {
  const top = Math.max(rect.y, area.y);
  const bottom = Math.min(rect.y + rect.height, area.y + area.height);
  if (bottom <= top || rect.width < 8 || rect.height < 8) return null;
  const shown: Rect = { x: rect.x, y: top, width: rect.width, height: bottom - top };
  // A round corner only where the mat really ends, not where a band cuts it.
  const upper = top === rect.y ? CORNER : 0;
  const lower = bottom === rect.y + rect.height ? CORNER : 0;
  const under = scene.add.graphics();
  // Clipped like the mat: the bands of a scrolling table are drawn over the cards, which a spill would darken.
  for (let spread = 1; spread <= 5; spread++) {
    const grown = spread * 3;
    const left = Math.max(area.x, rect.x - grown);
    const right = Math.min(area.x + area.width, rect.x + rect.width + grown);
    const high = rect.y - grown + 8;
    const low = rect.y + rect.height + grown + 2;
    const from = Math.max(area.y, high);
    const to = Math.min(area.y + area.height, low);
    if (right <= left || to <= from) continue;
    const radius = Math.min(CORNER + grown, (right - left) / 2, (to - from) / 2);
    const head = from === high ? radius : 0;
    const foot = to === low ? radius : 0;
    under
      .fillStyle(0x000000, 0.11)
      .fillRoundedRect(left, from, right - left, to - from, { tl: head, tr: head, bl: foot, br: foot });
  }
  const fill = (colour: number): void => {
    under
      .fillStyle(colour, 1)
      .fillRoundedRect(shown.x, shown.y, shown.width, shown.height, { tl: upper, tr: upper, bl: lower, br: lower });
    if (upper && lower)
      under
        .lineStyle(1, 0xffffff, 0.3)
        .strokeRoundedRect(shown.x + 6, top + 6, shown.width - 12, shown.height - 12, 12);
  };
  return { under, shown, fill };
}
