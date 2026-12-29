/**
 * A character's own card on their side of the table, or tucked under it (`view/character-card.ts` says where). The side
 * says the health; this is the card, to read and to attack with.
 */

import { ownArt } from "./card-lift.js";
import { cardOf } from "@mc/engine";
import type Phaser from "phaser";
import { drawArt } from "../../art/card-art.js";
import { surface, typeRole } from "../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../ui/card-frame.js";
import { textStyle } from "../../ui/theme.js";
import { fitWrapped } from "../../ui/widgets.js";
import { faceOf, type CharacterPanel } from "../../view/board-model.js";
import { hoverSlotOf } from "../../view/card-hover.js";
import { characterCardSpot } from "../../view/character-card.js";
import type { Rect, TableSide, TableSideCard } from "../../view/layout.js";
import { clearOfFoot } from "../../view/side-panel-layout.js";
import { TILT_SHADE, turnSideways } from "./character-panel.js";
import type { BoardDrawContext } from "./context.js";

export interface CharacterCardRoom {
  readonly stackTop: number;
  readonly tagFoot: number;
  readonly dim: number;
  /** The first thing the side painted: a tucked card goes under it. */
  readonly under: Phaser.GameObjects.GameObject;
  /** What the layout paints over the sides' feet. */
  readonly covered: readonly Rect[];
}

export function drawCharacterCard(
  ctx: BoardDrawContext,
  side: TableSide,
  card: TableSideCard,
  panel: CharacterPanel,
  room: CharacterCardRoom,
): void {
  const { scene, controller, game } = ctx;
  if (!game || panel.defeat) return;
  const id = panel.instanceId;
  const spot = characterCardSpot(side, card, room);
  if (spot.mode === "tucked" && !spot.edge) {
    ctx.frame.characterCards.set(id, spot);
    return;
  }
  const at = spot.rest;
  const shadow = scene.add.graphics();
  fillCardShape(shadow.fillStyle(surface.ink.hex, 0.4), { ...at, x: at.x + 5, y: at.y + 6 });
  const parts: Phaser.GameObjects.GameObject[] = [shadow];
  const image = drawArt(scene, ctx.art.request(scene, panel.art), at, { fit: "cover" });
  if (image) parts.push(image.setAlpha(room.dim));
  const frame = scene.add.graphics();
  parts.push(frame);
  if (!image) fillCardShape(frame.fillStyle(surface.parchment.hex, 1), at);
  strokeCardShape(frame.lineStyle(2, surface.ink.hex, 1), at);
  if (!image) {
    // Low on the card, where a tucked one's edge can still be told.
    const name = scene.add
      .text(at.x + at.width / 2, at.y + at.height - 12, panel.name, textStyle(typeRole.label, surface.ink.hex))
      .setOrigin(0.5, 1)
      .setAlign("center");
    fitWrapped(name, at.width - 8, 2, typeRole.label.size);
    parts.push(name);
  }
  ctx.frame.characterCards.set(id, spot);
  // Exhausted it leans and darkens, as a card does wherever there is no room to turn it.
  if (panel.exhausted) {
    const shade = scene.add.graphics();
    fillCardShape(shade.fillStyle(surface.ink.hex, TILT_SHADE), at);
    parts.push(shade);
  }
  // The shadow, face and frame, before a turn takes them into a container.
  ctx.frame.cardArt.set(id, parts);
  if (spot.mode !== "tucked") {
    const turning = ctx.motion.exhaustMotion(id);
    if (!panel.exhausted && !turning) return;
    const from = scene.children.list.length;
    turnSideways(scene, at, parts, panel.exhausted, turning, true);
    ownArt(ctx.frame, scene, id, from);
    return;
  }
  for (const part of parts) scene.children.moveBelow(part, room.under);
  // The edge that shows is the card too: the side's press and its hover reach only the side's own shape.
  const edge = clearOfFoot(spot.edge!, room.covered);
  if (edge.height <= 0) return;
  ctx.makeTapTarget(edge, id, () => controller.onCharacterTap(id), undefined, undefined, undefined, "answer", id);
  const printed = cardOf(game, id);
  if (printed)
    ctx.frame.cardHovers.set(hoverSlotOf(printed.id, `character-${id}`), {
      ...edge,
      cardId: printed.id,
      face: faceOf(game, id),
    });
}
