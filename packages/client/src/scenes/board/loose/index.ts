/** The table's zones as bare cards lying on the layout's own ground (`BoardLayout.looseCards`): no panel behind them. */

import { PANEL_DRAWERS, type ZoneDrawers } from "../zone-drawers.js";
import { countedOnHero } from "./counted.js";
import { drawLooseEnemies } from "./enemies.js";
import { drawLooseIdentity, drawLoosePlayArea } from "./hero.js";
import { drawLooseEncounter, drawLooseMyPiles } from "./piles.js";
import { drawLooseSchemes } from "./schemes.js";
import { drawLooseTeam } from "./team.js";

export const LOOSE_DRAWERS: ZoneDrawers = {
  ...PANEL_DRAWERS,
  schemes: drawLooseSchemes,
  team: drawLooseTeam,
  enemies: drawLooseEnemies,
  encounter: (ctx, rect, model) => drawLooseEncounter(ctx, rect, model),
  myPiles: drawLooseMyPiles,
  identity: drawLooseIdentity,
  playArea: drawLoosePlayArea,
  countedInPlay: (ctx, _rect, model) => countedOnHero(ctx, model),
};
