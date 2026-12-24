/**
 * The mini identity panel of the tall villain band's player row (TB1, `BoardLayout.compactPlayerRow`): a thumbnail,
 * the hero's name, the villain phase's status tag (DEFENDING) and the HP bar with the projected range. The full panel's
 * numbers, attachments and rules text are one tap away: the whole panel is the card's tap target, but for the picture
 * of an encounter card on the hero.
 */
import { drawArt } from "../../art/card-art.js";
import { t } from "../../i18n/translate.js";
import { accent, ink, signal, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { fitText, hatchRect, paintPanel } from "../../ui/widgets.js";
import type { CharacterPanel } from "../../view/board-model.js";
import { CARD_ASPECT, type Rect } from "../../view/layout.js";
import { hpProjectionText, type VillainSeatNote } from "../../view/villain-seat-note.js";
import type { BoardDrawContext } from "./context.js";
import { fillCardShape, fillPlate, plateRadius, strokeCardShape, strokePlate } from "../../ui/card-frame.js";
import {
  drawAttachmentThumb,
  drawMoreBox,
  drawStatusClearFlash,
  hasPicture,
  makeAttachedTap,
  openTucked,
} from "./character-panel.js";

export function drawCompactIdentity(
  ctx: BoardDrawContext,
  rect: Rect,
  panel: CharacterPanel,
  note: VillainSeatNote | null,
): void {
  const { scene, controller } = ctx;
  ctx.frame.hitRects.set(panel.instanceId, rect);
  const g = scene.add.graphics();
  paintPanel(g, rect, "card", "rest");
  // The defending seat is the one the phase is about: a hero-red frame, over the plain one.
  if (note) g.lineStyle(3, accent.heroRed.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);

  const thumb: Rect = {
    x: rect.x + 6,
    y: rect.y + 5,
    width: Math.round((rect.height - 10) * CARD_ASPECT),
    height: rect.height - 10,
  };
  fillCardShape(g.fillStyle(surface.parchment.hex, 1), thumb);
  drawArt(scene, ctx.art.request(scene, panel.art), thumb, { fit: "contain", alpha: 1 });
  strokeCardShape(g.lineStyle(2, surface.ink.hex, 1), thumb);

  // An encounter card on the hero (the Power Stone) stays in sight beside the hero's own picture.
  const encounter = panel.attachments.filter((attachment) => attachment.encounter);
  const held = encounter
    .filter((attachment) => hasPicture(ctx, attachment))
    // The name and the DEFENDING tag keep their room on a tablet's row, about 300px wide.
    .slice(0, rect.width >= 420 ? 2 : 1)
    .map((attachment, index) => ({
      attachment,
      at: { ...thumb, x: thumb.x + (index + 1) * (thumb.width + 4) } satisfies Rect,
    }));
  for (const { attachment, at } of held) drawAttachmentThumb(ctx, at, attachment, 1, true);
  // The others, with no room or no picture here, are counted in a box that opens them.
  const leftOut = encounter
    .map((attachment) => attachment.instanceId)
    .filter((id) => !held.some(({ attachment }) => attachment.instanceId === id));
  const heldEnd = thumb.x + thumb.width + held.length * (thumb.width + 4);
  const more: Rect | null = leftOut.length > 0 ? { ...thumb, x: heldEnd + 4, width: 24 } : null;
  if (more) drawMoreBox(scene, more, leftOut.length, 1);

  const left = (more ? more.x + more.width : heldEnd) + 10;
  const right = rect.x + rect.width - 8;
  const nameRow = rect.y + Math.round(rect.height * 0.3);
  let nameRight = right;
  if (note) {
    const tag = scene.add
      .text(0, 0, note.tag, textStyle({ ...typeRole.label, size: 11 }, surface.paper.hex))
      .setOrigin(0, 0.5);
    const w = Math.min(tag.width + 14, Math.max(0, right - left) * 0.5);
    fitText(tag, w - 10, 11);
    tag.setPosition(right - w + 7, nameRow);
    g.fillStyle(surface.ink.hex, 1).fillRect(right - w, nameRow - 10, w, 20);
    nameRight = right - w - 6;
  }
  const name = scene.add
    .text(left, nameRow, panel.name, textStyle(typeRole.rowTitle, surface.ink.hex))
    .setOrigin(0, 0.5);
  fitText(name, Math.max(30, nameRight - left), typeRole.rowTitle.size);

  if (panel.hp) {
    const barY = rect.y + Math.round(rect.height * 0.62);
    const barHeight = 10;
    const text = scene.add
      .text(
        right,
        barY + barHeight / 2,
        hpProjectionText(panel.hp, note),
        textStyle(typeRole.statSmall, surface.ink.hex),
      )
      .setOrigin(1, 0.5);
    const barWidth = Math.max(30, text.x - text.width - 8 - left);
    if (text.x - text.width - 8 - left < 30) fitText(text, Math.max(20, right - left - 38), typeRole.statSmall.size);
    const bar: Rect = { x: left, y: barY, width: barWidth, height: barHeight };
    const ratio = Math.max(0, Math.min(1, panel.hp.current / Math.max(1, panel.hp.max)));
    const radius = plateRadius(bar);
    fillPlate(g.fillStyle(surface.parchment.hex, 1), bar, radius);
    const filled = Math.round(bar.width * ratio);
    if (filled > 0) fillPlate(g.fillStyle(signal.heal.hex, 1), { ...bar, width: filled }, Math.min(radius, filled / 2));
    const low = note?.hpAfter?.low;
    if (low !== undefined && low < panel.hp.current) {
      // The part the attack might take: hatched in the hero red, so it reads without the colour.
      const from = Math.round(bar.width * (Math.max(0, low) / Math.max(1, panel.hp.max)));
      const to = Math.round(bar.width * ratio);
      hatchRect(g, { x: bar.x + from, y: bar.y, width: to - from, height: bar.height }, accent.heroRed.hex, 1, 5, 2);
    }
    strokePlate(g.lineStyle(2, surface.ink.hex, ink.body), bar, radius);
  }
  // This row shows no status pips, so a status card leaving the hero is seen as the row's flash (and the beat).
  drawStatusClearFlash(scene, rect, ctx.motion.statusClearFlash(panel.instanceId));
  ctx.makeTapTarget(rect, panel.instanceId, () => controller.onCharacterTap(panel.instanceId));
  for (const { attachment, at } of held) {
    if (!ctx.frame.hitRects.has(attachment.instanceId)) ctx.frame.hitRects.set(attachment.instanceId, at);
    makeAttachedTap(ctx, at, attachment.instanceId, panel.instanceId, () =>
      controller.onCharacterTap(attachment.instanceId),
    );
  }
  if (more) {
    if (!ctx.frame.hitRects.has(leftOut[0]!)) ctx.frame.hitRects.set(leftOut[0]!, more);
    openTucked(ctx, more, leftOut, panel.instanceId, t("attached.pile"));
  }
}
