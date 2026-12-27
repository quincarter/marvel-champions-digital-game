/** The table's zones as bare cards lying on the layout's own ground (`BoardLayout.looseCards`): no panel behind them. */

import { PANEL_DRAWERS, type ZoneDrawers } from "../zone-drawers.js";
import { drawLooseEnemies } from "./enemies.js";
import { drawLooseIdentity, drawLoosePlayArea } from "./hero.js";
import { drawLooseEncounter, drawLooseMyPiles } from "./piles.js";
import { drawLooseSchemes } from "./schemes.js";

export const LOOSE_DRAWERS: ZoneDrawers = {
  ...PANEL_DRAWERS,
  schemes: drawLooseSchemes,
  enemies: drawLooseEnemies,
  identity: drawLooseIdentity,
  playArea: drawLoosePlayArea,
  encounter: drawLooseEncounter,
  myPiles: drawLooseMyPiles,
};
