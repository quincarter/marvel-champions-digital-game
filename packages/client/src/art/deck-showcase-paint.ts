/**
 * Draws Deck check's Showcase picture (`view/deck-showcase-model.ts`) on a 2D context: the worker's `OffscreenCanvas`
 * (`workers/deck-showcase.worker.ts`), or a page canvas where there is no worker. The scans come in already decoded,
 * by URL; a missing one is drawn as a plate with the card's name.
 */
import type { Box, ShowcaseLayout, ShowcaseSpec } from "../view/deck-showcase-model.js";
import { font } from "../tokens.js";

/** What both an `OffscreenCanvasRenderingContext2D` and a `CanvasRenderingContext2D` give. */
export type ShowcaseContext = Pick<
  CanvasRenderingContext2D,
  | "fillStyle"
  | "strokeStyle"
  | "lineWidth"
  | "font"
  | "textAlign"
  | "textBaseline"
  | "imageSmoothingQuality"
  | "fillRect"
  | "fillText"
  | "measureText"
  | "drawImage"
  | "save"
  | "restore"
  | "beginPath"
  | "roundRect"
  | "rect"
  | "fill"
  | "stroke"
  | "clip"
>;

/** A decoded scan: what `drawImage` takes and has a size. */
export type ShowcaseImage = CanvasImageSource & { readonly width: number; readonly height: number };

/** A rounded rectangle's path; square corners where the canvas has no `roundRect` (Safari before 16). */
function roundedRect(ctx: ShowcaseContext, x: number, y: number, width: number, height: number, radius: number): void {
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, width, height, radius);
  else ctx.rect(x, y, width, height);
}

const display = (size: number): string => `${size}px "${font.display}", sans-serif`;
const body = (size: number, weight = 600): string => `${weight} ${size}px "${font.body}", sans-serif`;

/** `text` cut to `maxWidth` with an ellipsis. */
function fitted(ctx: ShowcaseContext, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/** `image` drawn whole inside `box` (a landscape side scheme letterboxed), on a rounded clip. */
function drawContained(ctx: ShowcaseContext, image: ShowcaseImage, box: Box, radius: number): void {
  const scale = Math.min(box.width / image.width, box.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  const x = box.x + (box.width - width) / 2;
  const y = box.y + (box.height - height) / 2;
  ctx.save();
  ctx.beginPath();
  roundedRect(ctx, x, y, width, height, radius);
  ctx.clip();
  ctx.drawImage(image, x, y, width, height);
  ctx.restore();
}

/** Words wrapped to `maxWidth`, at most `maxLines` lines (the last one cut). */
function wrapped(ctx: ShowcaseContext, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = fitted(ctx, `${kept[maxLines - 1]} ${lines.slice(maxLines).join(" ")}`, maxWidth);
  return kept;
}

/** A card with no scan: a plate with its name and the "no scan" word. */
function drawPlate(ctx: ShowcaseContext, spec: ShowcaseSpec, box: Box, name: string): void {
  ctx.fillStyle = spec.colors.plate;
  ctx.beginPath();
  roundedRect(ctx, box.x, box.y, box.width, box.height, 8);
  ctx.fill();
  ctx.fillStyle = spec.colors.plateInk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = body(16, 700);
  const lines = wrapped(ctx, name, box.width - 16, 4);
  const top = box.y + box.height / 2 - ((lines.length - 1) * 20) / 2 - 10;
  lines.forEach((line, i) => ctx.fillText(line, box.x + box.width / 2, top + i * 20));
  ctx.font = body(12, 500);
  ctx.fillText(spec.noScan, box.x + box.width / 2, box.y + box.height - 18);
}

/** "×3" in a red disc at the card's lower right. */
function drawCopies(ctx: ShowcaseContext, spec: ShowcaseSpec, box: Box, quantity: number): void {
  const radius = 20;
  const cx = box.x + box.width - radius + 4;
  const cy = box.y + box.height - radius + 4;
  ctx.fillStyle = spec.colors.accent;
  ctx.strokeStyle = spec.colors.ground;
  ctx.lineWidth = 3;
  ctx.beginPath();
  roundedRect(ctx, cx - radius, cy - radius, radius * 2, radius * 2, radius);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = display(24);
  ctx.fillText(`×${quantity}`, cx, cy + 1);
}

export function paintShowcase(
  ctx: ShowcaseContext,
  spec: ShowcaseSpec,
  layout: ShowcaseLayout,
  images: ReadonlyMap<string, ShowcaseImage>,
): void {
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = spec.colors.ground;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // The header: the hero face, the deck's name, the hero's name and aspects, the count.
  const heroImage = spec.heroArt ? images.get(spec.heroArt) : undefined;
  if (heroImage) drawContained(ctx, heroImage, layout.heroArt, 10);
  else drawPlate(ctx, spec, layout.heroArt, spec.hero);

  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = spec.colors.muted;
  ctx.font = display(layout.countAt.size);
  ctx.fillText(spec.count, layout.countAt.x, layout.countAt.y);
  const countWidth = ctx.measureText(spec.count).width;

  ctx.textAlign = "left";
  ctx.fillStyle = spec.colors.paper;
  const titleRoom = layout.countAt.x - countWidth - 32 - layout.titleAt.x;
  const title = spec.title.toUpperCase();
  // A long name is set smaller first, down to two thirds of the size, and only then cut.
  let titleSize = layout.titleAt.size;
  ctx.font = display(titleSize);
  while (titleSize > layout.titleAt.size * 0.66 && ctx.measureText(title).width > titleRoom) {
    titleSize -= 2;
    ctx.font = display(titleSize);
  }
  ctx.fillText(fitted(ctx, title, titleRoom), layout.titleAt.x, layout.titleAt.y);

  ctx.fillStyle = spec.colors.muted;
  ctx.font = body(layout.heroAt.size, 700);
  ctx.fillText(fitted(ctx, spec.hero, layout.width - layout.heroAt.x - 40), layout.heroAt.x, layout.heroAt.y);

  let stampX = layout.stampsAt.x;
  ctx.font = display(26);
  ctx.textBaseline = "middle";
  for (const stamp of spec.stamps) {
    const width = ctx.measureText(stamp.label).width + 32;
    ctx.fillStyle = stamp.fill;
    ctx.beginPath();
    roundedRect(ctx, stampX, layout.stampsAt.y, width, layout.stampsAt.height, 6);
    ctx.fill();
    ctx.fillStyle = stamp.ink;
    ctx.fillText(stamp.label, stampX + 16, layout.stampsAt.y + layout.stampsAt.height / 2 + 1);
    stampX += width + 12;
  }

  const rule = layout.headerRule;
  ctx.fillStyle = spec.colors.accent;
  ctx.fillRect(rule.x, rule.y, rule.width, rule.height);

  // The groups, by type.
  spec.groups.forEach((group, g) => {
    const placed = layout.groups[g];
    if (!placed) return;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = spec.colors.paper;
    ctx.font = display(placed.labelAt.size);
    ctx.fillText(group.label, placed.labelAt.x, placed.labelAt.y);
    group.cards.forEach((card, i) => {
      const box = placed.cells[i];
      if (!box) return;
      const image = card.url ? images.get(card.url) : undefined;
      if (image) drawContained(ctx, image, box, 8);
      else drawPlate(ctx, spec, box, card.name);
      if (card.quantity > 1) drawCopies(ctx, spec, box, card.quantity);
    });
  });
}
