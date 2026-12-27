/** The player's side of the table: the identity as its card, and the cards they have in play beside it. */

import type { BoardModel } from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import type { BoardDrawContext } from "../context.js";
import { PANEL_DRAWERS } from "../zone-drawers.js";

export function drawLooseIdentity(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  PANEL_DRAWERS.identity(ctx, rect, model);
}

export function drawLoosePlayArea(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  PANEL_DRAWERS.playArea(ctx, rect, model);
}
