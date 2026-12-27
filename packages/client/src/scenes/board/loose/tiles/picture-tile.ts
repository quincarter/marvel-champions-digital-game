/**
 * One card in play as a tile of its picture (`view/picture-tile.ts` places what is on it): the art cut from the scan,
 * the live numbers, and every word the cropped card no longer says. It answers a press, moves and takes focus as the
 * whole card does (`../../character-panel.ts`).
 */

import type { InstanceId } from "@mc/engine";
import { t } from "../../../../i18n/translate.js";
import { accent, signal, statHue, status as statusHue, surface, typeRole } from "../../../../tokens.js";
import { countTween } from "../../../../ui/bound-tween.js";
import { fillCardShape, strokeCardShape } from "../../../../ui/card-frame.js";
import { textStyle } from "../../../../ui/theme.js";
import { pipLabel, type CharacterPanel } from "../../../../view/board-model.js";
import { consequentialMarks } from "../../../../view/combat-badges.js";
import { hpNumber, hpRatio } from "../../../../view/hp-format.js";
import { hpFromValue } from "../../../../view/hp-motion.js";
import type { Rect } from "../../../../view/layout.js";
import { pictureTilePlan } from "../../../../view/picture-tile.js";
import { tilePlates, type PlateFacts, type TonedPlate } from "../../../../view/tile-plates.js";
import {
  BADGE_STAT,
  drawAttachmentThumb,
  drawDefeatFlash,
  drawMoreBox,
  drawStatusClearFlash,
  isOwed,
  isUsable,
  makeAttachedTap,
  nudgeOnDamage,
  openTucked,
  stampFade,
  statusEntries,
  statusTagWords,
  TILT_SHADE,
  turnSideways,
  watchedFirst,
} from "../../character-panel.js";
import type { BoardDrawContext } from "../../context.js";
import { dimAlpha } from "../../selection.js";
import { skewPath } from "../schemes.js";
import { drawTileCounter, drawTileGround, drawTileName, drawTilePlate, drawTileStat } from "./tile-parts.js";

export interface PictureTileOptions {
  /** The player's own identity: a cream frame, a leaning name plate and a green bar. */
  readonly hero?: boolean;
  /** Places on the tile for what is drawn over it (the first player token, a dealt pile). */
  readonly keep?: readonly Rect[];
  /** The card this one hangs on, which answers a target only it can (`makeAttachedTap`). */
  readonly host?: InstanceId;
  readonly lead?: NonNullable<PlateFacts["lead"]>;
  readonly notes?: readonly string[];
  /** Copies of the card lying under this one, itself included, and how many of them are ready. */
  readonly stack?: { readonly copies: number; readonly ready: number };
}

/** Under this width a status is its initial, as a small card's marks are. */
const STATUS_WORDS_WIDTH = 78;

export function drawPictureTile(
  ctx: BoardDrawContext,
  rect: Rect,
  panel: CharacterPanel,
  options: PictureTileOptions = {},
): void {
  const { scene, controller } = ctx;
  const id = panel.instanceId;
  const hero = options.hero === true;
  const dim = dimAlpha(controller.selection, id) * (panel.defeat ? 0.5 : 1);
  const firstDrawn = scene.children.list.length;
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.hoverSizeRects.set(id, rect);

  const usable = controller.abilityLine(id) !== null;
  const tiles = panel.stats.flatMap((tile) => (tile.label === "HP" ? [] : [{ ...tile, label: tile.label }]));
  const costs = consequentialMarks(panel);
  const stats = tiles.map((tile) => {
    // A dot for each damage using it costs an ally, as its card prints them.
    const cost = costs.find((mark) => mark.stat === tile.label)?.value ?? 0;
    const bonus = tile.bonus === 0 ? "" : tile.bonus > 0 ? "▲" : "▼";
    return { label: tile.label, value: tile.value, extra: `${tile.star ? "★" : ""}${bonus}${"•".repeat(cost)}` };
  });
  const { stack } = options;
  const copies: readonly TonedPlate[] =
    stack && stack.copies > 1
      ? [{ words: `×${stack.copies}${stack.ready < stack.copies ? ` · ${stack.ready}` : ""}`, rank: 0, tone: "note" }]
      : [];
  const plates: readonly TonedPlate[] = [
    ...copies,
    ...tilePlates(panel, {
      usable,
      refused: controller.refusedAbilityLines(id),
      status: (status, count) =>
        rect.width < STATUS_WORDS_WIDTH ? pipLabel({ status, count }) : statusTagWords(status, count),
      marks: ctx.tableMarks?.byCard.get(id) ?? [],
      ...(options.lead ? { lead: options.lead } : {}),
      ...(options.notes ? { notes: options.notes } : {}),
      width: rect.width,
    }),
  ];
  const attached = watchedFirst(panel.attachments);
  const plan = pictureTilePlan({
    rect,
    stats,
    bar: panel.hp !== null,
    hero,
    keep: options.keep ?? [],
    counters: panel.counters.length,
    attachments: attached.length,
    plates,
    name: panel.name,
  });

  const idleUse = usable && controller.selection.kind === "idle";
  drawTileGround(ctx, rect, id, panel.art, dim, { hero, usable: idleUse, shadeFrom: plan.name.rect.y });
  drawTileName(scene, plan.name, panel.name, hero, dim);
  if (plan.bar) drawHealthBar(ctx, plan.bar, panel, hero, dim);
  plan.stats.forEach((at, index) => {
    const { label, value, extra } = stats[index]!;
    drawTileStat(scene, at, `${plan.labelled ? `${label} ` : ""}${value}${extra}`, statHue[BADGE_STAT[label]].hex, dim);
    ctx.frame.statRects.set(`${id}:${label}`, at);
  });
  plan.counters.forEach((at, index) => drawTileCounter(scene, at, panel.counters[index]!.count, dim));
  drawPlates(ctx, rect, panel, plates, plan.plates, dim);
  if (plan.morePlates) drawTilePlate(scene, plan.morePlates.rect, `+${plan.morePlates.count}`, "note", dim);

  const live = (one: CharacterPanel["attachments"][number]): boolean => isUsable(ctx, one) || isOwed(ctx, one);
  plan.thumbs.forEach((at, index) => {
    const one = attached[index]!;
    drawAttachmentThumb(ctx, at, one, dim, true);
    const over = scene.add.graphics();
    if (one.exhausted) fillCardShape(over.fillStyle(surface.ink.hex, 0.6), at);
    if (live(one)) strokeCardShape(over.lineStyle(2, signal.caution.hex, 1), at);
    const count = one.counters[0]?.count;
    if (count !== undefined)
      drawTilePlate(scene, { x: at.x + at.width - 14, y: at.y, width: 14, height: 13 }, `${count}`, "ability", dim);
  });
  const hidden = attached.slice(plan.thumbs.length);
  if (plan.moreAttached) {
    drawMoreBox(scene, plan.moreAttached.rect, hidden.length, dim);
    if (hidden.some(live))
      strokeCardShape(scene.add.graphics().lineStyle(3, signal.caution.hex, 1), plan.moreAttached.rect);
  }

  nudgeOnDamage(scene, firstDrawn, ctx.motion.hpTick(id));
  drawStatusClearFlash(scene, rect, ctx.motion.statusClearFlash(id));
  const turning = ctx.motion.exhaustMotion(id);
  if (panel.exhausted) fillCardShape(scene.add.graphics().fillStyle(surface.ink.hex, TILT_SHADE), rect);
  if (panel.exhausted || turning)
    turnSideways(scene, rect, scene.children.list.slice(firstDrawn), panel.exhausted, turning, true);
  drawDefeatFlash(scene, rect, ctx.motion.defeatFlash(id));

  // The tile first, so what lies on it takes its own press.
  const press = (): void => controller.onCharacterTap(id);
  if (options.host) makeAttachedTap(ctx, rect, id, options.host, press);
  else ctx.makeTapTarget(rect, id, press);
  plates.forEach((plate, index) => {
    const at = plan.plates[index];
    const under = panel.tucked.map((card) => card.instanceId);
    if (at && plate.tucked) openTucked(ctx, at, under, id);
  });
  plan.thumbs.forEach((at, index) => {
    const one = attached[index]!.instanceId;
    if (!ctx.frame.hitRects.has(one)) ctx.frame.hitRects.set(one, at);
    makeAttachedTap(ctx, at, one, id, () => controller.onCharacterTap(one));
  });
  if (plan.moreAttached) {
    const ids = hidden.map((one) => one.instanceId);
    for (const one of ids) if (!ctx.frame.hitRects.has(one)) ctx.frame.hitRects.set(one, plan.moreAttached.rect);
    openTucked(ctx, plan.moreAttached.rect, ids, id, t("attached.pile"));
  }
}

/** The plates, a fresh status stamping on, and one just gone fading out at the top right. */
function drawPlates(
  ctx: BoardDrawContext,
  rect: Rect,
  panel: CharacterPanel,
  plates: readonly TonedPlate[],
  places: readonly (Rect | null)[],
  dim: number,
): void {
  const { scene } = ctx;
  plates.forEach(({ words, tone }, index) => {
    const at = places[index];
    if (!at) return;
    const from = scene.children.list.length;
    drawTilePlate(scene, at, words, tone, dim);
    if (tone !== "stunned" && tone !== "confused" && tone !== "tough") return;
    const stamp = ctx.motion.statusStamp(panel.instanceId, tone);
    if (stamp) stampFade(scene, from, at, stamp, "in");
  });
  statusEntries(ctx, panel)
    .filter((entry) => entry.ghost !== null)
    .forEach(({ status, count, ghost }, index) => {
      const at: Rect = { x: rect.x + rect.width - 20, y: rect.y + 5 + index * 16, width: 15, height: 14 };
      const from = scene.children.list.length;
      drawTilePlate(scene, at, pipLabel({ status, count }), status, dim);
      stampFade(scene, from, at, ghost!, "out");
    });
}

/** The leaning health bar with "7/10" across it, counting on a change. */
function drawHealthBar(ctx: BoardDrawContext, at: Rect, panel: CharacterPanel, hero: boolean, dim: number): void {
  const { scene } = ctx;
  const hp = panel.hp!;
  const color = hero || panel.cardType === "ally" ? signal.heal.hex : accent.heroRed.hex;
  const tough = panel.statuses.some(({ status }) => status === "tough");
  const middle = at.y + at.height / 2;
  const g = scene.add.graphics();
  const size = Math.min(14, Math.max(11, at.height - 3));
  const text = scene.add
    .text(at.x + at.width / 2, middle, "", textStyle({ ...typeRole.statSmall, size }, surface.paper.hex, dim))
    .setOrigin(0.5)
    .setStroke("#000000", 3);
  const show = (current: number): void => {
    g.clear();
    skewPath(g.fillStyle(surface.ink.hex, dim), at, middle).fillPath();
    const width = at.width * hpRatio(current, hp.max);
    if (width > 0) skewPath(g.fillStyle(color, dim), { ...at, width }, middle).fillPath();
    skewPath(g.lineStyle(tough ? 3 : 1.5, tough ? statusHue.tough.hex : surface.ink.hex, dim), at, middle).strokePath();
    text.setText(`${hpNumber(current)}/${hpNumber(hp.max)}`);
  };
  show(hp.current);
  const tick = ctx.motion.hpTick(panel.instanceId);
  if (!tick || tick.tick.kind === "set") return;
  countTween(scene, g, {
    from: hpFromValue(hp.current, tick.tick),
    to: hp.current,
    durationMs: tick.remainingMs,
    onStep: (value) => show(Math.round(value)),
  });
}
