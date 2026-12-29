/**
 * A place, show or ship as a wide picture strip by the schemes: the card's picture, its name at the foot, what is true
 * of it now at the top right and a yellow frame on the one that matters. It answers as its card does: a press reads it
 * (with any ability to use), hover opens it, and the keyboard, pad and a question reach it.
 */

import { signal, surface, typeRole } from "../../../tokens.js";
import { fillCardShape, paintLooseCard, strokeCardShape } from "../../../ui/card-frame.js";
import { fitWrapped, label } from "../../../ui/widgets.js";
import type { EnvironmentPanel } from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import { placeStripParts, stripFramed, stripPlates } from "../../../view/place-strip.js";
import { ownArt } from "../card-lift.js";
import type { BoardDrawContext } from "../context.js";
import { looseDim, sharedEdge } from "../selection.js";
import { environmentTitle } from "../zones.js";
import { drawTileArt, drawTilePlate } from "./tiles/tile-parts.js";

export function drawPlaceStrip(ctx: BoardDrawContext, rect: Rect, environment: EnvironmentPanel): void {
  const { scene, controller } = ctx;
  const id = environment.instanceId;
  const dim = looseDim(ctx, id);
  const from = scene.children.list.length;
  ctx.frame.hitRects.set(id, rect);
  const edge = sharedEdge(ctx, id);
  const grown = { x: rect.x - 3, y: rect.y - 3, width: rect.width + 6, height: rect.height + 6 };
  const under = scene.add.graphics();
  paintLooseCard(under, grown, edge);
  fillCardShape(under.fillStyle(surface.ink.hex, dim), rect, 2);
  drawTileArt(ctx, rect, environment.art, dim);
  const marks = ctx.tableMarks?.byCard.get(id) ?? [];
  const ability = controller.abilityLine(id);
  const words = environmentTitle(ctx, environment);
  const parts = placeStripParts(rect, stripPlates(environment, marks), ability, words.length);
  const band = scene.add.graphics().fillStyle(surface.ink.hex, 0.75 * dim);
  const foot = parts.name.rect.y + parts.name.rect.height;
  const name = label(scene, parts.name.rect.x + 4, foot, words, typeRole.rowTitle, surface.paper.hex, dim).setOrigin(
    0,
    1,
  );
  fitWrapped(name, parts.name.rect.width - 8, parts.name.lines, typeRole.rowTitle.size);
  band.fillRect(rect.x + 2, foot - name.height - 2, rect.width - 4, name.height + 4);
  scene.children.bringToTop(name);
  if (parts.ability && ability) drawTilePlate(scene, parts.ability, ability.toUpperCase(), "ability", dim);
  for (const plate of parts.plates) drawTilePlate(scene, plate.rect, plate.words.toUpperCase(), plate.tone, dim);
  if (edge === "rest" && stripFramed(ability !== null, marks))
    strokeCardShape(scene.add.graphics().lineStyle(3, signal.caution.hex, 1), rect);
  ownArt(ctx.frame, scene, id, from);
  ctx.makeTapTarget(rect, id, () => controller.onCharacterTap(id));
}
