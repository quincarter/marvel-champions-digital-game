/**
 * The wide tile by the schemes, of a place, show or ship, or of an environment with a goal: the picture tiles' ground,
 * name and plates, and a leaning bar of the count against the goal. It answers as its card does: a press reads it (with
 * any ability to use), hover opens it, and the keyboard, pad and a question reach it.
 */

import { accent, signal, surface } from "../../../tokens.js";
import type { EnvironmentPanel } from "../../../view/board-model.js";
import { goalCount } from "../../../view/goal-words.js";
import type { Rect } from "../../../view/layout.js";
import { pictureTilePlan, tagRoomOf } from "../../../view/picture-tile.js";
import { wideTilePlates } from "../../../view/wide-tile.js";
import { ownArt } from "../card-lift.js";
import type { BoardDrawContext } from "../context.js";
import { tileDim } from "../selection.js";
import { environmentTitle } from "../zones.js";
import { ComicBar } from "./comic-bar.js";
import { drawTileGround, drawTileName, drawTilePlate } from "./tiles/tile-parts.js";

/** Below this a count down has no room for its unit beside "left". */
const NARROW_BAR = 120;

export function drawWideTile(ctx: BoardDrawContext, rect: Rect, environment: EnvironmentPanel, framed: boolean): void {
  const { scene, controller } = ctx;
  const id = environment.instanceId;
  const goal = environment.goal;
  const dim = tileDim(controller.selection, id);
  const from = scene.children.list.length;
  const name = environmentTitle(ctx, environment);
  const plates = wideTilePlates(environment, name, {
    ability: controller.abilityLine(id),
    refused: controller.refusedAbilityLines(id),
    marks: ctx.tableMarks?.byCard.get(id) ?? [],
    width: rect.width,
  });
  const plan = pictureTilePlan({
    rect,
    stats: [],
    bar: goal !== undefined,
    hero: false,
    counters: 0,
    attachments: 0,
    plates,
    name,
  });
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.hoverSizeRects.set(id, rect);
  ctx.frame.tagRooms.set(id, tagRoomOf(rect, plan));

  const lose = goal?.outcome === "loss";
  drawTileGround(ctx, rect, id, environment.art, dim, { usable: framed, shadeFrom: plan.name.rect.y });
  if (lose) scene.add.graphics().fillStyle(accent.heroRed.hex, dim).fillRect(rect.x, rect.y, 5, rect.height);
  drawTileName(scene, plan.name, name, false, dim);
  if (goal && plan.bar) {
    const fill = lose ? accent.heroRed.hex : signal.caution.hex;
    new ComicBar(scene, plan.bar, { fill, alpha: dim, edge: { color: surface.ink.hex, width: 2 } }).show({
      now: goal.count,
      max: goal.max,
      ...goalCount(goal, plan.bar.width < NARROW_BAR),
    });
  }
  plates.forEach(({ words, short, tone }, index) => {
    const at = plan.plates[index];
    if (at) drawTilePlate(scene, at, plan.shortened ? (short ?? words) : words, tone, dim);
  });
  if (plan.morePlates) drawTilePlate(scene, plan.morePlates.rect, `+${plan.morePlates.count}`, "note", dim);
  ownArt(ctx.frame, scene, id, from);
  ctx.makeTapTarget(rect, id, () => controller.onCharacterTap(id));
}
