/**
 * Who draws each zone of the table. A layout whose cards lie loose on its own ground (`BoardLayout.looseCards`) has
 * them drawn by `loose/`; every other one has each zone drawn as a panel.
 */

import type { BoardModel } from "../../view/board-model.js";
import type { Rect } from "../../view/layout.js";
import { drawCharacter } from "./character-panel.js";
import type { BoardDrawContext } from "./context.js";
import { drawDealtPile } from "./dealt-pile.js";
import { drawSchemes } from "./schemes.js";
import { drawEncounter, drawEnemies, drawPlayArea, drawTeam } from "./zones.js";

type ZoneDrawer = (ctx: BoardDrawContext, rect: Rect, model: BoardModel) => void;

export interface ZoneDrawers {
  /** `across`: in a row rather than down a column (`BoardLayout.schemesAcross`). */
  schemes(ctx: BoardDrawContext, rect: Rect, model: BoardModel, across: boolean): void;
  /** `villain` is the active villain's own spot, null where it stands among the enemies. */
  enemies(ctx: BoardDrawContext, rect: Rect, model: BoardModel, villain: Rect | null): void;
  /** `setAsideBox` is where the count of set-aside cards goes, null when the scenario has none. */
  encounter(ctx: BoardDrawContext, rect: Rect, model: BoardModel, setAsideBox: Rect | null): void;
  /** The perspective player's identity, with the facedown encounter cards dealt to it. */
  readonly identity: ZoneDrawer;
  readonly playArea: ZoneDrawer;
  readonly team: ZoneDrawer;
}

export const PANEL_DRAWERS: ZoneDrawers = {
  schemes: (ctx, rect, model, across) => drawSchemes(ctx, rect, model, { across }),
  enemies: (ctx, rect, model, villain) => drawEnemies(ctx, rect, model, { villainAside: villain !== null }),
  encounter: drawEncounter,
  identity(ctx, rect, model) {
    // Always the wide panel: the identity's attachments only show as chips
    // beside its card, and a tall window can give this slot a card-like shape.
    drawCharacter(ctx, rect, model.me, { shape: "wide", playerId: model.perspectiveId });
    // The facedown encounter cards dealt to you, tucked in the identity card's corner; after the panel, so the pile takes the pointer.
    drawDealtPile(ctx, rect, "wide", model.perspectiveId, model.myDealt);
  },
  playArea: drawPlayArea,
  team: drawTeam,
};
