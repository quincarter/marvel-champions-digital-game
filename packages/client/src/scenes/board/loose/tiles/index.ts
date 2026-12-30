/** A table of loose cards on a screen too small for whole ones (`BoardLayout.pictureTiles`): each is a tile of its picture. */

import type { ZoneDrawers } from "../../zone-drawers.js";
import { LOOSE_DRAWERS } from "../index.js";
import { stackedPileSlots } from "../../../../view/loose-piles.js";
import { drawLooseEncounter, drawLooseMyPiles } from "../piles.js";
import { drawTileEnemies } from "./enemies.js";
import { countedInTilePlay, drawTileIdentity, drawTilePlayArea } from "./hero.js";
import { drawTileSchemes } from "./schemes.js";

export const TILE_DRAWERS: ZoneDrawers = {
  ...LOOSE_DRAWERS,
  schemes: drawTileSchemes,
  enemies: drawTileEnemies,
  identity: drawTileIdentity,
  playArea: drawTilePlayArea,
  countedInPlay: countedInTilePlay,
  encounter: (ctx, rect, model) => drawLooseEncounter(ctx, rect, model, stackedPileSlots),
  myPiles: (ctx, rect, model) => drawLooseMyPiles(ctx, rect, model, stackedPileSlots),
};
