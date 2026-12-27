/**
 * One group of cards in play folded into a tile (`view/loose-group-tile.ts`): a small picture of every card, dark once
 * exhausted, a gold edge when something inside can be used now, and the counts along the foot. A press on the tile or a
 * picture opens every card in play; a picture still hovers, inspects on a hold and takes focus as its card.
 */
import { drawArt } from "../../../art/card-art.js";
import { tPlural } from "../../../i18n/translate.js";
import { signal, surface, typeRole } from "../../../tokens.js";
import { onTap } from "../../../ui/tap.js";
import { textStyle } from "../../../ui/theme.js";
import { fitText, fitWrapped } from "../../../ui/widgets.js";
import type { CharacterPanel } from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import { groupTileLayout } from "../../../view/loose-group-tile.js";
import type { PlayGroup } from "../../../view/play-sheet.js";
import type { BoardDrawContext } from "../context.js";
import { dimAlpha, focusKey } from "../selection.js";
import { drawMarkBand, urgentMarks } from "./marks.js";

/** An ability on it can be used as the game stands. */
export const usableNow = (ctx: BoardDrawContext, panel: CharacterPanel): boolean =>
  !panel.exhausted && (ctx.marks?.usableAbilities.has(panel.instanceId) ?? false);

export interface TileStack {
  readonly front: CharacterPanel;
  readonly under: readonly CharacterPanel[];
  readonly ready: number;
}

export function drawGroupTile(
  ctx: BoardDrawContext,
  rect: Rect,
  kind: PlayGroup,
  name: string,
  stacks: readonly TileStack[],
): void {
  const { scene } = ctx;
  const cards = stacks.flatMap((stack) => [stack.front, ...stack.under]);
  const ready = cards.filter((panel) => !panel.exhausted).length;
  const usable = (panel: CharacterPanel): boolean => usableNow(ctx, panel);
  const layout = groupTileLayout(rect, stacks.length);

  const g = scene.add.graphics();
  g.fillStyle(surface.ink.hex, 1).fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 8);
  if (cards.some(usable))
    g.lineStyle(3, signal.caution.hex, 1).strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, 8);
  const open = (): void => ctx.openPlaySheet?.(kind);
  const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0);
  zone.setInteractive({ useHandCursor: true });
  onTap(zone, open, `playGroup:${kind}`);
  // The focus stop is the foot line: the pictures over it are stops of their own.
  ctx.frame.focusRects.set(focusKey({ kind: "playGroup", group: kind }), layout.foot);

  stacks.forEach((stack, index) => {
    const thumb = layout.thumbs[index]!;
    const panel = stack.front;
    const dim = dimAlpha(ctx.controller.selection, panel.instanceId);
    const art = scene.add.graphics();
    art.fillStyle(surface.parchment.hex, dim).fillRect(thumb.x, thumb.y, thumb.width, thumb.height);
    if (!drawArt(scene, ctx.art.request(scene, panel.art), thumb, { fit: "cover", alpha: dim })) {
      const words = scene.add
        .text(thumb.x + thumb.width / 2, thumb.y + thumb.height / 2, panel.name, {
          ...textStyle(typeRole.label, surface.ink.hex, dim),
          align: "center",
        })
        .setOrigin(0.5);
      fitWrapped(words, thumb.width - 4, 3, typeRole.label.size);
    }
    const over = scene.add.graphics();
    if (stack.ready === 0) over.fillStyle(surface.ink.hex, 0.62).fillRect(thumb.x, thumb.y, thumb.width, thumb.height);
    if (usable(panel)) over.lineStyle(2, signal.caution.hex, 1).strokeRect(thumb.x, thumb.y, thumb.width, thumb.height);
    const copies = 1 + stack.under.length;
    // Protect and a countdown about to run out show even this small.
    const urgent = urgentMarks(
      ctx,
      [panel, ...stack.under].map((each) => each.instanceId),
    )[0];
    if (urgent) drawMarkBand(ctx, thumb, urgent);
    if (copies > 1) badge(ctx, thumb, thumb.y, `×${copies}`, dim);
    const counter = panel.counters[0];
    // The first kind's count, and a "+" when it holds other kinds too (the card's hover names them).
    const more = panel.counters.length > 1 ? "+" : "";
    if (counter) badge(ctx, thumb, thumb.y + thumb.height - 14, `${counter.count}${more}`, dim);

    ctx.makeTapTarget(thumb, panel.instanceId, open);
    // A on a picture does what a press on it does, not Inspect the one card.
    ctx.frame.cardActivate.set(panel.instanceId, open);
    ctx.frame.hitRects.set(panel.instanceId, thumb);
    for (const { instanceId } of [panel, ...stack.under]) ctx.frame.tiled.add(instanceId);
    for (const copy of stack.under) {
      ctx.frame.hitRects.set(copy.instanceId, thumb);
      ctx.frame.stackedUnder.set(copy.instanceId, panel.instanceId);
    }
  });

  drawFoot(ctx, layout.foot, layout.twoLines, `${name} ${cards.length}`, ready);
}

/** A number on a picture's right corner, left to the open group where the picture is smaller than the number. */
function badge(ctx: BoardDrawContext, thumb: Rect, top: number, words: string, dim: number): void {
  const { scene } = ctx;
  const right = thumb.x + thumb.width;
  const g = scene.add.graphics();
  const text = scene.add.text(0, 0, words, { ...textStyle(typeRole.label, surface.ink.hex, dim), fontStyle: "bold" });
  const width = Math.ceil(text.width) + 6;
  if (width > thumb.width + 4) {
    text.destroy();
    g.destroy();
    return;
  }
  g.fillStyle(signal.caution.hex, dim).fillRect(right - width, top, width, 14);
  scene.children.bringToTop(text);
  text.setPosition(right - width + 3, top + (14 - text.height) / 2);
}

function drawFoot(ctx: BoardDrawContext, foot: Rect, twoLines: boolean, name: string, ready: number): void {
  const { scene } = ctx;
  const style = (color: number): Phaser.Types.GameObjects.Text.TextStyle => ({
    ...textStyle(typeRole.label, color),
    fontStyle: "bold",
  });
  const readyWords = `${ready} ${tPlural("board.playArea.ready", ready)}`;
  const title = scene.add.text(0, 0, name.toUpperCase(), style(surface.paper.hex));
  const count = scene.add.text(0, 0, readyWords, style(signal.caution.hex));
  fitText(title, twoLines ? foot.width : foot.width * 0.6, typeRole.label.size);
  fitText(count, twoLines ? foot.width : foot.width * 0.38, typeRole.label.size);
  const middle = foot.y + foot.height / 2;
  if (twoLines) {
    title.setPosition(foot.x, middle - title.height);
    count.setPosition(foot.x, middle);
  } else {
    title.setPosition(foot.x, middle - title.height / 2);
    count.setPosition(foot.x + foot.width - count.width, middle - count.height / 2);
  }
}
