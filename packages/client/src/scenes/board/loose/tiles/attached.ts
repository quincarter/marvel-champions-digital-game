/**
 * What is attached to a card drawn as a picture tile: a small picture each, the ones to act on first, a "+N" for the
 * rest, and plates of words for what a small picture cannot say.
 */

import type { InstanceId } from "@mc/engine";
import { t } from "../../../../i18n/translate.js";
import { signal, surface } from "../../../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../../../ui/card-frame.js";
import type { CharacterPanel } from "../../../../view/board-model.js";
import type { CardMark } from "../../../../view/loose-marks.js";
import type { PictureTilePlan } from "../../../../view/picture-tile.js";
import type { TonedPlate } from "../../../../view/tile-plates.js";
import {
  chipText,
  drawAttachmentThumb,
  drawMoreBox,
  isOwed,
  isUsable,
  makeAttachedTap,
  needsWords,
  openTucked,
} from "../../character-panel.js";
import type { BoardDrawContext } from "../../context.js";
import { marksOn } from "../marks.js";
import { drawTilePlate } from "./tile-parts.js";

type Attachments = CharacterPanel["attachments"];

const live = (ctx: BoardDrawContext, one: Attachments[number]): boolean => isUsable(ctx, one) || isOwed(ctx, one);

/** Whether the plate of one of `attachments` says `mark`, which then has none of its own. */
export const saysMark = (ctx: BoardDrawContext, attachments: Attachments, mark: CardMark): boolean =>
  attachments.some((one) => one.instanceId === mark.of && needsWords(ctx, one));

/** An attachment with something to do or to say has a line of its own; one that must be used says so before any of it. */
export function attachedPlates(ctx: BoardDrawContext, attachments: Attachments): readonly TonedPlate[] {
  const owed = attachments.some((one) => isOwed(ctx, one));
  return [
    ...(owed ? [{ words: t("attached.owed"), rank: 1, tone: "danger" as const }] : []),
    ...attachments
      .filter((one) => needsWords(ctx, one))
      .map((one): TonedPlate => {
        const usable = live(ctx, one);
        const mark = marksOn(ctx, one.instanceId).find(({ kind }) => kind === "countdown");
        return {
          words: `${isUsable(ctx, one) ? "▶ " : ""}${chipText(ctx, one)}`,
          rank: mark ? 1 : usable ? 4 : 6,
          tone: mark?.tone === "danger" ? "danger" : usable ? "ability" : "note",
          attached: one.instanceId,
        };
      }),
  ];
}

/** `attachments` in the order the plan was made for. */
export function drawAttached(
  ctx: BoardDrawContext,
  plan: PictureTilePlan,
  attachments: Attachments,
  dim: number,
): void {
  const { scene } = ctx;
  plan.thumbs.forEach((at, index) => {
    const one = attachments[index]!;
    drawAttachmentThumb(ctx, at, one, dim, true);
    const over = scene.add.graphics();
    if (one.exhausted) fillCardShape(over.fillStyle(surface.ink.hex, 0.6), at);
    if (live(ctx, one)) strokeCardShape(over.lineStyle(2, signal.caution.hex, 1), at);
    const count = one.counters[0]?.count;
    if (count !== undefined)
      drawTilePlate(scene, { x: at.x + at.width - 14, y: at.y, width: 14, height: 13 }, `${count}`, "ability", dim);
  });
  if (!plan.moreAttached) return;
  const hidden = attachments.slice(plan.thumbs.length);
  drawMoreBox(scene, plan.moreAttached.rect, hidden.length, dim);
  if (hidden.some((one) => live(ctx, one)))
    strokeCardShape(scene.add.graphics().lineStyle(3, signal.caution.hex, 1), plan.moreAttached.rect);
}

/** After the host's own press target, so each attachment takes its own. */
export function tapAttached(
  ctx: BoardDrawContext,
  plan: PictureTilePlan,
  attachments: Attachments,
  plates: readonly TonedPlate[],
  host: InstanceId,
): void {
  const place = (id: InstanceId, at: PictureTilePlan["thumbs"][number]): void => {
    if (!ctx.frame.hitRects.has(id)) ctx.frame.hitRects.set(id, at);
  };
  plates.forEach(({ attached }, index) => {
    const at = plan.plates[index];
    if (at && attached) makeAttachedTap(ctx, at, attached, host, () => ctx.controller.onCharacterTap(attached));
  });
  plan.thumbs.forEach((at, index) => {
    const id = attachments[index]!.instanceId;
    place(id, at);
    makeAttachedTap(ctx, at, id, host, () => ctx.controller.onCharacterTap(id));
  });
  if (!plan.moreAttached) return;
  const { rect } = plan.moreAttached;
  const hidden = attachments.slice(plan.thumbs.length).map((one) => one.instanceId);
  for (const id of hidden) place(id, rect);
  openTucked(ctx, rect, hidden, host, t("attached.pile"));
}
