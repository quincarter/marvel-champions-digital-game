/**
 * Who draws each zone of the table. A layout whose cards lie loose on its own ground (`BoardLayout.looseCards`) has
 * them drawn by `loose/`; every other one has each zone drawn as a panel.
 */

import type { BoardModel } from "../../view/board-model.js";
import type { CountedCard } from "../../view/counted-cards.js";
import type { Rect } from "../../view/layout.js";
import { drawCharacter } from "./character-panel.js";
import type { BoardDrawContext } from "./context.js";
import { drawDealtPile } from "./dealt-pile.js";
import { drawSchemes } from "./schemes.js";
import { drawEncounter, drawEnemies, drawPlayArea, drawTeam } from "./zones.js";

type ZoneDrawer = (ctx: BoardDrawContext, rect: Rect, model: BoardModel) => void;

export interface VillainSpot {
  /** The active villain's own spot, null where it stands among the enemies. */
  readonly villain: Rect | null;
  /** The active villain is drawn as a side of the table, so only what is attached to him lies among the enemies. */
  readonly villainAside: boolean;
}

export interface ZoneDrawers {
  /** `across`: the layout asks for the schemes in one row. */
  schemes(ctx: BoardDrawContext, rect: Rect, model: BoardModel, options: { readonly across: boolean }): void;
  enemies(ctx: BoardDrawContext, rect: Rect, model: BoardModel, spot: VillainSpot): void;
  /** `setAsideBox` is where the count of set-aside cards goes, null when the scenario has none. */
  encounter(ctx: BoardDrawContext, rect: Rect, model: BoardModel, setAsideBox: Rect | null): void;
  /** The perspective player's identity, with the facedown encounter cards dealt to it. */
  readonly identity: ZoneDrawer;
  readonly playArea: ZoneDrawer;
  /** The cards on the hero that only count toward something and find a place in the play area; the hero leaves them out. */
  countedInPlay?(ctx: BoardDrawContext, rect: Rect, model: BoardModel): readonly CountedCard[];
  /** `stacked`: the layout asks for tiles as wide as the zone (`BoardLayout.teamStacked`). */
  team(ctx: BoardDrawContext, rect: Rect, model: BoardModel, stacked: boolean): void;
  /** The player's deck and discard, where the layout gives them a place of their own; else the hand draws them. */
  readonly myPiles?: ZoneDrawer;
}

export const PANEL_DRAWERS: ZoneDrawers = {
  schemes: drawSchemes,
  enemies: (ctx, rect, model, { villainAside }) => drawEnemies(ctx, rect, model, { villainAside }),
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
