/** The rolled end of a playing surface as it opens, and a campaign game's slower timing for it (#659). */
import type Phaser from "phaser";
import type { Rect } from "../view/layout.js";

/** How thick the roll stands before it starts to run out. */
export const ROLL = 46;
/** A game of a campaign: slower (1,500 ms a side), so its own ground is seen to arrive. */
export const CAMPAIGN_ROLL = { villain: { from: 150, to: 1650 }, hero: { from: 550, to: 2050 } } as const;

export const rollEase = (p: number): number => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
export const rollThrough = (ms: number, span: { readonly from: number; readonly to: number }): number =>
  Math.max(0, Math.min(1, (ms - span.from) / (span.to - span.from)));
/** The roll gets thinner as it runs out. */
export const rollWidth = (p: number): number => ROLL * (1 - 0.7 * p ** 4);

/** The rolled end, standing on its leading edge. */
export function drawRoll(g: Phaser.GameObjects.Graphics, rect: Rect, edge: number, width: number): void {
  const x = edge - width / 2;
  const top = rect.y - 3;
  const height = rect.height + 6;
  const radius = width / 2;
  g.fillStyle(0x000000, 0.45).fillRoundedRect(x + 4, top + 8, width, height, radius);
  g.fillStyle(0x1b1f28, 1).fillRoundedRect(x, top, width, height, radius);
  // Dark at both sides and lit a little left of the middle, so it reads as round.
  g.fillStyle(0x3a4152, 1).fillRect(x + width * 0.22, top + 4, width * 0.45, height - 8);
  g.fillStyle(0xffffff, 0.22).fillRect(x + width * 0.36, top + 4, width * 0.14, height - 8);
}
