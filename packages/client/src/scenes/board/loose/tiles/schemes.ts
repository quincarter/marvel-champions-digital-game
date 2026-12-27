/**
 * The schemes of a table of picture tiles: the main scheme wide, the side schemes in a row under it, small enough that
 * four stand on a phone, or after it in the same row (`across`). A row with more than fit scrolls. The scenario's own
 * strip keeps its place at the foot, or at the row's end.
 */

import { signal, surface } from "../../../../tokens.js";
import { strokeCardShape } from "../../../../ui/card-frame.js";
import type { BoardModel, SchemePanel } from "../../../../view/board-model.js";
import type { Rect } from "../../../../view/layout.js";
import { pictureTilePlan, tagRoomOf } from "../../../../view/picture-tile.js";
import { placeStrip, stripAtEnd } from "../../../../view/scenario-strip.js";
import { schemePlates } from "../../../../view/scheme-plates.js";
import { schemeTiles } from "../../../../view/tile-rows.js";
import { openTucked, urgentFirst } from "../../character-panel.js";
import type { BoardDrawContext } from "../../context.js";
import { drawStripAcross } from "../../schemes.js";
import { tileDim } from "../../selection.js";
import { addTapTarget } from "../../tap-target.js";
import { drawScenarioStrip, foldedChips } from "../scenario-strip.js";
import { TILE_BAR_EDGE, drawSchemeTile, drawThreatBarIn, drawTilePicture } from "../schemes.js";
import { stripItems } from "../../../../view/loose-strip-items.js";
import { attachedPlates, drawAttached, tapAttached } from "./attached.js";
import { drawTileCounter, drawTileName, drawTilePlate } from "./tile-parts.js";

/** A tile at least this wide and high has room for the lines a row's tile says in words. */
const WORDS = { width: 150, height: 84 } as const;

export function drawTileSchemes(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  { across }: { readonly across: boolean },
): void {
  const strip = stripItems(model, {
    evidence: ctx.tableMarks?.evidence ?? null,
    referenceCards: ctx.referenceCards ?? [],
  });
  if (strip.items.length === 0) return drawTiles(ctx, rect, model, across);
  if (across) {
    const place = stripAtEnd(rect, foldedChips(strip));
    drawTiles(ctx, place.schemes, model, across);
    return drawScenarioStrip(ctx, place.strip, strip, true);
  }
  const all = { left: rect.x, right: rect.x + rect.width, bottom: rect.y + rect.height };
  const inner = rect.x + rect.width / 2 <= ctx.scene.scale.gameSize.width / 2 ? "right" : "left";
  const place = placeStrip(rect, all, strip.entries, new Set(strip.headings.keys()), foldedChips(strip), inner);
  drawTiles(ctx, place.schemes, model, across);
  drawScenarioStrip(ctx, place.strip, strip, place.folded);
}

function drawTiles(ctx: BoardDrawContext, rect: Rect, model: BoardModel, across: boolean): void {
  const mains = [model.mainScheme, ...model.extraMainSchemes];
  const sides = model.sideSchemes;
  const layout = schemeTiles(rect, mains.length, sides.length, across);
  const paint = (rowCtx: BoardDrawContext, at: Rect, scheme: SchemePanel): void =>
    at.width >= WORDS.width && at.height >= WORDS.height
      ? drawSchemeTile(rowCtx, at, scheme, TILE_BAR_EDGE)
      : drawSmallScheme(rowCtx, at, scheme);
  const strip = (area: Rect, schemes: readonly SchemePanel[], slots: readonly Rect[]): void =>
    drawStripAcross(ctx, area, schemes, slots, (rowCtx, at, index) => paint(rowCtx, at, schemes[index]!), {
      x: area.x - 4,
      y: area.y - 4,
      width: area.width + 8,
      height: area.height + 8,
    });
  if (layout.together) return strip(rect, [...mains, ...sides], layout.together.slots);
  mains.forEach((scheme, index) => paint(ctx, layout.mains.slots[index]!, scheme));
  if (sides.length > 0) strip(layout.sideArea, sides, layout.sides.slots);
}

/** A scheme too small for lines of words: its art, icons on plates, its name and its threat. */
function drawSmallScheme(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel): void {
  const { scene, controller } = ctx;
  const id = scheme.instanceId;
  const dim = tileDim(controller.selection, id);
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.hoverSizeRects.set(id, rect);
  ctx.frame.largeSchemeShapes.set(id, { mode: "foot", cardWidth: rect.width });
  const usable = controller.abilityLine(id) !== null;
  const attached = urgentFirst(ctx, scheme.attachments);
  const plates = [
    ...schemePlates(scheme, {
      usable,
      locked: usable ? null : controller.formLockedAbilityLine(id),
      marks: ctx.tableMarks?.byCard.get(id) ?? [],
    }),
    ...attachedPlates(ctx, attached),
  ];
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
  ctx.frame.tagRooms.set(id, tagRoomOf(rect, plan));
  drawTilePicture(ctx, rect, scheme, dim);
  const shade = scene.add.graphics().fillStyle(surface.ink.hex, 0.6);
  // Under the name alone: the art shows round the bar.
  shade.fillRect(rect.x, plan.name.rect.y, rect.width, plan.name.rect.height);
  if (usable && controller.selection.kind === "idle")
    strokeCardShape(shade.lineStyle(2.5, signal.caution.hex, 1), rect);
  drawTileName(scene, plan.name, scheme.name, false, dim);
  if (plan.bar) drawThreatBarIn(ctx, plan.bar, scheme, dim, "outline", TILE_BAR_EDGE);
  plates.forEach((plate, index) => {
    const at = plan.plates[index];
    if (at) drawTilePlate(scene, at, plan.shortened ? (plate.short ?? plate.words) : plate.words, plate.tone, dim);
  });
  if (plan.morePlates) drawTilePlate(scene, plan.morePlates.rect, `+${plan.morePlates.count}`, "note", dim);
  plan.counters.forEach((at, index) => drawTileCounter(scene, at, scheme.counters[index]!.count, dim));
  drawAttached(ctx, plan, attached, dim);

  ctx.makeTapTarget(rect, id, () => controller.onCharacterTap(id));
  const under = scheme.tucked.map((card) => card.instanceId);
  plates.forEach((plate, index) => {
    const at = plan.plates[index];
    if (!at) return;
    if (plate.tucked) openTucked(ctx, at, under, id);
    const { area } = plate;
    if (area === undefined) return;
    const open = (): void => ctx.openScenarioArea(area);
    addTapTarget(scene, at, { onTap: open, onInspect: open, ...ctx.rowDrag });
  });
  tapAttached(ctx, plan, attached, plates, id);
}
