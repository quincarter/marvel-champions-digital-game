/** The table's zones as bare cards lying on the layout's own ground (`BoardLayout.looseCards`): no panel behind them. */

import { rectHull } from "../../../view/rect-hull.js";
import { PANEL_DRAWERS, type ZoneDrawers } from "../zone-drawers.js";

export const LOOSE_DRAWERS: ZoneDrawers = {
  ...PANEL_DRAWERS,
  enemies: (ctx, rect, model, villain) =>
    PANEL_DRAWERS.enemies(ctx, villain ? rectHull([villain, rect]) : rect, model, null),
};
