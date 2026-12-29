/**
 * A card's attachments as the edges of real cards tucked behind it (`view/attachment-edges.ts`). Each strip says in
 * words what the panel table's chip says (name, counters, damage, a removal cost, ▶ when usable), taps, inspects,
 * hovers and takes focus as that chip does.
 */

import type { InstanceId } from "@mc/engine";
import { drawArt } from "../../../art/card-art.js";
import { t } from "../../../i18n/translate.js";
import { accent, ink, signal, surface, typeRole } from "../../../tokens.js";
import { fillCardShape, paintCardPanel, strokeCardShape } from "../../../ui/card-frame.js";
import { fitTight, fitWrapped, label } from "../../../ui/widgets.js";
import { attachmentEdgesLayout, type AttachmentEdge } from "../../../view/attachment-edges.js";
import {
  attachmentChipDamage,
  attachmentChipText,
  attachmentLiveText,
  tuckedLine,
  type CharacterPanel,
} from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import { drawMoreBox, hasPicture, makeAttachedTap, openTucked, urgentFirst } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { dimAlpha, edgeState } from "../selection.js";

type Attachment = CharacterPanel["attachments"][number];

/**
 * Draws `attachments` behind the card at `cardRect`, stepping out into `room` (to its left or right). Call it before the
 * host card is drawn, so the host lies on top. `host`, when given, lets a tap answer a prompt the host can take and the
 * attachment cannot. False when `room` cannot hold one strip: nothing is drawn, and the host should keep its own chips.
 */
export function drawAttachmentEdges(
  ctx: BoardDrawContext,
  cardRect: Rect,
  attachments: CharacterPanel["attachments"],
  room: Rect,
  host?: InstanceId,
  /** The share of each card's foot its own words stay above, so what is printed there shows (a bonus burst). */
  printedFoot = 0,
): boolean {
  const fits = attachmentEdgesLayout(cardRect, room, attachments.length);
  if (!fits) return attachments.length === 0;
  // Some fold into the count: the ones to act on or watch keep their own edge.
  const ordered = fits.more ? urgentFirst(ctx, attachments) : attachments;
  // The farthest first, so each nearer card lies over it.
  for (let index = fits.edges.length - 1; index >= 0; index -= 1)
    drawEdge(ctx, fits.edges[index]!, ordered[index]!, host, printedFoot);
  if (fits.more) drawRest(ctx, fits.more, ordered.slice(fits.edges.length), host);
  return true;
}

function drawEdge(
  ctx: BoardDrawContext,
  edge: AttachmentEdge,
  attachment: Attachment,
  host: InstanceId | undefined,
  printedFoot: number,
): void {
  const { scene, controller } = ctx;
  const id = attachment.instanceId;
  const { card, strip } = edge;
  const dim = dimAlpha(controller.selection, id) * (attachment.dormant ? ink.secondary : 1);
  const usable = controller.selection.kind === "idle" && (ctx.marks?.usableAbilities.has(id) ?? false);
  const owed = ctx.marks?.owed?.has(id) ?? false;

  paintCardPanel(scene.add.graphics(), card, edgeState(controller.selection, id));
  const face: Rect = { x: card.x + 2, y: card.y + 2, width: card.width - 4, height: card.height - 4 };
  if (!drawArt(scene, ctx.art.request(scene, attachment.art), face, { fit: "cover", alpha: dim }))
    fillCardShape(scene.add.graphics().fillStyle(surface.parchment.hex, dim), face);
  strokeCardShape(scene.add.graphics().lineStyle(2, surface.ink.hex, 1), card);

  // Foot of the strip, bottom up: the damage on it, then what is tucked under it.
  let footTop = strip.y + strip.height - 4 - Math.round(strip.height * printedFoot);
  const inner = strip.width - 4;
  const damage = attachmentChipDamage(attachment);
  if (damage !== null) {
    const said = t("board.note.dmg", { count: damage });
    const caption = label(scene, 0, 0, said, typeRole.label, surface.paper.hex, dim).setAlign("center");
    // Two lines where one would be cut short.
    if (caption.width > inner - 2) caption.setText(said.replace(" ", "\n"));
    fitTight(caption, inner - 2, typeRole.label.size);
    const height = Math.ceil(caption.height) + 4;
    footTop -= height;
    scene.add
      .graphics()
      .fillStyle(accent.heroRed.hex, dim)
      .fillRect(strip.x + 2, footTop, inner, height);
    scene.children.bringToTop(caption);
    caption.setPosition(strip.x + strip.width / 2 - caption.width / 2, footTop + 2);
    footTop -= 2;
  }
  let tucked: Rect | null = null;
  if (attachment.tuckedCount > 0) {
    tucked = { x: strip.x + 1, y: footTop - 24, width: strip.width - 2, height: 24 };
    drawMoreBox(scene, tucked, attachment.tuckedCount, dim);
    footTop = tucked.y - 2;
  }

  // The words run up the strip, on an ink band so they read over any art. With no picture nothing else names the card.
  const named = ctx.cardLabels || !hasPicture(ctx, attachment);
  const words = [
    // With no label the mark may be all it says, and stays through a selection.
    usable || (!named && ctx.marks?.usableAbilities.has(id)) ? "▶" : null,
    [owed ? t("attached.owed") : null, named ? attachmentChipText(attachment) : attachmentLiveText(attachment)]
      .filter(Boolean)
      .join(" · "),
    attachment.tuckedCount > 0 ? tuckedLine(attachment, false) : null,
  ]
    .filter(Boolean)
    .join(" ");
  const length = footTop - strip.y - 12;
  if (words && length >= 24) {
    const caption = label(scene, 0, 0, words, typeRole.label, surface.paper.hex, dim);
    fitWrapped(caption, length, inner >= 30 ? 2 : 1, typeRole.label.size);
    const band = Math.min(inner, Math.ceil(caption.height) + 4);
    const bandX = strip.x + (strip.width - band) / 2;
    const bandTop = footTop - Math.ceil(caption.width) - 8;
    const ground = scene.add.graphics();
    ground.fillStyle(surface.ink.hex, 0.88 * dim).fillRect(bandX, bandTop, band, footTop - bandTop);
    if (usable || owed) ground.fillStyle(signal.heal.hex, dim).fillRect(bandX, footTop - 4, band, 4);
    scene.children.bringToTop(caption);
    caption
      .setOrigin(0.5)
      .setAngle(-90)
      .setPosition(bandX + band / 2, (bandTop + footTop) / 2);
  }
  // A usable or owed card is outlined as well as marked with its words.
  if (usable || owed)
    scene.add
      .graphics()
      .lineStyle(3, signal.heal.hex, 1)
      .strokeRect(strip.x + 1.5, strip.y + 1.5, strip.width - 3, strip.height - 3);

  // A card with a place of its own on the table keeps it.
  if (!ctx.frame.hitRects.has(id)) {
    ctx.frame.hitRects.set(id, strip);
    ctx.frame.hoverSizeRects.set(id, card);
  }
  // A tap shows the card; its sheet offers any ability it has, so nothing is used by a stray tap.
  const tap = (): void => controller.onCharacterTap(id);
  if (host) makeAttachedTap(ctx, strip, id, host, tap);
  else ctx.makeTapTarget(strip, id, tap);
  if (tucked) {
    const ids = attachment.tucked.map((under) => under.instanceId);
    openTucked(ctx, tucked, ids, host ?? id);
  }
}

/** The attachments with no edge of their own: "+N", opening them as the panel table's count row does. */
function drawRest(ctx: BoardDrawContext, strip: Rect, hidden: readonly Attachment[], host?: InstanceId): void {
  const ids = hidden.map((attachment) => attachment.instanceId);
  const first = ids[0]!;
  const usable =
    ctx.controller.selection.kind === "idle" &&
    hidden.some((attachment) => ctx.marks?.usableAbilities.has(attachment.instanceId) ?? false);
  const owed = hidden.some((attachment) => ctx.marks?.owed?.has(attachment.instanceId) ?? false);
  const box: Rect = { x: strip.x + 1, y: strip.y + strip.height / 2 - 14, width: strip.width - 2, height: 28 };
  drawMoreBox(ctx.scene, box, hidden.length, 1);
  if (usable)
    label(ctx.scene, box.x + box.width / 2, box.y - 8, "▶", typeRole.label, signal.heal.hex, 1).setOrigin(0.5);
  // An owed ability is said in words, as the count row says it, never by a mark alone.
  if (owed) {
    const caption = label(ctx.scene, 0, 0, t("attached.owed"), typeRole.label, surface.paper.hex, 1);
    const top = box.y + box.height + 2;
    fitTight(caption, strip.y + strip.height - top - 10, typeRole.label.size);
    const height = Math.ceil(caption.width) + 8;
    ctx.scene.add.graphics().fillStyle(surface.ink.hex, 0.92).fillRect(box.x, top, box.width, height);
    ctx.scene.children.bringToTop(caption);
    caption
      .setOrigin(0.5)
      .setAngle(-90)
      .setPosition(box.x + box.width / 2, top + height / 2);
  }
  if (!ctx.frame.hitRects.has(first)) ctx.frame.hitRects.set(first, strip);
  openTucked(ctx, strip, ids, host ?? first, t("attached.pile"));
}
