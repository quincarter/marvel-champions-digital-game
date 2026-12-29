/**
 * The picture tiles by the schemes: an environment with a goal (its art, its name and a leaning bar of its count
 * against the goal) and, ahead of those, each captive ally (`./captive-tile.ts`). Each answers as its card does: a
 * press reads it (with any ability to use), hover opens it, the keyboard, pad and a question reach it, and its marks
 * lie on it.
 */

import { drawArt } from "../../../art/card-art.js";
import { accent, signal, surface, typeRole } from "../../../tokens.js";
import { fillCardShape, paintLooseCard, strokeCardShape } from "../../../ui/card-frame.js";
import { fitWrapped, label } from "../../../ui/widgets.js";
import type { BoardModel, EnvironmentPanel } from "../../../view/board-model.js";
import { captiveTileRoom, fitsGoalTile, goalTileRoom } from "../../../view/goal-tiles.js";
import { isHeldCaptive } from "../../../view/loose-captives.js";
import { goalCount, goalOutcomeWords } from "../../../view/goal-words.js";
import type { Rect } from "../../../view/layout.js";
import type { BoardDrawContext } from "../context.js";
import { looseDimAlpha, sharedEdge } from "../selection.js";
import { environmentTitle } from "../zones.js";
import { ComicBar } from "./comic-bar.js";
import { drawCaptive } from "./captive-tile.js";
import { drawCardMarks } from "./marks.js";
import { drawTilePlate } from "./tiles/tile-parts.js";

const BAR_HEIGHT = 18;
/** Below this a count down has no room for its unit beside "left". */
const NARROW_BAR = 120;
/** The plate at the head that says what happens at the goal. */
const OUTCOME = { width: 76, height: 14 } as const;
const TWO_LINES = 38;

/** Draws the captives' and goals' tiles in their part of the schemes' `rect` and returns what is left for the schemes. */
export function takeGoalTiles(ctx: BoardDrawContext, rect: Rect, model: BoardModel, across: boolean): Rect {
  const captives = model.minions.filter(isHeldCaptive);
  const goals = model.environments.filter(fitsGoalTile);
  const schemes = 1 + model.extraMainSchemes.length + model.sideSchemes.length;
  // Both together where there is room; else the captives alone, and the goals stay with the other environments.
  const all = goalTileRoom(rect, captives.length + goals.length, across, schemes);
  const room = all ?? (captives.length > 0 ? captiveTileRoom(rect, captives.length, across, schemes) : null);
  if (!room) return rect;
  captives.forEach((captive, index) => drawCaptive(ctx, room.slots[index]!, captive));
  if (!all) return room.rest;
  goals.forEach((environment, index) => {
    drawGoalTile(ctx, room.slots[captives.length + index]!, environment);
    ctx.frame.goalTiled.add(environment.instanceId);
  });
  return room.rest;
}

/** The environments not already drawn by the schemes. */
export const withoutGoalTiles = (model: BoardModel, tiled: ReadonlySet<string>): BoardModel =>
  tiled.size === 0 ? model : { ...model, environments: model.environments.filter((e) => !tiled.has(e.instanceId)) };

function drawGoalTile(ctx: BoardDrawContext, rect: Rect, environment: EnvironmentPanel): void {
  const { scene, controller } = ctx;
  const id = environment.instanceId;
  const goal = environment.goal!;
  const dim = looseDimAlpha(controller.selection, id);
  ctx.frame.hitRects.set(id, rect);
  const grown = { x: rect.x - 3, y: rect.y - 3, width: rect.width + 6, height: rect.height + 6 };
  const under = scene.add.graphics();
  paintLooseCard(under, grown, sharedEdge(ctx, id));
  fillCardShape(under.fillStyle(surface.ink.hex, dim), rect, 2);
  drawArt(scene, ctx.art.request(scene, environment.art), rect, { alpha: dim, fit: "cover", focusY: 0.3 });
  const usable = controller.selection.kind === "idle" && controller.abilityLine(id) !== null;
  const bar = { x: rect.x + 6, y: rect.y + rect.height - BAR_HEIGHT - 3, width: rect.width - 12, height: BAR_HEIGHT };
  // ▶ says it has an ability to use, beside the outline.
  const head = goalOutcomeWords(goal) ? rect.y + OUTCOME.height + 2 : rect.y;
  drawName(
    ctx,
    { ...rect, y: head, height: rect.y + rect.height - head },
    bar.y,
    `${usable ? "▶ " : ""}${environmentTitle(ctx, environment)}`,
    dim,
  );
  const lose = goal.outcome === "loss";
  const fill = lose ? accent.heroRed.hex : signal.caution.hex;
  new ComicBar(scene, bar, { fill, alpha: dim, edge: { color: surface.ink.hex, width: 2 } }).show({
    now: goal.count,
    max: goal.max,
    ...goalCount(goal, bar.width < NARROW_BAR),
  });
  if (lose) scene.add.graphics().fillStyle(accent.heroRed.hex, dim).fillRect(rect.x, rect.y, 5, rect.height);
  const outcome = goalOutcomeWords(goal);
  if (outcome) {
    const width = Math.min(OUTCOME.width, rect.width - 8);
    const at = { x: rect.x + rect.width - width - 4, y: rect.y + 2, width, height: OUTCOME.height };
    drawTilePlate(scene, at, outcome, lose ? "danger" : "note", dim);
  }
  if (usable) strokeCardShape(scene.add.graphics().lineStyle(2.5, signal.caution.hex, 1), rect);
  drawCardMarks(ctx, rect, id);
  ctx.makeTapTarget(rect, id, () => controller.onCharacterTap(id));
}

/** The name on a dark band above the bar, on two lines where the tile is narrow and tall enough. */
function drawName(ctx: BoardDrawContext, rect: Rect, foot: number, words: string, dim: number): void {
  const band = ctx.scene.add.graphics().fillStyle(surface.ink.hex, 0.75 * dim);
  const name = label(ctx.scene, rect.x + 8, foot - 1, words, typeRole.rowTitle, surface.paper.hex, dim).setOrigin(0, 1);
  const lines = foot - rect.y >= TWO_LINES ? 2 : 1;
  fitWrapped(name, rect.width - 16, lines, typeRole.rowTitle.size);
  band.fillRect(rect.x + 2, foot - name.height - 2, rect.width - 4, name.height + 2);
}
