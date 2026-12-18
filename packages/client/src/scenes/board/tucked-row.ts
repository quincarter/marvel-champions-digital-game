/**
 * The cards tucked under a wide character panel (Silk's identity holds up to four): an "UNDER n" strip over a row of
 * small cards, each its own tap target that opens Inspect and steps through the rest. A card tucked facedown is a card
 * back, never named. Environments use their own fan (`zones.ts`); a card-shaped tile (a minion, an ally) shows the count
 * strip alone and opens the first on a tap.
 */

import { t } from "../../i18n/translate.js";
import type { InstanceId } from "@mc/engine";
import { drawArt } from "../../art/card-art.js";
import { surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import type { CharacterPanel } from "../../view/board-model.js";
import { CARD_ASPECT, type Rect } from "../../view/layout.js";
import { tuckedRowLayout } from "../../view/tucked-row-layout.js";
import type { BoardDrawContext } from "./context.js";
import { addTapTarget } from "./tap-target.js";
import { drawFootStrip } from "./character-panel.js";
import { fillCardShape } from "../../ui/card-frame.js";

export interface TuckedRowDrawn {
  /** The height the header and row used; 0 when `room` cannot hold even a readable row (nothing was drawn). */
  readonly height: number;
  /** Registers the cards' tap targets: called after the panel's own, so a tap on a tucked card is not swallowed by it. */
  readonly addTapTargets: () => void;
}

/** Draws the header and the row in `room`. */
export function drawTuckedRow(
  ctx: BoardDrawContext,
  room: Rect,
  panel: Pick<CharacterPanel, "tucked" | "tuckedCount">,
  dim: number,
  /** The header's words when not "UNDER n" (a main scheme's "Defeated allies, facedown: 2"). */
  headerText?: string,
): TuckedRowDrawn {
  const layout = tuckedRowLayout(room, panel.tuckedCount, CARD_ASPECT);
  if (!layout) return { height: 0, addTapTargets: () => {} };
  const { scene } = ctx;
  drawFootStrip(scene, layout.header, headerText ?? t("board.under", { count: panel.tuckedCount }), "note", dim);
  const siblings: readonly InstanceId[] = panel.tucked.map((card) => card.instanceId);
  panel.tucked.forEach((card, index) => {
    const rect = layout.cards[index]!;
    const back = scene.add.graphics();
    fillCardShape(back.fillStyle(surface.ink.hex, dim), rect, 1);
    fillCardShape(back.fillStyle(surface.paper.hex, dim), rect);
    const art = card.faceup ? card.art : null;
    const drawn = drawArt(scene, ctx.art.request(scene, art), rect, { fit: "cover", alpha: dim }) !== null;
    if (!drawn) {
      const initial = scene.add
        .text(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
          card.faceup ? card.name.charAt(0) : "?",
          textStyle(typeRole.label, surface.ink.hex, dim),
        )
        .setOrigin(0.5);
      scene.children.bringToTop(initial);
    }
  });
  return {
    height: layout.height,
    addTapTargets: () => {
      // The "UNDER n" header is a target of its own (own key, so a redraw or a press that slides onto card 0 cannot
      // fire the wrong one): a tap opens the pile chooser, a hold or right-click does the same, not the first card alone.
      const first = siblings[0];
      if (first && siblings.length > 1 && headerText === undefined) {
        const open = (): void => openTuckedCards(ctx, siblings);
        addTapTarget(scene, layout.header, { onTap: open, onInspect: open, key: `tucked-header:${first as string}` });
      }
      panel.tucked.forEach((card, index) =>
        ctx.makeTapTarget(layout.cards[index]!, card.instanceId, () => ctx.inspect(card.instanceId, siblings)),
      );
    },
  };
}

/**
 * What a tap on the "UNDER n" strip of a host with several tucked cards opens: the pile chooser at rest, so the player
 * picks one (#1135). While a payment or target prompt is open it opens Inspect over them instead, as before (#943):
 * Inspect offers a tucked card's spend, and a pile left open over the board would go stale when the card is spent.
 */
export function openTuckedCards(ctx: BoardDrawContext, ids: readonly InstanceId[], title?: string): void {
  const first = ids[0];
  if (!first) return;
  if (ids.length > 1 && ctx.controller.selection.kind === "idle") ctx.openPile(title ?? t("tucked.pile"), ids);
  else ctx.inspect(first, ids);
}
