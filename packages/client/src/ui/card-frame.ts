/**
 * The ground and the edge a screen draws under and around a card picture, in the card's own shape: square, or with the
 * printed card's rounded corners when Settings > Card corners is Rounded (`art/card-corners.ts`). The scan itself is cut
 * when it is decoded; these keep what is drawn behind and around it from showing square corners past it.
 */
import type Phaser from "phaser";
import { cardCornerRadiusOf, cardCorners } from "../art/card-corners.js";
import type { Rect } from "../view/layout.js";

/** The corner radius of a card drawn in `rect`: 0 while cards are square. */
export function cardFrameRadius(rect: Pick<Rect, "width" | "height">): number {
  return cardCorners() === "rounded" ? cardCornerRadiusOf(rect.width, rect.height) : 0;
}

/** `rect` grown by `by` on every side. */
function grown(rect: Rect, by: number): Rect {
  return { x: rect.x - by, y: rect.y - by, width: rect.width + by * 2, height: rect.height + by * 2 };
}

/** Fills a card's shape at `rect` grown by `grow` (an edge drawn just outside it), with the fill style already set. */
export function fillCardShape(g: Phaser.GameObjects.Graphics, rect: Rect, grow = 0): Phaser.GameObjects.Graphics {
  const r = cardFrameRadius(rect);
  const at = grown(rect, grow);
  return r > 0
    ? g.fillRoundedRect(at.x, at.y, at.width, at.height, r + grow)
    : g.fillRect(at.x, at.y, at.width, at.height);
}

/** Strokes a card's outline at `rect` grown by `grow`, with the line style already set. */
export function strokeCardShape(g: Phaser.GameObjects.Graphics, rect: Rect, grow = 0): Phaser.GameObjects.Graphics {
  const r = cardFrameRadius(rect);
  const at = grown(rect, grow);
  return r > 0
    ? g.strokeRoundedRect(at.x, at.y, at.width, at.height, r + grow)
    : g.strokeRect(at.x, at.y, at.width, at.height);
}
