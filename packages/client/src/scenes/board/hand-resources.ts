/** Draws what a hand card is worth as a resource down its left side (`view/hand-resources.ts`; issue #659). */
import type { ResourceIconType } from "@mc/content";
import { addStatIcon } from "../../art/stat-icons/stat-icons.js";
import type { StatIconFrame } from "../../art/stat-icons/frames.js";
import { surface, typeRole } from "../../tokens.js";
import { cssOf, textStyle } from "../../ui/theme.js";
import type { HandCardView } from "../../view/board-model.js";
import { handResourceTiles } from "../../view/hand-resources.js";
import type { Rect } from "../../view/layout.js";
import type { BoardDrawContext } from "./context.js";
import { statIconsHere } from "./printed-stats.js";

/**
 * `paying`: what it makes toward the card being paid for, which has any doubling in it already; null outside a payment.
 * `room` is the part of the card that shows under its price, `taken` the tags already on it.
 */
export function drawHandResources(
  ctx: BoardDrawContext,
  card: HandCardView,
  paying: readonly ResourceIconType[] | null,
  cardWidth: number,
  room: Rect,
  taken: readonly Rect[],
  alpha: number,
): void {
  if (!statIconsHere(ctx)) return;
  const doublingFor = paying ? null : card.doublingFor;
  const plan = handResourceTiles(paying ?? card.resourceIcons, doublingFor !== null, cardWidth, room, taken);
  if (!plan) return;
  const { scene } = ctx;
  const place = (frame: StatIconFrame, at: Rect): void => {
    const image = addStatIcon(scene, frame);
    image
      .setPosition(at.x, at.y)
      .setScale(at.width / image.width)
      .setAlpha(alpha);
  };
  if (plan.doubling && doublingFor) place(`double/${doublingFor}-x2`, plan.doubling);
  for (const { icon, at, count } of plan.tiles) {
    place(`resource/${icon}`, at);
    if (count < 2) continue;
    scene.add
      .text(at.x + at.width, at.y + at.height, `×${count}`, textStyle(typeRole.statSmall, surface.paper.hex, alpha))
      .setFontSize(Math.max(11, Math.round(at.height * 0.6)))
      .setStroke(cssOf(surface.ink.hex, alpha), 3)
      .setOrigin(1, 1);
  }
}
