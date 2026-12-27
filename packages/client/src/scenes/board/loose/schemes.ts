/** The schemes as sideways cards in a row, each with its threat bar at its foot. */

import type { BoardModel } from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import type { BoardDrawContext } from "../context.js";
import { drawSchemes } from "../schemes.js";

export function drawLooseSchemes(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  drawSchemes(ctx, rect, model);
}
