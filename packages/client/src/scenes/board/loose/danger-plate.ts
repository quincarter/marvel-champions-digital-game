/** The red "Danger" plate at the right of a main scheme's picture, over its bar (`view/scheme-danger.ts`). */

import { t } from "../../../i18n/translate.js";
import type { SchemePanel } from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import { schemeInDanger } from "../../../view/scheme-danger.js";
import type { BoardDrawContext } from "../context.js";
import { drawTilePlate } from "./tiles/tile-parts.js";

const PLATE = { width: 68, height: 16 } as const;

/** `foot` is the line the plate stands on: the top of the bar, or of the name over it. */
export function drawDangerPlate(
  ctx: BoardDrawContext,
  card: Rect,
  foot: number,
  scheme: SchemePanel,
  dim: number,
): void {
  if (!schemeInDanger(scheme)) return;
  const width = Math.min(PLATE.width, card.width - 8);
  const at = { x: card.x + card.width - width - 4, y: foot - PLATE.height - 2, width, height: PLATE.height };
  drawTilePlate(ctx.scene, at, t("scheme.tile.danger"), "danger", dim);
}
