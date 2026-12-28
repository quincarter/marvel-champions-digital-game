/** The villain's side of the table: the active villain in its own spot, the rest of its cards beside it. */

import { t, tPlural } from "../../../i18n/translate.js";
import { signal, surface, typeRole } from "../../../tokens.js";
import { textStyle } from "../../../ui/theme.js";
import { fitTight, label } from "../../../ui/widgets.js";
import { overlaps } from "../../../view/attachment-thumbs.js";
import type { BoardModel, CharacterPanel, VillainPanel } from "../../../view/board-model.js";
import type { StripItem } from "../../../view/card-strip.js";
import { settleChipRoom } from "../../../view/engaged-chips.js";
import { inactiveKeywordNote } from "../../../view/keyword-tags.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import { schemesMirrored } from "../../../view/loose-schemes.js";
import {
  attachedBlock,
  looseEnemiesLayout,
  OTHER_CARD,
  type AttachedBlock,
  type LooseEnemiesLayout,
} from "../../../view/loose-enemies.js";
import { splitMissionArea } from "../../../view/mission-area-layout.js";
import { drawCharacter, type DrawCharacterOptions } from "../character-panel.js";
import { openCardStrip, type CardStrip } from "../card-strip.js";
import type { BoardDrawContext } from "../context.js";
import { dimAlpha, focusKey } from "../selection.js";
import type { VillainSpot } from "../zone-drawers.js";
import { drawAttachedCard, drawCompactVillain, drawEngagedChip, drawEnvironment, drawTileChip } from "../zones.js";
import { drawAttachmentEdges } from "./attachment-edges.js";
import { slidesAs } from "../slide-tag.js";
import { besideOwner, foldedAside, lieOfRects } from "../../../view/card-group.js";
import { minionRects } from "../../../view/minion-layout.js";
import { villainPlaceOf } from "../../../view/stack-state.js";
import { hostOfGroup, type StackGroup } from "../../../view/stack-state.js";
import { drawCardGroup, drawHeld, drawLoneCard, underHeading } from "./card-group.js";
import { attachmentItem, heldBy, minionItem } from "./group-items.js";
import { drawCardMarks } from "./marks.js";
import { withoutCaptivesShown } from "../../../view/loose-captives.js";

/** The strip over the minions that says no villain is in play, on a table with no spot of his own. */
const CAPTION_ROOM = 18;
/** What a minion's chip asks for over its card, before the chips themselves are measured. */
const CHIP_ROOM = 26;

export function drawLooseEnemies(
  ctx: BoardDrawContext,
  zone: Rect,
  all: BoardModel,
  { villain, villainAside }: VillainSpot,
): void {
  // A captive ally lies under the scheme that holds it where that scheme is drawn with its lines, else here.
  const model = withoutCaptivesShown(all, ctx.frame.captivesShown);
  const active = villainAside ? null : model.villain;
  const own = villainAside ? null : villain;
  // Several villains: the active one is the card, the rest are tiles in the order they act.
  const others = model.villains
    .filter((one) => one.panel.instanceId !== model.villain?.instanceId)
    .sort((a, b) => (a.activationOrder ?? 0) - (b.activationOrder ?? 0));
  const otherCards = others.some((other) => !other.defeated && pressesMore(ctx, other.panel));
  // A villain with a side of his own shows no cards on it: what is attached to him lies at the head of his row.
  const attached = villainAside ? (model.villain?.attachments ?? []) : [];
  const usual = ctx.cardScale > 1 ? roomIn(ctx.standardZones, ctx, model, villain !== null && !villainAside) : null;
  const row = {
    otherVillains: others.length,
    otherCards,
    minions: model.minions.length,
    environments: model.environments.length,
    chipRoom: model.minions.length > 0 && !ctx.cardGroups ? CHIP_ROOM : 0,
  };
  const usualRest = usual && attachedBlock(attached.length, { ...row, rect: usual.rect })?.rest;
  const standard = usual && { ...usual, rect: usualRest ?? usual.rect };
  // A row on its way to another size keeps the way its cards will lie there, or they would change size back and forth.
  const settled =
    standard || attached.length === 0 ? null : (roomIn(ctx.settledZones, ctx, model, false)?.rect ?? null);
  const block = settled
    ? attachedBlock(attached.length, { ...row, rect: settled }, zone)
    : attachedBlock(attached.length, { ...row, rect: zone, ...(standard ? { standard } : {}) });
  // On a table of groups what is attached to him is a group too: opened, it takes the larger part of the row.
  const theirs = ctx.cardGroups !== undefined && attached.length > 0 ? model.villain : null;
  const theirsOut = theirs !== null && ctx.stacks.opened === "attached";
  const theirWidth = Math.round(zone.width * ATTACHED_OUT);
  // While the minions or the schemes are out, what else lies in this row folds small and leaves it to them.
  const place = villainPlaceOf(ctx.stacks.opened);
  const folded =
    ctx.cardGroups !== undefined &&
    (place === "enemies" || place === "schemes") &&
    model.minions.length > 0 &&
    (theirs !== null || model.environments.length > 0)
      ? foldedAside(zone, { attached: theirs !== null, environments: model.environments.length })
      : null;
  const rect = theirsOut
    ? { ...zone, x: zone.x + theirWidth + ATTACHED_GAP, width: zone.width - theirWidth - ATTACHED_GAP }
    : (folded?.rest ?? block?.rest ?? zone);
  // Nobody to say anything about: neither a villain of his own side nor another one here.
  const noVillain = villainAside ? !model.villain && others.length === 0 : active === null;
  // His attachments fan out beside him, in the part of his spot his card leaves.
  const attachedOut = ctx.cardGroups !== undefined && ctx.stacks.opened === "attached" && own !== null;
  const spot = attachedOut ? { ...own, width: Math.min(own.height * CARD_ASPECT, own.width * 0.42) } : own;
  const at = (chipRoom: number): LooseEnemiesLayout =>
    looseEnemiesLayout({
      rect,
      villain: spot,
      hasVillain: active !== null,
      otherVillains: others.length,
      otherCards,
      minions: model.minions.length,
      environments: folded ? 0 : model.environments.length,
      attachments: ctx.cardGroups ? 0 : (active?.attachments.length ?? 0),
      captionRoom: noVillain && own === null ? CAPTION_ROOM : 0,
      ...(standard && !folded ? { standard } : {}),
      chipRoom,
      mirrored: schemesMirrored(ctx.standardZones),
    });
  // The chips' headroom depends on the tiles' width, which depends on the headroom (`settleChipRoom`).
  const bare = at(0);
  const { room: chipRoom, maxRows } = ctx.cardGroups
    ? { room: 0, maxRows: 1 }
    : settleChipRoom(model.minions, bare.minionArea.height, (rowHeight) => {
        const lost = Math.max(0, bare.minionArea.height - rowHeight);
        return at(lost).minions[0]?.width ?? 80;
      });
  const layout = at(chipRoom);
  if (ctx.cardGroups && active && layout.villain) {
    drawGroupedVillain(ctx, layout.villain.card, active, model);
    if (attachedOut) {
      const { card } = layout.villain;
      const x = card.x + card.width + 12;
      drawAttachedFan(ctx, { ...own, x, width: own.x + own.width - x }, active);
    }
  }
  // The environment strip's scroll, which a table of loose cards has no other use for. Opened first, so what is drawn
  // after it keeps its own press.
  const minions = openCardStrip(ctx, ctx.environmentScroll, layout.minionArea);
  const items = model.minions.map((minion, index) => ({ id: minion.instanceId, slot: layout.minions[index]! }));

  if (ctx.cardGroups && active) {
    // Drawn above, under the minions.
  } else if (active && layout.villain) {
    const from = ctx.scene.children?.list.length ?? 0;
    drawActiveVillain(ctx, layout.villain, active, model);
    slidesAs(ctx.scene, from, "villain");
  } else if (noVillain) {
    const spot = own ?? rect;
    ctx.scene.add.text(spot.x + 8, spot.y + 2, t("board.noVillain"), textStyle(typeRole.label, surface.paper.hex, 0.8));
  }
  if (theirsOut) drawAttachedFan(ctx, { ...zone, width: theirWidth }, theirs);
  else if (folded?.attached && theirs) drawAttachedFan(ctx, folded.attached, theirs, folded.attached, "attached", true);
  else if (block && theirs) {
    const area = blockArea(block);
    drawAttachedFan(ctx, area, theirs, area, "attached");
  } else if (block && model.villain) drawAttached(ctx, block, model.villain);
  others.forEach((other, index) => drawOtherVillain(ctx, layout.others[index]!, other));
  model.environments.forEach((environment, index) => {
    const slot = folded?.environments[index] ?? layout.environments[index]!;
    drawEnvironment(ctx, slot, environment);
    drawCardMarks(ctx, slot, environment.instanceId);
  });
  if (ctx.cardGroups) return drawGroupedMinions(ctx, layout.minionArea, model);
  minions.settle(layout.minionArea, items);
  drawMinions(ctx, minions, items, layout, model, maxRows);
}

/** The villain as his card with his numbers, and what is attached to him on its badge. */
function drawGroupedVillain(ctx: BoardDrawContext, card: Rect, active: CharacterPanel, model: BoardModel): void {
  const from = ctx.scene.children?.list.length ?? 0;
  const id = active.instanceId;
  drawActiveVillain(ctx, { card, edgeRoom: { ...card, width: 0 } }, { ...active, attachments: [] }, model);
  const held = ctx.stacks.opened === "attached" ? undefined : heldBy(ctx, active);
  if (held) drawHeld(ctx, { id, held }, card, card, "whole");
  slidesAs(ctx.scene, from, id);
}

/** The share of the villain's row his own attachments take once opened, and the gap after them. */
const ATTACHED_OUT = 0.6;
const ATTACHED_GAP = 12;

/** The place `attachedBlock` gave the attached cards, its caption included. */
function blockArea({ caption, cards }: AttachedBlock): Rect {
  const last = cards.at(-1)!;
  return {
    x: caption.x,
    y: caption.y,
    width: caption.width,
    height: last.y + last.height - caption.y,
  };
}

/** What is attached to `host`, fanned out in `area`. */
export function drawAttachedFan(
  ctx: BoardDrawContext,
  area: Rect,
  host: CharacterPanel,
  over: Rect = area,
  group: StackGroup = ctx.stacks.opened!,
  beside = false,
): void {
  const words = t("board.side.attachedTo", { name: host.name });
  const items = host.attachments.map((each) => attachmentItem(each, host.instanceId));
  drawCardGroup(ctx, items, {
    group,
    area,
    aspect: CARD_ASPECT,
    numbered: false,
    readable: ATTACHED_READ,
    rowShare: 0.5,
    heading: { words, over, beside },
    sheet: () =>
      ctx.openPile(
        words,
        host.attachments.map((each) => each.instanceId),
      ),
  });
}

/**
 * The minions as one group. The one whose attachments are out stands beside them with those fanned out, and the others
 * keep together.
 */
function drawGroupedMinions(ctx: BoardDrawContext, area: Rect, model: BoardModel): void {
  const { minions } = model;
  const host = minions.find((minion) => minion.instanceId === hostOfGroup(ctx.stacks.opened));
  const others = minions.filter((minion) => minion !== host);
  const place = host ? besideOwner(area, host.attachments.length, others.length) : { own: area, rest: area };
  if (host) {
    const { own } = place;
    const cards = underHeading(own);
    const height = cards.height - 12;
    const width = Math.min(height * CARD_ASPECT, own.width * 0.48);
    const card = { x: own.x, y: cards.y + 6, width, height: width / CARD_ASPECT };
    const x = card.x + card.width + 10;
    drawAttachedFan(ctx, { ...own, x, width: own.x + own.width - x }, host, own);
    drawLoneCard(ctx, minionItem(ctx, host, { bare: true }), card);
  }
  if (!place.rest || others.length === 0) return;
  const count = others.length;
  // Minions on different heroes never strike the same one, so a sum of theirs says nothing.
  const together = new Set(others.map((minion) => minion.engagedWith)).size === 1;
  const attack = others.reduce((total, minion) => total + attackOf(minion), 0);
  const choice = ctx.minions?.choice ?? "auto";
  const words = tPlural("board.group.minions", count);
  drawCardGroup(
    ctx,
    others.map((minion) => minionItem(ctx, minion)),
    {
      group: "enemies",
      area: place.rest,
      aspect: CARD_ASPECT,
      numbered: true,
      readable: MINION_READ,
      heading: { words, ...(together ? { note: t("board.group.attack", { count: attack }) } : {}) },
      sheet: () =>
        ctx.openPile(
          words,
          others.map((minion) => minion.instanceId),
        ),
      stacked: choice === "stack",
      ...((choice === "row" || choice === "grid") && !host
        ? { lie: (at: Rect) => lieOfRects(minionRects(choice, at, count, { compact: false })) }
        : {}),
    },
  );
}

/** The narrowest a minion's whole card is read at a glance; one attached to something says less. */
const MINION_READ = 96;
const ATTACHED_READ = 76;

/** What `minion` hits for; a dash or an X counts for nothing. */
export const attackOf = (minion: CharacterPanel): number =>
  Number(minion.stats.find((stat) => stat.label === "ATK")?.value) || 0;

function drawAttached(ctx: BoardDrawContext, { caption, cards }: AttachedBlock, host: CharacterPanel): void {
  const words = label(
    ctx.scene,
    caption.x + 2,
    caption.y,
    t("board.side.attachedTo", { name: host.name }),
    typeRole.label,
    surface.paper.hex,
    0.8,
  );
  fitTight(words, caption.width - 4, typeRole.label.size);
  host.attachments.forEach((attachment, index) => {
    drawAttachedCard(ctx, cards[index]!, attachment, host.instanceId);
    drawCardMarks(ctx, cards[index]!, attachment.instanceId);
  });
}

/** This drawer's rects in other zones than those being drawn (the Standard card size's, or a panel's arrival), the scenario's areas taken off the foot as the board takes them. */
function roomIn(
  zones: BoardDrawContext["standardZones"],
  ctx: BoardDrawContext,
  model: BoardModel,
  ownSpot: boolean,
): { readonly rect: Rect; readonly villain: Rect | null } | null {
  const { enemies, villain } = zones;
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

/**
 * Every minion card or tile, each with its chip over it, as one sideways scroll when they do not fit. The arrows count
 * the cards past each edge.
 */
function drawMinions(
  ctx: BoardDrawContext,
  strip: CardStrip,
  items: readonly StripItem[],
  layout: LooseEnemiesLayout,
  model: BoardModel,
  maxRows: number,
): void {
  const chips: (() => void)[] = [];
  strip.draw(
    items,
    (rowCtx, at, index) => {
      const minion = model.minions[index]!;
      // A keyword tag a minion had no room for under its art rides on the chip above it.
      let dropped: string | undefined;
      const options: DrawCharacterOptions = { shape: "card", onTagDropped: (tag) => (dropped = tag) };
      if (layout.tiles) drawMinionTile(rowCtx, at, layout.band, minion, options);
      else drawCharacter(rowCtx, at, minion, options);
      chips.push(() => drawEngagedChip(rowCtx, at, minion, dropped, maxRows));
      // After every card, so a chip wider than its own card is never covered by the next one.
      if (index === items.length - 1) for (const chip of chips) chip();
    },
    { chevrons: { key: "minionChevron", look: "fade", outOfSight: { ready: [] } } },
  );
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
