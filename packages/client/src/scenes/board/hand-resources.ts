/** Draws what a hand card is worth as a resource down its left side (`view/hand-resources.ts`; issue #659). */
import type { ResourceIconType } from "@mc/content";
import { addStatIcon } from "../../art/stat-icons/stat-icons.js";
import type { StatIconFrame } from "../../art/stat-icons/frames.js";
import { surface, typeRole } from "../../tokens.js";
import { cssOf, textStyle } from "../../ui/theme.js";
import type { HandCardView } from "../../view/board-model.js";
import { handCardTiles } from "../../view/hand-resources.js";
import type { Rect } from "../../view/layout.js";
import type { BoardDrawContext } from "./context.js";
import { statIconsHere } from "./printed-stats.js";

/**
 * `paying`: what it makes toward the card being paid for, which has any doubling in it already; null outside a payment.
 * `face` is the whole card and `shown` the part of it in sight; `taken` are the tags and chips already on it. Never dimmed with the
 * card: a resource card, which is never playable itself, is dimmed most of the time and is there for these.
 */
export function drawHandResources(
  ctx: BoardDrawContext,
  card: HandCardView,
  paying: readonly ResourceIconType[] | null,
  face: Rect,
  shown: Rect,
  taken: readonly Rect[],
): void {
  if (!statIconsHere(ctx)) return;
  const doublingFor = paying ? null : card.doublingFor;
  const icons = paying ?? card.resourceIcons;
  const plan = handCardTiles(icons, doublingFor !== null, card.cost !== null, face, shown, taken);
  if (!plan) return;
  const { scene } = ctx;
  const place = (frame: StatIconFrame, at: Rect): void => {
    const image = addStatIcon(scene, frame);
    image.setPosition(at.x, at.y).setScale(at.width / image.width);
  };
  // Its colour is a shortcut: the card's own text says what it waits for, here and in Inspect.
  if (plan.doubling && doublingFor) place(`double/${doublingFor}-x2`, plan.doubling);
  for (const { icon, at, count } of plan.tiles) {
    place(`resource/${icon}`, at);
    if (count < 2) continue;
    scene.add
      .text(at.x + at.width + 1, at.y + at.height / 2, `×${count}`, textStyle(typeRole.statSmall, surface.paper.hex))
      .setFontSize(Math.max(11, Math.round(at.height * 0.75)))
      .setStroke(cssOf(surface.ink.hex), 3)
      .setOrigin(0, 0.5);
  }
}
