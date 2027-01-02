/**
 * The ground and the edge a screen draws under and around a card picture, in the card's own shape: square, or with the
 * printed card's rounded corners when Settings > Card corners is Rounded (`art/card-corners.ts`). The scan itself is cut
 * when it is decoded; these keep what is drawn behind and around it from showing square corners past it.
 */
import { surface } from "../tokens.js";
import type Phaser from "phaser";
import { cardCornerRadiusOf, cardCorners } from "../art/card-corners.js";
import type { Rect } from "../view/layout.js";
import { skin, type WidgetState } from "./theme.js";

/** The corner radius of a card drawn in `rect`: 0 while cards are square. */
export function cardFrameRadius(rect: Pick<Rect, "width" | "height">): number {
  return cardCorners() === "rounded" ? cardCornerRadiusOf(rect.width, rect.height) : 0;
}

/** How far inside a card tile's frame its scan is drawn (the hand, the piles, the mulligan). */
export const CARD_TILE_INSET = 3;

/** `rect` grown by `by` on every side. */
export function grown(rect: Rect, by: number): Rect {
  return { x: rect.x - by, y: rect.y - by, width: rect.width + by * 2, height: rect.height + by * 2 };
}

/** Fills a card's shape at `rect` grown by `grow` (an edge drawn just outside it), with the fill style already set. */
export function fillCardShape(g: Phaser.GameObjects.Graphics, rect: Rect, grow = 0): Phaser.GameObjects.Graphics {
  const r = cardFrameRadius(rect);
  const at = grown(rect, grow);
  return r > 0 && r + grow > 0
    ? g.fillRoundedRect(at.x, at.y, at.width, at.height, r + grow)
    : g.fillRect(at.x, at.y, at.width, at.height);
}

/** Strokes a card's outline at `rect` grown by `grow`, with the line style already set. */
export function strokeCardShape(g: Phaser.GameObjects.Graphics, rect: Rect, grow = 0): Phaser.GameObjects.Graphics {
  const r = cardFrameRadius(rect);
  const at = grown(rect, grow);
  return r > 0 && r + grow > 0
    ? g.strokeRoundedRect(at.x, at.y, at.width, at.height, r + grow)
    : g.strokeRect(at.x, at.y, at.width, at.height);
}

/** Strokes a rect, or the card's shape at it when `card` is set. */
export function strokeShape(g: Phaser.GameObjects.Graphics, rect: Rect, card: boolean, grow = 0): void {
  if (card) strokeCardShape(g, rect, grow);
  else g.strokeRect(rect.x - grow, rect.y - grow, rect.width + grow * 2, rect.height + grow * 2);
}

/**
 * `paintPanel`'s "card" frame in the card's own shape: the border a card tile draws around its scan (the hand, a
 * card-shaped character panel, a pile). Under Rounded the frame takes the printed card's corners, so the scan's cut
 * corners show the table behind the tile rather than a square frame around a rounded picture.
 */
export function paintCardPanel(g: Phaser.GameObjects.Graphics, rect: Rect, state: WidgetState): void {
  const s = skin("card", state);
  // The tile's scan sits `CARD_TILE_INSET` inside it: the frame's corner is the scan's grown by as much, so the gap
  // between them is as wide at the corners as along the sides.
  const scan = grown(rect, -CARD_TILE_INSET);
  fillCardShape(g.fillStyle(s.fill, s.fillAlpha), scan, CARD_TILE_INSET);
  g.lineStyle(s.strokeWidth, s.stroke, s.fillAlpha);
  strokeCardShape(g, scan, CARD_TILE_INSET);
}

/**
 * The edge of a card lying loose on a mat: at rest no frame, only the soft shadow under it; in any other state the
 * frame every card has, so a pick, a target or the focus reads the same on each table.
 */
export function paintLooseCard(g: Phaser.GameObjects.Graphics, rect: Rect, state: WidgetState): void {
  if (state !== "rest") return paintCardPanel(g, rect, state);
  const scan = grown(rect, -CARD_TILE_INSET);
  for (const [out, alpha] of LOOSE_SHADOW)
    fillCardShape(g.fillStyle(surface.inkOnHue.hex, alpha), { ...scan, y: scan.y + 3 }, out);
}

/** The shadow's steps from the outside in: how far past the card, and how dark. */
const LOOSE_SHADOW = [
  [4, 0.12],
  [2.5, 0.16],
  [1, 0.26],
] as const;

/**
 * Fills a band laid over the foot of a card drawn in `card` (a caption, a note), with the card's bottom corners, so the
 * band does not fill the scan's cut corners back in.
 */
export function fillCardFoot(g: Phaser.GameObjects.Graphics, band: Rect, card: Rect): Phaser.GameObjects.Graphics {
  const r = Math.min(cardFrameRadius(card), band.height / 2, band.width / 2);
  return r > 0
    ? g.fillRoundedRect(band.x, band.y, band.width, band.height, { tl: 0, tr: 0, bl: r, br: r })
    : g.fillRect(band.x, band.y, band.width, band.height);
}

/**
 * The small corner of a shape drawn on a card (a stat's name ribbon, its bonus chip, a damage plate, the hit-point
 * plate): a share of its short side, never more than `max` pixels, and 0 while cards are square.
 */
export function plateRadius(rect: Pick<Rect, "width" | "height">, share = 0.25, max = 4): number {
  return cardCorners() === "rounded" ? Math.min(max, Math.round(Math.min(rect.width, rect.height) * share)) : 0;
}

/** Fills `rect` with `radius` corners (square at 0), with the fill style already set. */
export function fillPlate(g: Phaser.GameObjects.Graphics, rect: Rect, radius = plateRadius(rect)): void {
  if (radius > 0) g.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, radius);
  else g.fillRect(rect.x, rect.y, rect.width, rect.height);
}

/** Strokes `rect` with `radius` corners (square at 0), with the line style already set. */
export function strokePlate(g: Phaser.GameObjects.Graphics, rect: Rect, radius = plateRadius(rect)): void {
  if (radius > 0) g.strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, radius);
  else g.strokeRect(rect.x, rect.y, rect.width, rect.height);
}

/**
 * Fills a bar lying along the foot inside a plate, rounding the bottom corners it shares with the plate so it never
 * pokes out of them: the left one when it starts at the plate's left edge, the right one when it reaches the right.
 */
export function fillPlateFoot(
  g: Phaser.GameObjects.Graphics,
  bar: Rect,
  radius: number,
  atLeft: boolean,
  atRight: boolean,
): void {
  const r = Math.min(radius, bar.width, bar.height);
  if (r > 0 && (atLeft || atRight)) {
    const corners = { tl: 0, tr: 0, bl: atLeft ? r : 0, br: atRight ? r : 0 };
    g.fillRoundedRect(bar.x, bar.y, bar.width, bar.height, corners);
  } else g.fillRect(bar.x, bar.y, bar.width, bar.height);
}
