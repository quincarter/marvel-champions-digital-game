/**
 * A captive ally as a card of his own by the schemes: his picture, his name, his health and "Held captive" (or which
 * card holds him), with his statuses and whatever is attached to him, as a minion's tile shows them
 * (`view/captive-tile.ts` places them). He answers as his card does, and a press reads the captives his holder has,
 * large over the table, with any ability to use.
 */

import type { InstanceId } from "@mc/engine";
import { appSession } from "../../../session.js";
import { t } from "../../../i18n/translate.js";
import { signal, surface } from "../../../tokens.js";
import { fillCardShape, paintLooseCard, strokeCardShape } from "../../../ui/card-frame.js";
import { pipLabel, type BoardModel, type CharacterPanel } from "../../../view/board-model.js";
import { captiveTilePlan } from "../../../view/captive-tile.js";
import type { Rect } from "../../../view/layout.js";
import { plateWidth, TILE_INSET } from "../../../view/picture-tile.js";
import { shownName } from "../../../view/shown-name.js";
import type { TonedPlate } from "../../../view/tile-plates.js";
import { ownArt } from "../card-lift.js";
import { chipText, statusTagWords, urgentFirst } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { looseDimAlpha, sharedEdge } from "../selection.js";
import { fanPick } from "./fan-pick.js";
import { drawHealthBar } from "./health-bar.js";
import { attachedPlates, drawAttached, tapAttached } from "./tiles/attached.js";
import { drawTileArt, drawTileName, drawTilePlate } from "./tiles/tile-parts.js";

const nameOf = (captive: CharacterPanel): string =>
  shownName(appSession().store.state.game, captive.instanceId, captive.name);

const holderOf = (captive: CharacterPanel): string => {
  const { hostId, hostName } = captive.heldBy!;
  return shownName(appSession().store.state.game, hostId, hostName);
};

/** Which card holds him where its name has room, else that he is held: hover or focus then lights the card. */
function heldPlate(captive: CharacterPanel, width: number): TonedPlate {
  const named = t("board.tile.heldBy", { name: holderOf(captive) });
  return plateWidth(named) <= width - (TILE_INSET + 1) * 2
    ? { words: named, rank: 3, tone: "danger" }
    : { words: t("board.tile.heldCaptive"), short: t("board.tile.captive"), rank: 3, tone: "danger" };
}

export function drawCaptive(ctx: BoardDrawContext, rect: Rect, captive: CharacterPanel): void {
  const { scene, controller } = ctx;
  const id = captive.instanceId;
  const dim = looseDimAlpha(controller.selection, id);
  const from = scene.children.list.length;
  ctx.frame.hitRects.set(id, rect);
  const grown = { x: rect.x - 3, y: rect.y - 3, width: rect.width + 6, height: rect.height + 6 };
  const under = scene.add.graphics();
  paintLooseCard(under, grown, sharedEdge(ctx, id));
  fillCardShape(under.fillStyle(surface.ink.hex, dim), rect, 2);
  drawTileArt(ctx, rect, captive.art, dim);
  const usable = controller.selection.kind === "idle" && controller.abilityLine(id) !== null;
  const attached = urgentFirst(ctx, captive.attachments);
  const plates: readonly TonedPlate[] = [
    ...(ctx.tableMarks?.byCard.get(id) ?? []).map(({ words, short, tone }): TonedPlate => ({
      words,
      ...(short ? { short } : {}),
      rank: 1,
      tone: tone === "info" ? "note" : tone,
    })),
    ...captive.statuses.map(({ status, count }): TonedPlate => ({
      words: statusTagWords(status, count),
      short: pipLabel({ status, count }),
      rank: 2,
      tone: status,
    })),
    heldPlate(captive, rect.width),
    ...attachedPlates(ctx, attached),
  ];
  // ▶ says he has an ability to use, beside the outline.
  const name = `${usable ? "▶ " : ""}${nameOf(captive)}`;
  const plan = captiveTilePlan({ rect, bar: captive.hp !== null, name, plates, attachments: attached.length });
  scene.add
    .graphics()
    .fillStyle(surface.ink.hex, 0.75 * dim)
    .fillRect(rect.x + 2, plan.name.rect.y - 1, rect.width - 4, rect.y + rect.height - plan.name.rect.y - 1);
  drawTileName(scene, plan.name, name, false, dim);
  if (plan.bar) drawHealthBar(ctx, plan.bar, captive, dim);
  plates.forEach(({ words, short, tone }, index) => {
    const at = plan.plates[index];
    if (at) drawTilePlate(scene, at, plateWidth(words) > at.width ? (short ?? words) : words, tone, dim);
  });
  if (plan.morePlates) drawTilePlate(scene, plan.morePlates.rect, `+${plan.morePlates.count}`, "note", dim);
  drawAttached(ctx, plan, attached, dim);
  if (usable) strokeCardShape(scene.add.graphics().lineStyle(2.5, signal.caution.hex, 1), rect);
  ownArt(ctx.frame, scene, id, from);
  // A pick is taken by the tap target itself; otherwise a press reads the captives large.
  let lit: Phaser.GameObjects.Graphics | null = null;
  ctx.makeTapTarget(
    rect,
    id,
    () => openCaptives(ctx, captive),
    undefined,
    (over) => {
      lit?.destroy();
      lit = over ? lightWithHolder(ctx, captive, rect) : null;
    },
  );
  tapAttached(ctx, plan, attached, plates, id);
}

/** An outline on the captive and on the card that holds him, so which one does is read off the table. */
function lightWithHolder(ctx: BoardDrawContext, captive: CharacterPanel, rect: Rect): Phaser.GameObjects.Graphics {
  const g = ctx.scene.add.graphics().lineStyle(4, signal.caution.hex, 1);
  const holder = ctx.frame.hitRects.get(captive.heldBy!.hostId);
  for (const at of holder ? [holder, rect] : [rect]) strokeCardShape(g, at);
  return g;
}

/** The same for the focused captive, drawn after the schemes so that a scheme that holds him has its place. */
export function lightFocusedCaptive(ctx: BoardDrawContext, model: BoardModel): void {
  const captives = model.captives ?? [];
  const focused: InstanceId | null = ctx.focusedAmong(captives.map((panel) => panel.instanceId));
  const captive = captives.find((panel) => panel.instanceId === focused);
  const rect = captive && ctx.frame.hitRects.get(captive.instanceId);
  if (captive && rect) lightWithHolder(ctx, captive, rect);
}

/** The captives the same card holds, large over the table. */
function openCaptives(ctx: BoardDrawContext, captive: CharacterPanel): void {
  const host = captive.heldBy!;
  const entries = (ctx.tableMarks?.captives.get(host.hostId) ?? []).flatMap((id) => {
    const panel = ctx.captivePanel?.(id);
    if (!panel) return [];
    const pick = fanPick(ctx, id);
    const words = [
      panel.hp ? t("board.note.hp", { current: panel.hp.current, max: panel.hp.max }) : "",
      ...(ctx.tableMarks?.byCard.get(id) ?? []).map((mark) => mark.words),
      ...panel.statuses.map(({ status, count }) => statusTagWords(status, count)),
      ...panel.attachments.map((attachment) => chipText(ctx, attachment)),
      ctx.controller.abilityLine(id) ?? "",
      ...pick.lines,
    ];
    return {
      ...pick,
      key: id,
      id,
      art: panel.art,
      name: nameOf(panel),
      lines: words.filter(Boolean),
      inspect: () => ctx.inspect(id),
    };
  });
  ctx.openAreaFan?.(t("board.strip.captives", { name: holderOf(captive) }), entries);
}
