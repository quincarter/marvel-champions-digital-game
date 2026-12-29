/**
 * The asking card at the head of a question, in the yellow box and on the table (#659): its picture, large enough to know it by. The
 * whole card is read by hovering it, pressing it, or from its controller stop.
 */

import { cardOf, type InstanceId } from "@mc/engine";
import type Phaser from "phaser";
import type { ArtSource } from "../../art/art-source.js";
import type { CardArt } from "../../art/card-art.js";
import type { Rect } from "../../view/layout.js";
import { hoverSlotOf } from "../../view/card-hover.js";
import { onTap } from "../../ui/tap.js";
import { drawHeldCard } from "../setup-table/held-card.js";
import type { BoardDrawContext } from "../board/context.js";
import type { AskerPicture } from "../board/table-targeting.js";

interface AskingCard {
  readonly instanceId: InstanceId;
  readonly name: string;
  readonly art: ArtSource | null;
}

/** The card's picture at `slot` with its press, which reads the whole card; returns what was drawn. */
export function paintAsker(
  scene: Phaser.Scene,
  art: CardArt,
  slot: Rect,
  card: AskingCard,
  inspect: () => void,
  key: string,
): Phaser.GameObjects.GameObject[] {
  const from = scene.children.list.length;
  drawHeldCard(scene, art, slot, card, null);
  const zone = scene.add.zone(slot.x, slot.y, slot.width, slot.height).setOrigin(0, 0).setInteractive();
  onTap(zone, inspect, key);
  return scene.children.list.slice(from);
}

/** The asking card at the head of the table's own prompt box, `width` wide. */
export function askerPicture(ctx: BoardDrawContext, card: AskingCard, width: number): AskerPicture {
  return {
    pictureWidth: width,
    picture: (rect) => {
      paintAsker(ctx.scene, ctx.art, rect, card, () => ctx.inspect(card.instanceId), "table-question:asker");
      const cardId = ctx.game ? cardOf(ctx.game, card.instanceId)?.id : undefined;
      if (cardId) ctx.frame.cardHovers.set(hoverSlotOf(cardId, "heldSource"), { ...rect, cardId });
      ctx.frame.askerRect = rect;
    },
  };
}
