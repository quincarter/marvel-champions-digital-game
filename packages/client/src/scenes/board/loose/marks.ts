/** The marks of `view/loose-marks.ts` on cards already placed: small skewed plates of words over the card. */

import { accent, signal, surface, typeRole } from "../../../tokens.js";
import { textStyle } from "../../../ui/theme.js";
import { fitText } from "../../../ui/widgets.js";
import type { InstanceId } from "@mc/engine";
import { BAR_LEAN } from "../../../view/comic-bar.js";
import type { Rect } from "../../../view/layout.js";
import type { CardMark } from "../../../view/loose-marks.js";
import type { BoardDrawContext } from "../context.js";
import { looseDim } from "../selection.js";

const HEIGHT = 18;
const LEAN = BAR_LEAN * HEIGHT;

const fillOf = (tone: CardMark["tone"]): { readonly fill: number; readonly ink: number } =>
  tone === "danger"
    ? { fill: accent.heroRed.hex, ink: surface.paper.hex }
    : tone === "good"
      ? { fill: signal.heal.hex, ink: surface.paper.hex }
      : { fill: surface.paper.hex, ink: surface.ink.hex };

/** `id`'s marks, less those that speak for a card on it that lies in the play area and says its own. */
export const marksOn = (ctx: BoardDrawContext, id: InstanceId): readonly CardMark[] =>
  (ctx.tableMarks?.byCard.get(id) ?? []).filter((mark) => !mark.of || !ctx.frame.laidAside.counted.has(mark.of));

/**
 * `id`'s marks on the card at `rect`, at its right under the name bar, where no rules text is (where ORDER and ACTIVE
 * sit on a villain). Takes no press: the card answers.
 */
export function drawCardMarks(ctx: BoardDrawContext, rect: Rect, id: InstanceId): void {
  const marks = marksOn(ctx, id);
  if (marks.length === 0 || rect.width < 24 || rect.height < 32) return;
  const { scene } = ctx;
  const dim = looseDim(ctx, id);
  let top = rect.y + Math.max(16, Math.round(rect.height * 0.12));
  for (const mark of marks) {
    const bottom = top + HEIGHT;
    if (bottom > rect.y + rect.height) return;
    const { fill, ink } = fillOf(mark.tone);
    const g = scene.add.graphics();
    const text = scene.add.text(0, 0, mark.words, { ...textStyle(typeRole.label, ink, dim), fontStyle: "bold" });
    fitText(text, rect.width - 14, typeRole.label.size);
    const width = Math.min(rect.width - 4, Math.ceil(text.displayWidth) + 12);
    const x = rect.x + rect.width - width - LEAN - 2;
    const points = [
      { x: x + LEAN, y: top },
      { x: x + width + LEAN, y: top },
      { x: x + width, y: bottom },
      { x, y: bottom },
    ];
    g.fillStyle(fill, dim).fillPoints(points as Phaser.Math.Vector2[], true);
    g.lineStyle(2, surface.ink.hex, dim).strokePoints(points as Phaser.Math.Vector2[], true, true);
    text.setOrigin(0.5).setPosition(x + (width + LEAN) / 2, top + HEIGHT / 2);
    scene.children.bringToTop(text);
    top = bottom + 3;
  }
}

/** The marks a small picture must still show: an ally to protect, and a countdown about to run out. */
export function urgentMarks(ctx: BoardDrawContext, ids: readonly InstanceId[]): readonly CardMark[] {
  return ids
    .flatMap((id) => marksOn(ctx, id))
    .filter((mark) => mark.kind === "protect" || (mark.kind === "countdown" && mark.tone === "danger"));
}

/** `mark` as a band across the top of `rect`, a picture too small for a plate. */
export function drawMarkBand(ctx: BoardDrawContext, rect: Rect, mark: CardMark): void {
  const { scene } = ctx;
  const { fill, ink } = fillOf(mark.tone);
  const g = scene.add.graphics().fillStyle(fill, 1);
  const text = scene.add.text(0, 0, mark.words, { ...textStyle(typeRole.label, ink), fontStyle: "bold" });
  fitText(text, rect.width - 4, typeRole.label.size);
  g.fillRect(rect.x, rect.y, rect.width, 14);
  text.setOrigin(0.5).setPosition(rect.x + rect.width / 2, rect.y + 7);
  scene.children.bringToTop(text);
}
