/**
 * The schemes of a table of picture tiles: the main scheme wide, the side schemes in a row under it, small enough that
 * four stand on a phone, or after it in the same row (`across`). More than fit fold into a stack, or a row that scrolls
 * while one of them is to be picked. The scenario's own strip keeps its place at the foot, or at the row's end.
 */

import type { BoardModel, SchemePanel } from "../../../../view/board-model.js";
import { CARD_ASPECT, type Rect } from "../../../../view/layout.js";
import { placeStrip, stripAtEnd } from "../../../../view/scenario-strip.js";
import { schemeTiles } from "../../../../view/tile-rows.js";
import type { BoardDrawContext } from "../../context.js";
import { drawStripAcross } from "../../schemes.js";
import { drawScenarioStrip, foldedChips } from "../scenario-strip.js";
import { paintSchemeTile, paintWholeScheme } from "../scheme-tile.js";
import { drawOpened, drawStack } from "../stacks.js";
import { stripItems } from "../../../../view/loose-strip-items.js";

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
  const open = ctx.opened?.group === "schemes";
  if (open)
    drawOpened(
      ctx,
      "schemes",
      sides.map((scheme) => ({
        id: scheme.instanceId,
        paint: (at, box, shown) => paintWholeScheme(at, box, scheme, shown),
      })),
      1 / CARD_ASPECT,
    );
  const layout = schemeTiles(rect, mains.length, open ? 0 : sides.length, across);
  const strip = (area: Rect, schemes: readonly SchemePanel[], slots: readonly Rect[]): void =>
    drawStripAcross(ctx, area, schemes, slots, (rowCtx, at, index) => paintSchemeTile(rowCtx, at, schemes[index]!), {
      x: area.x - 4,
      y: area.y - 4,
      width: area.width + 8,
      height: area.height + 8,
    });
  if (layout.together) return strip(rect, open ? mains : [...mains, ...sides], layout.together.slots);
  mains.forEach((scheme, index) => paintSchemeTile(ctx, layout.mains.slots[index]!, scheme));
  if (open || sides.length === 0) return;
  const cards = sides.map((scheme) => ({
    id: scheme.instanceId,
    paint: (stackCtx: BoardDrawContext, at: Rect) => paintSchemeTile(stackCtx, at, scheme),
  }));
  const stack = { group: "schemes", kind: "numbered", tiles: layout.sides } as const;
  if (ctx.controller.selection.kind === "idle" && drawStack(ctx, layout.sideArea, cards, stack)) return;
  strip(layout.sideArea, sides, layout.sides.slots);
}
