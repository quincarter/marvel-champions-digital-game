/**
 * One painter for a status's box on the canvas (a pip, a tag, a pill, a plate), so every place draws the same card.
 * Stunned, Confused, Tough and Exposed are a hue inside the caller's edge; Weakened and Empowered also draw their
 * card's own line inside that edge (`statusTrim`).
 */
import type Phaser from "phaser";
import { status as statusColors, statusTrim } from "../tokens.js";
import type { PipStatus } from "../view/board-model.js";
import type { Rect } from "../view/layout.js";

/** The clear space between the outer edge and the line inside it. */
const TRIM_GAP = 1;
const TRIM_WIDTH = 1.5;

/** Where a box `rect` with an `edge`-wide stroke draws `status`'s inner line, or null where it has none. */
export function statusTrimOf(status: PipStatus, rect: Rect, edge: number): { color: number; rect: Rect } | null {
  const trim = statusTrim[status];
  if (!trim || rect.height < trim.minHeight) return null;
  const inset = edge / 2 + TRIM_GAP;
  return {
    color: trim.color,
    rect: { x: rect.x + inset, y: rect.y + inset, width: rect.width - inset * 2, height: rect.height - inset * 2 },
  };
}

/** Fills and edges `rect` as `status`'s card. */
export function paintStatusBox(
  g: Phaser.GameObjects.Graphics,
  rect: Rect,
  status: PipStatus,
  { edge, width, alpha = 1 }: { readonly edge: number; readonly width: number; readonly alpha?: number },
): void {
  g.fillStyle(statusColors[status].hex, alpha).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.lineStyle(width, edge, alpha).strokeRect(rect.x, rect.y, rect.width, rect.height);
  const trim = statusTrimOf(status, rect, width);
  if (!trim) return;
  const inner = trim.rect;
  g.lineStyle(TRIM_WIDTH, trim.color, alpha).strokeRect(inner.x, inner.y, inner.width, inner.height);
}
