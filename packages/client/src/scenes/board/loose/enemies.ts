/** The villain's side of the table: the active villain in its own spot, the rest of its cards beside it. */

import type { BoardModel } from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import { rectHull } from "../../../view/rect-hull.js";
import type { BoardDrawContext } from "../context.js";
import { drawEnemies } from "../zones.js";

export function drawLooseEnemies(ctx: BoardDrawContext, rect: Rect, model: BoardModel, villain: Rect | null): void {
  drawEnemies(ctx, villain ? rectHull([villain, rect]) : rect, model);
}
