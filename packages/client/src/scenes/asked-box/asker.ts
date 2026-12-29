/**
 * The asking card at the head of a question asked on the table (#659): its picture, large enough to know it by. The
 * whole card is read by hovering it, pressing it, or from its controller stop.
 */

import { cardOf, type InstanceId } from "@mc/engine";
import type { ArtSource } from "../../art/art-source.js";
import { hoverSlotOf } from "../../view/card-hover.js";
import { onTap } from "../../ui/tap.js";
import { drawHeldCard } from "../setup-table/held-card.js";
import type { BoardDrawContext } from "../board/context.js";
import type { AskerPicture } from "../board/table-targeting.js";

/** Wide enough to know the card by, and on a phone no wider than the words can spare. */
export const ASKER_WIDTH = { wide: 64, phone: 44 } as const;

export function askerPicture(
  ctx: BoardDrawContext,
  card: { readonly instanceId: InstanceId; readonly name: string; readonly art: ArtSource | null },
  width: number,
): AskerPicture {
  return {
    pictureWidth: width,
    picture: (rect) => {
      drawHeldCard(ctx.scene, ctx.art, rect, card, null);
      const zone = ctx.scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive();
      onTap(zone, () => ctx.inspect(card.instanceId), "table-question:asker");
      const cardId = ctx.game ? cardOf(ctx.game, card.instanceId)?.id : undefined;
      if (cardId) ctx.frame.cardHovers.set(hoverSlotOf(cardId, "heldSource"), { ...rect, cardId });
      ctx.frame.askerRect = rect;
    },
  };
}
