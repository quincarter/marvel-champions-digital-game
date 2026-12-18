/**
 * Draws Deck check's Showcase picture (`view/deck-showcase-model.ts`) on a 2D context: the worker's `OffscreenCanvas`
 * (`workers/deck-showcase.worker.ts`), or a page canvas where there is no worker. The scans come in already decoded,
 * by URL; a missing one is drawn as a plate with the card's name. The context is scaled by the layout's `scale`, so a
 * picture too big for a phone's canvas is drawn the same, smaller.
 */
import type { Box, ShowcaseLayout, ShowcaseSpec } from "../view/deck-showcase-model.js";
import { cardCornerRadiusOf } from "./card-corners.js";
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
  | "scale"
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
  if (radius > 0 && typeof ctx.roundRect === "function") ctx.roundRect(x, y, width, height, radius);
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

/** A card's corner radius as the card corners setting cuts it (`art/card-corners.ts`). */
const cornerOf = (spec: ShowcaseSpec, width: number, height: number): number =>
  spec.corners === "rounded" ? cardCornerRadiusOf(width, height) : 0;

/** Where `image` goes drawn whole inside `box`: a scan a little off the cell's shape is letterboxed, never cropped. */
function containedBox(image: ShowcaseImage, box: Box): Box {
  const scale = Math.min(box.width / image.width, box.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
}

/** `image` drawn at `at`, cut with the card's corners. */
function drawCard(ctx: ShowcaseContext, spec: ShowcaseSpec, image: ShowcaseImage, at: Box): void {
  ctx.save();
  ctx.beginPath();
  roundedRect(ctx, at.x, at.y, at.width, at.height, cornerOf(spec, at.width, at.height));
  ctx.clip();
  ctx.drawImage(image, at.x, at.y, at.width, at.height);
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
  roundedRect(ctx, box.x, box.y, box.width, box.height, cornerOf(spec, box.width, box.height));
  ctx.fill();
  ctx.fillStyle = spec.colors.plateInk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = body(44, 700);
  const lines = wrapped(ctx, name, box.width - 48, 5);
  const top = box.y + box.height / 2 - ((lines.length - 1) * 54) / 2 - 20;
  lines.forEach((line, i) => ctx.fillText(line, box.x + box.width / 2, top + i * 54));
  ctx.font = body(30, 500);
  ctx.fillText(spec.noScan, box.x + box.width / 2, box.y + box.height - 48);
}

/** A rounded tag of `text` with its lower `edge` corner at (`x`, `bottom`): "×3" at the left, "★ 14 uses" at the right. */
function drawTag(
  ctx: ShowcaseContext,
  spec: ShowcaseSpec,
  text: string,
  x: number,
  bottom: number,
  edge: "left" | "right",
  fill: string,
  ink: string,
): void {
  const height = 64;
  ctx.font = display(48);
  const width = ctx.measureText(text).width + 36;
  const left = edge === "left" ? x : x - width;
  ctx.fillStyle = fill;
  ctx.strokeStyle = spec.colors.ground;
  ctx.lineWidth = 5;
  ctx.beginPath();
  roundedRect(ctx, left, bottom - height, width, height, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + width / 2, bottom - height / 2 + 2);
}

/** The gold frame round one of the deck's most used cards. */
function drawUsedFrame(ctx: ShowcaseContext, spec: ShowcaseSpec, at: Box): void {
  const inset = 6;
  ctx.strokeStyle = spec.colors.gold;
  ctx.lineWidth = 12;
  ctx.beginPath();
  roundedRect(
    ctx,
    at.x + inset,
    at.y + inset,
    at.width - 2 * inset,
    at.height - 2 * inset,
    Math.max(0, cornerOf(spec, at.width, at.height) - inset),
  );
  ctx.stroke();
}

export function paintShowcase(
  ctx: ShowcaseContext,
  spec: ShowcaseSpec,
  layout: ShowcaseLayout,
  images: ReadonlyMap<string, ShowcaseImage>,
): void {
  if (layout.scale !== 1) ctx.scale(layout.scale, layout.scale);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = spec.colors.ground;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // The header: the deck's name, the count, the hero's name (and its games), the aspects.
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = spec.colors.muted;
  ctx.font = display(layout.countAt.size);
  ctx.fillText(spec.count, layout.countAt.x, layout.countAt.y);
  const countWidth = ctx.measureText(spec.count).width;

  ctx.textAlign = "left";
  ctx.fillStyle = spec.colors.paper;
  const titleRoom = layout.countAt.x - countWidth - 48 - layout.titleAt.x;
  const title = spec.title.toUpperCase();
  // A long name is set smaller first, down to two thirds of the size, and only then cut.
  let titleSize = layout.titleAt.size;
  ctx.font = display(titleSize);
  while (titleSize > layout.titleAt.size * 0.66 && ctx.measureText(title).width > titleRoom) {
    titleSize -= 2;
    ctx.font = display(titleSize);
  }
  ctx.fillText(fitted(ctx, title, titleRoom), layout.titleAt.x, layout.titleAt.y);

  const lineRoom = layout.countAt.x - layout.heroAt.x;
  ctx.fillStyle = spec.colors.muted;
  ctx.font = body(layout.heroAt.size, 700);
  const hero = fitted(ctx, spec.hero, spec.record ? lineRoom / 2 : lineRoom);
  ctx.fillText(hero, layout.heroAt.x, layout.heroAt.y);
  if (spec.record) {
    const x = layout.heroAt.x + ctx.measureText(hero).width + 40;
    ctx.fillStyle = spec.colors.gold;
    ctx.fillText(fitted(ctx, spec.record, layout.countAt.x - x), x, layout.heroAt.y);
  }

  let stampX = layout.stampsAt.x;
  ctx.font = display(40);
  ctx.textBaseline = "middle";
  for (const stamp of spec.stamps) {
    const width = ctx.measureText(stamp.label).width + 44;
    ctx.fillStyle = stamp.fill;
    ctx.beginPath();
    roundedRect(ctx, stampX, layout.stampsAt.y, width, layout.stampsAt.height, 8);
    ctx.fill();
    ctx.fillStyle = stamp.ink;
    ctx.fillText(stamp.label, stampX + 22, layout.stampsAt.y + layout.stampsAt.height / 2 + 2);
    stampX += width + 16;
  }

  const rule = layout.headerRule;
  ctx.fillStyle = spec.colors.accent;
  ctx.fillRect(rule.x, rule.y, rule.width, rule.height);

  // The grid: each group's label over its first card, then its cards.
  spec.groups.forEach((group, g) => {
    const placed = layout.groups[g];
    if (!placed) return;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = spec.colors.paper;
    ctx.font = display(placed.labelAt.size);
    ctx.fillText(fitted(ctx, group.label, placed.labelAt.maxWidth), placed.labelAt.x, placed.labelAt.y);
    group.cards.forEach((card, i) => {
      const box = placed.cells[i];
      if (!box) return;
      const image = card.url ? images.get(card.url) : undefined;
      const at = image ? containedBox(image, box) : box;
      if (image) drawCard(ctx, spec, image, at);
      else drawPlate(ctx, spec, box, card.name);
      if (card.uses) drawUsedFrame(ctx, spec, at);
      // On the bottom edge: the copies at the left, over the artist credit; the uses at the right.
      const bottom = at.y + at.height - 14;
      if (card.quantity > 1) {
        drawTag(ctx, spec, `×${card.quantity}`, at.x + 18, bottom, "left", spec.colors.accent, "#ffffff");
      }
      if (card.uses)
        drawTag(ctx, spec, card.uses, at.x + at.width - 18, bottom, "right", spec.colors.gold, spec.colors.ground);
    });
  });
}
