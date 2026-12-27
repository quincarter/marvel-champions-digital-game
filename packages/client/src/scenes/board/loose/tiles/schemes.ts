/**
 * The schemes of a table of picture tiles: the main scheme wide, the side schemes in a row under it, small enough that
 * four stand on a phone. A row with more than fit scrolls. The scenario's own strip keeps its place at the foot.
 */

import { t } from "../../../../i18n/translate.js";
import { signal, surface } from "../../../../tokens.js";
import { strokeCardShape } from "../../../../ui/card-frame.js";
import type { BoardModel, SchemePanel } from "../../../../view/board-model.js";
import type { Rect } from "../../../../view/layout.js";
import { pictureTilePlan } from "../../../../view/picture-tile.js";
import { placeStrip } from "../../../../view/scenario-strip.js";
import { schemePlates } from "../../../../view/scheme-plates.js";
import { schemeTiles } from "../../../../view/tile-rows.js";
import { drawAttachmentThumb, drawMoreBox, makeAttachedTap, openTucked } from "../../character-panel.js";
import type { BoardDrawContext } from "../../context.js";
import { drawStripAcross } from "../../schemes.js";
import { dimAlpha } from "../../selection.js";
import { drawScenarioStrip, foldedChips } from "../scenario-strip.js";
import { drawSchemeTile, drawThreatBarIn, drawTilePicture } from "../schemes.js";
import { stripItems } from "../../../../view/loose-strip-items.js";
import { drawTileCounter, drawTileName, drawTilePlate } from "./tile-parts.js";

/** A tile at least this wide and high has room for the lines a row's tile says in words. */
const WORDS = { width: 150, height: 84 } as const;

export function drawTileSchemes(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const strip = stripItems(model, {
    evidence: ctx.tableMarks?.evidence ?? null,
    referenceCards: ctx.referenceCards ?? [],
  });
  if (strip.items.length === 0) return drawTiles(ctx, rect, model);
  const all = { left: rect.x, right: rect.x + rect.width, bottom: rect.y + rect.height };
  const inner = rect.x + rect.width / 2 <= ctx.scene.scale.gameSize.width / 2 ? "right" : "left";
  const place = placeStrip(rect, all, strip.entries, new Set(strip.headings.keys()), foldedChips(strip), inner);
  drawTiles(ctx, place.schemes, model);
  drawScenarioStrip(ctx, place.strip, strip, place.folded);
}

function drawTiles(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const mains = [model.mainScheme, ...model.extraMainSchemes];
  const sides = model.sideSchemes;
  const layout = schemeTiles(rect, mains.length, sides.length);
  const paint = (rowCtx: BoardDrawContext, at: Rect, scheme: SchemePanel): void =>
    at.width >= WORDS.width && at.height >= WORDS.height
      ? drawSchemeTile(rowCtx, at, scheme)
      : drawSmallScheme(rowCtx, at, scheme);
  mains.forEach((scheme, index) => paint(ctx, layout.mains.slots[index]!, scheme));
  if (sides.length === 0) return;
  const { sideArea: area } = layout;
  drawStripAcross(ctx, area, sides, layout.sides.slots, (rowCtx, at, index) => paint(rowCtx, at, sides[index]!), {
    x: area.x - 4,
    y: area.y - 4,
    width: area.width + 8,
    height: area.height + 8,
  });
}

/** A scheme too small for lines of words: its art, icons on plates, its name and its threat. */
function drawSmallScheme(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel): void {
  const { scene, controller } = ctx;
  const id = scheme.instanceId;
  const dim = dimAlpha(controller.selection, id);
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.hoverSizeRects.set(id, rect);
  ctx.frame.largeSchemeShapes.set(id, { mode: "foot", cardWidth: rect.width });
  const usable = controller.abilityLine(id) !== null;
  const plates = schemePlates(scheme, { usable, marks: ctx.tableMarks?.byCard.get(id) ?? [] });
  const plan = pictureTilePlan({
    rect,
    stats: [],
    bar: true,
    hero: false,
    counters: scheme.counters.length,
    attachments: scheme.attachments.length,
    plates,
    name: scheme.name,
  });
  drawTilePicture(ctx, rect, scheme, dim);
  const shade = scene.add.graphics().fillStyle(surface.ink.hex, 0.6);
  shade.fillRect(rect.x, plan.name.rect.y, rect.width, rect.y + rect.height - plan.name.rect.y);
  if (usable && controller.selection.kind === "idle")
    strokeCardShape(shade.lineStyle(2.5, signal.caution.hex, 1), rect);
  drawTileName(scene, plan.name, scheme.name, false, dim);
  if (plan.bar) drawThreatBarIn(ctx, plan.bar, scheme, dim, "outline");
  plates.forEach((plate, index) => {
    const at = plan.plates[index];
    if (at) drawTilePlate(scene, at, plate.words, plate.tone, dim);
  });
  if (plan.morePlates) drawTilePlate(scene, plan.morePlates.rect, `+${plan.morePlates.count}`, "note", dim);
  plan.counters.forEach((at, index) => drawTileCounter(scene, at, scheme.counters[index]!.count, dim));
  plan.thumbs.forEach((at, index) => drawAttachmentThumb(ctx, at, scheme.attachments[index]!, dim, true));
  const hidden = scheme.attachments.slice(plan.thumbs.length).map((one) => one.instanceId);
  if (plan.moreAttached) drawMoreBox(scene, plan.moreAttached.rect, hidden.length, dim);

  ctx.makeTapTarget(rect, id, () => controller.onCharacterTap(id));
  const under = scheme.tucked.map((card) => card.instanceId);
  plates.forEach((plate, index) => {
    const at = plan.plates[index];
    if (at && plate.tucked) openTucked(ctx, at, under, id);
  });
  plan.thumbs.forEach((at, index) => {
    const one = scheme.attachments[index]!.instanceId;
    if (!ctx.frame.hitRects.has(one)) ctx.frame.hitRects.set(one, at);
    makeAttachedTap(ctx, at, one, id, () => controller.onCharacterTap(one));
  });
  if (!plan.moreAttached) return;
  for (const one of hidden) if (!ctx.frame.hitRects.has(one)) ctx.frame.hitRects.set(one, plan.moreAttached.rect);
  openTucked(ctx, plan.moreAttached.rect, hidden, id, t("attached.pile"));
}
