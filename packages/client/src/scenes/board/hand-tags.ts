import type Phaser from "phaser";
import { typeRole } from "../../tokens.js";
import { CAPTION_FLOOR, fitWrapped } from "../../ui/widgets.js";
import { oneLineTagFit, oneLineTagSteps } from "../../view/hand-tag-fit.js";
import type { BoardDrawContext } from "./context.js";

/**
 * Fits a hand card's tag to `maxWidth`: on one line when shrinking to the caption floor (tracked, then untracked) can
 * do it, else wrapped to two lines as before (#1126).
 */
export function fitHandTag(text: Phaser.GameObjects.Text, maxWidth: number): void {
  const content = text.text;
  const fit = oneLineTagFit(
    oneLineTagSteps(typeRole.label.size, CAPTION_FLOOR, text.letterSpacing),
    maxWidth,
    ({ size, letterSpacing }) => {
      text.setFontSize(size);
      // Setting the size doesn't always set the canvas's font (`ui/lazy-text.ts`).
      text.style.syncFont(text.canvas, text.context);
      return text.context.measureText(content).width + letterSpacing * content.length;
    },
  );
  if (!fit) {
    fitWrapped(text, maxWidth, 2, typeRole.label.size);
    return;
  }
  text.setFontSize(fit.size);
  text.setLetterSpacing(fit.letterSpacing);
}

/**
 * Moves this draw's hand tags into one layer over the cards and returns it. The Board's focus ring on a hand card goes
 * just under this layer (`Board#placeFocusRing`): the tag hangs over the card's top edge, right where the ring runs,
 * and drawn under the ring its line on that edge was hidden (#1126).
 */
export function drawHandTagLayer(ctx: BoardDrawContext): Phaser.GameObjects.Container {
  const layer = ctx.scene.add.container(0, 0);
  if (ctx.frame.handTags.length > 0) layer.add(ctx.frame.handTags);
  ctx.frame.handTagLayer.push(layer);
  return layer;
}
