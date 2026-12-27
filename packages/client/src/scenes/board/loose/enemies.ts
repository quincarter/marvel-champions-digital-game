/** The villain's side of the table: the active villain in its own spot, the rest of its cards beside it. */

import type { InstanceId } from "@mc/engine";
import { t } from "../../../i18n/translate.js";
import { signal, surface, typeRole } from "../../../tokens.js";
import { bindDragSurface } from "../../../ui/hold-target.js";
import { setMask } from "../../../ui/rex.js";
import { clipToViewport } from "../../../ui/scroll-clip.js";
import { textStyle } from "../../../ui/theme.js";
import { fitTight, label } from "../../../ui/widgets.js";
import { overlaps } from "../../../view/attachment-thumbs.js";
import type { BoardModel, CharacterPanel, VillainPanel } from "../../../view/board-model.js";
import { settleChipRoom } from "../../../view/engaged-chips.js";
import { inactiveKeywordNote } from "../../../view/keyword-tags.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import { looseEnemiesLayout, OTHER_CARD, type LooseEnemiesLayout } from "../../../view/loose-enemies.js";
import { splitMissionArea } from "../../../view/mission-area-layout.js";
import { sliceWithin } from "../../../view/play-area-row.js";
import { drawCharacter, type DrawCharacterOptions } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { dimAlpha, focusKey } from "../selection.js";
import {
  drawCompactVillain,
  drawEngagedChip,
  drawEnvironment,
  drawRowScrollHint,
  drawTileChip,
  rowHoverSpots,
} from "../zones.js";
import { drawAttachmentEdges } from "./attachment-edges.js";

/** The strip over the minions that says no villain is in play, on a table with no spot of his own. */
const CAPTION_ROOM = 18;

/** `leaveVillainOut`: the active villain is drawn elsewhere, so nothing of his is drawn or recorded here. */
export function drawLooseEnemies(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  villain: Rect | null,
  { leaveVillainOut = false }: { readonly leaveVillainOut?: boolean } = {},
): void {
  const active = leaveVillainOut ? null : model.villain;
  const own = leaveVillainOut ? null : villain;
  const others = model.villains.filter((one) => one.panel.instanceId !== model.villain?.instanceId);
  const otherCards = others.some((other) => !other.defeated && pressesMore(ctx, other.panel));
  const standard = ctx.cardScale > 1 ? standardRoom(ctx, model, villain !== null && !leaveVillainOut) : null;
  const at = (chipRoom: number): LooseEnemiesLayout =>
    looseEnemiesLayout({
      rect,
      villain: own,
      hasVillain: active !== null,
      otherVillains: others.length,
      otherCards,
      minions: model.minions.length,
      environments: model.environments.length,
      attachments: active?.attachments.length ?? 0,
      captionRoom: active === null && !leaveVillainOut && own === null ? CAPTION_ROOM : 0,
      ...(standard ? { standard } : {}),
      chipRoom,
    });
  // The chips' headroom depends on the tiles' width, which depends on the headroom (`settleChipRoom`).
  const bare = at(0);
  const { room: chipRoom, maxRows } = settleChipRoom(model.minions, bare.minionArea.height, (rowHeight) => {
    const lost = Math.max(0, bare.minionArea.height - rowHeight);
    return at(lost).minions[0]?.width ?? 80;
  });
  const layout = at(chipRoom);

  if (active && layout.villain) drawActiveVillain(ctx, layout.villain, active, model);
  else if (!leaveVillainOut) {
    const spot = own ?? rect;
    ctx.scene.add.text(spot.x + 8, spot.y + 2, t("board.noVillain"), textStyle(typeRole.label, surface.paper.hex, 0.8));
  }
  others.forEach((other, index) => drawOtherVillain(ctx, layout.others[index]!, other));
  model.environments.forEach((environment, index) => drawEnvironment(ctx, layout.environments[index]!, environment));
  // Every draw, scrolling or not, so the first minion past the row's edge counts as new and is brought into view.
  const { selection } = ctx.controller;
  ctx.environmentScroll.settle(
    layout.minionArea,
    model.minions.map((minion) => minion.instanceId),
    layout.minions,
    ctx.focusedCard,
    selection.kind === "targeting" ? selection.action.targets : null,
  );
  if (layout.scroll) drawScrollingMinions(ctx, layout, model, maxRows);
  else drawMinions(ctx, layout, model, maxRows);
}

/** This drawer's rects at the Standard card size, the scenario's areas taken off the foot as the board takes them. */
function standardRoom(
  ctx: BoardDrawContext,
  model: BoardModel,
  ownSpot: boolean,
): { readonly rect: Rect; readonly villain: Rect | null } | null {
  const { enemies, villain } = ctx.standardZones;
  if (!enemies) return null;
  // On a tabbed board a neutral area sits with the schemes, not under the enemies (`board.ts`).
  const areas = model.scenarioPlayAreas.filter((area) => !(ctx.tabbed && area.neutral));
  const rect = splitMissionArea(enemies, areas.length > 0, { neutral: areas.some((area) => area.neutral) }).enemies;
  return rect && { rect, villain: ownSpot ? villain : null };
}

/** Whether a villain has targets of its own to press: an attachment, or a usable ability. */
const pressesMore = (ctx: BoardDrawContext, panel: CharacterPanel): boolean =>
  panel.attachments.length > 0 || ctx.controller.abilityLine(panel.instanceId) !== null;

/** The active villain: a bare card at the right of its spot, its attachments as card edges to the left of it. */
function drawActiveVillain(
  ctx: BoardDrawContext,
  { card, edgeRoom }: { readonly card: Rect; readonly edgeRoom: Rect },
  active: CharacterPanel,
  model: BoardModel,
): void {
  const tucked = drawAttachmentEdges(ctx, card, active.attachments, edgeRoom, active.instanceId);
  const dropped: string[] = [];
  drawCharacter(ctx, card, active, {
    shape: "card",
    attachmentsElsewhere: tucked,
    onTagDropped: (tag) => dropped.push(tag),
  });
  const seat =
    model.villains.length > 1 ? model.villains.find((one) => one.panel.instanceId === active.instanceId) : undefined;
  drawVillainTags(ctx, card, active, seat, dropped);
}

/**
 * Another villain: a small tile with its health and turn order. A tile answers for the villain alone, so one with an
 * attachment or a usable ability is drawn as a card where the slot holds one, which keeps a target for each.
 */
function drawOtherVillain(ctx: BoardDrawContext, slot: Rect, other: VillainPanel): void {
  const { panel } = other;
  const holdsCard = slot.width >= OTHER_CARD.width && slot.height >= OTHER_CARD.height;
  if (other.defeated || !holdsCard || !pressesMore(ctx, panel)) {
    drawCompactVillain(ctx, slot, other);
    return;
  }
  const height = Math.min(slot.height, slot.width / CARD_ASPECT);
  const card: Rect = { x: slot.x, y: slot.y, width: Math.floor(height * CARD_ASPECT), height: Math.floor(height) };
  const dropped: string[] = [];
  drawCharacter(ctx, card, panel, { shape: "card", onTagDropped: (tag) => dropped.push(tag) });
  drawVillainTags(ctx, card, panel, other, dropped);
}

/**
 * What a bare card does not say: which of several villains it is (active, turn order, area), facedown boost cards, a
 * granted keyword its strips had no room for, and any lasting effect or switched-off keyword. Words on small plates,
 * clear of the stat badges and any attachment the card pictures.
 */
function drawVillainTags(
  ctx: BoardDrawContext,
  card: Rect,
  panel: CharacterPanel,
  seat: VillainPanel | undefined,
  dropped: readonly string[],
): void {
  const tags: { readonly words: string; readonly fill: number }[] = [];
  const plain = (words: string | null): void => {
    if (words) tags.push({ words, fill: surface.ink.hex });
  };
  if (seat?.active) tags.push({ words: t("board.chip.active"), fill: signal.heal.hex });
  if (seat && seat.activationOrder !== null) plain(t("board.chip.order", { order: seat.activationOrder }));
  plain(seat?.areaLabel?.toUpperCase() ?? null);
  if (panel.boostCount > 0) plain(`boost ?? ×${panel.boostCount}`);
  dropped.forEach(plain);
  panel.effects.forEach(plain);
  plain(inactiveKeywordNote(panel.inactiveKeywords));

  const taken: Rect[] = [
    ...panel.attachments.flatMap((attachment) => ctx.frame.hitRects.get(attachment.instanceId) ?? []),
    ...[...ctx.frame.statRects].flatMap(([key, rect]) => (key.startsWith(`${panel.instanceId}:`) ? [rect] : [])),
  ];
  // Under the printed name and the status marks: down the right side, then the left.
  const top = card.y + Math.max(34, card.height * 0.16);
  const rows = Math.max(1, Math.floor((card.y + card.height * 0.86 - top) / 17));
  const spots: Rect[] = [card.x + card.width * 0.42, card.x + 4].flatMap((x) =>
    Array.from({ length: rows }, (_unused, at) => ({ x, y: top + at * 17, width: card.width * 0.55, height: 14 })),
  );
  for (const tag of tags) {
    const spot = spots.find((candidate) => !taken.some((other) => overlaps(candidate, other))) ?? spots[0]!;
    drawTileChip(ctx.scene, spot, tag.words, spot.width, tag.fill, surface.paper.hex, 1);
    taken.push(spot);
  }
}

/** Every minion card or tile at its slot, then the chips over them; `offset` is how far the row has scrolled. */
function drawMinions(
  ctx: BoardDrawContext,
  layout: LooseEnemiesLayout,
  model: BoardModel,
  maxRows: number,
  offset = 0,
): void {
  // A keyword tag a minion had no room for under its art rides on the chip above it.
  const dropped = new Map<InstanceId, string>();
  const slots = layout.minions.map((slot) => ({ ...slot, x: slot.x - offset }));
  model.minions.forEach((minion, index) => {
    const options: DrawCharacterOptions = {
      shape: "card",
      onTagDropped: (tag) => dropped.set(minion.instanceId, tag),
    };
    if (layout.tiles) drawMinionTile(ctx, slots[index]!, layout.band, minion, options);
    else drawCharacter(ctx, slots[index]!, minion, options);
  });
  // After every card, so a chip wider than its own card is never covered by the next one.
  model.minions.forEach((minion, index) =>
    drawEngagedChip(ctx, slots[index]!, minion, dropped.get(minion.instanceId), maxRows),
  );
}

/**
 * Minions that do not fit, as one sideways scroll: drag, wheel, the edge arrows with a count of what is past them, and
 * focus brought into view. It borrows the environment strip's scroll state, which a table of loose cards has no other
 * use for, so the board already ticks it and finds its cards for focus.
 */
function drawScrollingMinions(
  ctx: BoardDrawContext,
  layout: LooseEnemiesLayout,
  model: BoardModel,
  maxRows: number,
): void {
  const { scene } = ctx;
  const scroll = ctx.environmentScroll;
  const { row } = scroll;
  const area = layout.minionArea;
  const ids = model.minions.map((minion) => minion.instanceId);
  ctx.frame.rowWheels.push(area);
  scene.input.on("wheel", row.onWheel, row);
  ctx.frame.regions.push({ destroy: () => scene.input.off("wheel", row.onWheel, row) });
  // Made first, so the cards drawn after it keep their own presses: a drag that starts between them still scrolls.
  const ground = scene.add.zone(area.x, area.y, area.width, area.height).setOrigin(0, 0).setInteractive();
  bindDragSurface(scene, ground, row.drag);

  const drawnAt = row.scrollX;
  const registered: { readonly id: InstanceId; readonly rect: Rect }[] = [];
  const rowCtx: BoardDrawContext = {
    ...ctx,
    makeTapTarget: (target, id, onTap, _drag, onHover, _clip, modeTap, host) => {
      registered.push({ id, rect: target });
      ctx.makeTapTarget(target, id, onTap, row.drag, onHover, undefined, modeTap, host);
    },
  };
  const before = scene.children.list.length;
  const hoverSpots = rowHoverSpots(ctx.frame, ids);
  drawMinions(rowCtx, layout, model, maxRows, drawnAt);
  // Where each minion's stat badges are drawn, for what lands on one (a boost number).
  const stats = [...ctx.frame.statRects].filter(([key]) => ids.some((id) => key.startsWith(`${id}:`)));
  const container = scene.add.container(0, 0, scene.children.list.slice(before));
  const clip: Rect = { x: area.x - 3, y: area.y, width: area.width + 6, height: area.height };
  const mask = scene.make.graphics({}, false);
  mask.fillStyle(0xffffff).fillRect(clip.x, clip.y, clip.width, clip.height);
  ctx.frame.masks.push(mask);
  setMask(container, mask, "world");

  const moveSpots = hoverSpots(area);
  const sized = new Set(ids.filter((id) => ctx.frame.hoverSizeRects.has(id)));
  const place = (scrollX: number): void => {
    moveSpots(drawnAt - scrollX);
    ids.forEach((id, index) => {
      const slot = layout.minions[index]!;
      const slice = sliceWithin({ ...slot, x: slot.x - scrollX }, area);
      if (slice) ctx.frame.hitRects.set(id, slice);
      else ctx.frame.hitRects.delete(id);
      if (slice && sized.has(id)) ctx.frame.hoverSizeRects.set(id, slice);
      else ctx.frame.hoverSizeRects.delete(id);
    });
    for (const [key, badge] of stats) {
      const slice = sliceWithin({ ...badge, x: badge.x + drawnAt - scrollX }, area);
      if (slice) ctx.frame.statRects.set(key, slice);
      else ctx.frame.statRects.delete(key);
    }
    for (const { id, rect: target } of registered) {
      const key = focusKey({ kind: "card", instanceId: id });
      const slice = sliceWithin({ ...target, x: target.x + drawnAt - scrollX }, area);
      if (slice) ctx.frame.focusRects.set(key, slice);
      else ctx.frame.focusRects.delete(key);
    }
    clipToViewport([container], clip);
  };
  place(drawnAt);
  // The arrows count the cards not wholly in view past each edge.
  const hint = drawRowScrollHint(
    ctx,
    row,
    area,
    drawnAt,
    "minionChevron",
    {
      at: (scrollX) => ({
        left: layout.minions.filter((slot) => slot.x - scrollX < area.x - 0.5).length,
        right: layout.minions.filter((slot) => slot.x + slot.width - scrollX > area.x + area.width + 0.5).length,
      }),
      drawn: () => {},
      word: () => t("board.minions.more"),
    },
    // The row lies on the table's dark ground.
    { ground: surface.ink.hex, arrow: surface.paper.hex },
  );
  row.attach((scrollX) => {
    container.setX(drawnAt - scrollX);
    place(scrollX);
    hint(scrollX);
    ctx.onRegionScroll();
  });
}

/**
 * A tile: the card panel filling it, under the name on a band where there is height for both. One tap zone and one hit
 * rect for the whole tile, name included, so it hovers, presses and takes focus as one card.
 */
function drawMinionTile(
  ctx: BoardDrawContext,
  tile: Rect,
  bandHeight: number,
  minion: CharacterPanel,
  options: DrawCharacterOptions,
): void {
  const { scene, controller } = ctx;
  const id = minion.instanceId;
  const panel: Rect = { ...tile, y: tile.y + bandHeight, height: tile.height - bandHeight };
  if (bandHeight > 0) {
    const dim = dimAlpha(controller.selection, id);
    const ground = scene.add.graphics();
    ground.fillStyle(surface.ink.hex, dim).fillRect(tile.x, tile.y, tile.width, bandHeight);
    const name = label(scene, 0, 0, minion.name, typeRole.label, surface.paper.hex, dim);
    fitTight(name, tile.width - 8, typeRole.label.size);
    name.setPosition(tile.x + 4, tile.y + (bandHeight - name.height) / 2);
    // The name shakes with its card on damage (the panel nudges only what it draws itself).
    const tick = ctx.motion.hpTick(id);
    if (tick && tick.tick.kind === "damage") {
      const shaken = scene.add.container(0, 0, [ground, name]);
      scene.tweens.add({ targets: shaken, x: { from: -4, to: 0 }, duration: tick.remainingMs, ease: "Sine.easeOut" });
    }
  }
  const whole: BoardDrawContext = {
    ...ctx,
    // The panel's own zone is the tile's; its attachments' zones come after it and stay their own.
    makeTapTarget: (target, targetId, ...rest) => {
      const own = targetId === id && target.x === panel.x && target.y === panel.y && target.height === panel.height;
      ctx.makeTapTarget(own ? tile : target, targetId, ...rest);
    },
  };
  drawCharacter(whole, panel, minion, options);
  ctx.frame.hitRects.set(id, tile);
  // So what asks which rects are cards (the story bubble) counts a wide tile as one.
  ctx.frame.hoverSizeRects.set(id, tile);
  ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), tile);
}
