/**
 * Card corners (`Settings.cardCorners`, a Discord request, 2026-12-17): every card the game draws with square corners,
 * as the scans come, or rounded like a printed card.
 *
 * The rounding is cut into a scan when it is decoded (`picture-bake-client.ts`, the picture-bake worker), so the table,
 * the hover popover, Inspect and every overlay that draws a scan through `CardArt` follow it with no work of their own.
 * Pages drawn in HTML round their card pictures from the `--mc-card-corner` token, which the root's `data-card-corners`
 * switches (`@mc/ui`'s `tokens.css`, `mc-picture-tile`).
 *
 * About a quarter of the scans were cut from photos of rounded cards and carry white rounded corners of their own.
 * Rounded cuts deeper than those, so they go too; Square shows the scans as they are, those corners included.
 */

export type CardCorners = "square" | "rounded";
export const CARD_CORNERS: readonly CardCorners[] = ["square", "rounded"];

/**
 * A printed card's corner radius as a share of its short side: 3 mm on a 63.5 mm wide card. Matches `--mc-card-corner`
 * in `@mc/ui`'s `tokens.css`.
 */
export const CARD_CORNER_SHARE = 0.047;

/** The corner radius, in pixels, of a card picture `width` by `height` (either way up). */
export function cardCornerRadiusOf(width: number, height: number): number {
  return Math.max(0, Math.min(width, height) * CARD_CORNER_SHARE);
}

/** The slice of a 2D context (a canvas or an `OffscreenCanvas`) `roundCardCorners` draws with. */
export interface CornerContext {
  globalCompositeOperation: GlobalCompositeOperation;
  fillStyle: string | CanvasGradient | CanvasPattern;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void;
  closePath(): void;
  fill(): void;
  save(): void;
  restore(): void;
}

/**
 * Makes the four corners of a picture already drawn at `width` by `height` transparent, as a card's rounded corners.
 * `arcTo` rather than `roundRect`, which Safari before 16 lacks.
 */
export function roundCardCorners(context: CornerContext, width: number, height: number): void {
  const r = cardCornerRadiusOf(width, height);
  if (r <= 0) return;
  context.save();
  // Keep the picture only where the rounded shape is painted.
  context.globalCompositeOperation = "destination-in";
  context.fillStyle = "#000";
  context.beginPath();
  context.moveTo(r, 0);
  context.lineTo(width - r, 0);
  context.arcTo(width, 0, width, r, r);
  context.lineTo(width, height - r);
  context.arcTo(width, height, width - r, height, r);
  context.lineTo(r, height);
  context.arcTo(0, height, 0, height - r, r);
  context.lineTo(0, r);
  context.arcTo(0, 0, r, 0, r);
  context.closePath();
  context.fill();
  context.restore();
}

let current: CardCorners = "rounded";
const listeners = new Set<() => void>();

/** The corners cards are drawn with now: rounded, the default, until the session applies the setting. */
export function cardCorners(): CardCorners {
  return current;
}

/**
 * Switches every card to `style`: the root's `data-card-corners` (the HTML pages' card pictures) changes at once, and
 * `CardArt` decodes the scans on the table again with the new corners.
 */
export function setCardCorners(style: CardCorners): void {
  if (typeof document !== "undefined") document.documentElement.dataset.cardCorners = style;
  if (style === current) return;
  current = style;
  for (const listener of [...listeners]) listener();
}

/** Called after the corner style changes. Returns the unsubscribe. */
export function onCardCornersChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
