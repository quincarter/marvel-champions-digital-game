/** A character or card in play as its whole printed card, with its live numbers: how an opened group shows it. */

import type { CharacterPanel } from "../../../../view/board-model.js";
import { engagedChipRows } from "../../../../view/engaged-chips.js";
import { hpNumber } from "../../../../view/hp-format.js";
import { drawCharacter } from "../../character-panel.js";
import { tileDim } from "../../selection.js";
import type { WholeCard } from "../stacks.js";
import { drawTilePlate } from "./tile-parts.js";

/** Where a card's own health is under the card over it, it stands along the foot of what shows. */
const PLATE = 16;

export const wholeCard = (panel: CharacterPanel): WholeCard => ({
  id: panel.instanceId,
  paint: (ctx, rect, shown) => {
    drawCharacter(ctx, rect, panel, { shape: "card", exhaustTilt: true });
    // At a table of several: whom an opened minion is engaged with.
    engagedChipRows(panel, 1, shown.width).forEach((row) => {
      const at = { x: shown.x + 3, y: rect.y + rect.height * 0.5 - PLATE, width: shown.width - 6, height: PLATE - 1 };
      drawTilePlate(ctx.scene, at, row.words, "note", tileDim(ctx.controller.selection, panel.instanceId));
    });
    if (!panel.hp || shown.width >= rect.width - 1) return;
    const foot = { x: shown.x, y: rect.y + rect.height - PLATE, width: shown.width, height: PLATE };
    const words = `${hpNumber(panel.hp.current)}/${hpNumber(panel.hp.max)}`;
    drawTilePlate(ctx.scene, foot, words, panel.cardType === "ally" ? "good" : "danger", 1);
  },
});
