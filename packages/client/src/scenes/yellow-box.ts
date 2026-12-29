/**
 * The look of a box that asks on caution yellow: its ground and edge, and the buttons that stand on it. The prompt box
 * of a mode (`board/prompt-box.ts`) and the mulligan's box (`setup-table/mulligan-box.ts`) share it.
 */

import type Phaser from "phaser";
import { accent, signal, surface } from "../tokens.js";
import type { McButtonOptions } from "../ui/widgets.js";
import type { Rect } from "../view/layout.js";

type Tint = NonNullable<McButtonOptions["tint"]>;

/** Ink-outlined on the yellow, the forward one filled red, and paper for the answer that stands beside a red one. */
export const YELLOW_TINT = {
  outlined: { fill: signal.caution.hex, ink: surface.ink.hex },
  filled: { fill: accent.heroRed.hex, ink: surface.paper.hex },
  paper: { fill: surface.paperOnInk.hex, ink: surface.inkOnHue.hex },
} as const satisfies Record<string, Tint>;

/** The yellow ground, with an ink edge `edge` wide inside it (none at 0). */
export function paintYellowBox(g: Phaser.GameObjects.Graphics, rect: Rect, edge = 2): void {
  g.fillStyle(signal.caution.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  if (edge <= 0) return;
  const inset = edge / 2;
  g.lineStyle(edge, surface.inkOnHue.hex, 1).strokeRect(
    rect.x + inset,
    rect.y + inset,
    rect.width - edge,
    rect.height - edge,
  );
}
