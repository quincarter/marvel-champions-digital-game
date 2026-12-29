/**
 * A captive ally as a card of his own by the schemes: his picture, his name, his health and "Held captive". He answers
 * as his card does, and a press reads the captives his holder has, large over the table, with any ability to use.
 */

import { appSession } from "../../../session.js";
import { t } from "../../../i18n/translate.js";
import { signal, surface, typeRole } from "../../../tokens.js";
import { fillCardShape, paintLooseCard, strokeCardShape } from "../../../ui/card-frame.js";
import { fitWrapped, label } from "../../../ui/widgets.js";
import type { CharacterPanel } from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import { shownName } from "../../../view/shown-name.js";
import { ownArt } from "../card-lift.js";
import type { BoardDrawContext } from "../context.js";
import { looseDimAlpha, sharedEdge } from "../selection.js";
import { fanPick } from "./fan-pick.js";
import { drawHealthBar } from "./health-bar.js";
import { drawCardMarks } from "./marks.js";
import { drawTileArt, drawTilePlate } from "./tiles/tile-parts.js";

const BAR_HEIGHT = 18;
const PLATE = { width: 92, height: 14 } as const;
const TWO_LINES = 38;

const nameOf = (captive: CharacterPanel): string =>
  shownName(appSession().store.state.game, captive.instanceId, captive.name);

export function drawCaptive(ctx: BoardDrawContext, rect: Rect, captive: CharacterPanel): void {
  const { scene, controller } = ctx;
  const id = captive.instanceId;
  const dim = looseDimAlpha(controller.selection, id);
  const from = scene.children.list.length;
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.captivesShown.add(id);
  const grown = { x: rect.x - 3, y: rect.y - 3, width: rect.width + 6, height: rect.height + 6 };
  const under = scene.add.graphics();
  paintLooseCard(under, grown, sharedEdge(ctx, id));
  fillCardShape(under.fillStyle(surface.ink.hex, dim), rect, 2);
  drawTileArt(ctx, rect, captive.art, dim);
  const usable = controller.selection.kind === "idle" && controller.abilityLine(id) !== null;
  const bar = captive.hp
    ? { x: rect.x + 6, y: rect.y + rect.height - BAR_HEIGHT - 3, width: rect.width - 12, height: BAR_HEIGHT }
    : null;
  // ▶ says he has an ability to use, beside the outline.
  const foot = bar?.y ?? rect.y + rect.height - 3;
  const band = scene.add.graphics().fillStyle(surface.ink.hex, 0.75 * dim);
  const words = `${usable ? "▶ " : ""}${nameOf(captive)}`;
  const name = label(scene, rect.x + 8, foot - 1, words, typeRole.rowTitle, surface.paper.hex, dim).setOrigin(0, 1);
  fitWrapped(name, rect.width - 16, foot - rect.y >= TWO_LINES + PLATE.height ? 2 : 1, typeRole.rowTitle.size);
  band.fillRect(rect.x + 2, foot - name.height - 2, rect.width - 4, name.height + 2);
  if (bar) drawHealthBar(ctx, bar, captive, dim);
  const width = Math.min(PLATE.width, rect.width - 4);
  const plate = { x: rect.x + rect.width - width - 2, y: rect.y + 2, width, height: PLATE.height };
  drawTilePlate(scene, plate, t("board.tile.heldCaptive"), "danger", dim);
  if (usable) strokeCardShape(scene.add.graphics().lineStyle(2.5, signal.caution.hex, 1), rect);
  drawCardMarks(ctx, rect, id);
  ownArt(ctx.frame, scene, id, from);
  // A pick is taken by the tap target itself; otherwise a press reads the captives large.
  ctx.makeTapTarget(rect, id, () => openCaptives(ctx, captive));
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
  const holder = shownName(appSession().store.state.game, host.hostId, host.hostName);
  ctx.openAreaFan?.(t("board.strip.captives", { name: holder }), entries);
}
